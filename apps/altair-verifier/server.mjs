import { createPrivateKey, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { attestDuel } from "./replay.mjs";
import { sponsorFromEnv, submitWeekly } from "./weekly.mjs";

const env = process.env;
const chain = env.ALTAIR_CHAIN_ID;
const realm = env.ALTAIR_REALM;
if (
  !["dev", "onyx-1"].includes(chain) ||
  !/^gno\.land\/r\/[a-z0-9_]+\/[a-z0-9_/]+$/.test(realm ?? "")
) {
  throw new Error("Configure a dev or Onyx Altair realm.");
}
const rpc = new URL(env.ALTAIR_RPC);
const origin = new URL(env.ALTAIR_BROWSER_ORIGIN).origin;
const secret = createPrivateKey(readFileSync(env.ALTAIR_VERIFIER_KEY_FILE));
if (secret.asymmetricKeyType !== "ed25519")
  throw new Error("An Ed25519 verifier key is required.");
const publicKey = Buffer.from(
  createPublicKey(secret).export({ format: "jwk" }).x,
  "base64url",
).toString("hex");

const sponsor = sponsorFromEnv(env, { rpc, chain, realm });

async function query(method, params = {}) {
  const url = new URL(method, rpc.href.endsWith("/") ? rpc : rpc.href + "/");
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, value);
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Gno RPC unavailable");
  const { result } = await response.json();
  if (!result) throw new Error("Gno RPC rejected the read");
  return result;
}

async function readView(path) {
  const { response } = await query("abci_query", {
    path: '"vm/qrender"',
    data: Buffer.from(realm + ":" + path).toString("base64"),
  });
  if (response.ResponseBase.Error) throw new Error("Realm rejected the read");
  return Buffer.from(response.ResponseBase.Data ?? "", "base64")
    .toString()
    .trim()
    .split("\n")
    .map((line) => line.split("|"));
}

async function ready() {
  const [{ node_info }, rows] = await Promise.all([
    query("status"),
    readView("status"),
  ]);
  const [
    kind,
    now,
    week,
    first,
    ,
    paused,
    ruleset,
    denom,
    activeKey,
    activeSponsor,
  ] = rows[0];
  if (
    node_info.network !== chain ||
    kind !== "status" ||
    denom !== "ugnot" ||
    ruleset !== "strait-run-v1"
  ) {
    throw new Error("Verifier chain or public key mismatch");
  }
  return {
    now: Number(now),
    week: Number(week),
    first: Number(first),
    paused: paused === "true",
    ruleset,
    duelReady: activeKey === publicKey,
    activeSponsor,
  };
}

async function readRequest(req) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw new SyntaxError("Expected JSON.");
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 10_500)
      throw new RangeError("Replay request exceeds the size limit.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

function respond(res, code, body) {
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(body));
}

const server = createServer(
  { requestTimeout: 10_000, headersTimeout: 5_000 },
  async (req, res) => {
    if (req.headers.origin !== origin)
      return respond(res, 403, { error: "Origin not allowed." });
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS" && ["/duel", "/weekly"].includes(req.url)) {
      res.writeHead(204, {
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "content-type",
      });
      return res.end();
    }
    if (req.method === "GET" && req.url === "/status") {
      try {
        const state = await ready();
        return respond(res, 200, {
          chain,
          realm,
          duel: state.duelReady,
          weekly: Boolean(sponsor && sponsor.address === state.activeSponsor),
        });
      } catch {
        return respond(res, 503, { error: "Verifier is unavailable." });
      }
    }
    if (req.method !== "POST" || !["/duel", "/weekly"].includes(req.url))
      return respond(res, 404, { error: "Unknown route." });

    try {
      const { id, pilot, frames, proof } = (await readRequest(req)) ?? {};
      if (
        typeof id !== "string" ||
        !/^[1-9]\d{0,15}$/.test(id) ||
        typeof pilot !== "string" ||
        !/^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(pilot) ||
        typeof frames !== "string"
      ) {
        return respond(res, 400, {
          error: "Invalid competition, pilot, or replay.",
        });
      }
      if (req.url === "/weekly") {
        const state = await ready();
        const [code, body] = await submitWeekly(
          { id, pilot, frames, proof },
          { chain, realm, origin, state, readView, sponsor },
        );
        return respond(res, code, body);
      }
      const [{ now, ruleset, duelReady }, rows] = await Promise.all([
        ready(),
        readView("duel/" + id),
      ]);
      if (!duelReady)
        return respond(res, 503, { error: "Duel verifier is unavailable." });
      const [kind, duel, creator, rival, , seed, , deadline, joined, settled] =
        rows[0];
      if (
        kind !== "duel" ||
        duel !== id ||
        ![creator, rival].includes(pilot) ||
        joined !== "true" ||
        settled !== "0" ||
        Number(deadline) <= now ||
        rows.some(([type, owner]) => type === "duel-flight" && owner === pilot)
      ) {
        return respond(res, 409, {
          error: "This pilot has no open duel submission.",
        });
      }
      try {
        const attestation = attestDuel(
          {
            chain,
            realm,
            pilot,
            id,
            seed: Number(seed),
            ruleset,
            expiry: Math.min(now + 180, Number(deadline)),
            frames,
          },
          secret,
        );
        return respond(res, 200, attestation);
      } catch {
        return respond(res, 422, {
          error: "Replay failed deterministic verification.",
        });
      }
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof RangeError) {
        return respond(res, 400, {
          error: "Malformed or oversized replay request.",
        });
      }
      return respond(res, 503, {
        error: "The verifier could not confirm this request. Try again.",
      });
    }
  },
);

server.listen(
  Number(env.ALTAIR_VERIFIER_PORT ?? "4191"),
  env.ALTAIR_VERIFIER_HOST ?? "127.0.0.1",
);
