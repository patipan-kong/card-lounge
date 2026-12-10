# The Card Lounge

**Classic Card Games**: Crazy Eights, President, Hearts and Hearts Deluxe against three AI opponents, for the web and
Playgama. V1.0 is planned with six games; Sum Ten (ผสมสิบ) and Old Maid (อีแก่กินน้ำ) follow once their specifications
are approved.

- Version: V0.3.1 (in development); changes in [CHANGELOG.md](CHANGELOG.md)
- Target: Playgama Sandbox Release Candidate, 28 December 2026
- Stack: React, TypeScript (strict), Vite, Vitest, DOM card rendering, Playgama Bridge

## Status

Phase 0 (specification) approved on 8 December 2026. **Phase 1 (Crazy Eights)**: owner playtest approved on desktop
on 9 December 2026; the real-device phone playtest is open ([docs/tasks/phase-1-crazy-eights.md](docs/tasks/phase-1-crazy-eights.md)).
**Phase 2 (President)**: version 0.2.0 reviewed by Codex; V0.2.1 added the special-cut trial rules (PR-18),
V0.2.2 made cuts counterable and V0.2.3 added suit ranking. The owner approved the V0.2.3 gameplay playtest. V0.2.4 addresses the final review findings; President is frozen ([Phase 2 status](docs/tasks/phase-2-president.md)).
**Phase 3 (Hearts)**: V0.3.0 passed owner gameplay testing ([Phase 3 status](docs/tasks/phase-3-hearts.md)).
**Phase 3B (Hearts Deluxe)**: V0.3.1 passed owner gameplay testing; final review findings fixed and owner decisions closed ([Phase 3B status](docs/tasks/phase-3b-hearts-deluxe.md)).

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
| [docs/development-roadmap.md](docs/development-roadmap.md) | Phases 0–8, gates, backlog |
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
| `npm run dev` | Local dev server (add `-- --host` to open it from a phone on the same network) |
| `npm test` | Correctness tests and short seeded simulations |
| `npm run sim` | 100,000-round simulations for each game (Crazy Eights, President, Hearts, Hearts Deluxe) |
| `npm run build` | Type-check and production build into `dist/` (`npx vite preview` serves it) |
| `npm run package` | Build and pack `release/card-lounge-playgama-<version>.zip` for Playgama (not uploaded) |
