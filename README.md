# The Card Lounge

**Classic Card Games**: Crazy Eights, President and Hearts against three AI opponents, for the web and Playgama.

- Version: V0.1.0 (in development)
- Target: Playgama Sandbox Release Candidate, 28 December 2026
- Stack: React, TypeScript (strict), Vite, Vitest, DOM card rendering, Playgama Bridge

## Status

Phase 0 (specification) approved on 8 December 2026. Phase 1 (Crazy Eights) starts on 15 December 2026.
No application code exists yet.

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
| [AGENTS.md](AGENTS.md) | Instructions for coding agents (also loaded by `CLAUDE.md`) |

## Commands

Available from Phase 1: `npm run dev`, `npm test`, `npm run sim`, `npm run build`, `npm run package`.
