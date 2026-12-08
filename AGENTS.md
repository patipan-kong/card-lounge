# The Card Lounge: agent instructions

These instructions apply to every coding agent working in this repository (Claude, Codex, others).
`CLAUDE.md` imports this file, so both agents read the same text. Edit this file, not a copy.

## What this project is

A web card-game collection for Playgama: **Crazy Eights, President and Hearts**, one human against three AI
opponents, with shared progression (XP, levels, Coins, cosmetics, Records), save/resume, English and Thai, desktop
and mobile, portrait and landscape.

## Sources of truth, in priority order

1. Explicit owner instructions in the current task.
2. `docs/decision-log.md`: approved decisions. **Deferred** and **Open** items are not decided; do not build on
   them unless the task says so.
3. `docs/rules/*.md`: gameplay rules. The rules engine implements these exactly.
4. `docs/product-spec.md`, `docs/architecture.md`, `docs/development-roadmap.md`.
5. The current task file in `docs/tasks/`.

If two sources disagree, stop and report the contradiction. Do not pick one silently.

## Hard rules

- **Do not invent gameplay rules.** If a rule is missing or ambiguous, report it and add it to the
  "Open questions" section of `docs/decision-log.md`. Do not guess in code.
- **Do not expand scope.** No new games, modes, features, settings, screens or monetisation without owner approval.
- **No new dependencies** beyond those listed in `docs/architecture.md` without owner approval.
- **No Phaser, backend, database, multiplayer, generic card-game framework or plugin architecture.**
- Extract shared code only when a second game needs the same thing. Copy first, then extract.
- Rules engines and AI are pure TypeScript: no React, DOM, timers, `Math.random`, `Date` or storage.
- All randomness goes through the seeded RNG. All game state is plain JSON-serialisable data.
- AI receives only a `PlayerView`, never the full game state (see `docs/architecture.md`).
- Engines never produce display text. All player-facing text goes through the i18n catalogs (English and Thai).
- Do not commit, push, tag or publish unless the owner asks. Never upload to Playgama without explicit approval.

## Working style

- Prefer the simplest solution that meets the spec. Small, incremental changes.
- Reuse existing code in this repo first. Patterns from The Merchant's Journey
  (`../the-merchants-journey`) may be copied and trimmed where `docs/architecture.md` says so.
- TypeScript strict mode. No `any` unless commented with the reason.
- Comments explain *why*, not *what*.
- Keep tests close to the code (`*.test.ts` beside the module).

## Testing

- `npm test`: fast correctness tests, including short seeded simulations. Must pass before handing off.
- `npm run sim`: long simulations (100,000 rounds) at game completion gates.
- Name rule tests after the rule or edge case id they cover, e.g. `EC-04 blocked round`.
- Report **correctness failures** (illegal move, lost card, non-termination, wrong score) separately from
  **balance observations** (win rates, round length). Correctness failures block; balance observations go to the owner.
- A failing simulation must print the seed that reproduces it.

## Implement / review handoff (Claude and Codex alternate)

The implementer, when handing off:
1. Runs `npm test` (and `npm run build` once the app exists) and reports the results honestly.
2. Updates the task's **Status** section in `docs/tasks/` with what was done, what was not, and any deviations.
3. Lists any new questions or proposals in `docs/decision-log.md` under "Open questions".

The reviewer:
1. Checks the change against the rules docs and the task's acceptance criteria, not personal preference.
2. Runs the tests.
3. Reports findings ranked by severity: rule violation / correctness bug / spec gap / simplification / nit.
4. Fixes only what the owner or task asks; otherwise reports.

## Commands (available from Phase 1, Task 1A)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm test` | Correctness tests and short simulations |
| `npm run sim` | 100,000-round simulations |
| `npm run build` | Type-check and production build |
| `npm run package` | Build the Playgama upload archive (from Task 1D) |
