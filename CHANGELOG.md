# Changelog

Versions follow decision A-46. Nothing here has been uploaded to Playgama.

## 0.3.0 (9 December 2026): Hearts

- **Scope (owner, A-48):** V1.0 grows to five games: Crazy Eights, President, Hearts, Sum Ten (ผสมสิบ) and Old Maid
  (อีแก่กินน้ำ). Phases 0–8 replace the 11-day plan. Sum Ten and Old Maid need approved specifications first.
  Dummy stays a future candidate and Leabtui is removed. President is frozen.
- **Hearts** (HE-1–HE-12, EC-17–EC-24): pass cycle left, right, across, none, with all passes applied together;
  2♣ leads; follow suit; no hearts or Q♠ on the first trick unless unavoidable; hearts break when played;
  hearts 1 point, Q♠ 13; Shooting the Moon adds 26 to every other player; lowest total wins. Quick 4 hands,
  Standard 8, Classic to 100.
- **AI:** passes dangerous cards, ducks tricks, manages Q♠, attempts the moon with strong hands and defends against
  it, using only its own seat view.
- **Table:** manual three-card passing with optional Suggest Cards and an explicit confirm; dimmed unplayable cards;
  the trick in the centre with the winner and points; a hearts-broken indicator; hand summary and results. English
  and Thai, portrait and landscape, Normal and Fast.
- **Title screen:** three game tiles. On short landscape screens they sit in one row; on portrait phones a
  resumable game shows its match instead of its description; the screen scrolls internally if it still does not
  fit, so the settings are always reachable.
- **Save:** Hearts matches saved and resumed in every phase beside the other games; each game's formats are
  validated. 0.2.x saves load unchanged.
- **Simulation:** 100,004 hands, 0 correctness failures, 0 cap hits. Crazy Eights and President regressions clean.
- **Open questions:** O-6 (Thai name), O-7 (tie-break after a moon), O-8 (leading with only hearts and Q♠).

## 0.2.4 (9 December 2026): President final review fixes

- The owner approved the V0.2.3 gameplay playtest.
- Following a pair still suggests a legal pair with one tap. Tap another compatible card to change the chosen suits,
  or tap a selected card to remove it.
- The simulator checks that a pile stays open while an eligible player can respond. It also checks that a clear
  resets pass locks and assigns the next leader correctly.

## 0.2.3 (9 December 2026): President suit ranking

- **Rules (PR-2, owner instruction):** cards compare by rank first, then suit: clubs < diamonds < hearts < spades.
  3♣ is the lowest card and 2♠ the highest. A combination counts as its highest card, so for the same rank the one
  holding the highest suit wins (2♠ 2♣ beats 2♥ 2♦), but rank always comes first (A♠ does not beat 2♣). New edge
  cases EC-31 and EC-32; EC-11 and EC-15 updated. Combination sizes and the V0.2.2 special cuts are unchanged.
- **Decisions:** the V0.2.2 counterable special cuts and their implementation details are approved (O-4, O-5
  closed; A-10).
- **One comparator:** `cardStrength` / `comboStrength` in the President engine now drive legal plays, the exchange's
  highest cards, hand sorting, save validation and automatic pass. Crazy Eights is unchanged.
- **AI:** tracks which individual cards are still unseen, so it knows that a higher suit of the same rank can beat
  its play, and follows a same-rank play with the cheapest higher suit. No difficulty changes.
- **Table:** tapping a card when following picks a legal set that uses it (for example 9♠ on 9♥, not 9♣). How to
  Play explains suit order and same-rank combinations in English and Thai.
- **Simulator:** its independent checker compares rank then highest suit, and it reports how often a play beats the
  same rank on suit alone.
- **Save:** format unchanged. 0.2.0–0.2.2 saves load and continue; every older pile is still valid.

## 0.2.2 (9 December 2026): President counterable cuts (trial)

- **Rules (trial, PR-18, EC-25–EC-30):** a cut no longer clears the pile. Three of a kind on a single makes it a
  triple pile, and four of a kind on a pair makes it a four pile. Play continues clockwise: each next player who has
  not passed answers with a strictly higher triple or four, or passes. Players who passed before the cut stay out
  until the pile clears as usual (PR-8), and the last player to play leads the next pile. The other 0.2.1 cut rules
  are unchanged. Still open for owner confirmation (O-4, O-5).
- **AI:** answers cuts with its cheapest higher triple or four, keeping Aces and 2s back unless someone is close to
  going out. It counts a play as winning the pile when nobody who can still answer has enough cards. Cut choices
  were re-checked by head-to-head simulation.
- **AI fix (bug from 0.2.1):** with exactly three cards and no triple facing a single, or four cards and no four of
  a kind facing a pair, the AI always passed. It now plays normally. This also affected the 0.2.1 simulation figures;
  see `docs/tasks/phase-2-president.md`.
- **Table:** the cut stays on the pile with "✂ … cut!" and a "Now: three/four of a kind" tag; an answer shows
  "… beat the cut!". When you can answer a cut, the prompt says so and those cards carry a ▲ mark. The ✂ marks and
  the Cut button are unchanged. How to Play updated in English and Thai.
- **Simulator:** checks that a cut stays on top of the pile without releasing passed players, and reports how often
  cuts are countered.
- **Save:** format unchanged. 0.2.0 and 0.2.1 saves load; a saved pile may now hold a cut.

## 0.2.1 (9 December 2026): President special cuts (trial)

- **Rules (trial, PR-18, EC-25–EC-28):** three of a kind cuts any single and four of a kind cuts any pair, whatever
  the rank. A cut clears the pile at once, and the cutter leads next. If that was their last card, the next player
  clockwise who still has cards leads. Players who passed can play again after the cut, but cannot cut before the pile
  clears. Normal plays are unchanged. Open for owner confirmation (decision log O-4, O-5).
- **AI:** finds every cut, goes out with one or cuts to finish in one or two leads, and cuts a pile it cannot
  otherwise beat with a four or a triple of 9 or lower. It keeps high triples unless an opponent is about to go out,
  and leads other groups before its triples. It still sees only its own `PlayerView`.
- **Table:** cards that can cut carry a ✂ mark. The prompt says when a cut is possible. One tap selects a normal play
  where that rank can beat the pile, with a separate ✂ Cut button beside Play; otherwise it selects the cut. The cut
  cards stay on the cleared pile with "Cut! The pile is cleared" until the next play. The automatic pass waits when a
  cut is possible. How to Play updated in English and Thai.
- **Simulator:** checks that every play either beats the pile or is a valid cut, and that each cut clears it. It
  reports cut frequency.
- **Save:** format unchanged; 0.2.0 saves load and play on under the new rules.
- **Docs:** decision log (O-4, O-5, D-06, D-07), future game candidates in the roadmap backlog, this changelog.

## 0.2.0 (9 December 2026): President

President with the card exchange, three formats, heuristic AI, a 100,000-round simulation gate, save/resume beside
Crazy Eights, a game picker on the title screen, and English and Thai. Codex review fixes in `a5abe74`.

## 0.1.0 (8–9 December 2026): Crazy Eights

Project scaffold, seeded RNG and card model; Crazy Eights rules, AI, simulator, responsive table, save/resume,
Playgama Bridge wrapper, English and Thai, and the upload archive.
