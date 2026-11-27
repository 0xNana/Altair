import { createHash, createPublicKey, verify } from "node:crypto";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { MISSION_TICKS } from "../../packages/simulation/src/index.ts";
import { replayScore } from "./replay.mjs";

const addressAlphabet = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const generators = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

export function gnoAddress(bytes) {
  const words = [...bytes]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("")
    .match(/.{5}/g)
    .map((word) => Number.parseInt(word, 2));
  let checksum = 1;
  // The prefix is "g". Expand it according to Bech32 before adding the data.
  for (const word of [3, 0, 7, ...words, 0, 0, 0, 0, 0, 0]) {
    const top = checksum >>> 25;
    checksum = ((checksum & 0x1ffffff) << 5) ^ word;
    for (const [i, generator] of generators.entries()) {
      if (top & (1 << i)) checksum ^= generator;
    }
  }
  const tail = Array.from(
    { length: 6 },
    (_, i) => ((checksum ^ 1) >>> (5 * (5 - i))) & 31,
  );
  return (
    "g1" + [...words, ...tail].map((word) => addressAlphabet[word]).join("")
  );
}

function decode(value, length) {
  if (typeof value !== "string" || value.length !== Math.ceil(length / 3) * 4) {
    throw new TypeError("Invalid signature encoding.");
  }
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== length || bytes.toString("base64") !== value) {
    throw new TypeError("Invalid signature encoding.");
  }
  return bytes;
}

export function weeklyMessage({ origin, chain, realm, pilot, id, digest }) {
  return `Authorize Altair weekly flight\nOrigin: ${origin}\nNetwork: ${chain}\nGame: ${realm}\nPilot: ${pilot}\nWeek: ${id}\nReplay: ${digest}`;
}

export function weeklySignBytes(chain, pilot, message) {
  // Adena signs lexicographically sorted Amino JSON for SignArbitrary.
  return Buffer.from(
    JSON.stringify({
      account_number: "0",
      chain_id: chain,
      fee: { amount: [], gas: "0" },
      memo: "",
      msgs: [
        {
          type: "sign/MsgSignData",
          value: {
            data: Buffer.from(message).toString("base64"),
            signer: pilot,
          },
        },
      ],
      sequence: "0",
    }),
  );
}

export function verifyWeeklyProof(context, proof) {
  try {
    const pub = decode(proof.publicKey, 33);
    const signature = decode(proof.signature, 64);
    if (pub[0] !== 2 && pub[0] !== 3) return false;
    const hash = createHash("sha256").update(pub).digest();
    const signer = gnoAddress(createHash("ripemd160").update(hash).digest());
    if (signer !== context.pilot) return false;
    const key = createPublicKey({
      key: Buffer.concat([
        Buffer.from("3036301006072a8648ce3d020106052b8104000a032200", "hex"),
        pub,
      ]),
      format: "der",
      type: "spki",
    });
    return verify(
      "sha256",
      weeklySignBytes(context.chain, signer, weeklyMessage(context)),
      { key, dsaEncoding: "ieee-p1363" },
      signature,
    );
  } catch {
    return false;
  }
}

export function sponsorFromEnv(env, { rpc, chain, realm }) {
  const address = env.ALTAIR_WEEKLY_SPONSOR_ADDRESS;
  if (!address) return undefined;
  const {
    ALTAIR_WEEKLY_KEY_HOME: home,
    ALTAIR_WEEKLY_KEY_NAME: name,
    ALTAIR_WEEKLY_PASSWORD_FILE: passwordFile,
    ALTAIR_WEEKLY_GAS_FEE: fee,
    ALTAIR_WEEKLY_GAS_WANTED: gas,
    ALTAIR_WEEKLY_MAX_DEPOSIT: deposit,
  } = env;
  if (
    !/^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(address) ||
    !home ||
    !name ||
    name.startsWith("-") ||
    !passwordFile ||
    !/^[1-9]\d*ugnot$/.test(fee ?? "") ||
    !/^[1-9]\d*$/.test(gas ?? "") ||
    !/^[1-9]\d*ugnot$/.test(deposit ?? "")
  ) {
    throw new Error(
      "Configure the weekly sponsor address, keystore and transaction limits.",
    );
  }
  const password = readFileSync(passwordFile, "utf8").replace(/\r?\n$/, "");
  if (!password || /[\r\n]/.test(password))
    throw new Error("Invalid weekly sponsor password file.");

  let pending = false;
  return {
    address,
    async submit(args) {
      if (pending) return null;
      pending = true;
      try {
        return await new Promise((resolve, reject) => {
          const child = spawn(
            "gnokey",
            [
              "maketx",
              "call",
              "-home",
              home,
              "-remote",
              rpc.href,
              "-chainid",
              chain,
              "-gas-fee",
              fee,
              "-gas-wanted",
              gas,
              "-max-deposit",
              deposit,
              "-pkgpath",
              realm,
              "-func",
              "SubmitWeekly",
              "-insecure-password-stdin",
              ...args.flatMap((arg) => ["-args", String(arg)]),
              name,
            ],
            { timeout: 25000, stdio: ["pipe", "pipe", "ignore"] },
          );
          let output = "";
          child.stdout.on("data", (chunk) => {
            output += chunk;
            if (output.length > 8192) child.kill();
          });
          child.stdin.on("error", () => {});
          child.on("error", reject);
          child.on("close", (code) => {
            const hash = output.match(
              /^TX HASH:\s+([A-Za-z0-9+/]{43}=)$/m,
            )?.[1];
            if (code === 0 && hash && /^OK!\s*$/m.test(output))
              resolve(Buffer.from(hash, "base64").toString("hex"));
            else reject(new Error("Weekly transaction did not confirm."));
          });
          child.stdin.end(password + "\n");
        });
      } finally {
        pending = false;
      }
    },
  };
}

export async function submitWeekly(
  { id, pilot, frames, proof },
  { chain, realm, origin, state, readView, sponsor },
) {
  const { now, week, first, ruleset, paused, activeSponsor } = state;
  if (!sponsor || sponsor.address !== activeSponsor) {
    return [503, { error: "Weekly sponsorship is unavailable." }];
  }
  if (paused || !first || week < first || String(week) !== id) {
    return [409, { error: "This week is closed to ranked flights." }];
  }

  const rows = await readView(`weekly/${id}/0/${pilot}`);
  const [kind, record, opens, closes, seed, finalized] = rows[0];
  const expiry = Math.min(now + 180, Number(closes));
  if (
    kind !== "weekly" ||
    record !== id ||
    finalized !== "0" ||
    now < Number(opens) ||
    expiry <= now
  ) {
    return [409, { error: "This week is closed to ranked flights." }];
  }
  // Verify wallet authorization before running the simulation.
  if (frames.length > MISSION_TICKS * 2 || !/^(?:[0-9a-f]{2})+$/.test(frames)) {
    return [422, { error: "Invalid flight replay." }];
  }
  const digest = createHash("sha256")
    .update(Buffer.from(frames, "hex"))
    .digest("hex");
  if (!verifyWeeklyProof({ chain, realm, origin, pilot, id, digest }, proof)) {
    return [
      403,
      { error: "The pilot’s signature did not authorize this flight." },
    ];
  }
  const previous = rows.find(
    ([type, owner, , , recorded]) =>
      type === "flight" && owner === pilot && recorded === digest,
  );
  if (previous) return [200, { digest, score: Number(previous[3]) }];
  if (
    Number(
      rows.find(([type, owner]) => type === "self" && owner === pilot)?.[3] ??
        0,
    ) >= 3
  ) {
    return [409, { error: "All three weekly flights have been used." }];
  }
  let score;
  try {
    ({ score } = replayScore(Number(seed), frames));
  } catch {
    return [422, { error: "Replay failed deterministic verification." }];
  }
  const hash = await sponsor.submit([
    pilot,
    id,
    seed,
    ruleset,
    score,
    digest,
    expiry,
  ]);
  if (!hash)
    return [
      429,
      { error: "Another weekly flight is being recorded. Try again." },
    ];
  return [200, { digest, score, hash }];
}
