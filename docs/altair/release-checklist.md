# Altair public release checklist

## Gnome Tavern submission

The submission target is a public Altair build backed by the Gno.land Onyx testnet. The [DoraHacks event page](https://dorahacks.io/hackathon/gnome-tavern/detail) is the submission entry point.

- [x] Read-only Onyx preflight on November 27, 2026 confirmed chain ID `onyx-1`, browser CORS on the public RPC, and the presence of the realm's `gno.land/p/nt/avl/v0` dependency.
- [x] Published under the deployer's address-based Onyx namespace.
- [x] Funded separate deployer and weekly sponsor accounts. The public app and verifier use `competition/v3`, with the current weekly league and 13 purchasable aircraft cosmetics. See the [rollout record](implementation.md#aircraft-shop-and-loadouts-on-onyx).
- [x] Hosted the browser build on Vercel and the HTTPS verifier on Fly. See the [hosting record](implementation.md#public-vercel-and-fly-deployment).
- [ ] Verify Adena connection, one confirmed ranked score, one livery purchase and equip, and a duel with two wallets on the public build. Save the Onyx receipts.
- [ ] Submit the public repository, README, playable URL, Onyx realm link, and short demo video.

## Publication review

Confirm the repository's visibility and redistribution rights before creating a public export. The code license is unspecified.

- [ ] Obtain the repository owner's publication approval and choose a code license after confirming contributor rights for the simulation, renderer, aircraft models, and Altair changes.
- [ ] Record the creator, origin, redistribution terms, and required credit for each reused Strait Run WebP and brand mark. Include the current locally modified artwork in this review.
- [ ] Confirm rights for the bundled Strait Run MP3 and its generated source. The repository documents a synthesized original score and includes `scripts/render-strait-run-score.mjs`. Confirm the creator and any asset dependencies before release.
- [ ] Preserve the Barlow Condensed OFL notice for any build that distributes the bundled font. Record dependency licenses for the actual Altair production build.
- [ ] Confirm cosmetic design and stock asset rights.
- [ ] Review the intended export and any included history for secrets, private RPCs, customer data, ignored internal material, and unreleased demo media. Verify the exact release archive before publication.
- [ ] Obtain separate authorization to deploy and capture real Onyx receipts. Review jurisdiction-specific legal and compliance requirements before any real-value launch.
- [ ] Record owner approval, chosen license, final attribution, public repository URL, deployment URL, and reproducible demo evidence.
