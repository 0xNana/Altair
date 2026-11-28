# Altair

Altair adapts Strait Run to Gno.land. Practice is a free, unlimited, unranked 75-second mission. Steer with WASD or the arrow keys, fire with Space, and pause with Escape. Gameplay uses WebGL 2.

## Local play

Use the workspace's pinned pnpm version and Node.js 24 LTS.

```bash
pnpm install --frozen-lockfile
cp -n .env.example .env.local
pnpm dev
```

Open `http://localhost:5190` to match the verifier's configured origin. The landing page is at `/`. The flight deck is at `/app`, with practice, weekly league, duels, shop, and pilot profile beneath it. Practice needs neither an RPC nor a wallet. The copied environment points the browser to Vite's local RPC proxy and the proxy to `gnodev` on port 26657. Vite reads the ignored `.env.local` at the repository root automatically. The full local economy command supplies its own settings. The standalone production build is `pnpm build`. Its output is `apps/web/altair/dist/`. Configure the host to serve `index.html` for Altair page routes.

## Full local economy

With the pinned Gno tools on `PATH` and `GNOROOT` set, run `pnpm dev:economy` from the root. This starts the web app, the native `dev` node, the duel verifier, and the weekly fee sponsor. Each boot creates a fresh local chain and a rotating collection priced at 1,000, 1,500, and 2,000 ugnot.

Add a custom network in Adena with chain ID `dev` and RPC `http://127.0.0.1:26657`. For purchases, stakes, and claims, pass the public addresses of your local Adena pilots as arguments to `pnpm dev:economy` when starting the stack. The command pre-funds those addresses on the disposable chain. Weekly submission uses Adena's off-chain `SignArbitrary` workflow. The pilot authorizes the exact replay and the configured sponsor pays the transaction fees. The realm records at most three distinct replays per pilot per week. Run `pnpm test:economy` with the pinned Gno tools and an installed Playwright browser to exercise economy transactions on a separate disposable chain.

The browser origin defaults to `http://localhost:5190` and the verifier to port 4191. If a local port is occupied, override `ALTAIR_LOCAL_WEB_PORT`, `ALTAIR_LOCAL_RPC_PORT`, or `ALTAIR_LOCAL_VERIFIER_PORT` when starting the stack. Use the origin printed by the command.

## Local realm and acceptance

Install and verify Gno `v1.8.0-rc.1` and its matching standard library and examples. The module path in `realms/altair/gnomod.toml` is the proposed source package path. Use the pinned release assets and set `GNOROOT` to the matching checkout when required by the binaries. [Pinned release](https://github.com/gnolang/gno/releases/tag/v1.8.0-rc.1) · [Gno installation](https://docs.gno.land/builders/install/)

If your installer placed the tools in `~/.gno/bin`, add that directory to your shell's `PATH`. Run `gno env GNOROOT` to check the source location. If it points to a missing build-machine path, clone the pinned source and export its location before running realm commands.

```bash
git clone --depth 1 --branch v1.8.0-rc.1 https://github.com/gnolang/gno.git ../gno-v1.8.0-rc.1
export GNOROOT="$(cd ../gno-v1.8.0-rc.1 && pwd)"
```

Use an existing matching checkout if you already have one. The source tree supplies `gnovm/stdlibs` and `examples`.

```bash
export PATH="$HOME/.gno/bin:$PATH"
cd realms/altair
gno fmt .
cd ../..
pnpm lint:realm
pnpm test:realm
pnpm dev:realm
```

The lint and test commands use the AVL package from the pinned Gno source tree in a temporary workspace. The local node preloads that same dependency before loading the realm. These commands use the local Gno toolchain and source checkout.

Use the pre-funded local deployer and two separate disposable participants on chain `dev`. Call `Configure` with a separate weekly verifier account, a fixed treasury address, and either the current week ID for immediate opening or a future week ID to schedule it. `status` in the realm's public `Render` view shows the current week and the next snapshot. `PublishShares` accepts ten comma-separated basis-point integers totaling 10,000 for a future week. Stock the paid styles defined in `apps/web/altair/catalog.mts` with `ListCosmetic`, passing 1,000,000 ugnot per GNOT and a start of `0` for immediate sale after the season opens, or supply a future Unix-second opening time. Set the duel verifier's public key with `SetDuelVerifier`.

Run the native coin checks on a disposable local node. Record the realm balance and public record around each step:

1. A creator deposits the exact stake. An unrelated address, the wrong denomination, an underpayment, and an overpayment are rejected. A repeated creation reference or join rolls back its attached principal.
2. A valid rival deposit unlocks both flights. Exercise an equal-score tie, two missing runs, one missing run, and two different scores. Check the join and flight deadline boundaries separately.
3. Repeat settlement and claims from both participants. Check the recorded credits and beneficiary balances. Pause before retrying claims. Verify a nonparticipant cannot claim.
4. Force an insufficient-balance Banker send on a disposable test fixture. Check the claim remains unclaimed after the failed delivery and succeeds once the fixture can pay. Repeat the duplicate purchase check against the balance and ownership record. Compare principal separately from chain fees.
5. Submit three verifier-attested weekly scores from one pilot and reject a fourth, then submit with the second pilot. Compare best scores and ties against the public board. Check prize snapshots and claims across the boundary, including a week with zero eligible pilots.

From the repository root, load the template values into your shell before using the CLI commands below. Read the current state with the documented qrender query.

```bash
set -a
source .env.local
set +a
gnokey query vm/qrender -remote "$ALTAIR_RPC" -data "$ALTAIR_REALM:status"
```

[Local Gno nodes](https://docs.gno.land/resources/gnodev/) · [Gno testing](https://docs.gno.land/resources/gno-testing/) · [gnokey calls](https://docs.gno.land/users/interact-with-gnokey/)

## Onyx configuration

Use chain ID `onyx-1` and the Onyx RPC `https://rpc.onyx.testnets.gno.land:443`. A deployment publishes realm source. After local acceptance and owner authorization, choose a namespace the deployer controls, set that same package path in `gnomod.toml`, and use `gnokey maketx addpkg` against Onyx. Estimate gas and storage with the pinned CLI on the target chain. Record the actual realm and delivery receipt before configuring the browser. [Network list](https://docs.gno.land/resources/gnoland-networks/) · [Publishing a realm](https://docs.gno.land/builders/getting-started/)

Run the simulation from the repository root with an authorized testnet deployer configured in `gnokey`. If the deployer uses an isolated key store, set `ALTAIR_DEPLOYER_KEY_HOME` and pass `-home "$ALTAIR_DEPLOYER_KEY_HOME"` to `gnokey`. The optional `ALTAIR_DEPLOYER_PASSWORD_FILE` points to an owner-only password file for unattended signing. Set `ALTAIR_REALM` to the exact package path from `gnomod.toml`, and set the gas variables from the target chain's estimate.

```bash
gnokey maketx addpkg -simulate only \
  -pkgpath "$ALTAIR_REALM" -pkgdir ./realms/altair \
  -gas-fee "$ALTAIR_GAS_FEE" -gas-wanted "$ALTAIR_GAS_WANTED" \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
  "$ALTAIR_DEPLOYER_NAME"
```

Use the same verified configuration for the authorized broadcast and compare the committed package path and receipt to the browser settings.

For an authorized Onyx build, update both the `ALTAIR_*` and `VITE_ALTAIR_*` chain and realm settings in the ignored `.env.local`. Set the browser RPC to the full Onyx RPC URL, or your host's RPC proxy, before building. The local Vite proxy only runs with Vite. A directly used RPC must permit requests from the Altair browser origin. Players can connect Adena from the flight deck or directly on the Weekly League page. Adena must select the matching network before confirming calls. Purchase and stake principal are specified in integer `ugnot`. Adena shows chain gas and storage charges separately.

Run its deterministic scoring and signature tests with `node --test apps/altair-verifier/*.test.mjs`. The score verifier runs with Node.js 24 or newer using `node --env-file=.env.local apps/altair-verifier/server.mjs` from the repository root. Configure `ALTAIR_CHAIN_ID`, `ALTAIR_REALM`, `ALTAIR_RPC`, `ALTAIR_BROWSER_ORIGIN`, and `ALTAIR_VERIFIER_KEY_FILE`. The server binds to `127.0.0.1:4191` unless `ALTAIR_VERIFIER_PORT` changes its port. Put its HTTPS endpoint behind an ingress with request limits and set `VITE_ALTAIR_DUEL_VERIFIER` to that endpoint. The key file is a dedicated operator-managed Ed25519 key. The verifier checks the network, active realm key, duel state, participant, expiry, and replay bounds before signing. It holds no pilot funds and requires no pilot private keys.

To enable weekly sponsorship on an authorized external deployment, set the following server-only variables. Configure the sponsor address with `Configure` or `SetVerifier` in the realm. Use a dedicated, funded gnokey account. Gas and storage limits must match transaction simulations on the target network.

| Variable                        | Purpose                                             |
| ------------------------------- | --------------------------------------------------- |
| `ALTAIR_WEEKLY_SPONSOR_ADDRESS` | Address authorized to call `SubmitWeekly`           |
| `ALTAIR_WEEKLY_KEY_HOME`        | Dedicated gnokey key store directory                |
| `ALTAIR_WEEKLY_KEY_NAME`        | Account name in that key store                      |
| `ALTAIR_WEEKLY_PASSWORD_FILE`   | Restricted file containing the key store passphrase |
| `ALTAIR_WEEKLY_GAS_FEE`         | Maximum transaction fee in ugnot                    |
| `ALTAIR_WEEKLY_GAS_WANTED`      | Transaction gas limit                               |
| `ALTAIR_WEEKLY_MAX_DEPOSIT`     | Maximum storage deposit in ugnot                    |

The verifier validates the pilot's off-chain signature before scoring or submitting. Use one active verifier process per sponsor and configure ingress request limits.

### Hosted Altair

The [public Vercel frontend](https://altair-strait-run.vercel.app) is the allowed browser origin in the root [Fly configuration](../../fly.toml). Production Vercel settings use chain `onyx-1`, the public Onyx RPC, the `competition/v3` realm path, and the Fly HTTPS endpoint as `VITE_ALTAIR_DUEL_VERIFIER`.

The Fly image includes the pinned `gnokey` binary and runs one verifier on an encrypted `altair_signers` volume. On first boot it generates a weekly sponsor and duel verifier key on the volume. Read their public identities from the startup logs and register them with `SetVerifier` and `SetDuelVerifier` using the realm administrator. Fund the Fly sponsor with Onyx test ugnot. Keep the original volume attached when redeploying, since replacing it creates new signing identities.

From the repository root, use `fly deploy --config fly.toml --ha=false` for updates. Check `/status` on the Fly HTTPS endpoint with the public Vercel origin as the `Origin` header. It should report `duel: true` and `weekly: true`. Then confirm a ranked flight and a two-wallet duel through Adena on the public frontend.

## Rules and trust

- **Weekly League.** Weekly resets are Monday at 00:00 UTC. The opening week can start immediately. Each address can record up to three valid weekly flights. Best scores sort by score descending, then earliest acceptance of that best, then address ascending. The sponsored weekly submission entry point accepts transactions from the configured verifier account. Adena authorizes the replay off chain, and the sponsor pays the weekly submission fee and storage deposit. Practice runs have no weekly effect.
- **Duels.** The invite expires after 24 hours. The matching deposit starts a 24-hour run window. Two valid scores can settle immediately. The 10% fee is rounded down to whole ugnot, and the winner receives the remainder. A tie or two missing runs refunds both pilots. One valid run after the deadline wins by forfeit. An expired unmatched invite refunds the creator. Settlement records fixed-recipient credits. Claim transactions send the recorded amount to the calling credit owner.
- **Shop.** The aircraft hangar shows a rotatable 3D build, parts catalog, and checkout on one page. Selecting a paid part previews it and adds it to the cart in its slot. Stock parts are included. Paid items cost 2–10 GNOT on Onyx, including Azure at 2 GNOT, Ember at 3 GNOT, and Frost at 5 GNOT. Checkout checks the catalog and wallet balance, then buys and equips the build in one Adena transaction. Adena shows network fees separately. If a call fails, the purchases, equip changes, and principal transfers roll back together. Cosmetics affect rendering only and appear in practice, ranked flights, and duels.
- **Weekly prize pool.** Successful cosmetic sales plus collected duel fees are realized revenue. The MVP records zero economic deductions. Pilot-paid network costs are separate and escrow refunds are never revenue. The prize allocation is half the cumulative weekly realized revenue rounded down. The remaining ugnot goes to operations and treasury. Top-ten shares are initially 30%, 18%, 13%, 10%, 8%, 6%, 5%, 4%, 3%, 3%. Each prize is rounded down. All unreserved funds carry into the next week, including the full pool when there are no eligible pilots. Only the recorded winners can claim, once.
- **Verifier.** Gno checks realm eligibility and validates the duel Ed25519 signature over network, realm, pilot, mode, contest ID, seed, ruleset, score, replay SHA-256, and expiry. The off-chain verifier independently replays every tick and can misreport scores or withhold attestations. A valid input stream can be automated. The verifier cannot withdraw escrow or choose a payout address.
- **Administration.** The deployer can publish future shares, rotate verifier identities and cosmetics, and pause entries. Settlement and claims stay open during pause. Published shares, accepted scores, and recorded credits have no admin rewrite path.

[Architecture](architecture.md) · [Implementation status](implementation.md) · [Public release checklist](release-checklist.md)
