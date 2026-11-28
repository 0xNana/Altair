import { generateKeyPairSync, randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { cosmeticStyles, ugnotPerGnot } from "../apps/web/altair/catalog.mts";

const pilots = [...new Set(process.argv.slice(2))];
if (
  pilots.some(
    (pilot) => !/^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(pilot),
  )
) {
  throw new Error(
    "Pass only public Adena pilot addresses to fund with disposable local coins.",
  );
}

const chain = "dev";
const realm = "gno.land/r/altair/competition";
const deployer = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"; // Public gnodev fixture address.
function port(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1024 || value > 65535) {
    throw new Error(name + " must be a valid local port.");
  }
  return String(value);
}

const rpcPort = port("ALTAIR_LOCAL_RPC_PORT", 26657);
const verifierPort = port("ALTAIR_LOCAL_VERIFIER_PORT", 4191);
const webPort = port("ALTAIR_LOCAL_WEB_PORT", 5190);
const rpc = "http://127.0.0.1:" + rpcPort;
const verifierUrl = "http://127.0.0.1:" + verifierPort;
const browserOrigin = "http://localhost:" + webPort;
if (!existsSync("node_modules/vite/bin/vite.js")) {
  throw new Error(
    "Install the workspace dependencies before starting the local economy.",
  );
}
const workspace = mkdtempSync(join(tmpdir(), "altair-local-"));
const children = [];
const gasFee = "2000000ugnot";
const gasWanted = "12000000";

function start(command, args, env = process.env, quiet = false) {
  const child = spawn(command, args, {
    env,
    stdio: quiet ? "ignore" : ["ignore", "inherit", "inherit"],
  });
  children.push(child);
  return new Promise((resolve) => {
    child.once("error", () => resolve(1));
    child.once("exit", (code) => resolve(code ?? 1));
  });
}

async function waitFor(endpoint, isReady, exited, json = true) {
  let lastStatus;
  for (let i = 0; i < 65; i++) {
    const ready = await Promise.race([
      exited.then(() => {
        throw new Error("A local Altair service exited during startup.");
      }),
      fetch(endpoint, {
        headers: { Origin: browserOrigin },
        signal: AbortSignal.timeout(1500),
      })
        .then(async (response) => {
          lastStatus = "HTTP " + response.status;
          if (!response.ok) return false;
          if (!json) return true;
          const body = await response.json();
          if ("weekly" in body)
            lastStatus += ` (duels: ${body.duel}, weekly: ${body.weekly})`;
          return isReady(body);
        })
        .catch((error) => {
          lastStatus = error.cause?.code || error.name;
          return false;
        }),
    ]);
    if (ready) return;
    await delay(500);
  }
  throw new Error(
    `Local service ${endpoint} did not become ready: ${lastStatus}.`,
  );
}

function cleanup() {
  for (const child of children) child.kill("SIGTERM");
}
process.once("SIGINT", cleanup);
process.once("SIGTERM", cleanup);

try {
  const toolchain = spawnSync("gno", ["env", "GNOROOT"], { encoding: "utf8" });
  const source = process.env.GNOROOT || toolchain.stdout?.trim();
  if (
    toolchain.status !== 0 ||
    !source ||
    !existsSync(join(source, "examples/gno.land/p/nt/avl/v0/gnomod.toml"))
  ) {
    throw new Error(
      "Install the pinned Gno tools and set GNOROOT to their source checkout.",
    );
  }

  const password = randomBytes(24).toString("hex");
  const created = spawnSync(
    "gnokey",
    [
      "add",
      "-home",
      workspace,
      "-nobackup",
      "-insecure-password-stdin",
      "altair-weekly",
    ],
    {
      input: password + "\n" + password + "\n",
      encoding: "utf8",
      timeout: 20000,
    },
  );
  const sponsor = (created.stdout ?? "").match(
    /\bg1[023456789acdefghjklmnpqrstuvwxyz]{38}\b/,
  )?.[0];
  if (created.status !== 0 || !sponsor)
    throw new Error("Could not initialize the disposable weekly sponsor.");

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const duelKey = Buffer.from(
    publicKey.export({ format: "jwk" }).x,
    "base64url",
  ).toString("hex");
  const keyFile = join(workspace, "duel.pem");
  const passwordFile = join(workspace, "weekly-password");
  writeFileSync(keyFile, privateKey.export({ type: "pkcs8", format: "pem" }), {
    mode: 0o600,
  });
  writeFileSync(passwordFile, password + "\n", { mode: 0o600 });

  const weekLength = 604800;
  const firstMonday = 345600;
  const now = Math.floor(Date.now() / 1000);
  const week = Math.floor((now - firstMonday) / weekLength);
  const opens = firstMonday + week * weekLength;
  const schedule = [
    ["Configure", [sponsor, deployer, week]],
    ["SetDuelVerifier", [duelKey]],
    ...Object.entries(cosmeticStyles).map(([style, { gnot }]) => [
      "ListCosmetic",
      [style, BigInt(gnot) * ugnotPerGnot, 0, opens + 4 * weekLength],
    ]),
  ];
  const genesis = join(workspace, "transactions.jsonl");
  writeFileSync(
    genesis,
    schedule
      .map(([func, args]) =>
        JSON.stringify({
          tx: {
            msg: [
              {
                "@type": "/vm.m_call",
                caller: deployer,
                send: "",
                pkg_path: realm,
                func,
                args: args.map(String),
              },
            ],
            fee: { gas_wanted: gasWanted, gas_fee: gasFee },
            signatures: [{ pub_key: null, signature: "" }],
            memo: "",
          },
          metadata: { timestamp: String(now) },
        }),
      )
      .join("\n") + "\n",
    { mode: 0o600 },
  );

  // This command always creates a fresh loopback chain. The genesis setup is never broadcast.
  const chainExit = start(
    "bash",
    [
      "scripts/altair-realm.sh",
      "dev",
      "-home",
      workspace,
      "-no-web",
      "-no-watch",
      "-interactive=false",
      "-empty-blocks",
      "-node-rpc-listener",
      "127.0.0.1:" + rpcPort,
      "-txs-file",
      genesis,
      ...pilots.flatMap((pilot) => ["-add-account", pilot + "=100000000ugnot"]),
    ],
    process.env,
    true,
  );
  await waitFor(
    rpc + "/status",
    (body) => body.result?.node_info?.network === chain,
    chainExit,
  );

  const verifierExit = start(
    process.execPath,
    ["apps/altair-verifier/server.mjs"],
    {
      ...process.env,
      ALTAIR_CHAIN_ID: chain,
      ALTAIR_REALM: realm,
      ALTAIR_RPC: rpc,
      ALTAIR_BROWSER_ORIGIN: browserOrigin,
      ALTAIR_VERIFIER_PORT: verifierPort,
      ALTAIR_VERIFIER_KEY_FILE: keyFile,
      ALTAIR_WEEKLY_SPONSOR_ADDRESS: sponsor,
      ALTAIR_WEEKLY_KEY_HOME: workspace,
      ALTAIR_WEEKLY_KEY_NAME: "altair-weekly",
      ALTAIR_WEEKLY_PASSWORD_FILE: passwordFile,
      ALTAIR_WEEKLY_GAS_FEE: gasFee,
      ALTAIR_WEEKLY_GAS_WANTED: gasWanted,
      ALTAIR_WEEKLY_MAX_DEPOSIT: "10000000ugnot",
    },
  );
  await waitFor(
    verifierUrl + "/status",
    (body) => body.duel && body.weekly,
    verifierExit,
  );

  const browserExit = start(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--config",
      "apps/web/altair/vite.config.ts",
      "--host",
      "localhost",
      "--port",
      webPort,
    ],
    {
      ...process.env,
      ALTAIR_RPC: rpc,
      VITE_ALTAIR_CHAIN_ID: chain,
      VITE_ALTAIR_REALM: realm,
      VITE_ALTAIR_RPC: "/gno-rpc/",
      VITE_ALTAIR_DUEL_VERIFIER: verifierUrl,
    },
  );
  await waitFor(browserOrigin + "/app", () => true, browserExit, false);
  console.log(`Altair’s local economy is running. Open ${browserOrigin}/app.`);
  process.exitCode = await Promise.race([chainExit, verifierExit, browserExit]);
} finally {
  cleanup();
  await Promise.all(
    children.map((child) =>
      child.exitCode !== null || child.signalCode !== null || !child.pid
        ? undefined
        : new Promise((resolve) => child.once("exit", resolve)),
    ),
  );
  rmSync(workspace, { recursive: true, force: true });
}
