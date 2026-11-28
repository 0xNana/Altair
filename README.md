# Altair

Altair is a browser air-combat game on Gno.land. Fly the 75-second Strait Run mission, compete on a public weekly leaderboard, challenge another pilot to a duel, or customize your aircraft. Practice is free, unlimited, and available without a wallet.

[Play Altair](https://altair-strait-run.vercel.app/app) · [Inspect the competition realm on Gno.land Onyx](https://onyx.testnets.gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition/v3:status)

![Strait Run practice gameplay showing the pilot banking and firing through the strait](docs/media/strait-run-gameplay.gif)

## How to play

| Mode                                                             | How it works                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Practice](https://altair-strait-run.vercel.app/app/practice)    | Launch Strait Run in a browser with WebGL 2. Steer with WASD or the arrow keys, fire with Space, and pause with Escape. Practice does not use a ranked flight.                                                                                                 |
| [Weekly League](https://altair-strait-run.vercel.app/app/weekly) | Connect Adena, launch a ranked flight, and sign the finished replay when prompted. Altair sponsors the submission fees. Each address gets three valid flights per week, and its best accepted score sets its standing. The week resets Monday at 00:00 UTC.    |
| [Duels](https://altair-strait-run.vercel.app/app/duel)           | Challenge a pilot by their Gno address, choose a stake, and share the duel link. Once the invited pilot matches the stake, both pilots can fly. The realm holds the stakes and handles settlement, refunds, and claims. Duel flights use a separate allowance. |
| [Aircraft Shop](https://altair-strait-run.vercel.app/app/shop)   | Rotate the aircraft and preview paint, wings, engines, and tails. Select paid parts and review the GNOT total in the Build cart. One Adena approval buys and equips the selected parts. Stock parts are included. All parts change appearance only.            |

Use the Adena browser extension for ranked flights, duels, purchases, and claims. Select or add the **Onyx** network with chain ID `onyx-1` and RPC `https://rpc.onyx.testnets.gno.land:443`. Duels, purchases, and claims use Onyx test GNOT. Adena displays network costs at approval. [Gno network settings](https://docs.gno.land/resources/gnoland-networks/) · [Testnet faucet](https://faucet.gno.land/)

## Gno.land deployment

The deployed package is `gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition/v3`. Onyx committed its publication at block **1,457,642**. [Realm status](https://onyx.testnets.gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition/v3:status) · [Publication receipt](https://rpc.onyx.testnets.gno.land/tx?hash=0xC5550DC79A749FF4B952A02A305B4238DC72E023D66D7C8D0A3573147E81783C)

The [Gno competition realm](realms/altair/) enforces weekly flight limits, records accepted scores and standings, holds native `ugnot` in duel escrow, settles and pays claims, and records cosmetic ownership and equipment. It allocates half of realized weekly revenue from cosmetic sales and duel fees to the weekly prize pool. One GNOT equals 1,000,000 ugnot.

Flight simulation runs in the browser. A separate verifier replays recorded inputs with the same deterministic simulation before submitting a sponsored weekly score or signing a duel result. The realm accepts weekly submissions from its configured sponsor and validates signed duel attestations. Score integrity depends on the configured verifier. The realm controls escrow and fixes payout recipients. [Architecture and trust model](docs/altair/architecture.md)

Read the live realm from a terminal without a wallet or a transaction. [Gnokey query reference](https://docs.gno.land/users/interact-with-gnokey/#vmqrender)

```bash
gnokey query vm/qrender \
  -remote https://rpc.onyx.testnets.gno.land:443 \
  -data "gno.land/r/g1x04egarktyuyllspydk53kfpeamwgksfkqv5ms/competition/v3:status"
```

## Run locally

From the repository root, use **Node.js 24 LTS** and **pnpm 11.11.0**.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open [local practice](http://localhost:5190/app/practice). If port 5190 is occupied, pass a free port with `pnpm dev --port 5191`. For custom RPC and verifier settings, copy [the environment template](.env.example) to the ignored root `.env.local`.

To run the full economy locally, install **Gno v1.8.0-rc.1**, put its tools on `PATH`, and set `GNOROOT` to the matching source checkout. [Pinned Gno release](https://github.com/gnolang/gno/releases/tag/v1.8.0-rc.1) · [Gno setup](docs/altair/README.md#local-realm-and-acceptance)

```bash
pnpm dev:economy
```

Open [the local flight deck](http://localhost:5190/app). The command starts a fresh Gno node, competition realm, stocked shop, and both verifier modes. In Adena, add chain ID `dev` and RPC `http://127.0.0.1:26657`. Pass public pilot addresses as arguments to `pnpm dev:economy` to fund those wallets with disposable local coins. [Local economy setup](docs/altair/README.md#full-local-economy)

## Build and test

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm lint
pnpm format:check
pnpm exec playwright install chromium
pnpm test:e2e
```

The production build is written to `apps/web/altair/dist/`. To use an installed Google Chrome, run `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`. With the pinned Gno tools available, run `pnpm test:realm` for realm tests and `pnpm test:economy` for browser and transaction tests on a disposable chain.

## Repository layout

| Path                                           | Purpose                                                        |
| ---------------------------------------------- | -------------------------------------------------------------- |
| [`apps/web/altair`](apps/web/altair)           | Browser app, wallet integration, and hangar                    |
| [`apps/web/src/arcade`](apps/web/src/arcade)   | WebGL rendering, flight controls, and audio                    |
| [`packages/simulation`](packages/simulation)   | Shared deterministic Strait Run simulation                     |
| [`apps/altair-verifier`](apps/altair-verifier) | Replay verification, weekly sponsorship, and duel attestations |
| [`realms/altair`](realms/altair)               | Gno competition realm and realm tests                          |
| [`docs/altair`](docs/altair)                   | Setup, architecture, and implementation status                 |

[Operator guide](docs/altair/README.md) · [Implementation log](docs/altair/implementation.md)

## License

The repository currently has no stated project license. [Release checklist and asset attribution](docs/altair/release-checklist.md)
