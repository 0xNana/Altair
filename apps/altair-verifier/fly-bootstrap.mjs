import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
} from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const data = "/data/altair";
const signers = join(data, "signers");
const alias = "altair-weekly";
const addressPattern = /\bg1[023456789acdefghjklmnpqrstuvwxyz]{38}\b/;
process.umask(0o077);

if (!existsSync(signers)) {
  const staging = mkdtempSync(join(data, ".signers-"));
  try {
    const password = randomBytes(24).toString("hex");
    writeFileSync(join(staging, "password"), password + "\n", { flag: "wx" });
    const added = spawnSync(
      "gnokey",
      ["add", "-home", staging, "-nobackup", "-insecure-password-stdin", alias],
      {
        input: password + "\n" + password + "\n",
        encoding: "utf8",
        timeout: 20_000,
      },
    );
    const address = added.stdout?.match(addressPattern)?.[0];
    if (added.status !== 0 || !address)
      throw new Error("Could not create the weekly signing account.");
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(
      join(staging, "duel.pem"),
      privateKey.export({ format: "pem", type: "pkcs8" }),
      { flag: "wx" },
    );
    writeFileSync(join(staging, "address"), address + "\n", { flag: "wx" });
    renameSync(staging, signers);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

const address = readFileSync(join(signers, "address"), "utf8").trim();
if (address.match(addressPattern)?.[0] !== address)
  throw new Error("Invalid persisted weekly sponsor address.");
const duelKeyFile = join(signers, "duel.pem");
const duelKey = createPrivateKey(readFileSync(duelKeyFile));
if (duelKey.asymmetricKeyType !== "ed25519")
  throw new Error("Invalid persisted duel signing key.");
const publicKey = Buffer.from(
  createPublicKey(duelKey).export({ format: "jwk" }).x,
  "base64url",
).toString("hex");
process.env.ALTAIR_WEEKLY_SPONSOR_ADDRESS = address;
process.env.ALTAIR_WEEKLY_KEY_HOME = signers;
process.env.ALTAIR_WEEKLY_KEY_NAME = alias;
process.env.ALTAIR_WEEKLY_PASSWORD_FILE = join(signers, "password");
process.env.ALTAIR_VERIFIER_KEY_FILE = duelKeyFile;
await import("./server.mjs");
console.log("Altair public weekly sponsor:", address);
console.log("Altair public duel verifier key:", publicKey);
