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
- Update the in-memory save after every action and persist according to A-08 and O-1. Resume on the title screen
  when a Crazy Eights match is in progress. Starting a new match asks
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

Claude implemented Tasks 1A–1D on 8 December 2026. Codex independently reviewed Phase 1 through `aaa315e`.
The owner accepted the CONDITIONAL GO for playtesting, and all five review findings were fixed and verified on
9 December 2026. Claude reviewed the fix commit `bd801e6` on 9 December 2026: no findings (the new save checks
match CE-5, CE-10, EC-02, EC-03 and EC-06; Bridge 2.5.1 exposes `platform.isPaused`).

Owner playtest, 9 December 2026: desktop gameplay approved; match length, AI strength and pacing approved (O-2
closed). Character names changed to Oliver, Leo, Noah, Emma, Sophie and Mia in both languages (A-47).

| Task | Implementer | Reviewer | Status | Notes |
| --- | --- | --- | --- | --- |
| 1A | Claude | Codex | Reviewed | Commit `ca1c692`. Every CE-1…CE-14 and EC-01…EC-08 has a named test. |
| 1B | Claude | Codex | Reviewed and verified | The simulator returns the first failure with its seed and round. The cap triggers when a round reaches 1,000 turns. |
| 1C | Claude | Codex | Reviewed and verified | Dialogs keep keyboard focus inside. Platform pause blocks gameplay input and AI steps. The play animation targets the new discard. |
| 1D | Claude | Codex | Reviewed, awaiting owner playtest | Save validation rejects illegal pending draws, missing suit choices and inconsistent final-round scoring. O-1 is approved. |

**Results**
- `npm test`: 80 tests pass, including the short simulation, deterministic save/resume, the review regressions,
  Bridge storage and catalog completeness.
- `npm run sim` (100,000 rounds, fixed seeds): 0 correctness failures, 0 turn-cap hits; max 124 turns in a round,
  mean 25.2; 0 blocked rounds; stock reshuffled in 0.6% of rounds.
- `npx tsc --noEmit` and `npm run build`: passed. The bundled Bridge is still the first script.
- `npm run package`: `release/card-lounge-playgama-0.1.0.zip`, 5 files, 0.65 MB unpacked, 0.19 MB archive.
- Headless Chromium using the production bundle and a stub Bridge: Quick seed 14 verified Tab and Shift+Tab
  containment, keyboard suit selection, human input during pause, and the discard animation. Quick seed 5
  verified an initially paused AI and a single action on resume. Quick seed 1 verified a pending draw across
  reload, Keep, and single AI actions after pause/resume and reload.

**Balance observations (for the owner; not failures)**
- Seat win rates about 25% each; the heuristic AI wins 40.4% of matches against three random players
  (random players about 9.6% each).
- Mean penalty about 10.7 per player per round.
- Estimated match length at Normal speed (simulated turns × AI delay + human time): Quick about 2.0 min, Standard
  3.3 min, Extended 5.2 min. Owner playtest approved duration, AI strength and pacing (O-2 closed).

**Crazy Eights gate**
1. Rule and edge-case tests: passed.
2. 100,000 rounds, zero correctness failures: passed. Balance report above for owner review.
3. Save/resume: automated round-trip test passed. Manual reload in headless Chrome mid-turn, with Play/Keep
   pending, with the suit picker open, at a round summary and at the results screen: all resume with the same table
   and the same AI characters, with no console errors.
4. Full match to the results screen through the UI: Quick (English, 360×640), Standard (Thai, 390×844; no
   untranslated text seen), Extended (English, 1366×768).
5. Owner playtest: **desktop approved** (9 December). **Real-device phone playtest (portrait and landscape):
   open**, awaiting owner confirmation. Phone layouts so far are verified only in headless Chrome emulation.

**Deviations and notes**
- The approved O-1 autosave strategy updates the snapshot in memory after every action. Storage writes occur at
  round end, a new deal, match start or leave, settings changes and platform pause, plus every 15 seconds while
  dirty. Page-hide and page-close writes are best effort.
- Suit picker: the 8 is played only once a suit is chosen, so a reload with the picker open resumes the same turn
  with the 8 still in hand.
- Results: the results screen is a view of the finished match, so a reload there resumes at the final round
  summary; its "See results" button opens the same results. The match is cleared when the player leaves results.
- `@playgama/bridge` is pinned at 2.5.1, the newest release on 8 December 2026 (architecture names 2.4.4 as the
  Game #2 version).
- Character artwork, card faces, backs and the table are placeholders (D-03). No audio, progression, Records or ads in
  Phase 1, as planned.
- Not verified: real phones, Safari and Firefox. Checks were in headless Chrome with touch emulation.

### QA Tool results (Task 1D)

Playgama local QA Tool, 8 December 2026, on the production build served by `vite preview` at
`http://127.0.0.1:5510/` (no upload):
- Log: `PlaygamaBridge v2.5.1 initialized` → one `Get data from storage` → `Get language: en` →
  `game_ready`. Total loading time 1.44 s; initial download 196 KB ("optimal size").
- Changing a setting produced one `Set data to storage`; no other writes while idle.
- QA pause/resume and mute/unmute were received (`Game: paused`, `Audio: disabled`, `Game: playing`,
  `Audio: enabled`); no errors.
- The game played normally inside the QA frame.
- Tooling note: headless Chrome blocked the public QA page from framing `127.0.0.1` (local network access) until
  those checks were disabled for the test browser. A normal desktop Chrome may ask to allow local network access.

### Owner playtest checklist (Task 1D)

Run `npm install`, then `npm run dev` (or `npm run build` then `npx vite preview`) and open the printed URL on a
desktop browser and on a phone on the same network (`npm run dev -- --host`).

1. Title: English/ไทย and Normal/Fast switches work and are remembered after a reload.
2. New match → format screen: Quick (3 rounds), Standard (5), Extended (8); the last format is preselected next time.
3. Table: your hand is readable; legal cards stand out; illegal cards cannot be played.
4. Playing an 8 opens the suit picker with a suggested suit; the chosen suit is shown on the table.
5. Drawing is possible only with no legal play; a playable drawn card offers Play it / Keep; an unplayable draw
   ends the turn.
6. AI turns: speech bubbles and card movement are easy to follow at Normal; Fast feels fast; tapping the table
   speeds up AI turns.
7. Round summary shows cards left, round penalty and totals; the match results show placements and shared ties.
8. Reload or close the tab mid-round, after drawing, and at a summary: Resume returns to the same table with the
   same opponents.
9. New match while one is in progress asks to confirm abandoning it.
10. Menu: how to play, speed, language, save and leave.
11. Phone portrait and landscape, and a desktop window resized narrow, short and square: nothing cut off, no page
    scroll.
12. Thai: every screen is in Thai and nothing overflows.
13. Judge: match length per format, AI strength, pacing, anything confusing or annoying.
