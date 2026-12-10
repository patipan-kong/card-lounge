# Phase 3: Hearts

Goal: a complete, playable, saved and resumable Hearts match in Quick (4 hands), Standard (8 hands) and Classic (to
100), with passing, verified by a 100,000-hand simulation and an owner playtest. Version 0.3.0.

Rules: `docs/rules/common.md`, `docs/rules/hearts.md` (HE-1–HE-12, EC-17–EC-24). Architecture: `docs/architecture.md`.
Scope: decision A-48 (owner, Phase 3 brief, 9 December 2026).
Not in Phase 3: Crazy Eights or President gameplay changes, Sum Ten, Old Maid, XP, levels, Coins, cosmetics,
Records, advertisements, boosts, final visuals and polish, Playgama upload.

---

## Task 3A: Hearts rules engine

**Build:** `games/hearts/types.ts`, `rules.ts`, `validate.ts`. Deal, the pass cycle (left, right, across, none) with
all passes applied together, the 2♣ lead, follow suit, the first-trick penalty restriction, hearts breaking, trick
winner, scoring (hearts 1, Q♠ 13, Shooting the Moon), formats 4 / 8 / to 100, placement with the final-hand
tie-break.

**Acceptance:** a named test for every rule HE-1…HE-12 and edge case EC-17…EC-24; determinism; JSON-safe states;
card conservation; every state reached in play passes save validation.

## Task 3B: Hearts AI and simulator

**Build:** `ai.ts` (heuristic, `PlayerView` only): passing, trick avoidance, Q♠ management, moon attempts and moon
defence. `sim.ts` with independent checks after every action; `sim.test.ts` in `npm test`; `hearts.sim.test.ts` in
`npm run sim` (100,000 hands).

**Acceptance:** zero correctness failures and zero cap hits; failures print the seed; balance reported, not
asserted; the AI clearly beats random play.

## Task 3C: Hearts table

**Build:** `ui/HeartsTable.tsx` reusing the shared table pieces: manual three-card passing with optional Suggest
Cards and an explicit confirm, legal-play indicators, the current trick with winner feedback, a hearts-broken
indicator, hand summary and results; English and Thai; Normal and Fast speed.

**Acceptance:** no page scroll, clipping or overlap at 360×640, 640×360, 390×844, 900×900, 1366×768 and 1920×1080;
Crazy Eights and President unchanged.

## Task 3D: Hearts match flow and save/resume

**Build:** Hearts matches in the save beside the other games (one per game), validation, resume in every phase,
abandon confirmation, formats validated per game.

**Acceptance:** automated save → load → continue equals straight play at random points in every phase; corrupted
and foreign matches rejected while other data is kept; existing saves load unchanged; manual reloads in the browser.

---

## Status

Implemented by Claude on 9 December 2026. **The owner's human gameplay test of V0.3.0 passed** (Phase 3B brief).
Real-device testing has not been done. Hearts Deluxe (V0.3.1) is tracked in `phase-3b-hearts-deluxe.md`.
The Codex review of 0.3.0 found defects (see "Codex review of 0.3.0" below); they are fixed in 0.3.1. The Codex
re-review of 0.3.1 (`c62fcb6`) found no P0 or P1 and gave CONDITIONAL GO; its three P2 findings are fixed in the
final review pass (10 December 2026, below). **The owner approved Standard Hearts and Hearts Deluxe gameplay and closed
O-3 and O-6 to O-10 (A-50).**

| Task | Implementer | Reviewer | Status | Notes |
| --- | --- | --- | --- | --- |
| 3A | Claude | Codex | Implemented | 28 rules tests named HE-x / EC-x / derived cases. |
| 3B | Claude | Codex | Implemented | 100,004 hands: 0 correctness failures, 0 cap hits. |
| 3C | Claude | Codex | Implemented | Layout checked at six viewports in English and Thai. |
| 3D | Claude | Codex | Implemented | Save round trip in every phase; per-game formats. |

### Implementation

- **Engine** (`games/hearts/rules.ts`): `MatchState` phases `passing → playing → handOver → … → matchOver`. During
  passing the human chooses first, then seats 1–3; no cards move until all four have chosen, then all passes are
  applied together and the 2♣ holder leads. A no-pass hand starts directly with the 2♣ lead. Completed tricks keep
  leader, plays and winner, so the view and the validator can replay the hand.
- **Legal plays:** first lead 2♣; follow suit; a player void on the first trick must play a non-penalty card if they
  hold one; hearts cannot be led until broken unless the leader holds only hearts; Q♠ may be led any time and does
  not break hearts.
- **Scoring:** hearts 1, Q♠ 13; a player taking all 26 scores 0 and everyone else 26, always (EC-21). Classic ends
  after the hand in which anyone reaches 100. Placement: lowest total, then the lower final-hand score, then shared.
- **Information boundary:** `PlayerView` holds the seat's own hand, every played card and who played it, penalty
  cards taken, scores, pass direction, and only the passes the seat sent or received (other passes show no cards).
  A test checks over full matches that no hidden card appears in any view.
- **AI** (`games/hearts/ai.ts`): passes the most dangerous cards (an unguarded Q♠, A♠/K♠ when exposed to the queen,
  high hearts, high cards in short suits); keeps a guarded Q♠; a hand strong enough for the moon passes low
  non-hearts instead. In play it ducks with the highest card that still loses, flushes the queen with low spades,
  dumps Q♠ and high hearts when void, attempts the moon only with a strong hand or when it alone holds most of the
  points, and takes a pointed trick to stop another player who alone holds 10 or more points from shooting.
  Same seed, same choices.
- **Simulator** (`games/hearts/sim.ts`): after every action it independently re-checks the play's legality, the pass
  application, the trick winner, the next leader, hearts-broken, hand scoring including the moon, totals, card
  conservation, save validation and the format's end. A hand cap of 100 hands per match is a reported failure.
- **Table** (`ui/HeartsTable.tsx`): passing panel with the direction, tap to select up to three (a fourth tap
  replaces the oldest), Suggest Cards (fills the AI's choice, which the player can change) and Pass Cards enabled
  only at three. Nothing is preselected. After passing the received cards are highlighted until the first trick ends.
  Playing: unplayable cards are dimmed; tap to select, tap again or press Play to play (two taps, because 13-card
  hands are easy to mis-tap). The trick sits in the centre by seat; the winning card glows with "X takes the trick
  +n", and the completed trick stays on the table for one extra AI delay. A chip shows whether hearts are broken.
  Opponents show score and points taken this hand. Hand summary (moon / clean / Q♠ headline, taken, hand, total)
  and results ("lowest score wins").
- **Shared code:** `Driver.extraDelay` (optional) in `match/session.ts`, used by `ui/useMatch.ts`; Crazy Eights and
  President do not set it, so their timing is unchanged.
- **Save:** `hearts` key beside `crazy-eights` and `president`; formats validated per game (`GAME_FORMATS`); save
  version unchanged, so 0.2.x saves load as they are.
- **i18n:** every Hearts string in English and Thai (game name "Hearts" in both locales since O-6 was closed); How to Play for Hearts.

### Simulation (`npm run sim`, 100,004 AI hands, base seed 20261216)

**Correctness:** 0 failures, 0 cap hits.

| Format | Matches | Hands per match (max) | Avg hand points by seat | Q♠ taken by seat | Moon | Match wins by seat | Est. length (Normal) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Quick | 7,500 | 4.00 (4) | 7.16 / 7.15 / 7.13 / 7.15 | 24.7 / 25.1 / 25.3 / 25.0% | 5.0% | 24.9 / 25.0 / 25.7 / 24.9% | 6.0 min |
| Standard | 3,750 | 8.00 (8) | 7.22 / 7.10 / 7.11 / 7.17 | 25.1 / 24.9 / 24.9 / 25.1% | 5.0% | 24.3 / 25.4 / 24.9 / 25.6% | 12.0 min |
| Classic | 3,787 | 10.56 (16) | 7.18 / 7.15 / 7.10 / 7.16 | 25.0 / 25.2 / 24.8 / 25.0% | 5.0% | 23.8 / 25.6 / 25.5 / 25.3% | 15.9 min |

Average final scores: Quick about 28.6, Standard about 57, Classic about 75.5 per seat.

**AI vs random** (Standard, AI at seats 0 and 2, random at 1 and 3, 10,000 hands): the AI averages 2.86 points per
hand against 10.75 for random players; Q♠ taken 6.4% vs 43.7%; match wins 47.8% / 52.2% for the AI seats against
0.4% / 0.5% for random.

**Duration estimate:** a model of AI delays, trick holds, passing and about 2.5 s per human card at Normal speed
(about 90 s per hand): Quick 6.0, Standard 12.0, Classic 15.9 minutes. At Fast speed roughly 4.3, 8.5 and
11.2 minutes; human thinking time dominates, so the owner playtest is the real measure.

**Balance observations (for the owner, not blocking):** seats are even within noise; the moon comes up in about 5%
of AI-only hands. Quick is estimated at about 6 minutes at Normal speed, longer than a Crazy Eights Quick match.

### Verification

Run in order on 9 December 2026 (headless Chromium through the Chrome DevTools Protocol against `npm run build` + `vite preview`):

1. **`npm test`:** 219 tests passed (18 files). **`tsc --noEmit`:** clean.
2. **`npm run sim`:** Hearts 100,004 hands, Crazy Eights 100,000 rounds, President 100,000 rounds; 0 correctness
   failures and 0 cap hits in each.
3. **Hearts layout**, English and Thai, at 360×640, 640×360, 390×844, 900×900, 1366×768 and 1920×1080, through
   title, format, passing, cards chosen, passes received, a trick, a trick with points and the hand summary: no page
   scroll, clipping or off-screen elements; no console errors.
4. **Full Hearts matches** played to results by a scripted player through the UI: Standard in Thai at 640×360
   (8 hand summaries; passing, no-pass hand, hearts broken, Q♠ and points captions seen; no untranslated words other
   than character names) and Classic in English at 1366×768 (10 hands, ended with a score of 101). No console errors.
5. **Hearts reload:** at the start of passing, on the human's turn mid-trick, at a hand summary and during hand 2's
   passing, the table after reload and Resume is identical.
6. **Save isolation** (automated, `profile/hearts-save.test.ts`): save → load → continue equals straight play at
   random points plus the hand summary and results in all four phases; mid-pass resume; three games saved side by
   side; a corrupted Hearts match is discarded while Crazy Eights, President and the profile are kept; matches under
   the wrong game key and formats of another game are rejected; a pre-Hearts save loads unchanged.
7. **Regression, President:** layout at six viewports; a full Thai Quick match at 360×640; reload mid-pile, at the
   exchange, at a summary and at results (game state identical; only the transient seat bubbles differ, as recorded
   in Phase 2); the V0.2.2 cut checks, the V0.2.3 suit checks and the pause checks: all pass.
8. **Regression, Crazy Eights:** layout at six viewports, a full Quick match, reload/resume, the abandon
   confirmation and Thai at three sizes: pass.
9. **Title screen found and fixed:** the third game tile pushed the language and speed settings off a 640×360
   landscape title screen, and the screen did not scroll. Now three tiles sit in one row on short landscape screens;
   on portrait phones a resumable game shows its match in place of its one-line description; and the title screen
   scrolls inside itself if it still does not fit. Remaining: with all three games resumable, a 360×640 portrait or
   568×320 landscape screen needs a short scroll to reach the settings (also in the in-game menu), and the version
   line can sit just below the fold. Left for Phase 7 (Visual & Polish).
10. **Build and package:** `npm run build` and `npm run package` produce
    `release/card-lounge-playgama-0.3.0.zip` (not uploaded).

Not done: real-device testing on phones; the Playgama QA Tool on this build.

### Codex review of 0.3.0 (`b18f7b7`): NO-GO for gameplay freeze; fixes shipped in 0.3.1

Fixed by Claude on 9 December 2026 without changing Standard Hearts rules or balance. Every finding was checked in
both Hearts games because they share the engine, the validator and the table.

| ID | Finding | Resolution | Hearts | Hearts Deluxe | Regression check |
| --- | --- | --- | --- | --- | --- |
| P1-01 | AI moon-hand pass returned only the spare cards (2 for the review's hand), so passing stalled. | `ai.ts`: a moon hand passes spare cards first, then its lowest hearts, then Q♠/A♠, always three distinct cards from the hand. | Fixed | Not affected: the Deluxe AI's all-hearts pass runs only with three or more spare cards and otherwise uses its danger pass, which always returns three. Verified with the same hand. | `review-fixes.test.ts` P1-01 (both games: Suggest Cards, AI action legal, engine reaches trick play); Chromium Suggest Cards with the hand injected into a save. |
| P1-02 | The save validator accepted illegal trick plays (first-trick heart, heart led before broken, a failure to follow suit hidden by later play). | `validate.ts` rebuilds each seat's post-pass hand and replays the hand in order with the engine's own `legalCards`. | Fixed | Fixed (shared validator) | `review-fixes.test.ts` P1-02: three mutations per game, each found by searching AI-played matches; the unmodified state validates and the mutated one does not. |
| P1-03 | Impossible completed-hand rows such as `[26,0,0,0]` were accepted. | `scoring.ts`: Standard rows are a moon or 26 shared with one seat holding at least 13. Deluxe rows are checked exactly: a valid bonus row, or the hearts amounts can be split from the 13 heart values. | Fixed | Fixed with its own rule (exact Deluxe check) | `review-fixes.test.ts` P1-03: row tables for both games, a saved Quick seed 0 row `[26,0,0,0]`, and a saved Deluxe row `[-294,0,100,0]`. |
| P2-01 | Pass records were not checked for duplicates or ownership (three copies of 3♦ accepted). | `validate.ts`: the twelve passed cards are distinct and each is held or played by the seat it was passed to. Direction and recipient were already checked. | Fixed | Fixed (shared validator) | `review-fixes.test.ts` P2-01: duplicate cards, swapped recipients, both games. |
| P2-02 | Selected hand cards were raised above their neighbours (`z-index: 2`), hiding J♣ at 360×640 (seed 2350989577, 2♣ 5♣ 8♣ selected). | `styles.css`: the rule is removed; selected cards keep their lift and outline in normal overlap order. | Fixed | Fixed (shared hand) | Chromium at 360×640, 640×360 and 1366×768 in both games: J♣'s index corner 100% visible and a real tap selects it. With the old rule put back the same script fails at 360×640 (0%) and 640×360 (30%). |
| P2-03 | Unconfirmed pass selections reset on reload. | Accepted limitation (review): no save-schema change. | Unchanged | Unchanged | — |

Owner decisions O-6, O-7 and O-8 were closed on 10 December 2026 (see below).

### Final review pass: Codex re-review of 0.3.1 (`c62fcb6`), CONDITIONAL GO

Fixed by Claude on 10 December 2026 in both Hearts games, without changing rules, AI or simulation results. The deal
is reproducible from the match seed, so the validator re-deals the current hand (`dealFor` in `rules.ts`, reusing
the engine's `deal`). No save-schema change; every V0.3.0 and V0.3.1 save remains valid.

| ID | Finding | Resolution | Status | Regression check |
| --- | --- | --- | --- | --- |
| P2-01 | False pass ownership: seed 0, `passes[0].cards[0]` K♣ replaced by 5♣ (dealt to and kept by seat 1) was accepted as passed by seat 0. | `validate.ts`: each passed card must have been dealt to the passer, and each seat's post-pass hand must equal its deal less what it passed plus what it received. While passing, each hand must equal its deal. | Fixed, both games | `review-fixes.test.ts` "Final review P2-01": the exact reproduction and a swapped card while passing; both fail on the old validator. `hearts-save.test.ts`: the forged save drops only that slot. |
| P2-02 | Corrupted deal RNG: flipping the low bit of `state.rng` after the first pass was accepted, and the next deal then differed. | `validate.ts`: `rng` must equal the deal stream after this hand's deal, recomputed from the seed (checked only after the hand number is bounded by the history). | Fixed, both games | `review-fixes.test.ts` "Final review P2-02": the exact reproduction (fails on the old validator) and every state of whole matches still validating; full-save slot isolation. |
| P2-03 | Closing Scoring opened from the Deluxe hand summary left focus on the page; Tab reached the table header. | `Overlays.tsx` `Modal`: when a dialog closes over another, focus returns to the button that opened it (or the dialog still open). Single dialogs behave as before. | Fixed | Headless Chrome at 1280×800, 360×640 and 640×360, English and Thai: after closing by keyboard or pointer, focus is on the summary's Scoring button and Tab stays in the summary. The same script against the 0.3.1 build fails (focus on `body`, then the header's Scoring button). |
| Earlier P2-03 | Unconfirmed pass selections and first-tap card selections may reset after reload. | Accepted limitation (owner, A-50). Confirmed actions always persist; the save schema is not extended. | Accepted | — |

Verification: 279 tests, type check and build pass. `npm run sim`: Hearts 100,004 hands, Hearts Deluxe 100,014 hands,
Crazy Eights and President 100,000 rounds each, all 0 correctness failures, reports identical to 0.3.1. Every state of
40 matches per format generated by the V0.3.0 engine (50,077 states) and the V0.3.1 engine (100,332 states, both
games) validates. Browser: full matches in both games, Deluxe reload in four phases identical, no console errors.

### Decisions and open questions

Closed by the owner on 10 December 2026 (decision log → Resolved issues):
- O-6: the game title is "Hearts" in English and Thai.
- O-7: HE-12 tie-break uses the final-hand score after Shooting the Moon; lower ranks higher; then shared.
- O-8: with hearts unbroken, a leader holding only hearts and Q♠ must lead Q♠ (both Hearts games).
- Two-tap play on the Hearts table (select, then tap again or Play) is a UI choice, not a rule; Crazy Eights and
  President are unchanged.

### Owner playtest checklist (Phase 3)

Run `npm run dev` (add `-- --host` for a phone on the same network), or `npm run build` then `npx vite preview`.

1. Title: three game tiles; each offers Resume independently.
2. Hearts → format screen: Quick 4 hands, Standard 8 hands, Classic "until someone reaches 100"; the last Hearts
   format is remembered separately.
3. Hand 1 passes left, 2 right, 3 across, 4 no pass. Nothing is preselected; select three cards (Suggest Cards
   optional, editable) and confirm with Pass Cards. Received cards are highlighted.
4. The 2♣ holder leads. Unplayable cards are dimmed. On the first trick hearts and Q♠ are not playable unless you
   have nothing else.
5. Hearts cannot be led until a heart has been played (the chip changes to "Hearts broken"); Q♠ can be led any
   time and does not break hearts.
6. Each trick shows who takes it and how many points; it pauses briefly before clearing.
7. Hand summary: points taken, hand score and totals; a moon gives the shooter 0 and everyone else 26.
8. Results: lowest total wins.
9. Reload during passing, mid-trick and at a summary: Resume returns the same table.
10. Normal and Fast speed both feel right.
11. Phone portrait and landscape, a narrow, short and square desktop window: 13 cards stay readable and tappable.
12. Thai on every Hearts screen.
13. Crazy Eights and President still play as before.
14. Judge: match length per format, AI strength, passing and trick clarity.
