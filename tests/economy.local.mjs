import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createMission,
  stepMission,
  INPUT,
} from "../packages/simulation/src/index.ts";
import {
  gnoAddress,
  weeklyMessage,
  weeklySignBytes,
} from "../apps/altair-verifier/weekly.mjs";
import { chromium } from "@playwright/test";

const home = mkdtempSync(join(tmpdir(), "altair-acceptance-"));
const password = randomBytes(24).toString("hex");
const origin = "http://localhost:5290";
const rpc = "http://127.0.0.1:26717";
const verifier = "http://127.0.0.1:4291";
const chain = "dev";
const realm = "gno.land/r/altair/competition";
const hash = (bytes) => createHash("sha256").update(bytes).digest();
const realmAddress = gnoAddress(hash("pkgPath:" + realm).subarray(0, 20));
function account(name) {
  const r = spawnSync(
    "gnokey",
    ["add", "-home", home, "-nobackup", "-insecure-password-stdin", name],
    {
      input: password + "\n" + password + "\n",
      encoding: "utf8",
      timeout: 25000,
    },
  );
  const address = (r.stdout ?? "").match(
    /\bg1[023456789acdefghjklmnpqrstuvwxyz]{38}\b/,
  )?.[0];
  assert.ok(r.status === 0 && address, "Local pilot generation failed.");
  return { name, address };
}
function tx(pilot, fn, args, sent = "", rejected) {
  const r = spawnSync(
    "gnokey",
    [
      "maketx",
      "call",
      "-home",
      home,
      "-remote",
      rpc,
      "-chainid",
      chain,
      "-simulate",
      "skip",
      "-insecure-password-stdin",
      "-gas-fee",
      "2000000ugnot",
      "-gas-wanted",
      "14000000",
      "-max-deposit",
      "10000000ugnot",
      "-pkgpath",
      realm,
      "-func",
      fn,
      ...(sent ? ["-send", sent] : []),
      ...args.flatMap((arg) => ["-args", String(arg)]),
      pilot.name,
    ],
    { input: password + "\n", encoding: "utf8", timeout: 25000 },
  );
  const output = r.stdout + r.stderr;
  if (rejected)
    assert.ok(output.includes(rejected), fn + " did not reject as expected");
  else
    assert.ok(
      r.status === 0 && output.includes("OK!"),
      fn +
        " did not commit: " +
        output.slice(-800).replace(/\bg1[0-9a-z]{38}\b/g, "[address]"),
    );
  return output.match(/^TX HASH:\s+([A-Za-z0-9+/]{43}=)$/m)?.[1];
}
async function query(path, data = "") {
  const q = new URLSearchParams({
    path: JSON.stringify(path),
    data: Buffer.from(data).toString("base64"),
  });
  const r = await fetch(rpc + "/abci_query?" + q);
  const { result } = await r.json();
  const { Error: error, Data } = result.response.ResponseBase;
  assert.ok(!error, "RPC read failed");
  return Buffer.from(Data ?? "", "base64").toString();
}
const view = async (p) =>
  (await query("vm/qrender", realm + ":" + p))
    .trim()
    .split("\n")
    .map((line) => line.split("|"));
const balance = async () =>
  Number(
    (await query("bank/balances/" + realmAddress)).match(/(\d+)ugnot/)?.[1] ??
      0,
  );
async function post(path, body) {
  const r = await fetch(verifier + "/" + path, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { code: r.status, data: await r.json() };
}
function replay(seed, variant) {
  const frames = [];
  let mission = createMission(seed);
  while (mission.outcome === "flying") {
    const input =
      variant === 0
        ? 0
        : INPUT.fire | (mission.tick % (10 + variant) === 0 ? INPUT.right : 0);
    frames.push(input);
    mission = stepMission(mission, input);
  }
  return { frames: Buffer.from(frames).toString("hex"), score: mission.score };
}
function signingIdentity() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "secp256k1",
  });
  const jwk = publicKey.export({ format: "jwk" });
  const x = Buffer.from(jwk.x, "base64url");
  const y = Buffer.from(jwk.y, "base64url");
  const compressed = Buffer.concat([Buffer.from([2 + (y[31] & 1)]), x]);
  const pilot = gnoAddress(
    createHash("ripemd160").update(hash(compressed)).digest(),
  );
  return {
    pilot,
    signMessage(data) {
      return {
        publicKey: compressed.toString("base64"),
        signature: sign("sha256", weeklySignBytes(chain, pilot, data), {
          key: privateKey,
          dsaEncoding: "ieee-p1363",
        }).toString("base64"),
      };
    },
    proof(id, frames) {
      const digest = hash(Buffer.from(frames, "hex")).toString("hex");
      return {
        publicKey: compressed.toString("base64"),
        signature: sign(
          "sha256",
          weeklySignBytes(
            chain,
            pilot,
            weeklyMessage({ origin, chain, realm, pilot, id, digest }),
          ),
          { key: privateKey, dsaEncoding: "ieee-p1363" },
        ).toString("base64"),
      };
    },
  };
}

let processTree, browser;
try {
  const alice = account("alice"),
    bob = account("bob");
  const a = signingIdentity(),
    b = signingIdentity();
  let browserPilot = alice.address;
  processTree = spawn(
    process.execPath,
    ["scripts/altair-dev-economy.mjs", alice.address, bob.address],
    {
      stdio: ["ignore", "inherit", "inherit"],
      env: {
        ...process.env,
        ALTAIR_LOCAL_WEB_PORT: "5290",
        ALTAIR_LOCAL_RPC_PORT: "26717",
        ALTAIR_LOCAL_VERIFIER_PORT: "4291",
      },
    },
  );
  let healthy;
  for (let i = 0; i < 55; i++) {
    assert.equal(processTree.exitCode, null, "Local economy exited");
    try {
      const health = await fetch(verifier + "/status", {
        headers: { Origin: origin },
      }).then((r) => r.json());
      const app = await fetch(origin + "/app");
      if (health.weekly && health.duel && app.ok) {
        healthy = true;
        break;
      }
    } catch {}
    await wait(550);
  }
  assert.ok(healthy, "Local pool, verifier and server did not start");
  const [game] = await view("status");
  const baseline = await balance();
  const id = game[2];
  const [week] = await view("weekly/" + id + "/0/-");
  assert.equal(game[3], id, "The league opened in the current week");
  assert.ok(
    Number(week[2]) <= Number(game[1]),
    "The first week already opened",
  );
  assert.equal(Number(week[3]), 345600 + (Number(id) + 1) * 604800);
  const liveries = (await view("shop/0/-")).filter(([type]) => type === "item");
  assert.equal(liveries.length, 3);
  assert.ok(
    liveries.every((row) => row[4] === week[2] && row[6] === "true"),
    "Every livery was listed for immediate sale at launch",
  );
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chromium",
  });
  const page = await browser.newPage();
  await page.exposeFunction("acceptanceAccount", () => ({
    address: browserPilot,
    chainId: chain,
  }));
  await page.exposeFunction("acceptanceWalletCall", (request) => {
    const { caller, func, args, send, pkg_path } = request.messages[0].value;
    assert.equal(caller, browserPilot);
    assert.equal(pkg_path, realm);
    const signer = [alice, bob].find(({ address }) => address === caller);
    assert.ok(signer, "Unknown local transaction signer.");
    return tx(signer, func, args, send);
  });
  await page.exposeFunction("acceptanceWalletSign", ({ signer, data }) => {
    assert.equal(signer, a.pilot);
    const proof = a.signMessage(data);
    return { pubKey: { value: proof.publicKey }, signature: proof.signature };
  });
  // Route wallet approval into independent disposable signers. RPC and delivery remain real.
  await page.addInitScript(() => {
    window.adena = {
      AddEstablish: async () => {
        sessionStorage.setItem("acceptance-adena-connected", "true");
        return { code: 0 };
      },
      GetAccount: async () =>
        sessionStorage.getItem("acceptance-adena-connected")
          ? { code: 0, data: await window.acceptanceAccount() }
          : { code: 1 },
      DoContract: async (request) => ({
        code: 0,
        data: { hash: await window.acceptanceWalletCall(request) },
      }),
      SignArbitrary: async (request) => ({
        code: 0,
        data: { signature: await window.acceptanceWalletSign(request) },
      }),
    };
    const schedule = requestAnimationFrame.bind(window);
    let elapsed = performance.now();
    window.requestAnimationFrame = (callback) =>
      schedule((now) => {
        if (callback.name === "frame") {
          elapsed += 95;
          callback(elapsed);
        } else callback(now);
      });
  });
  await page.goto(origin + "/app/weekly");
  await page.getByRole("button", { name: "Connect Adena to fly" }).click();
  await page.getByRole("button", { name: "Open weekly flight" }).waitFor();
  for (const [path, label] of [
    ["duel", "Create an invite"],
    ["weekly", "Fly this week"],
    ["shop", "Azure"],
  ]) {
    await page.goto(origin + "/app/" + path);
    await page.getByRole("heading", { name: new RegExp(label, "i") }).waitFor();
    await page
      .getByText("Live game data is unavailable.")
      .waitFor({ state: "hidden" });
  }
  const livery = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Azure livery" }) });
  await livery.getByRole("button", { name: "Review purchase" }).click();
  await livery.getByRole("button", { name: "Confirm in Adena" }).click();
  await page.getByText("Transaction confirmed.", { exact: false }).waitFor();
  await livery.getByRole("button", { name: "Equip livery" }).click();
  await livery.getByRole("link", { name: "Fly with this livery" }).waitFor();
  console.log(
    "Chrome verified the populated native screens and committed purchase and equip from the shop UI.",
  );
  assert.equal(await balance(), baseline + 1000);
  tx(alice, "BuyCosmetic", [1], "1000ugnot", "cosmetic already owned");
  assert.equal(await balance(), baseline + 1000);
  assert.ok(
    (await view("livery/" + alice.address)).some((row) =>
      row.includes("azure"),
    ),
  );
  await page.goto(origin + "/app/duel");
  await page.getByLabel("Rival pilot address").fill(bob.address);
  await page.getByLabel("Your stake in ugnot").fill("53");
  await page.getByRole("button", { name: "Review stake" }).click();
  await page.getByRole("button", { name: "Confirm in Adena" }).click();
  await page.getByRole("link", { name: "Duel 1", exact: true }).waitFor();
  browserPilot = bob.address;
  await page.goto(origin + "/app/duel?id=1");
  await page.getByRole("button", { name: "Review matching stake" }).click();
  await page.getByRole("button", { name: "Confirm in Adena" }).click();
  await page
    .getByText("The rival’s matching deposit is confirmed.", { exact: false })
    .waitFor();
  assert.equal(await balance(), baseline + 1106);
  const [d] = await view("duel/1");
  const fl = [replay(Number(d[5]), 0), replay(Number(d[5]), 2)];
  assert.notEqual(fl[0].score, fl[1].score);
  for (const [i, pilot] of [alice, bob].entries()) {
    const attested = await post("duel", {
      id: "1",
      pilot: pilot.address,
      frames: fl[i].frames,
    });
    assert.equal(attested.code, 200, JSON.stringify(attested.data));
    const { score, digest, expiry, signature } = attested.data;
    assert.equal(score, fl[i].score);
    tx(pilot, "SubmitDuel", [
      1,
      d[5],
      "strait-run-v1",
      score,
      digest,
      expiry,
      signature,
    ]);
  }
  const winner = fl[0].score > fl[1].score ? alice : bob;
  await page.reload();
  await page.getByRole("button", { name: "Settle duel" }).click();
  await page.getByText(/Settled: winner/).waitFor();
  const [settled] = await view("duel/1");
  assert.equal(settled[11], winner.address);
  assert.equal(settled[12], "10");
  browserPilot = winner.address;
  await page.reload();
  await page.getByRole("button", { name: "Claim duel credit" }).click();
  await page
    .getByText("Your credit: 96 ugnot · Claimed", { exact: true })
    .waitFor();
  tx(winner, "ClaimDuel", [1]);
  assert.equal(await balance(), baseline + 1010);
  const [accounting] = await view("weekly/" + id + "/0/-");
  assert.deepEqual(accounting.slice(10, 16), [
    "1000",
    "10",
    "0",
    "1010",
    "505",
    "505",
  ]);
  console.log(
    "Real Gno transactions verified purchase, duplicate rollback, equip, duel attestations, 96 ugnot payout, one claim, and 50/50 fees.",
  );
  browserPilot = a.pilot;
  await page.goto(origin + "/app/weekly");
  await page.getByRole("button", { name: "Open weekly flight" }).click();
  await page.getByRole("button", { name: "Launch weekly flight" }).click();
  await page
    .getByRole("button", { name: "Verify and submit weekly flight" })
    .click({ timeout: 35000 });
  await page
    .getByText("Score recorded:", { exact: false })
    .waitFor({ timeout: 35000 });
  assert.equal(
    (await view("weekly/" + id + "/0/" + a.pilot)).find(
      ([kind]) => kind === "self",
    )[3],
    "1",
  );
  await browser.close();
  browser = undefined;
  console.log(
    "Chrome verified weekly replay capture, off-chain signing, sponsored submission, and confirmed score rendering.",
  );
  for (const [identity, variants] of [
    [a, [1, 2]],
    [b, [2]],
  ]) {
    for (const variant of variants) {
      const { frames, score } = replay(Number(week[4]), variant);
      const body = {
        id,
        pilot: identity.pilot,
        frames,
        proof: identity.proof(id, frames),
      };
      const result = await post("weekly", body);
      assert.equal(result.code, 200, JSON.stringify(result.data));
      assert.equal(result.data.score, score);
      assert.match(result.data.hash, /^[0-9a-f]{64}$/);
      const retry = await post("weekly", body);
      assert.equal(retry.code, 200, JSON.stringify(retry.data));
      assert.equal(retry.data.digest, result.data.digest);
    }
  }
  const { frames } = replay(Number(week[4]), 4);
  const unauthorized = await post("weekly", {
    id,
    pilot: b.pilot,
    frames,
    proof: a.proof(id, frames),
  });
  assert.equal(unauthorized.code, 403);
  const fourth = await post("weekly", {
    id,
    pilot: a.pilot,
    frames,
    proof: a.proof(id, frames),
  });
  assert.equal(fourth.code, 409);
  const publicBoard = await view("weekly/" + id + "/0/-");
  assert.deepEqual(
    publicBoard
      .filter(([type]) => type === "pilot")
      .map((r) => Number(r[3]))
      .sort(),
    [1, 3],
  );
  const expectedBest = Math.max(
    ...[0, 1, 2].map((variant) => replay(Number(week[4]), variant).score),
  );
  assert.equal(
    Number(
      publicBoard.find(
        ([type, owner]) => type === "pilot" && owner === a.pilot,
      )[4],
    ),
    expectedBest,
  );
  console.log(
    "Weekly verification accepted three flights for one pilot and one for another, rejected a fourth and an impersonation, and confirmed retries consumed no attempts.",
  );
} finally {
  await browser?.close();
  if (processTree && processTree.exitCode === null) {
    processTree.kill("SIGTERM");
    await Promise.race([
      new Promise((resolve) => processTree.once("exit", resolve)),
      wait(5000),
    ]);
  }
  rmSync(home, { recursive: true, force: true });
}
