# Altair engineering instructions

Use [the Altair guide](docs/altair/README.md) and [implementation status](docs/altair/implementation.md) for the current Gno.land product. Altair uses public scores, native ugnot, and the Gno competition realm.

- Use the pinned pnpm and Gno toolchains. Verify realm, Banker, RPC, and wallet APIs against official sources.
- Keep player funds in the realm during escrow. Require exact denomination and payment amounts. Preserve refunds and claims during an emergency pause.
- Give every pilot the same weekly allowance. Keep practice and cosmetic ownership outside score and allowance updates.
- Never copy or print credentials, private signer keys, or user data. Use ignored environment files and require explicit authorization for testnet deployment, real-value activity, or public release.
- Run `pnpm test`, `pnpm typecheck`, `pnpm build`, and `pnpm test:e2e` before delivery. Run Gno tests for realm changes. Report unavailable checks honestly.
- Record build and gate results in `internal-docs/implementation.md` when present and in the Altair implementation log. Mark an acceptance gate complete after verification.
- Preserve the Altair gameplay, verifier, and realm tests.
