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

Implemented by Claude on 9 December 2026, after the owner approved the Phase 1 playtest. Codex independently
reviewed `bd801e6..4b75c3f` and fixed the five review findings. **Owner playtesting on real devices is open.**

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
  "ประธานาธิบดี". Listed for owner confirmation (O-3).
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

### Owner playtest checklist (Phase 2)

Run `npm run dev` (add `-- --host` for a phone on the same network), or `npm run build` then `npx vite preview`.

1. Title: two game tiles; each offers Resume when that game has a match in progress, independently of the other.
2. President → format screen: Quick 3, Standard 5, Extended 8 rounds; the last President format is remembered
   separately from Crazy Eights.
3. Round 1: whoever holds the 3♣ leads. Ranks: 3 lowest … A, 2 highest.
4. Leading: tap cards of one rank to build a single, pair, triple or four of a kind, then Play.
5. Following: one tap selects the right number of cards; only higher combinations of the same size are playable;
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
