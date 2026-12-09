# The Card Lounge

**Classic Card Games**: Crazy Eights, President and Hearts against three AI opponents, for the web and Playgama.

- Version: V0.2.2 (in development); changes in [CHANGELOG.md](CHANGELOG.md)
- Target: Playgama Sandbox Release Candidate, 28 December 2026
- Stack: React, TypeScript (strict), Vite, Vitest, DOM card rendering, Playgama Bridge

## Status

Phase 0 (specification) approved on 8 December 2026. **Phase 1 (Crazy Eights)**: owner playtest approved on desktop
on 9 December 2026; the real-device phone playtest is open ([docs/tasks/phase-1-crazy-eights.md](docs/tasks/phase-1-crazy-eights.md)).
**Phase 2 (President)**: version 0.2.0 reviewed by Codex; V0.2.1 added the special-cut trial rules (PR-18),
V0.2.2 made cuts counterable (approved), and V0.2.3 adds suit ranking; it awaits the final owner playtest and Codex review ([docs/tasks/phase-2-president.md](docs/tasks/phase-2-president.md)). Hearts is not started.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/product-spec.md](docs/product-spec.md) | Scope, match formats, progression, Records, cosmetics, save/resume, UX and platform |
| [docs/rules/common.md](docs/rules/common.md) | Seats, card notation, seeded randomness, placement, public information |
| [docs/rules/crazy-eights.md](docs/rules/crazy-eights.md) | Crazy Eights rules, scoring, edge cases, AI information |
| [docs/rules/president.md](docs/rules/president.md) | President rules |
| [docs/rules/hearts.md](docs/rules/hearts.md) | Hearts rules |
| [docs/architecture.md](docs/architecture.md) | Source structure, engine/AI/controller/UI split, save format, i18n, testing, Playgama |
| [docs/development-roadmap.md](docs/development-roadmap.md) | 11-day plan, calendar, gates |
| [docs/decision-log.md](docs/decision-log.md) | Approved and deferred decisions, open questions |
| [docs/tasks/phase-1-crazy-eights.md](docs/tasks/phase-1-crazy-eights.md) | Phase 1 tasks 1A–1D |
| [docs/tasks/phase-2-president.md](docs/tasks/phase-2-president.md) | Phase 2 tasks 2A–2D |
| [AGENTS.md](AGENTS.md) | Instructions for coding agents (also loaded by `CLAUDE.md`) |

## Commands

Developed with Node 22. Run `npm install` first.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local dev server (add `-- --host` to open it from a phone on the same network) |
| `npm test` | Correctness tests and short seeded simulations |
| `npm run sim` | 100,000-round simulations for each finished game (Crazy Eights, President) |
| `npm run build` | Type-check and production build into `dist/` (`npx vite preview` serves it) |
| `npm run package` | Build and pack `release/card-lounge-playgama-<version>.zip` for Playgama (not uploaded) |
