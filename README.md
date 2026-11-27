# Altair

Altair is a browser air-combat game for Gno.land. Fly the 75-second Strait Run mission in unlimited, unranked practice. The Gno competition realm is designed to record weekly scores, settle native-coin duels, track cosmetic ownership, and account for weekly prizes.

![Strait Run practice gameplay showing the pilot banking and firing through the strait](docs/media/strait-run-gameplay.gif)

## Local development

Use Node.js 24 LTS and pnpm 11.11.0. For the full local economy, install the pinned Gno tools and set `GNOROOT` as described in the Altair guide. From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm dev:economy
```

Open `http://localhost:5190/app`. The command starts a fresh local competition realm with an open league, a stocked shop, and both score verifiers. Add the `dev` network in Adena and pass your public pilot addresses to `pnpm dev:economy` to pre-fund them with local coins.

For wallet-free practice on its own, run `pnpm dev`. Fly with WASD or the arrow keys, fire with Space, and pause with Escape. Practice requires WebGL 2.

- `pnpm build` writes the standalone Altair build to `apps/web/altair/dist/`.
- `pnpm test` runs the workspace tests and Altair replay verifier tests.
- `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` verify the workspace.
- `pnpm test:e2e` runs Altair browser tests. Install Chromium with `pnpm exec playwright install chromium` or use an installed Google Chrome with `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`.

The Altair guide covers Gno setup, Onyx configuration, wallet and verifier integration, and economy rules. The implementation log records open testnet acceptance gates. [Altair guide](docs/altair/README.md) · [Implementation status](docs/altair/implementation.md)

## Repository layout

| Path                   | Purpose                                         |
| ---------------------- | ----------------------------------------------- |
| `apps/web/altair`      | Altair browser app                              |
| `apps/altair-verifier` | Deterministic duel replay and score attestation |
| `realms/altair`        | Gno competition realm and tests                 |
| `packages/simulation`  | Shared fixed-tick Strait Run simulation         |
| `apps/web/src/arcade`  | Flight controls, WebGL renderer, and audio      |

For a local Gno chain, install the pinned Gno tools and run `pnpm dev:realm` in a separate terminal. Run `pnpm test:realm` to exercise the competition realm. [Local Gno setup](docs/altair/README.md#local-realm-and-acceptance)

## License

Licensing terms are currently unspecified. See the owner approvals, asset attribution, and dependency review required before distribution. [Public release checklist](docs/altair/release-checklist.md)
