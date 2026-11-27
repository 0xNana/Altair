import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import test from "node:test";
import {
  createMission,
  stepMission,
} from "../../packages/simulation/src/index.ts";
import { attestDuel, replayScore } from "./replay.mjs";

const pilot = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";

function completeReplay(seed) {
  let mission = createMission(seed);
  const controls = [];
  while (mission.outcome === "flying") {
    controls.push(0);
    mission = stepMission(mission, 0);
  }
  return {
    frames: Buffer.from(controls).toString("hex"),
    score: mission.score,
  };
}

test("independently replays a terminal run and rejects incomplete or invalid input", () => {
  const { frames, score } = completeReplay(88);
  assert.equal(replayScore(88, frames).score, score);
  assert.throws(() => replayScore(88, "00"), /Incomplete/);
  assert.throws(() => replayScore(88, "zz"), /Invalid/);
  assert.throws(() => replayScore(88, "ff"), /input/i);
  assert.throws(() => replayScore(88, "00".repeat(4501)), /Invalid/);
});

test("the detached duel signature binds every competition and flight field", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const { frames, score } = completeReplay(88);
  const result = attestDuel(
    {
      chain: "onyx-1",
      realm: "gno.land/r/altair/competition",
      pilot,
      id: "1",
      seed: 88,
      ruleset: "strait-run-v1",
      expiry: 900,
      frames,
    },
    privateKey,
  );
  assert.equal(result.score, score);
  const message = [
    "altair-duel-v1",
    "onyx-1",
    "gno.land/r/altair/competition",
    pilot,
    "1",
    88,
    "strait-run-v1",
    score,
    result.digest,
    900,
  ].join("|");
  const signature = Buffer.from(result.signature, "hex");
  assert.equal(verify(null, Buffer.from(message), publicKey, signature), true);
  assert.equal(
    verify(
      null,
      Buffer.from(message.replace("|88|", "|87|")),
      publicKey,
      signature,
    ),
    false,
  );
  assert.equal(
    verify(
      null,
      Buffer.from(message.replace("|onyx-1|", "|dev|")),
      publicKey,
      signature,
    ),
    false,
  );
});
