# Crazy Eights rules

Eights are wild; there are no other action cards or special effects. Lowest cumulative penalty wins.
Common conventions (seats, notation, ties, information) are in [common.md](common.md).

## Setup

- **CE-1 Deal.** 52 cards, 4 players, 5 cards each.
- **CE-2 Starter.** The rest form the face-down **stock**. Its top card is turned face up to start the **discard
  pile**. If it is an 8, see EC-01.
- **CE-3 Starting seat.** Round 1's starting seat is chosen with the seeded RNG. Each later round starts
  one seat clockwise from the previous round's starting seat (EC-07).

## Turn

- **CE-4 Legal plays.** Play one card that matches the top discard's **rank** or **suit**, or any **8**.
  After an 8, the card must match the **chosen suit** or be another 8.
- **CE-5 Eights.** Playing an 8 lets the player choose the next suit (any of the four). The chosen suit is public.
  For the human, the suit picker opens with the suit they hold most of preselected (EC-08).
- **CE-6 Drawing.** A player with **no legal play** draws **one** card. A player with a legal play may not draw
  (EC-03). If the drawn card is legal, they may play it immediately; otherwise the turn passes (EC-02).
- **CE-7 Empty stock.** When the stock is empty and a card must be drawn, the discard pile except its top card is
  shuffled (seeded) into a new stock (EC-04). The top card and any chosen suit stay in effect.
- **CE-8 Passing.** A player who cannot play and cannot draw (the stock is empty and the discard pile holds only
  its top card) passes (EC-05).
- No "last card" call.

## End of round

- **CE-9 Going out.** The round ends immediately when a player empties their hand (EC-06 for an 8).
- **CE-10 Blocked round.** Four consecutive passes end the round (EC-05). A draw is not a pass.

## Scoring

- **CE-11 Penalties.** At round end every player scores the penalty value of the cards left in their hand:
  8 = 50; J, Q, K = 10; A = 1; 2–10 = face value. A player who went out scores 0.
  A blocked round is scored the same way: everyone scores their remaining hand.
- **CE-12 Winner.** Lowest cumulative penalty after the last round wins.

## Formats and placement

- **CE-13 Formats.** Quick 3 rounds, Standard 5 rounds, Extended 8 rounds.
- **CE-14 Placement.** Lowest cumulative penalty first. Tie: lower penalty in the final round. Still tied: shared.

## Edge cases (approved)

| Id | Situation | Rule |
| --- | --- | --- |
| EC-01 | Starting card is an 8 | Return it to the stock, reshuffle the stock (seeded) and reveal another. Repeat if that is also an 8. |
| EC-02 | Drawn card | May be played immediately if legal; otherwise the turn passes. |
| EC-03 | Player has a legal play | Drawing is not allowed. |
| EC-04 | Stock runs out | Shuffle the discard pile except its top card into a new stock. |
| EC-05 | No stock can be replenished | Players unable to play pass. Four consecutive passes end the blocked round; everyone scores their remaining hand. |
| EC-06 | Going out on an 8 | Allowed. No suit selection. |
| EC-07 | Next round | The starting seat rotates clockwise. |
| EC-08 | Suit choice after an 8 | The default suggestion is the suit the player holds most of. |

**Implementation details (approved):**
- EC-02: a legal drawn card may be played immediately or kept; keeping it ends the turn. The human gets
  Play / Keep; the AI decides.
- EC-08: count the cards left in hand after the 8 is played, excluding other 8s. Ties go to the higher suit in
  `C < D < H < S`. If no non-8 cards remain, suggest the played 8's own suit. The AI uses the same rule
  as its baseline suit choice.

## AI information boundary

May use: own hand; full discard history; top card and chosen suit; all hand sizes; stock size; who drew and who
passed; cumulative scores. May not use: other hands, stock order, RNG state.

## Termination

Rounds are expected to end by going out or by EC-05. The simulator caps a round at 1,000 turns as a diagnostic
safeguard only. Reaching the cap is reported as a simulation failure for investigation (with seed and round); the
result is never silently discarded. The live game has no cap and never forces a round to end.
