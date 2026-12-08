# Phase 1: Crazy Eights (Days 2–3)

Goal: a complete, playable, saved and resumable Crazy Eights match in Quick, Standard and Extended, verified by
100,000 simulated rounds and an owner playtest. Version 0.1.0.

**Prerequisite:** Phase 0 approved 8 December 2026. Phase 1 starts 15 December 2026.

Rules: `docs/rules/common.md`, `docs/rules/crazy-eights.md`. Architecture: `docs/architecture.md`.
Each task ends with the handoff in `AGENTS.md` (tests run, Status updated, open questions logged) and a review by
the other agent before the next task starts.

Not in Phase 1: game picker, XP, levels, Coins, cosmetics, Records, final visuals, audio, advertisements.

---

## Task 1A: scaffold, card model, seeded RNG, Crazy Eights rules engine (Day 2, first half)

**Build**
- `package.json` (name `card-lounge`, version `0.1.0`, `"type": "module"`), `tsconfig.json` (strict), `vite.config.ts`,
  `.gitignore`, scripts `dev`, `test`, `sim`, `build`. Dependencies as listed in `docs/architecture.md`
  (`@playgama/bridge` can wait for 1C).
- `src/core/cards.ts`: `Suit`, `Rank`, `Card` (template-literal id such as `'QS'`), `fullDeck()`, helpers.
- `src/core/rng.ts`: uint32-state RNG (mulberry32-style, as in Game #2), `nextInt`, Fisher–Yates `shuffle`,
  `deriveSeed(seed, stream)` for the AI stream.
- `src/games/crazy-eights/types.ts` and `rules.ts`: `newMatch`, `legalActions`, `applyAction` (returning events),
  `playerView`, `matchResult`. Covers deal, starter (EC-01), play/draw/keep/pass, reshuffle, blocked rounds,
  per-round penalties, round progression with starting-seat rotation, the three formats (3/5/8 rounds), and
  placement with the final-round tie-break.
- `suggestSuit(hand)` (EC-08 and A-33), used by both the UI and the AI.
- `src/match/result.ts`: `MatchResult` with per-seat placement and cumulative scores.

**Acceptance**
- Tests for every rule CE-1…CE-14 and edge case EC-01…EC-08, named by id, built from constructed states.
- Determinism: same seed + same actions → identical state and events.
- `applyAction` throws on illegal actions and never mutates its input.
- State survives `JSON.parse(JSON.stringify(state))` unchanged at every step.
- Card conservation helper (52 unique cards across hands, stock, discard) used in tests.
- `npm test` and `npx tsc --noEmit` pass.

**Out of scope:** AI, UI, saves.

---

## Task 1B: Crazy Eights AI and simulator (Day 2, second half)

**Build**
- `ai.ts`: `chooseAction(view, rng)`. Heuristic, one profile. Suggested baseline: shed high-penalty matching cards
  first; keep 8s for when stuck or for going out (8s cost 50 if left in hand); choose the suit with `suggestSuit`;
  play a legal drawn card. Seeded randomness only between equal options.
- `playerView` test: the view contains no other seat's cards and no stock order.
- `sim.ts`: plays rounds and full matches per format with four AI seats, checking invariants after every action
  (architecture → Testing). Produces `{ failures, stats }`.
- `sim.test.ts` in `npm test`: 2,000 rounds, zero failures. `npm run sim`: 100,000 rounds plus the balance report.

**Acceptance**
- 100,000 rounds: zero correctness failures; any failure printed with seed and round.
- Balance report (reported, not asserted): win rate by seat, average turns per round, longest round, reshuffles and
  blocked rounds per 1,000 rounds, average penalty per round for the winner and the others, estimated match length
  per format at Normal speed.
- The AI clearly beats a random-legal-move player (reported).

**Out of scope:** AI tuning beyond the baseline unless the report shows broken behaviour.

---

## Task 1C: React card table and human interaction (Day 3, first half)

**Build**
- `index.html`, `ui/main.tsx`, `ui/App.tsx`. Screens: title → format select (Quick preselected for a new player,
  otherwise the last selected format) → table → round summary → match results.
- `profile/characters.ts`: six placeholder characters (final names and art on Day 9); three distinct ones picked
  from the match seed (A-24–A-26).
- Table: human hand (seat 0) face up; three AI characters with placeholder name and avatar, face-down cards and
  counts; stock with count; discard pile; chosen suit after an 8; round counter; scores; turn indicator.
- Interaction: tap a legal card to play (illegal cards disabled); tap the stock to draw when there is no legal play;
  Play / Keep after drawing a legal card; suit picker with `suggestSuit` preselected; visible "pass" when blocked.
- `match/controller.ts`: applies human actions, runs AI turns with Normal/Fast delay, tap to speed up.
- Deal, play and draw animations with the Web Animations API; reduced motion respected.
- Responsive layout: portrait and landscape, down to 360 × 640, also a near-square window; no page scroll.
  Dev-only 13-card hand toggle to prove the fan works for Days 5 and 7 (not shipped).
- `i18n/en.ts`, `i18n/th.ts`, `t()`, language toggle. All UI text through the catalogs.
- `@playgama/bridge` Vite plugin and a minimal `platform/bridge.ts` (`initBridge`, `game_ready`, pause and audio
  state) adapted from Game #2. Runs standalone and under the Bridge mock platform.
- Placeholder CSS card faces. Final design is Day 9.

**Acceptance**
- A human can play a full Quick match on desktop (mouse) and in a mobile emulator (touch) with no console errors.
- No page scroll and no clipping at 360 × 640, 640 × 360, 900 × 900, 1366 × 768, 1920 × 1080.
- Thai mode shows no English UI strings and no clipped text at those sizes.
- `npm run build` passes.

---

## Task 1D: match completion, formats, save/resume, packaging, human playtest (Day 3, second half)

**Build**
- Round summary (each player's remaining cards and penalty, round and cumulative totals) and match results
  (placements, ties shown as shared) for Quick, Standard and Extended.
- `profile/save.ts`: `SaveData` version 1 (architecture → Save format), including `lastFormat`, `SavedMatch`
  opponents, and the reward and ad-break flags (unused until Days 8 and 11). Validation including card conservation.
- `platform/storage.ts`: Bridge storage when hosted, `localStorage` otherwise (from Game #2).
- Autosave after every action; Resume on the title screen when a Crazy Eights match is in progress; New match asks
  to confirm abandoning it. Leaving to the menu or closing the app keeps the match resumable. (Abandoned counts
  and streaks are recorded once Records exist on Day 8.)
- `scripts/package.mjs` (from Game #2) and `npm run package`.
- Run the Playgama local QA Tool on the packaged build; record findings below.
- Write the owner playtest checklist below.

**Acceptance**
- Automated: for random seeds and random save points, save → load → continue equals playing straight through.
- A corrupted or foreign save is rejected without crashing; a valid profile is kept.
- Manual: reload mid-turn, after a draw (Play / Keep), during the suit picker, at a round summary and at the results
  screen; each resumes correctly with the same AI characters.
- Archive builds; QA Tool run recorded.
- **Crazy Eights gate** (development-roadmap.md) passed, or its open items listed.

---

## Status

| Task | Implementer | Reviewer | Status | Notes |
| --- | --- | --- | --- | --- |
| 1A | | | Not started | |
| 1B | | | Not started | |
| 1C | | | Not started | |
| 1D | | | Not started | |

### QA Tool results (Task 1D)

_Not run yet._

### Owner playtest checklist (Task 1D)

_To be written in Task 1D._
