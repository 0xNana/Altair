# Altair implementation status

The task brief is the product specification. This file tracks its acceptance gates.

- [x] Phase A repository inspection, Altair requirements reconciliation, and asset inventory.
- [x] Phase A pinned official network, wallet, and native transfer API research.
- [x] Standalone Altair install and build, browser smoke suite, and local Gno realm startup.
- [x] Local duel smoke test for exact escrow, rejected deposits, and tie refunds during pause.
- [x] Phase A local native deposit, refund, claim, and rollback checks.
- [x] Phase B standalone practice and sponsored public weekly league with two local test signers.
- [x] Phase C local duel escrow, winner and refund settlement, and repeated claim checks.
- [x] Phase D local shop, revenue, weekly snapshot, claims, and carryover acceptance.
- [ ] Phase E verified testnet deployment, public release authorization, and actual demo evidence.

## Phase A evidence

The Gno competition realm uses public score records and native ugnot. [Architecture](architecture.md) · [Public release checklist](release-checklist.md)

## Phase B evidence

The Altair build has its own entry, output directory, routes, and Gno configuration. Wallet-free practice uses the existing fixed-tick flight stage. The realm source implements a per-address cap of three accepted scores, best-score ordering, deadlines, replay digest checks, and public attempts. The weekly verifier account is the sponsored submitter. The browser authorizes ranked replays off chain and the sponsor submits them at its own expense. Browser stories use real view code without fabricated balances or successful transactions.

The verifier, UI, and realm tests passed. Two independent test signers passed the local allowance checks.

## Phase C evidence

Added exact native deposits, participant checks, fixed credits, timeout settlement, and claims. New duel deposits in the browser require the duel verifier to report readiness against the configured realm key. The verifier independently replays inputs and produces detached Ed25519 evidence. The pilot sends that evidence through Adena. Unit tests cover a valid completed replay, bad inputs, and mutation of signed fields. The Gno unit tests cover exact payment checks and duel settlement outcomes. Native rollback passed on the disposable node. The installed wallet compatibility check remains open.

## Phase D evidence

Added fixed-price scheduled liveries, ownership, equip, a rolling 50% revenue allocation, top-ten snapshots, and pull-based prize claims. Realm tests passed for rounding, two occupied ranks, full carry in an empty week, and repeated claims. Local native balances reconciled across the purchase, fee split, snapshot, claims, and carryover checks.

## Phase E evidence

- [x] Documented local setup, public rules, verifier trust, testnet configuration, and the release and attribution requirements.
- [ ] Installed Adena end-to-end acceptance, dependency advisories, and accessibility review.
- [ ] Authorized Onyx deployment, live receipts, demo video, owner license and asset decision, and public release.

## Local environment follow-up

The copy-ready environment now includes the local realm, chain, browser and Node settings. The development RPC path resolves through Vite to `gnodev` on port 26657. At this stage the template left wallet writes off and required an operator-owned key file path for the verifier.

## Gno-native build verification

The root workspace and lockfile contain Altair and its simulation. The browser build, replay verifier, and competition realm are the default targets. The lockfile and fresh browser output contained none of the checked Ethereum wallet, Solidity, or FHE dependency markers.

- The corrected frozen install passed using the local pnpm cache. `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm build` passed. Vite reported its existing large renderer chunk warning.
- All six browser tests passed in installed Chrome with one worker.
- `pnpm test:realm` and `pnpm lint:realm` passed against the pinned Gno source. The weekly tie-break fixture now uses distinct replay digests for the same pilot's two runs.
- `pnpm dev:realm` preloaded the pinned AVL package and served the public competition status through `vm/qrender` over the local `dev` RPC. Live wallet writes and native deposit, refund, and claim acceptance remain open.

## Native economy smoke test

A disposable local Gno node rejected direct wallet calls with `invalid non-origin call` when Altair asserted the transaction origin inside its payment helper. The public mutation entry points now assert the origin directly and use the shared helper for caller and exact-payment checks.

An exercise with two disposable pilots used backdated local genesis setup and signed test scores to reach a tie. The realm balance rose by 53 ugnot after creation and by another 53 ugnot after the invited pilot joined. Underpayment, overpayment, a different denomination, duplicate deposits, and a deposit by an uninvited address were rejected without increasing the realm's ugnot balance. Settlement during an emergency pause recorded two 53 ugnot credits and zero fee. A nonparticipant could not claim, the two claims returned the realm to its initial balance, and repeated settlement and claim calls left the balance unchanged.

Gno tests and lint passed. The frontend tests, typecheck, production build, and all six Chrome tests passed. The full native acceptance gate remains open for failed Banker delivery and retry, timeout and winner settlements, shop payment rollback, and weekly pool accounting.

## Landing page and flight deck

- [x] Reviewed the player-facing landing page, flight deck, and duel page in Chrome at 320px, 390px, and 1440px. Verified that older duel and profile links still preserve their query parameters.
- [x] Passed `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm format:check`, and all seven browser tests with the Chrome channel. The production build reports the existing large renderer chunk warning.

The landing page introduces Strait Run and links to the flight deck at `/app`. Game navigation and wallet actions live under `/app`. The browser suite covers route navigation and wallet-free gameplay. Live wallet transactions were outside this UI verification.

## Shared app sidebar

- [x] Moved game navigation, wallet access, and the overview link into a shared sidebar. On narrow screens, the menu opens on demand and Escape returns focus to its toggle.
- [x] Verified a common content gutter across all six app routes at 320, 390, 768, 1024, and 1440px in Chrome.
- [x] Passed `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm format:check`, and all eight browser tests. The production build reports the existing large renderer chunk warning.

## End-to-end local economy

`pnpm dev:economy` starts a disposable native chain, a stocked livery shop, an open weekly league, the duel verifier, and the sponsored weekly submission service. The local verifier now uses port 4191 because Fetch rejects the previous port. The weekly browser flow uses Adena’s off-chain authorization for the exact replay digest. The sponsor submits the verified score and pays the chain costs.

- [x] Chrome opened all three live pages and completed a livery purchase and equip, duel creation, acceptance, settlement and claim, and a weekly flight through the UI with an isolated test wallet adapter. The duel test submits verifier-attested replays through the native CLI. The node committed each action. Run `pnpm test:economy` to reproduce the test.
- [x] Native transactions rejected a duplicate purchase without taking principal. Two 53 ugnot duel stakes produced a 96 ugnot winner claim and 10 ugnot in fees. The 1,000 ugnot sale and 10 ugnot fee split into 505 ugnot for the pool and 505 ugnot retained. A repeated winner claim paid nothing.
- [x] A separate backdated local fixture verified no-show refunds during pause and closed a 500 ugnot weekly snapshot. First and second place claimed 150 and 90 ugnot. Treasury claimed 500 ugnot and 260 ugnot carried forward. A forced insufficient Banker send preserved the prize claim for a successful retry.
- [x] Two independent test signers received separate weekly allowances. The first pilot’s fourth submission and a forged pilot approval were rejected. Retrying a recorded replay consumed no additional flight.
- [x] Unit tests, typecheck, build, lint, format, Gno tests and lint, and eight Chrome regression tests passed.

The installed Adena extension still needs a two-wallet acceptance pass. The browser integration test uses an isolated test wallet adapter with real signatures and native Gno transactions. Onyx deployment and release remain open.

## Adena player entry

Removed the separate browser wallet-write switch. A configured realm and matching Adena network now enable wallet actions, subject to the existing on-chain and verifier checks. Players can connect directly from the weekly flight panel. The local economy acceptance test begins with a disconnected wallet adapter, connects from that panel, and verifies a confirmed weekly score and native shop and duel transactions.

- [x] Passed `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`, all eight Chrome regression tests, and the local economy test. The build reports the existing renderer chunk-size warning.

## Root environment configuration

Moved the Altair template and ignored local configuration to the repository root. Vite and the verifier load the same `.env.local`. Signing keys stay in their separate files or key stores. The old EVM configuration is retained as an ignored `apps/web/.env.legacy` file.

- [x] Confirmed the browser loads the root Vite settings and excludes server-only variables. Passed `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm format:check`, and all eight Chrome regression tests. The build still reports the existing renderer chunk-size warning.

## Onyx signer configuration

Verified separate deployer and sponsor accounts in gnokey and matched the sponsor to a local signing key. Filled the Onyx RPC, chain, proposed address-based namespace, signer settings, and duel verifier key path in the ignored root configuration. The Onyx-configured browser build passed with the existing renderer chunk-size warning. The Onyx balance query showed no positive test ugnot balance for either signer. Deployment and hosted verification remain pending.

## Fresh Onyx signing accounts

Created a fresh deployer and weekly sponsor in separate local gnokey stores and verified both by offline signing. The root `.env.local` selects those accounts and the new deployer's realm namespace. The previous signing accounts remain available for recovery. The staged package matches the new namespace. Funding the new accounts and publishing the realm remain open.

- [x] Passed `pnpm test`, `pnpm typecheck`, `pnpm build`, and all eight Chrome regression tests with the fresh configuration. The build reports the existing renderer chunk-size warning.

## Onyx realm deployment

Published `gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition` to `onyx-1` on November 27, 2026. The signed dry run used 32,083,061 gas. The package committed at height 1,455,902 and the package metadata later reported `live`. The admin registered the funded weekly sponsor and the duel verifier public key. Without a separate treasury address configured, the deployer was used as the Onyx treasury. The first week and three liveries open November 30, 2026 at 00:00 UTC. Azure is 1,000 ugnot, Ember is 1,500 ugnot, and Frost is 2,000 ugnot.

| Action                                      | Onyx transaction hash                                              |
| ------------------------------------------- | ------------------------------------------------------------------ |
| Deploy realm                                | `71F0C9F350C25AC2E4C88DC1BF04528B877711877A4932DF1FC974550C0815AE` |
| Configure first week, sponsor, and treasury | `51F52CBB59135BB2ED760402DB3A62174FBF07B2A328E66743E64173CD73DD52` |
| Register duel verifier                      | `EED282A7D5E293045756A227D26DF5AD0CB70D044397AA36C59EAB15BB7446A8` |
| List Azure livery                           | `9D6E21B14A102AC8BFACC4D9F09CC68233D05D49CCC2BBAC75D66458119E25A8` |
| List Ember livery                           | `F36AC511C8C1075A4189AF30F5EEDE63D01C8948CE217A79E200A63AF5EE04E8` |
| List Frost livery                           | `C3B2719A0BC9F75B1E92906B151654FEFDBEDE2E60691D1B0A742529DD684F35` |

An isolated verifier process checked the live realm and reported both duel and weekly modes ready using temporary service settings. The public browser origin, verifier HTTPS URL, and production sponsorship limits remain unset. The first live wallet submissions and the public demo are still open.

## Immediate opening on Onyx

`Configure` can open the current week immediately, or schedule a future week. The first season reports its actual opening time and closes at the next Monday reset. `ListCosmetic` accepts a start of `0` for immediate availability once the season is open. Purchases, duel escrow, replay rules, and the three-flight weekly allowance use the existing logic.

Published and initialized `gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition/v2` at height 1,456,404. Onyx reported the opening on November 27, 2026 at 17:58:46 UTC and the first cutoff on November 30 at 00:00 UTC. Verified all three listings were available on-chain and updated both browser and verifier settings to v2. The original package remains on Onyx under its original path.

| Action                  | Onyx transaction hash                                              |
| ----------------------- | ------------------------------------------------------------------ |
| Deploy v2               | `88A5AA4AFEF4EE3D1DCE67BD392F762A7B6CA72C52C756DC02696B2AFA0112D5` |
| Open the current week   | `414B2DB889E78AF34DF8E81ADA5FDF80CA2F85C4D46D21984F64C49256045DA4` |
| Register duel verifier  | `920380D0CDE71F3F48CB4C1782D3889DE9001FABF418D2277678E64D9DA1E643` |
| Offer Azure immediately | `A9C0B64ED1EAD3EC2D25C85993B7C7EDA90AFB5864D732306FDB1E3FEA8041C2` |
| Offer Ember immediately | `7D1177F91A6F600E6FD3A7B22B24CCE71935EE5839AA10C06170D9F8FA433C07` |
| Offer Frost immediately | `B487CDDB89C24B2A47A525DBD6E60C65D734CDB5E13E552732B56E9E49753183` |

- [x] Onyx dry runs passed for a 1,000 ugnot livery purchase, a 53 ugnot duel invite, and a sponsored weekly score. The verifier reported both modes ready against v2. Set initial sponsorship limits of 15,000,000 gas, 15,000 ugnot fee, and 2,000,000 ugnot maximum storage deposit where the root settings were empty. The public frontend and verifier endpoints remain release work.

- [x] Gno tests and lint, unit tests, typecheck, lint, format, production build, and the economy browser test passed. The Chrome regression suite passed with retries enabled. Two tests timed out on their first attempt in that run and passed on retry.
