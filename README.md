# The Card Lounge

**Classic Card Games**: six games for the web and Playgama: Crazy Eights, President, Hearts and Hearts Deluxe against
three AI opponents, and Sum Ten (ผสมสิบ) and Old Maid (อีแก่กินน้ำ) for three to six players.

- Version: V0.9.3, Interstitial frequency ([report](docs/tasks/v0-9-3-monetization-proposal.md)), on `main` (tag `v0.9.3`), live on Playgama Qualification since 18 December 2026, 09:56 UTC, the qualification observation baseline (V0.9.2 from 07:45 UTC, V0.9.1 since 17 December 2026) ([status and next tasks](docs/tasks/playgama-qualification.md)); changes in [CHANGELOG.md](CHANGELOG.md)
- Target reached: Playgama Sandbox, now called Qualification, one day before 18 December 2026 (A-68, A-94)
- Live: https://playgama.com/game/oc4sdc7nxnn3ux, content check passed on 18 December 2026; first performance review on 21 December 2026 (A-95)
- Stack: React, TypeScript (strict), Vite, Vitest, DOM card rendering, Playgama Bridge

## Status

Phase 0 (specification) approved on 8 December 2026. **Phase 1 (Crazy Eights)**: owner playtest approved on desktop
on 9 December 2026; the real-device phone playtest is open ([docs/tasks/phase-1-crazy-eights.md](docs/tasks/phase-1-crazy-eights.md)).
**Phase 2 (President)**: version 0.2.0 reviewed by Codex; V0.2.1 added the special-cut trial rules (PR-18),
V0.2.2 made cuts counterable and V0.2.3 added suit ranking. The owner approved the V0.2.3 gameplay playtest. V0.2.4 addresses the final review findings; President is frozen ([Phase 2 status](docs/tasks/phase-2-president.md)).
**Phase 3 (Hearts)**: V0.3.0 passed owner gameplay testing ([Phase 3 status](docs/tasks/phase-3-hearts.md)).
**Phase 3B (Hearts Deluxe)**: V0.3.1 passed owner gameplay testing; final review findings fixed and owner decisions closed ([Phase 3B status](docs/tasks/phase-3b-hearts-deluxe.md)).
**Phase 4 (Sum Ten)** and **Phase 5 (Old Maid)**: passed owner gameplay testing and independent review; final fixes
on `feature/old-maid` ([Phase 4](docs/tasks/phase-4-sum-ten.md), [Phase 5](docs/tasks/phase-5-old-maid.md)).
**Phase 5.5 (six-game integration)**: complete. V0.4.0 passed the Codex integration review and the owner smoke test,
is merged into `main` and tagged `v0.4.0`. **Gameplay Freeze** of all six games since 10 December 2026 (A-53); not
yet a Playgama release ([Phase 5.5 status](docs/tasks/phase-5-5-integration.md)).
**V0.5.0 (conversion and engagement)**: finalized on 16 December 2026, independent review GO, merged into `main` and tagged
`v0.5.0` ([report](docs/tasks/v0-5-0-conversion-engagement.md)).

**V0.5.1 (Casual Anime visual redesign)**: finalized on 16 December 2026, independent review GO, owner playtest 11/11, merged into `main`
and tagged `v0.5.1`. Gameplay, Visual Design and Basic SFX are frozen (A-63)
([report](docs/tasks/v0-5-1-casual-anime-redesign.md), [artwork](docs/asset-manifest.md), [sounds](docs/audio-manifest.md)).

**V0.6.0 (Basic Progression & Economy)**: finalized on 16 December 2026, independent re-review GO, owner playtest 8/8, merged into `main`
and tagged `v0.6.0`. Progression & Economy are frozen too (A-65)
([report](docs/tasks/v0-6-0-progression-economy.md)).

**V0.7.0 (Minimum Monetization)**: finalized on 17 December 2026, independent re-review GO, owner playtest GO, merged into `main`
and tagged `v0.7.0`. Monetization is frozen too (A-67)
([report](docs/tasks/v0-7-0-minimum-monetization.md)).

## Documentation

| Document | Contents |
| --- | --- |
| [docs/product-spec.md](docs/product-spec.md) | Scope, match formats, progression, Records, cosmetics, save/resume, UX and platform |
| [docs/rules/common.md](docs/rules/common.md) | Seats, card notation, seeded randomness, placement, public information |
| [docs/rules/crazy-eights.md](docs/rules/crazy-eights.md) | Crazy Eights rules, scoring, edge cases, AI information |
| [docs/rules/president.md](docs/rules/president.md) | President rules |
| [docs/rules/hearts.md](docs/rules/hearts.md) | Hearts rules |
| [docs/rules/hearts-deluxe.md](docs/rules/hearts-deluxe.md) | Hearts Deluxe rules: weighted scores, bonuses, thresholds |
| [docs/architecture.md](docs/architecture.md) | Source structure, engine/AI/controller/UI split, save format, i18n, testing, Playgama |
| [docs/analytics.md](docs/analytics.md) | Custom analytics events and internal metric definitions |
| [docs/development-roadmap.md](docs/development-roadmap.md) | Phases, version plan, gates, backlog |
| [docs/decision-log.md](docs/decision-log.md) | Approved and deferred decisions, open questions |
| [docs/tasks/phase-1-crazy-eights.md](docs/tasks/phase-1-crazy-eights.md) | Phase 1 tasks 1A–1D |
| [docs/tasks/phase-2-president.md](docs/tasks/phase-2-president.md) | Phase 2 tasks 2A–2D |
| [docs/tasks/phase-3-hearts.md](docs/tasks/phase-3-hearts.md) | Phase 3 tasks 3A–3D |
| [docs/tasks/phase-3b-hearts-deluxe.md](docs/tasks/phase-3b-hearts-deluxe.md) | Phase 3B: Hearts Deluxe |
| [AGENTS.md](AGENTS.md) | Instructions for coding agents (also loaded by `CLAUDE.md`) |

## Commands

Developed with Node 22. Run `npm install` first.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local dev server (add `-- --host` to open it from a phone on the same network); `/?ads` adds pretend ads |
| `npm test` | Correctness tests and short seeded simulations |
| `npm run sim` | 100,000-round simulations for each game; Sum Ten and Old Maid at each of 3–6 players |
| `npm run build` | Type-check and production build into `dist/` (`npx vite preview` serves it) |
| `npm run package` | Build and pack `release/card-lounge-playgama-<version>.zip` for Playgama (not uploaded) |
