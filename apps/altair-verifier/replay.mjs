import { createHash, sign } from "node:crypto";
import {
  MAX_SCORE,
  MISSION_TICKS,
  replayMission,
} from "../../packages/simulation/src/index.ts";

export function replayScore(seed, frames) {
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    typeof frames !== "string" ||
    frames.length === 0 ||
    frames.length > MISSION_TICKS * 2 ||
    !/^(?:[0-9a-f]{2})+$/.test(frames)
  ) {
    throw new RangeError("Invalid mission seed or replay encoding.");
  }
  const input = Buffer.from(frames, "hex");
  const { score } = replayMission(seed, input);
  if (score < 0 || score > MAX_SCORE)
    throw new RangeError("Invalid mission score.");
  return { score, digest: createHash("sha256").update(input).digest("hex") };
}

export function attestDuel(context, privateKey) {
  const { chain, realm, pilot, id, seed, ruleset, expiry, frames } = context;
  const replay = replayScore(seed, frames);
  const message = [
    "altair-duel-v1",
    chain,
    realm,
    pilot,
    id,
    seed,
    ruleset,
    replay.score,
    replay.digest,
    expiry,
  ].join("|");
  return {
    ...replay,
    expiry,
    signature: sign(null, Buffer.from(message), privateKey).toString("hex"),
  };
}
