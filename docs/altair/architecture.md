# Altair architecture and Gno feasibility

## Product boundary

Altair consists of the browser app, Gno competition realm, and score verifier. The browser and verifier use the fixed-tick Strait Run simulation in `packages/simulation`. The browser uses the Three.js renderer in `apps/web/src/arcade` with local artwork and sound.

```mermaid
flowchart LR
    Browser[Altair browser] -->|public queries| Realm[Gno realm]
    Browser -->|duel replay| Verifier[Replay verifier]
    Verifier -->|detached duel attestation| Browser
    Weekly[Weekly verifier account] -->|sponsored weekly submission| Realm
    Browser -->|review and sign| Adena[Adena]
    Adena -->|native send or claim| Realm
```

## Verified Gno interfaces

- Target Onyx Test17, chain ID `onyx-1`, public RPC `https://rpc.onyx.testnets.gno.land:443`. The November 17 upgrade ledger pins `v1.8.0-rc.1` at commit `fc79041f4`. Local acceptance needs the matching CLI and standard library tree. [Network documentation](https://docs.gno.land/resources/gnoland-networks/) · [Upgrade ledger](https://github.com/gnolang/gno/blob/master/misc/deployments/onyx.gno.land/UPGRADES.md) · [Pinned release](https://github.com/gnolang/gno/releases/tag/v1.8.0-rc.1)
- Native payments arrive as the `ugnot` send envelope of a direct crossing call. Require `cur.Previous().IsUserCall()` before consulting `unsafe.OriginSend()`, validate the single denomination and exact amount, and keep all Banker instances inside the realm. `BankerTypeRealmSend` can pay from the realm balance and panics on error. Exercise rollback against a local node as well as testing state transitions. [Payment patterns](https://docs.gno.land/resources/effective-gno/) · [Pinned Banker source](https://github.com/gnolang/gno/blob/v1.8.0-rc.1/gnovm/stdlibs/chain/banker/banker.gno)
- Adena documents `doContract` with a `/vm.m_call` message. The RPC exposes `vm/qrender` for public reads and `tx` for committed delivery results. The app should require the configured chain and check committed delivery and resulting realm state. [Adena transactions](https://docs.adena.app/integrations/transactions/sign-and-send-a-transaction) · [Gno RPC](https://docs.gno.land/resources/rpc-endpoints/)
- Development uses `gno test` and a disposable `gnodev` chain. Real deployment uses a namespaced `gnokey maketx addpkg` transaction with an explicitly approved testnet account. Chain gas and caller-funded storage deposits are distinct from Altair purchase and stake principal. [Gno tooling](https://docs.gno.land/builders/getting-started/) · [Storage deposits](https://docs.gno.land/resources/storage-deposit/)

## Realm design

The realm owns league, duel, shop, and accounting records in one transaction boundary. Distinct files isolate those concerns. Weeks use Monday 00:00 UTC and half-open intervals. A prepublished, immutable weekly schedule supplies the ruleset and prize shares. Revenue is bucketed by consensus time, even if a previous week's snapshot has yet to be finalized. Sequential, permissionless finalization moves carry-forward exactly one week at a time. An ordered index makes accepted bests and public ranks available without scanning every pilot during finalization.

Only the configured weekly verifier account can publish a weekly replay result. Its native Gno transaction attests to pilot, ruleset, competition, seed, score, replay digest, and expiry and pays its own gas and storage. The browser uses Adena’s `SignArbitrary` API to authorize the exact replay hash off chain. The verifier reconstructs the canonical sign document, checks that the public key derives the connected pilot’s address, and verifies the signature over the origin, chain, realm, week, and replay digest. Its dedicated funded Gno account submits the verified score. [Adena signing source](https://github.com/onbloc/adena-wallet/blob/main/packages/adena-module/src/wallet/keyring/sign-arbitrary.ts) For duels, the HTTP verifier replays the simulation and signs a detached Ed25519 result. The pilot submits this evidence with their own direct Adena call. The realm binds the signature to the network, package, participant, duel, seed, ruleset, score, digest, and expiry. It checks eligibility and score bounds independently. A trusted verifier can misreport scores or withhold attestations. Valid input streams can be automated. Practice runs use the browser only.

Money-bearing transitions require direct participant wallet calls and exact attached payment. Settlement creates fixed-address credits and claims pay those credits to the originating winner or refund recipient. Pause guards new entries and purchases. Refunds and claims remain available. The fee is rounded down to whole ugnot. Each week's cumulative net revenue is split with the prize side rounded down and the remainder retained. Each occupied rank's award is rounded down, and remaining funds carry forward.

## Phase A gate

Native deposits, rollback, payouts, Adena, and live RPC behavior require runtime verification before enabling testnet payments. The implementation log records the current verification results.
