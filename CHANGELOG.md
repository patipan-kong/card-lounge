# Changelog

Versions follow decision A-46. Nothing here has been uploaded to Playgama.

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
