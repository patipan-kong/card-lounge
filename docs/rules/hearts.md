# Hearts rules

Standard four-player Hearts: avoid hearts and the queen of spades. Lowest cumulative score wins.
Common conventions are in [common.md](common.md).

## Setup

- **HE-1 Deal.** 52 cards, 4 players, 13 cards each. Rank order `2 < 3 < … < K < A`. No trumps.
- **HE-2 Passing.** Each player passes 3 cards. The direction cycles by hand: left, right, across, no pass, repeat.
  All passes are chosen before any are received and are applied together.
- **HE-3 Human passing.** The human selects three cards and confirms. Nothing is preselected. An optional
  **Suggest Cards** button selects the AI's choice of three, which the human can change before confirming (EC-24).

## Play

- **HE-4 First lead.** After passing, the holder of `2C` leads it to the first trick (EC-17).
- **HE-5 Follow suit.** Players must follow the led suit when able; otherwise they may play any card, subject to
  HE-6.
- **HE-6 First trick.** Hearts and `QS` cannot be played on the first trick unless the player has no legal
  non-penalty alternative (EC-18).
- **HE-7 Leading hearts.** Hearts cannot be led until broken, unless the leader holds only hearts (EC-19). Hearts
  are broken when a heart has been played to a trick. `QS` does not break hearts (EC-20). `QS` may be led any time.
  A leader holding only hearts plus `QS` while hearts are unbroken must lead `QS` (owner, O-8).
- **HE-8 Trick.** The highest card of the led suit wins. The winner leads the next trick.

## Scoring

- **HE-9** Each heart taken is 1 penalty point; `QS` is 13. 26 points per hand.
- **HE-10 Shooting the Moon.** A player who takes all 13 hearts and `QS` scores 0 and every other player scores 26.
  Always, even if this makes the shooter lose the match; there is no alternative scoring choice (EC-21).

## Formats and placement

- **HE-11 Formats.** Quick 4 hands (one complete passing cycle, EC-23). Standard 8 hands. Classic: until the end of
  a hand in which any player has 100 or more points (EC-22).
- **HE-12 Placement.** Lowest cumulative score first. Tie: the lower score in the final hand, after Shooting the Moon
  (HE-10: the shooter 0, every other player 26), not the raw points taken. Still tied: shared (owner, O-7).

## Edge cases (approved)

| Id | Situation | Rule |
| --- | --- | --- |
| EC-17 | First trick | The holder of `2C` (after passing) leads it. |
| EC-18 | Penalty cards on the first trick | Hearts and `QS` not allowed unless the player has no legal non-penalty alternative. |
| EC-19 | Leading hearts | Not until broken, unless the player holds only hearts. Only hearts plus `QS`: `QS` must be led (O-8). |
| EC-20 | `QS` played | Does not break hearts. |
| EC-21 | Shooting the Moon | Always +26 to each other player, 0 to the shooter, even if the shooter then loses. No choice. |
| EC-22 | Classic end | After the hand in which any player reaches at least 100. |
| EC-23 | Quick length | One complete four-hand passing cycle. |
| EC-24 | Human passing | Manual selection of three cards plus confirm; optional Suggest Cards; no automatic preselection. |

Derived cases (follow directly from the rules above, listed for testing):
- A hand that is 13 cards of hearts and/or `QS` on the first trick may play any of them (HE-6).
- In "no pass" hands, play starts directly with HE-4.
- Several players at 100+ in the same Classic hand: the match ends and HE-12 orders them.

## AI information boundary

May use: own hand; every card played to every trick and who played it; who has taken which penalty cards;
whether hearts are broken; scores; pass direction; the 3 cards it passed (and to whom) and the 3 it received.
May not use: other hands or RNG state.

## Termination

A hand is exactly 13 tricks. Quick and Standard have a fixed number of hands. In Classic every hand adds 26 points,
so someone reaches 100 within a bounded number of hands; the simulator caps Classic at 100 hands and treats
reaching it as a correctness failure.
