import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import {
  gnoAddress,
  verifyWeeklyProof,
  weeklyMessage,
  weeklySignBytes,
} from "./weekly.mjs";

test("matches Adena’s sorted off-chain signing format", () => {
  const signer = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
  assert.deepEqual(JSON.parse(weeklySignBytes("dev", signer, "hello")), {
    account_number: "0",
    chain_id: "dev",
    fee: { amount: [], gas: "0" },
    memo: "",
    msgs: [{ type: "sign/MsgSignData", value: { data: "aGVsbG8=", signer } }],
    sequence: "0",
  });
  assert.equal(
    weeklySignBytes("dev", signer, "hello").toString(),
    '{"account_number":"0","chain_id":"dev","fee":{"amount":[],"gas":"0"},"memo":"","msgs":[{"type":"sign/MsgSignData","value":{"data":"aGVsbG8=","signer":"' +
      signer +
      '"}}],"sequence":"0"}',
  );
});

test("weekly authorization is bound to the wallet, network, game, week, and exact replay", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "secp256k1",
  });
  const { x, y } = publicKey.export({ format: "jwk" });
  const compressed = Buffer.concat([
    Buffer.from([2 + (Buffer.from(y, "base64url")[31] & 1)]),
    Buffer.from(x, "base64url"),
  ]);
  const keyHash = createHash("sha256").update(compressed).digest();
  const context = {
    origin: "http://localhost:5190",
    chain: "dev",
    realm: "gno.land/r/altair/competition",
    pilot: gnoAddress(createHash("ripemd160").update(keyHash).digest()),
    id: "123",
    digest: "a".repeat(64),
  };
  const proof = {
    publicKey: compressed.toString("base64"),
    signature: sign(
      "sha256",
      weeklySignBytes(context.chain, context.pilot, weeklyMessage(context)),
      { key: privateKey, dsaEncoding: "ieee-p1363" },
    ).toString("base64"),
  };
  assert.equal(verifyWeeklyProof(context, proof), true);
  for (const patch of [
    { pilot: "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" },
    { origin: "https://other.example" },
    { chain: "onyx-1" },
    { realm: "gno.land/r/example/competition" },
    { id: "124" },
    { digest: "b".repeat(64) },
  ]) {
    assert.equal(verifyWeeklyProof({ ...context, ...patch }, proof), false);
  }
  assert.equal(verifyWeeklyProof(context, {}), false);
});
