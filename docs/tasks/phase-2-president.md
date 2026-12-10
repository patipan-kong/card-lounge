# Phase 2: President (Days 4–5)

Goal: a complete, playable, saved and resumable President match in Quick, Standard and Extended, with the card
exchange, verified by 100,000 simulated rounds and an owner playtest, plus a minimal game picker. Version 0.2.0.

Rules: `docs/rules/common.md`, `docs/rules/president.md`. Architecture: `docs/architecture.md`.
Not in Phase 2: Hearts, XP, levels, Coins, cosmetics, Records, final visuals, audio, advertisements, boosts.

---

## Task 2A: President rules engine (Day 4)

**Build:** `games/president/types.ts`, `rules.ts`, `validate.ts`. Deal, rank order, first lead (EC-09), singles,
pairs, triples and four of a kind, following and passing, lock-out, pile clearing (EC-12), finishing order, round
scoring 3/2/1/0, the four-step exchange from round 2, formats 3/5/8 rounds, placement with the final-round
tie-break.

**Acceptance:** a named test for every rule PR-1…PR-17 and edge case EC-09…EC-16; determinism; no mutation;
JSON-safe states; card conservation; every state reached in play passes save validation.

## Task 2B: President AI and simulator (Day 4)

**Build:** `ai.ts` (heuristic, `PlayerView` only), `sim.ts` (invariants after every action, rank order and scoring
recomputed independently), `sim.test.ts` in `npm test`, `president.sim.test.ts` in `npm run sim` (100,000 rounds).

**Acceptance:** zero correctness failures and zero cap hits; failures print seed and round; balance reported, not
asserted; the AI clearly beats random play.

## Task 2C: President table and game picker (Day 5)

**Build:** shared table pieces extracted now that two games need them; President table with multi-card selection,
Play and Pass, automatic pass (EC-14), the exchange (own cards face up, AI-to-AI face down), round summary, results;
minimal game picker; English and Thai.

**Acceptance:** no page scroll, clipping or overlap at 360×640, 640×360, 390×844, 900×900, 1366×768 and 1920×1080;
Crazy Eights unchanged.

## Task 2D: President match flow and save/resume (Day 5)

**Build:** President matches in the save beside Crazy Eights (one per game), validation, resume in every phase,
abandon confirmation per game.

**Acceptance:** automated save → load → continue equals straight play at random points in every phase; corrupted
and foreign matches rejected while other data is kept; existing Crazy Eights saves load unchanged; manual reloads in
the browser.

---

## Status

Implemented by Claude on 9 December 2026, after the owner approved the Phase 1 playtest. V0.2.1 (special-cut trial),
V0.2.2 (counterable cuts, approved by the owner) and V0.2.3 (suit ranking, by owner instruction) follow below the
0.2.0 results. Codex independently reviewed `bd801e6..4b75c3f` and fixed the five review findings. The owner approved
the V0.2.3 gameplay playtest. V0.2.4 addresses the two P2 findings from the final review. **Real-device testing is open.**

| Task | Implementer | Reviewer | Status | Notes |
| --- | --- | --- | --- | --- |
| 2A | Claude | Codex | Reviewed | 22 rule tests named PR-x / EC-x. |
| 2B | Claude | Codex | Reviewed | 100,000 rounds: 0 correctness failures, 0 cap hits. |
| 2C | Claude | Codex | Reviewed and fixed | Compact exchange layout on short landscape screens. English and Thai help explain the EC-12 next leader. |
| 2D | Claude | Codex | Reviewed and fixed | Rejects a fifth transfer, inconsistent exchange hand sizes and a turn assigned to the last player on the pile. A failed match validation preserves the other match and profile. |

**Results**
- `npm test`: 128 tests pass, including the corrupt-save regressions and the EC-12 instructions in both catalogs.
- `npx tsc --noEmit`: passed.
- Both 100,000-round simulations ran sequentially with zero correctness failures or cap hits. President's longest
  round took 81 plays and passes.
- `npm run package`: the production build and five-file `release/card-lounge-playgama-0.2.0.zip` passed.
- Remediation checks used headless Chromium with the production bundle and a stub Playgama Bridge. Each corrupt
  President fixture showed a discard notice while the game picker and Crazy Eights Resume worked. Both valid
  exchange decisions and the completed exchange survived reload. The four transfer rows fit all six acceptance
  viewports in English and Thai, and both How to Play panels showed the EC-12 exception.
- Headless Chrome, production build:
  - Layout at all six viewports, English and Thai: title/picker, table, a pile with two plays, round summary, exchange.
  - Full matches through the UI to the results screen: Quick (English, 360×640), Standard (Thai, 640×360, no
    untranslated text apart from character names), Extended (English, 1920×1080). Automatic pass, pairs, players
    going out, the exchange and the human giving cards all occurred. No console errors.
  - Reloads mid-pile on the human's turn, at a round summary, during the exchange, while the human chooses cards to
    give, and at the results screen: the same game state every time (only transient speech bubbles differ).
  - Crazy Eights regression run (layouts, a full match, reload, abandon confirmation, Thai): passes.

**Balance observations (for the owner; not failures)**
- Seat 1st places and match wins about 25% each; average round points 1.50 per seat.
- From round 2, last round's President finishes 1st again in 53% of rounds; the Underdog finishes 4th again in 40%.
  The exchange gives an advantage without locking positions.
- The AI wins about 50% of matches each (two AI seats) against two random players, who win almost none.
- Estimated match length at Normal speed: Quick about 4.2 min, Standard 7.1 min, Extended 11.4 min. Longer than
  Crazy Eights (13-card hands); worth judging in the playtest.

**President gate** (development-roadmap.md → Game completion gate)
1. Every rule and edge case has a passing test: passed.
2. 100,000 rounds, zero correctness failures: passed. Balance report above for owner review.
3. Save/resume at every phase: automated round-trip test and manual browser reloads passed.
4. A full match in each format to the results screen, in English and Thai: passed (see above).
5. Owner playtest on desktop and a phone, portrait and landscape: **open**.

**Implementation notes and deviations**
- Shared code extracted because both games need it: `ui/TableParts.tsx` (seat, hand, menu, results, card
  movement), the generic `useMatch` hook with a small per-game `Driver`, `HowToPlay` per game. Crazy Eights keeps its
  own table, summary and animations. Engines, AI, simulators and validators stay separate per game.
- Game picker: the title screen shows one tile per game (Resume, New match, How to play), the "minimal game
  selection screen" asked for on Day 5. Hearts gets its tile on Day 6–7.
- PR-14 / EC-15: when equal ranks tie for "highest", the engine gives the higher suit first (`S > H > D > C`).
- The exchange's automatic steps 1 and 3 are applied by the engine immediately; steps 2 and 4 are `give` actions by
  the President and Vice President. The exchange panel stays on the table until the first play of the round.
- Selection: when following, one tap selects the required number of cards of that rank (lowest suits first, with the
  tapped card); when leading, cards of one rank are added one by one. Selection is UI state and resets on reload.
- EC-14 automatic pass after 1.1 s (Normal) or 0.6 s (Fast), shown as "Nothing beats it. Passing…".
- A seat shows a status under its name: out (with place), passed on this pile, or its role from last round.
- Save format: President matches are stored under `matches.president` in the same version-1 save. Additive, so no
  version bump; older saves load unchanged.
- Small cards (seat backs, exchange cards) now compute their height from their own width; previously they inherited
  the full card height. Visible in both games as correctly proportioned mini cards.
- Thai game name "เพรสซิเดนต์" (transliteration, like "เครซีเอตส์"), so it does not read as the role
  "ประธานาธิบดี". Listed for owner confirmation (O-3). Closed 10 December 2026: the owner chose the title
  "President" in English and Thai; the in-game role names stay localised.
- Not verified: real phones, Safari and Firefox.

### Landscape exchange regression

At 640×360, complete the round 2 exchange and pause before the first play to keep the four transfer rows visible.
Run the following check in the browser console in both English and Thai. It checks that all four rows fit between
the top seat and the human controls.

```js
const panel = document.querySelector('.exchange')
const box = panel.getBoundingClientRect()
const topCards = document.querySelector('.seat-2 .backs').getBoundingClientRect()
const controls = document.querySelector('.me').getBoundingClientRect()
console.assert(panel.querySelectorAll('li').length === 4, 'Expected four transfers')
console.assert(box.top >= topCards.bottom && box.bottom <= controls.top, 'Exchange overlaps the table')
console.assert(panel.scrollHeight <= panel.clientHeight, 'Exchange rows do not all fit')
```

### V0.2.1: special cuts (trial)

Owner playtest of 0.2.0 (9 December): Quick about 4 min and Standard about 7 min; Extended not yet played. Core play
works, but without special cuts there were fewer chances to turn a round around. By owner instruction, V0.2.1 adds
the trial rule PR-18 with edge cases EC-25 to EC-28 (`docs/rules/president.md`). The final behaviour is decided after
the playtest (O-4, O-5). Implemented by Claude on 9 December 2026, from baseline `a5abe74`; all five Codex fixes
are kept.

**Implementation**
- Engine:
  - `cutSize` and `isCut` in `rules.ts`. `playsFor` adds every cut, including three of a player's four cards on a
    single.
  - A cut is an ordinary `play` action. Its event carries `cut: true` and is followed at once by `clear`. The cutter
    leads; if the cutter went out, the shared `clearPile` applies the EC-12 rule.
  - Passed players are already skipped in turn order, so they cannot cut before the pile clears.
- AI (`ai.ts`):
  - **Cut threat:** a combination counts as unbeatable only when no opponent could still hold a cut against it.
  - **Going out:** it goes out with a cut, or cuts when the rest of its hand then goes out in one or two leads.
  - **No normal follow:** it cuts with a four or a triple of 9 or lower. It keeps higher triples unless an opponent
    has two cards or fewer, or its own hand is down to five.
  - **Leading:** it leads other groups before triples and fours.
  - **Tuning:** the thresholds were chosen by head-to-head simulation (below). There are still no difficulty levels.
- Table (`PresidentTable.tsx`):
  - Cards that can cut show ✂, and the prompt adds "cut it with three/four of a kind".
  - One tap selects a normal play where that rank can beat the pile, and a separate ✂ Cut button appears beside
    Play. A rank that can only cut selects the cut, and the main button reads ✂ Cut.
  - The cut stays on the cleared pile with "✂ … cut! The pile is cleared." until the next play; the cutter's bubble
    says "Cut!".
  - The automatic pass (EC-14) runs only when there is no play and no cut.
  - How to Play has a new step in English and Thai.
- Simulator: it independently classifies every play as a normal beat or a valid cut, and checks that each cut clears
  the pile and resets passes. It reports cut frequency and how often cut chances were used.
- Save: the format is unchanged. A cut never stays on the pile, so the validator is unchanged and 0.2.0 saves load.
  A saved pile that still holds a cut is rejected (test). Superseded in V0.2.2, where cuts stay on the pile.

**Simulation comparison (AI ×4, 100,000 rounds each run; baseline is `a5abe74` re-run today with the same seeds)**

| Measure | 0.2.0 baseline | 0.2.1 special cuts |
| --- | --- | --- |
| Correctness failures / cap hits | 0 / 0 | 0 / 0 |
| Plays and passes per round (Quick / Standard / Extended) | 60.1 / 59.8 / 59.6 | 53.9 / 53.3 / 53.0 |
| Longest round (cap 500) | 81 | 85 |
| Round 1st place by seat | 24.7–25.3% | 24.4–25.6% |
| Match wins by seat | 24.3–25.4% | 23.7–26.1% |
| Last round's President finishes 1st again | 53.2–53.7% | 43.1–43.4% |
| Last round's Underdog finishes 4th again | 39.6–39.8% | 31.5–31.8% |
| Triple-on-single cuts per round | — | 1.90–2.01 |
| Four-on-pair cuts per round | — | 0.21–0.24 |
| Rounds with at least one cut | — | 90–93% |
| Cut chances taken | — | 23–24% |
| Estimated match length at Normal speed (Quick / Standard / Extended) | 4.2 / 7.1 / 11.4 min | 3.9 / 6.4 / 10.3 min |
| AI (2 seats) vs random (2 seats), Standard: match wins | 49.0%, 51.0% vs 0.0%, 0.0% | 50.0%, 48.1% vs 1.2%, 0.8% |
| AI vs random: round 1st places | 48.8%, 50.0% vs 0.6%, 0.6% | 46.9%, 45.5% vs 3.8%, 3.7% |

**Observations (for the owner; not failures)**
- Rounds are about 10% shorter, and matches about 0.3 min (Quick) to 1.1 min (Extended) shorter.
- **More turnarounds:** last round's President keeps 1st place about 10 points less often, and the Underdog escapes
  4th about 8 points more often. That is the comeback effect the owner asked about.
- Seats stay balanced.
- **Random players** win slightly more rounds than before (3.8% against 0.6%), because a cut lets a weak hand take a
  pile.
- **AI head-to-head**: the final 0.2.1 AI in two seats against a variant in the other two, 20,000 Standard rounds
  per pairing, 0 failures. Figures are round wins per seat, then match wins per seat:
  - against the 0.2.0 AI, which never cuts: 28.6% to 21.4%, and 25.8% to 24.2%;
  - against a variant that leads triples first: 26.8% to 23.2%, and 27.1% to 22.9%;
  - against a variant that cuts only on an Ace or 2: 26.0% to 24.0%, and 25.7% to 24.3%;
  - against a variant that cuts on every chance: level, 24.9% to 25.1% and 25.4% to 24.6%. The final rule keeps high
    triples for later, as the brief asks, at no measurable cost.

**Verification (V0.2.1)**
- `npm test`: 140 tests pass, including six PR-18 / EC-25–EC-28 rule tests, five AI cut tests, and two save tests.
  The save tests cover resuming right after a cut and rejecting a pile that still holds a cut. One Codex exchange
  test now searches seeds for its state instead of depending on one seed's AI play; its assertions are unchanged.
- `npx tsc --noEmit`: passed. `npm run sim`: Crazy Eights and President 100,000 rounds each, 0 correctness failures.
- **Cut fixtures in headless Chrome (production build):** injected saves, tested in English at 360×640, 640×360,
  1366×768 and 1920×1080, and in Thai at 360×640, 640×360 and 900×900. All checks passed:
  - the prompt and the ✂ marks appear;
  - Play and ✂ Cut are offered for a rank that can do both, and a cut-only rank selects the cut;
  - a triple cut and a four-on-pair cut clear the pile, and the cutter leads;
  - a cut with the last cards puts you out and play continues;
  - when a 2 is on top, the automatic pass waits if you hold a triple and runs if you don't;
  - a reload right after a cut gives the same hand and lead;
  - no overflow, clipping or overlap, and no console errors.
- **Regression:**
  - President layouts at all six viewports in English and Thai: OK.
  - Full Quick (English, 360×640) and Standard (Thai, 640×360, no untranslated text) matches to results: no console
    errors.
  - Reloads on your turn mid-pile and while you choose exchange cards: identical.
  - At a summary and at the results screen, only the transient bubbles differ; reloading at results reopens the
    final summary, by design.
  - At one AI-to-AI moment, the AIs kept playing during the 1.4 s reload; your hand was unchanged.
  - Crazy Eights regression: passes.
- Not verified: real phones, Safari, Firefox. Real-device playtesting is **not** passed.

### Owner playtest checklist (V0.2.1 special cuts)

Superseded by the V0.2.2 checklist below: items 4 and 8 describe the old instant clear.

1. Facing a single while you hold three of a kind: ✂ marks on those cards, and the prompt mentions the cut.
2. A rank that can both beat and cut (for example three 9s on a 7) offers Play and ✂ Cut. A rank that can only cut
   (three 5s on a 2) selects the triple, and the button reads ✂ Cut.
3. Four of a kind on a pair cuts; four of a kind on a single offers a cut with three of the four.
4. A cut clears the pile at once: the cut cards stay with "Cut! The pile is cleared", and the cutter leads. If the
   cut was the cutter's last card, the next player clockwise with cards leads.
5. After you pass, you cannot cut until the pile clears.
6. No automatic pass while a cut is possible.
7. The AI cuts sometimes, especially against Aces and 2s and when someone is nearly out, but does not spend every
   triple.
8. Reload just after a cut: same hand, and the same player leads.
9. How to Play shows the cut step in English and Thai.
10. Judge: excitement and comebacks, match length (play Extended too), and whether the cut rules should stay (O-4,
    O-5).

### V0.2.2: counterable special cuts (trial)

By owner instruction, V0.2.2 lets other players answer a special cut instead of the cut clearing the pile at once.
Implemented by Claude on 9 December 2026, from baseline `29276a7` (V0.2.1). All five Codex fixes are kept; scoring,
the card exchange and the 3/5/8-round formats are unchanged.

**Implementation**
- Engine (`rules.ts`):
  - A cut is applied like any play: it stays on the pile as the combination to beat and play moves on with
    `advance` (PR-6 to PR-8). Its event still carries `cut: true`; a clear follows only when PR-8 applies.
  - No other engine change was needed. A triple or four on top only accepts a strictly higher one of the same size,
    `cutSize` is 0 for triples and fours (no cut of a cut), and passed players are already skipped.
  - New `follows(cards, target)` (beat or cut) lets the save validator accept piles that hold a cut.
- AI (`ai.ts`):
  - **Answering cuts:** a triple or four pile is followed like any other, with the cheapest higher one. Aces, 2s and
    broken fours are kept back unless an opponent has two cards or fewer, or its own hand is down to five.
  - **Hand sizes:** `takesPile` counts a play as winning the pile when nobody who may still answer it (in the round,
    not passed) has enough cards. It is used to finish with two groups left.
  - **Cut choices** are unchanged from 0.2.1. Variants that cut only when nobody could answer, or that also cut with
    an unanswerable high triple, lost head-to-head (below).
  - **Bug fix:** with exactly three cards and no triple facing a single, or four cards and no four of a kind facing
    a pair, the 0.2.1 AI returned no play and passed. It now plays normally (test added). This made the 0.2.1 AI
    weaker near the end of a hand and affected the 0.2.1 figures, so a corrected 0.2.1 column is included below.
- Table (`PresidentTable.tsx`):
  - A cut stays on the pile with "✂ … cut!" and a "Now: three of a kind / four of a kind" tag. A higher answer shows
    "… beat the cut!" with the same tag. The caption comes from the pile, so it survives a reload.
  - When you can answer a cut, the prompt reads "Beat the cut with a higher three/four of a kind, or pass" and those
    cards carry ▲. The ✂ marks, Play / ✂ Cut choice and auto-pass rules are unchanged. With no higher triple or
    four, the automatic pass runs (EC-14).
  - The 0.2.1 "The pile is cleared" view is removed. How to Play's cut step is rewritten in English and Thai.
- Simulator: each cut must stay on top of the pile without releasing passed players. Every play on the pile must
  beat or cut the one before. New statistic: cuts countered (answered before the pile clears).
- Save: the format is unchanged. 0.2.0 and 0.2.1 saves are valid 0.2.2 states (their piles never hold a cut) and
  continue under the new rules. A saved pile may now hold a cut; a pile with any other mismatch is still rejected.

**Simulation comparison (AI ×4, 100,000 rounds per run: 30,000 Quick, 30,000 Standard, 40,000 Extended)**

The 0.2.0 and 0.2.1 columns are the earlier runs at `a5abe74` and `29276a7`. The simulation is seeded, so a re-run
gives the same figures. The "0.2.1 rules, fixed AI" column re-runs `29276a7` with only the AI bug fix, for a fair
comparison of the rules.

| Measure | 0.2.0 no cuts | 0.2.1 as shipped | 0.2.1 rules, fixed AI | 0.2.2 counterable |
| --- | --- | --- | --- | --- |
| Correctness failures / cap hits | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Plays and passes per round (Q / S / E) | 60.1 / 59.8 / 59.6 | 53.9 / 53.3 / 53.0 | 52.4 / 51.8 / 51.5 | 56.3 / 55.9 / 55.7 |
| Longest round (cap 500) | 81 | 85 | 79 | 79 |
| Round 1st place by seat | 24.7–25.3% | 24.4–25.6% | 24.7–25.6% | 24.6–25.6% |
| Match wins by seat | 24.3–25.4% | 23.7–26.1% | 24.6–25.9% | 24.3–25.7% |
| Last round's President finishes 1st again | 53.2–53.7% | 43.1–43.4% | 44.2–44.5% | 48.5–49.0% |
| Last round's Underdog finishes 4th again | 39.6–39.8% | 31.5–31.8% | 31.3–31.5% | 33.3–33.9% |
| Triple-on-single cuts per round | — | 1.90–2.01 | 1.92–2.02 | 1.49–1.55 |
| Four-on-pair cuts per round | — | 0.21–0.24 | 0.21–0.24 | 0.20–0.23 |
| Rounds with at least one cut | — | 90–93% | 91–93% | 91–93% |
| Cut chances taken | — | 23–24% | 24–25% | 23% |
| Cuts countered before the pile clears | — | 0 (cuts clear) | 0 (cuts clear) | 33.7–34.5% |
| Estimated match length, Normal speed (Q / S / E) | 4.2 / 7.1 / 11.4 min | 3.9 / 6.4 / 10.3 min | 3.8 / 6.3 / 10.0 min | 4.0 / 6.7 / 10.7 min |
| AI vs random, Standard: match wins (AI, AI / random, random) | 49.0, 51.0 / 0.0, 0.0% | 50.0, 48.1 / 1.2, 0.8% | 50.8, 49.1 / 0.0, 0.1% | 51.7, 48.3 / 0.0, 0.0% |
| AI vs random: round 1st places | 48.8, 50.0 / 0.6, 0.6% | 46.9, 45.5 / 3.8, 3.7% | 50.0, 48.7 / 0.6, 0.8% | 50.7, 47.8 / 0.7, 0.8% |

**Observations (for the owner; not failures)**
- **Comebacks sit between the two earlier versions.** Last round's President keeps 1st place 49% of the time,
  against 53% without cuts and 44% with instant-clear cuts. The Underdog stays 4th 33–34% of the time, against 40%
  and 31%.
- **Length:** rounds have about 7% more actions than with instant-clear cuts, and about 7% fewer than without cuts.
  The estimates are 4.0 / 6.7 / 10.7 minutes.
- **Cuts:** cuts still happen in over 90% of rounds, but triple cuts are about a quarter rarer (1.5 against 2.0 per
  round), because the pile no longer clears and fewer singles reach a player holding a triple. About one cut in
  three is answered by a higher triple or four.
- **Seats** stay balanced.
- **Random players** win almost nothing in every version once the AI bug is fixed. The 0.2.1 rise in random wins
  (3.8%) came mostly from the AI bug, not the rules.
- **AI head-to-head under 0.2.2 rules** (final AI in two seats against a variant in the other two, both seatings,
  20,000 Standard rounds per seating, 0 failures). Figures are match wins per seat, final AI first:
  - against the shipped 0.2.1 AI, with the bug: 35.3% to 14.7%;
  - against the 0.2.0 AI, which never cuts: 31.5% to 18.5%;
  - against a variant that leads triples freely: 26.4% to 23.6%;
  - against a variant that cuts with a low triple only when urgent: 26.1% to 23.9%;
  - against a variant that cuts only when urgent and ignores the cut threat: 26.3% to 23.7%;
  - against a variant that cuts on every chance: 25.3% to 24.7%;
  - against a variant that always answers a cut when it can: 25.7% to 24.3%;
  - against a variant that ignores the cut threat to its own singles and pairs: 24.7% to 25.3%. This is within about
    two standard errors. The cut-threat check is kept because it follows the rules the players can see.
  - Variants tried and rejected earlier in the work: requiring a cut to be unanswerable before using it to finish,
    and also cutting with an unanswerable high triple. Both lost to the final AI.

**Verification (V0.2.2)**
- `npm test`: 147 tests pass. They include:
  - nine PR-18 rule tests (EC-25–EC-30): a triple cut answered by higher triples with the last player leading (the
    brief's example); a four cut answered by a higher four; equal or lower answers rejected; pass lock-out after a
    cut; finishing with a cut; next-leader selection; and `follows`;
  - three new AI tests (answering a cut, hand-size lead, and the bug fix);
  - three save tests: resuming right after a cut and right after an answer plays on identically, and a saved pile
    holding a cut is accepted while a pair on a single is not.
- `npx tsc --noEmit`: passed. `npm run sim`: Crazy Eights and President 100,000 rounds each, 0 correctness failures,
  0 cap hits.
- **Cut fixtures in headless Chrome (production build):** injected saves, in English at 360×640, 640×360, 1366×768
  and 1920×1080 and in Thai at 360×640, 640×360 and 900×900. All 26 checks pass at each size:
  - an opponent's cut stays on the pile with its caption and "Now: three of a kind";
  - the answer prompt appears, and only the higher triple carries ▲ (a lower triple is not playable);
  - Play answers the cut and shows "You beat the cut!";
  - a four cut is answered by a higher four;
  - with only a lower triple, the automatic pass runs;
  - Play / ✂ Cut is offered for a rank that can do both;
  - your own cut stays on the pile and does not give you the lead;
  - with a 2 on the pile, no automatic pass while you can cut;
  - a final cut puts you out while play continues;
  - reloads after a cut and after an answer keep the same hand;
  - layouts are clean and there are no console errors.
- **Platform pause** (page hidden, 360×640): a pending automatic pass waits while a cut is on the pile, and passes
  after resuming. After your cut, no AI moves while paused, and play continues on resume.
- **Regression:**
  - President layouts at all six viewports: OK.
  - Full Quick (English, 360×640) and Standard (Thai, 640×360, no untranslated text) matches to results: no console
    errors.
  - Reload on your turn mid-pile, at a summary, at the exchange and at results: same table. Only the transient
    bubbles differ, and reloading at results reopens the final summary, by design.
  - Crazy Eights regression (layouts, full match, reload, Thai): passes.
- `npm run package`: `release/card-lounge-playgama-0.2.2.zip`, 5 files, 0.20 MB. Not uploaded.
- Not verified: real phones, Safari, Firefox. Real-device playtesting is **not** passed.

### Owner playtest checklist (V0.2.2 counterable cuts)

1. An opponent cuts your single with three of a kind: the cut stays on the pile with "✂ … cut!" and "Now: three of a
   kind".
2. Holding a higher triple, the prompt says "Beat the cut…" and those cards show ▲. Holding only a lower triple, the
   game passes for you.
3. Answering with a higher triple shows "You beat the cut!". Others may answer again with a still higher triple.
4. Four of a kind on a pair works the same way, with higher fours only.
5. Your own cut does not give you the lead at once: the others may answer it. If nobody does, you lead the next pile.
6. After you pass, you cannot cut or answer until the pile clears.
7. A cut with your last cards puts you out; the others may still answer it.
8. Reload just after a cut or an answer: same hand, same pile.
9. How to Play describes counterable cuts in English and Thai.
10. Judge: is it more exciting than 0.2.1's instant clear? Does the AI answer and cut believably? Check match length,
    playing Extended too. Decide whether the cut rules stay (O-4, O-5).

### V0.2.3: suit ranking

By owner instruction, cards of the same rank now compare by suit: clubs < diamonds < hearts < spades. Implemented by
Claude on 9 December 2026, from baseline `5ab6ffe` (V0.2.2). The owner approved the V0.2.2 counterable cuts and their
details, so O-4 and O-5 are closed (A-10). Cut rules, scoring, the exchange steps and the 3/5/8-round formats are
unchanged; Crazy Eights is untouched.

**Implementation**
- Engine (`rules.ts`): one comparator. `cardStrength` is rank × 4 + suit (3♣ = 0 … 2♠ = 51), and `comboStrength` is
  the strength of a combination's highest card. `beats` compares `comboStrength` for the same size, so rank always
  comes first and the highest suit decides within a rank. `byRank` (hand sorting, canonical action cards) and
  `highestCards` (exchange steps 1 and 3) use `cardStrength`. `playsFor` now lists every same-size subset that
  beats, so 9♠ on 9♥ is legal and 9♣ is not. Save validation and the automatic pass use the same functions, so they
  follow without change.
- Cuts: unchanged. Two triples or two fours can never share a rank, so suits never decide an answer to a cut.
- AI (`ai.ts`): tracks unseen cards individually, not just counts per rank, so a play counts as unbeatable only if no
  higher suit of its rank (in enough copies) is unseen. It follows with the cheapest set that beats, using a
  same-rank higher suit where needed; costs add a quarter point per suit step. Exchange returns are ordered by card
  strength. No difficulty settings or new strategy.
- Table (`PresidentTable.tsx`): when following, a tap picks the lowest legal set that uses the tapped card. A card
  that cannot beat on its own (9♣ on 9♥) selects the cut if its rank can cut. How to Play steps 1, 3 and 6 explain
  suit order, same-rank combinations and the highest cards, in English and Thai.
- Simulator: its independent checker compares rank, then highest suit, and reports same-rank beats on suit.
- Save: the format is unchanged. Every 0.2.0–0.2.2 pile holds strictly higher ranks, which are also stronger under
  PR-2, and the exchange already broke rank ties by suit, so older saves load and continue. No limitations found.

**Simulation comparison (AI ×4, 100,000 rounds: 30,000 Quick, 30,000 Standard, 40,000 Extended; same seeds)**

| Measure | 0.2.2 | 0.2.3 suit ranking |
| --- | --- | --- |
| Correctness failures / cap hits | 0 / 0 | 0 / 0 |
| Plays and passes per round (Q / S / E) | 56.3 / 55.9 / 55.7 | 54.0 / 53.6 / 53.5 |
| Plays per pile (Q / S / E) | 3.49 / 3.44 / 3.41 | 3.90 / 3.84 / 3.80 |
| Longest round (cap 500) | 79 | 77 |
| Round 1st place by seat | 24.6–25.6% | 24.6–25.4% |
| Match wins by seat | 24.3–25.7% | 24.1–26.4% |
| Last round's President finishes 1st again | 48.5–49.0% | 47.9–48.7% |
| Last round's Underdog finishes 4th again | 33.3–33.9% | 32.3–32.8% |
| Triple-on-single / four-on-pair cuts per round | 1.49–1.55 / 0.20–0.23 | 1.45–1.50 / 0.20–0.22 |
| Rounds with at least one cut | 91–93% | 90–92% |
| Cut chances taken | 23% | 20–21% |
| Cuts countered before the pile clears | 33.7–34.5% | 34.6–35.6% |
| Same-rank beats on suit | — | 4.0–4.2 per round (12% of plays) |
| Estimated match length, Normal speed (Q / S / E) | 4.0 / 6.7 / 10.7 min | 3.9 / 6.5 / 10.4 min |
| AI vs random, Standard: match wins (AI, AI / random, random) | 51.7, 48.3 / 0.0, 0.0% | 49.9, 50.1 / 0.0, 0.0% |
| AI vs random: round 1st places | 50.7, 47.8 / 0.7, 0.8% | 49.3, 49.3 / 0.6, 0.8% |

**Observations (for the owner; not failures)**
- **Length:** rounds are about 4% shorter. Suits make more plays possible, so piles run longer (3.8–3.9 plays against
  3.4–3.5) but there are fewer piles and passes. Estimates: 3.9 / 6.5 / 10.4 minutes.
- **Suits matter often:** about one play in eight beats the same rank on suit alone.
- **Cuts:** slightly fewer cut chances are taken (20–21% against 23%), because a same-rank higher suit is now often a
  cheaper normal answer. Cuts still occur in over 90% of rounds, and about 35% are countered.
- **Comebacks:** nearly unchanged (President keeps 1st 48–49%, Underdog stays 4th 32–33%).
- **Seats** stay balanced. The highest figure, 26.4% Extended match wins for seat 2, is about two standard errors from
  25% over 5,000 matches; round 1st places in the same run are 24.8–25.4%.
- **AI strength** against random players is unchanged: random players win no matches in either version.

**Verification (V0.2.3)**
- `npm test`: 160 tests pass (13 new). They include:
  - suit rules: every same-rank single against every suit; rank before suit (A♠ v 2♣, K♠K♥ v 2♣2♦, 3♣ lowest, 2♠
    highest); same-rank pairs (2♠2♣ beats 2♥2♦); legal plays on a same-rank single and pair; automatic pass only
    without a higher suit; cuts and answers with the new comparator; sorting; the highest exchange cards by suit,
    directly and through a dealt exchange;
  - three AI tests: same-rank singles, same-rank pairs, and a higher unseen suit as a threat;
  - two save tests: a pre-0.2.3 pile resumes with same-rank higher suits now legal, and a saved same-rank pair beat
    is accepted while the reverse is rejected.
- `npx tsc --noEmit`: passed. `npm run sim`: President and Crazy Eights 100,000 rounds each, 0 correctness failures,
  0 cap hits. Crazy Eights figures are identical to 0.2.2.
- **Suit fixtures in headless Chrome (production build):** injected saves, in English at 360×640, 640×360, 1366×768
  and 1920×1080 and in Thai at 360×640, 640×360 and 900×900. All 18 checks pass at each size:
  - the hand is sorted by rank, then suit;
  - on 9♥, 9♠ is playable and 9♣ is not; playing 9♠ works and survives a reload;
  - tapping 2♣ on 2♥2♦ selects 2♣2♠ and plays it;
  - with K♣ K♦ on K♠ the automatic pass runs; with K♠ on K♥ it does not;
  - with three 9s on 9♥, 9♠ offers Play and ✂ Cut, and 9♣ selects the cut;
  - How to Play explains suit order and same-rank pairs; layouts are clean; no console errors.
- **Regression:** the 26 V0.2.2 cut checks pass (English 360×640, Thai 640×360); platform pause checks 5/5; President
  layouts at six viewports; full Quick (English) and Standard (Thai, no untranslated text) matches; reloads differ
  only in transient bubbles; Crazy Eights layouts, full match, reload and Thai pass.
- `npm run package`: `release/card-lounge-playgama-0.2.3.zip`, 5 files, 0.20 MB. Not uploaded.
- Not verified: real phones, Safari, Firefox. Real-device playtesting is **not** passed.

### Owner playtest checklist (V0.2.3 suit ranking)

1. Your hand is sorted by rank, then ♣ ♦ ♥ ♠.
2. On a single, a card of the same rank and a higher suit is playable (9♠ on 9♥); lower suits are not (9♣).
3. On a pair, the same-rank pair with the highest suit wins (2♠2♣ beats 2♥2♦); rank still comes first (K♠K♥ does not
   beat 2♣2♦).
4. Holding only lower suits of the top card's rank and nothing higher, the game passes for you.
5. Cuts and answers work as in V0.2.2.
6. In the exchange, the Underdog's two highest cards and the Citizen's highest card follow suit order (2♠ first).
7. How to Play explains suits in English and Thai.
8. Judge: are suits clear at a glance on a phone? Match length and AI behaviour.

### V0.2.4: final review fixes

- Following a pair suggests a legal partner on the first tap. Tapping another compatible card keeps the last
  chosen card when they make a legal pair. Tapping a selected card removes just that card. This lets the player
  choose any legal pair and keep the other suits.
- The simulator independently checks eligibility before accepting a pile clear. It checks that a clear resets
  pass locks and returns the lead to the last player to play if they still have cards. If they went out, it checks
  that the next active seat clockwise leads.
- The owner approved V0.2.3 gameplay. Real-device testing stays open.
- Sequential verification passed: 166 tests, TypeScript, President and Crazy Eights 100,000-round simulations
  with zero correctness failures or cap hits, then Chromium checks and production packaging.
- In Quick seed 8, round 1, the browser suggested Q♣ Q♦ over 7♦ 7♥ on the first tap. A second tap selected
  Q♦ Q♠. Mouse input at 1366×768 and emulated touch at 360×640 both played that pair, kept Q♣ and resumed the
  resulting state after reload. Cut, counter, auto-pass, pause, exchange and malformed-save checks also passed.
- The release archive is `release/card-lounge-playgama-0.2.4.zip`.

### Owner playtest checklist (Phase 2)

Run `npm run dev` (add `-- --host` for a phone on the same network), or `npm run build` then `npx vite preview`.

1. Title: two game tiles; each offers Resume when that game has a match in progress, independently of the other.
2. President → format screen: Quick 3, Standard 5, Extended 8 rounds; the last President format is remembered
   separately from Crazy Eights.
3. Round 1: whoever holds the 3♣ leads. Ranks: 3 lowest … A, 2 highest; same rank: ♣ < ♦ < ♥ < ♠ (V0.2.3).
4. Leading: tap cards of one rank to build a single, pair, triple or four of a kind, then Play.
5. Following: one tap selects the right number of cards; only stronger combinations of the same size are playable;
   Pass is always offered; with nothing playable the game passes for you after a moment.
6. After you pass you sit out until the pile clears; when everyone else passes, the last player leads.
7. Players who go out show "Out: 1st/2nd/3rd"; the round ends when three are out. Points 3/2/1/0.
8. Round 2+: the exchange panel shows your own exchange cards face up and AI-to-AI exchanges face down; as
   President choose 2 cards, as Vice President 1 (you may give back cards you just received); the Underdog leads.
9. Reload mid-pile, during the exchange and at a summary: Resume returns the same table.
10. Results: highest total wins; no shared places.
11. Phone portrait and landscape, a narrow, short and square desktop window: 13–15 cards stay readable and
    tappable; nothing is cut off.
12. Thai on every screen.
13. Crazy Eights still plays as before.
14. Judge: match length per format, AI strength, how clear following and the exchange feel.
