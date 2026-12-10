# Phase 3B: Hearts Deluxe

Goal: Hearts Deluxe as the sixth standalone game (decision A-49): Hearts play with weighted signed scores, bonus
combinations and a negative match threshold, sharing the Hearts engine and table, with its own scoring, AI,
summaries, rules help and save slot. Version 0.3.1.

Rules: `docs/rules/hearts-deluxe.md` (HD-1–HD-10, EC-33–EC-38), on top of `docs/rules/hearts.md`.
Not in Phase 3B: Sum Ten (Codex, `feature/sum-ten`, untouched), Old Maid, Dummy, progression, economy, ads, boosts,
multiplayer, final visual polish, Playgama upload.

## Rule decisions

The brief's proposed interpretations were put to the owner before the scoring was finalised; the owner confirmed all
of them on 9 December 2026 (A-49):

1. J♦ is always +100 to whoever takes it; other players keep their own captured scores (no transfer to them).
2. Ties: the higher final-hand score, then shared placement.
3. J♦ may be played on the first trick (it is not a penalty card); hearts and Q♠ stay restricted.
4. Every other Standard Hearts rule is unchanged, including the pass cycle and O-8.

Derived (not separately asked): all hearts + J♦ without Q♠ is +294 and labelled All Hearts, with J♦ shown as its own
+100 (EC-33).

## Status

Implemented by Claude on 9 December 2026. **The owner approved Hearts Deluxe in human gameplay testing** (A-50). The
Codex review of 0.3.1 gave CONDITIONAL GO with no P0 or P1; its P2 findings are fixed (table in `phase-3-hearts.md` →
"Final review pass"). Real-device testing has not been done.

### Implementation

- **One engine, a small rules table.** `MatchState.game` is `'hearts'` or `'hearts-deluxe'`. Deal, passing, legal
  plays, tricks and turns are the existing Hearts code. `games/hearts/scoring.ts` holds `RULES` per game: formats,
  default format, card values, hand scoring, match end, placement key, possible hand rows (save validation) and the
  simulator cap. Standard Hearts still scores through the same functions as V0.3.0; its states have no `bonus` field
  and its saves load unchanged.
- **Scoring** (HD-3, HD-4): signed card values; a seat with all 13 hearts turns −194 into +194, and its Q♠ into +100;
  J♦ is +100 to its taker; other seats keep their own values. The hand result records the bonus seat and label
  (`allHearts`, `moon`, `grandSlam`).
- **Match end and placement** (HD-5, HD-6): after the whole hand, bonuses included, any total at or below −500
  (Standard, the default) or −1000 (Extended) ends the match. No hand limit. Highest total wins; ties by final hand.
- **AI** (`games/hearts/deluxe-ai.ts`, own view only): passes by weighted risk (unguarded Q♠, exposed A♠/K♠, high
  hearts by value) and never passes J♦ or the diamonds that make it a winner; leads J♦ when it cannot be beaten and
  fishes for it with a winning diamond while Q♠ is gone; as last player it evaluates each card's exact outcome, so it
  accepts a cheap trick to shed a high card and takes a trick holding J♦; dumps Q♠ and high hearts when void, more
  readily on the match leader; goes for all hearts with a strong hand (slightly weaker when far behind) and blocks a
  seat collecting every heart; avoids dumping points that would end the match unless it is leading. The Standard
  Hearts AI is unchanged.
- **Table** (shared `HeartsTable.tsx`): signed scores for seats, tricks (gains in green), bubbles and totals; red value
  badges on scoring cards in the hand (J♦ green); header "Hand n · to −500"; a Scoring button opens the scoring
  reference (also in How to Play); the hand summary lists each seat's hearts, Q♠/J♦ and hand score, ranks totals
  highest first, explains a bonus ("hearts −194 → +194 · Q♠ −100 → +100 · J♦ +100 = +394") and repeats the threshold;
  results say "Highest total score wins".
- **Picker and save:** a fourth tile and a `hearts-deluxe` save slot with formats Standard/Extended, Standard
  preselected for new players. On phones the picker is now a 2 × 2 grid without the tile description and How to play
  link (How to play stays on the format screen and in the menu), so four tiles and the settings fit.
- **i18n:** English and Thai for everything; the game title is "Hearts Deluxe" in both (brief); the bonus names All Hearts, Shoot the Moon and Grand Slam in both (O-9).

### Simulation (`npm run sim`, base seed 20261217)

**Correctness:** Hearts Deluxe 100,014 hands: 0 failures, 0 cap hits. Regressions: Hearts 100,004 hands, Crazy Eights
100,000 rounds, President 100,000 rounds, all 0 failures and 0 cap hits. Standard Hearts' balance report is identical
to V0.3.0's, number for number.

| Hearts Deluxe | Standard (−500) | Extended (−1000) |
| --- | --- | --- |
| Matches / hands | 7,467 / 50,005 | 3,325 / 50,009 |
| Hands per match: average, median, p90, p99, max | 6.70, 7, 9, 12, 18 | 15.04, 15, 19, 23, 28 |
| Average hand score by seat | −44.2 / −45.0 / −44.0 / −44.4 | −43.9 / −44.2 / −45.1 / −44.4 |
| Q♠ taken by seat | 25.1 / 25.3 / 24.8 / 24.8% | 24.9 / 25.1 / 25.3 / 24.7% |
| J♦ taken by seat | 25.1 / 24.8 / 25.0 / 25.1% | 25.5 / 25.0 / 24.6 / 24.9% |
| All Hearts / Shoot the Moon / Grand Slam | 1.0% / 0.8% / 1.3% (3.1% of hands) | 0.9% / 0.8% / 1.4% (3.1%) |
| Match wins by seat | 24.9 / 24.8 / 25.4 / 25.0% | 26.3 / 24.7 / 23.5 / 25.4% |
| Average final score | about −297 | about −667 |
| Estimated length, Normal / Fast | 10.1 / about 7 min | 22.6 / about 16 min |

**AI vs random** (Standard, 10,003 hands): the Deluxe AI averages +5.2 per hand against −91.7 for random players,
takes Q♠ 6% of the time against 44%, J♦ 31% against 19%, and wins 48% / 48% of matches against 1.9% / 2.1%.

**Deluxe AI vs the Standard Hearts AI playing Deluxe** (10,000 hands): −29.0 against −57.4 per hand, J♦ 37.7% against
12.3%, match wins 37.4% / 42.3% against 9.8% / 10.5%: the weighted strategy matters, not just the score calculation.

**Long matches:** bonus hands lift one total by up to +394 and so lengthen a match, but they occur in about 3% of
hands. Only 7 of 7,467 Standard matches ran past twice the median (14 hands); the longest took 18 hands (Extended 28).
No live hand limit was added; the simulator's 400-hand diagnostic cap was never reached.

**Balance observations (for the owner, not blocking):** seats are even. Bonuses come up in about 1 hand in 32 (higher
when a weak player is at the table: random players feed bonuses). Extended is long, about 23 minutes at Normal speed
(O-10).

### Verification

- `npm test`: 270 tests in 20 files pass (includes 26 Deluxe rules/AI/validation tests, the Deluxe save tests and
  16 review-fix regression tests in `review-fixes.test.ts`). `tsc --noEmit` clean. `npm run build` passes.
- `npm run sim`: all four gates pass with 0 correctness failures; the reports are line-for-line identical before and
  after the review fixes (the fixes change no simulated decision).
- `npm run package`: `release/card-lounge-playgama-0.3.1.zip`, 0.21 MB, sha256
  `780d61bf9248adbac1921a6f5a252ddd66a1032ed749ac334c08c8150ca8b7fd`. Not uploaded.
- Headless Chromium against the production build:
  - Hearts Deluxe: layout OK at six viewports (360×640 to 1920×1080) in English and Thai; reload identical at passing,
    mid-trick, hand summary and hand 2; full Thai match at 360×640 and full English Extended match at 1366×768 with no
    console errors and no untranslated words.
  - Hearts: layout at six viewports, reload identical at four points, a full match at 640×360.
  - President layout and reload; Crazy Eights `verify` (layout, full match, reload, Thai). The President reload shows
    only the transient speech bubbles disappearing, as in 0.3.0; hands, scores and pile are identical.
  - Review P2-02 (seed 2350989577, 2♣ 5♣ 8♣ selected) and P1-01 (the review's moon hand, Suggest Cards): see the
    finding-resolution table in `phase-3-hearts.md`. Both pass in both Hearts games.
- Save compatibility: 0.3.0 saves (including a saved Hearts match) load unchanged; a corrupt Hearts or Deluxe slot is
  discarded alone without touching the profile or the other games' matches (`hearts-save.test.ts`).
- Not done: real-device testing.

### Codex review of Standard Hearts 0.3.0

The review's findings (P1-01 to P2-03) are fixed in this version for both Hearts games; the finding-resolution table
is in `phase-3-hearts.md` → "Codex review of 0.3.0". The owner closed O-6 to O-10 on 10 December 2026: Standard −500
(default) and Extended −1000 stay as they are; Extended's length is a playtest observation, not a blocker (O-10).

### Shared files (for the Sum Ten merge)

Sum Ten forks from 0.2.4 and also changes `profile/save.ts`, `ui/App.tsx`, `ui/Overlays.tsx` and both i18n catalogs.
Phase 3B changed in those: `GameId`/`GAME_IDS`, `GAME_FORMATS`, the new `DEFAULT_FORMAT`, `matches`, the validator
map; `isHearts`, `TAGLINE`, `ABANDON_BODY`, the format screen's default and `formatLength`; `HOW_TO`, `GAME_NAME`,
`DeluxeScoring`; new keys after `results.lowestWinsHearts`. Also changed (not touched by Sum Ten): `ui/TableParts.tsx`
(optional `formatScore`), `i18n/i18n.ts` (`signed`), `ui/styles.css` (phone picker grid, Deluxe block). See
`docs/architecture.md` → Hearts and Hearts Deluxe.

### Owner playtest checklist (Phase 3B)

Run `npm run dev` (add `-- --host` for a phone), or `npm run build` then `npx vite preview`.

1. Title: four tiles; Hearts and Hearts Deluxe resume independently. On a phone all four tiles and the settings fit.
2. Hearts Deluxe → format screen: Standard "Until someone reaches −500" (preselected) and Extended "−1000".
3. Scoring cards in your hand show their value (J♦ +100 in green). The Scoring button explains values and bonuses.
4. Passing, the 2♣ lead, following suit and hearts breaking work exactly like Hearts; J♦ may be discarded on the first
   trick, hearts and Q♠ may not.
5. Trick captions and seat totals are signed; a trick with J♦ shows a green gain.
6. Hand summary: hearts, Q♠/J♦, hand and total per player, highest first; a bonus hand explains the reversal.
7. The match ends after the hand in which someone reaches the threshold (not before a bonus is applied); the highest
   total wins.
8. Reload during passing, mid-trick and at a summary: Resume returns the same table and the same scores.
9. Normal and Fast; English and Thai; portrait and landscape.
10. Standard Hearts, President and Crazy Eights still play as before.
11. Judge: AI strength, how clear the scoring is, bonus excitement, Standard and Extended length (O-10).
