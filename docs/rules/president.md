# President rules

A climbing game with same-rank combinations and a card exchange between rounds. Highest cumulative score wins.
Common conventions are in [common.md](common.md). The exchange is part of the game; no alternative rule variants.
Special cuts (PR-18) are a **trial rule** from V0.2.1, for owner playtesting (decision log O-4).

## Setup

- **PR-1 Deal.** 52 cards, 4 players, 13 cards each.
- **PR-2 Rank order.** `3 < 4 < 5 < 6 < 7 < 8 < 9 < T < J < Q < K < A < 2`. Suits never affect rank comparison.
- **PR-3 First lead.** Round 1: the holder of `3C` leads (EC-09). Rounds 2+: the previous round's 4th place leads,
  after the exchange.

## Combinations and piles

- **PR-4** A combination is a single, pair, triple or four of a kind (cards of the same rank). Nothing else.
- **PR-5 Leading.** The leader plays any combination. They cannot pass. Round 1's lead need not include `3C`.
- **PR-6 Following.** Each next eligible player clockwise either beats the current combination with the **same
  number of cards** and a **strictly higher rank**, makes a special cut (PR-18), or passes. Equal rank does not beat (EC-11). A player may pass
  even when able to play.
- **PR-7 Lock-out.** A player who passes cannot play again until the pile clears (EC-10).
- **PR-8 Pile clear.** When all other eligible players have passed, the pile is cleared. The last player to play
  leads the next pile if they still have cards; otherwise the next active player clockwise leads (EC-12).
- **PR-9 Auto-pass.** When the human has no legal play, the game passes for them after a short visible pause (EC-14).
- Finishing on a `2` is allowed (EC-13). There are no other special effects.

### Special cuts (trial, V0.2.1)

- **PR-18 Special cut.** On their turn, a player who has not passed may cut:
  - **three cards of one rank** on any **single**, whatever the single's rank;
  - **four cards of one rank** on any **pair**, whatever the pair's rank.

  A cut clears the pile at once; it is never beaten. Everyone who passed may play again. The cutter leads the next
  pile; if the cut was their last card, they finish and the next player clockwise who still has cards leads
  (as EC-12). Normal plays (PR-6) are unchanged, and nothing else is a cut (EC-28).

## Round end and placement

- **PR-10** A player who plays their last card finishes in the next position.
- **PR-11** The round ends when three players have emptied their hands; the fourth takes 4th place.
- **PR-12 Round scoring.** 1st 3 points, 2nd 2, 3rd 1, 4th 0.

**Placement names (approved):**

| Place | English | Thai |
| --- | --- | --- |
| 1st | President | ประธานาธิบดี |
| 2nd | Vice President | รองประธานาธิบดี |
| 3rd | Citizen | พลเมือง |
| 4th | Underdog | มวยรอง |

"Underdog" / "มวยรอง" names the last place without insult and suggests a comeback.

## Card exchange (round 2 onward)

- **PR-13 Order.** After the deal:
  1. 4th place gives its **two highest** cards to 1st place.
  2. 1st place returns **any two** cards to 4th place.
  3. 3rd place gives its **highest** card to 2nd place.
  4. 2nd place returns **any one** card to 3rd place.
  Steps 1 and 3 are automatic. In steps 2 and 4 the giver has already received its cards and may return any cards
  in hand, including those just received.
- **PR-14 Equal ranks.** Equal-ranked highest cards are interchangeable (EC-15); the engine picks
  deterministically by suit order.
- **PR-15 Visibility.** AI-to-AI exchanges are shown face down with card counts. Card identities are shown to the
  human only for exchanges the human takes part in.

## Formats and placement

- **PR-16 Formats.** Quick 3 rounds, Standard 5 rounds, Extended 8 rounds. Rounds 2+ include the exchange.
- **PR-17 Placement.** Highest cumulative score first. Tie: better finishing position in the final round (always
  unique, so President matches never share a placement).

## Edge cases (approved)

| Id | Situation | Rule |
| --- | --- | --- |
| EC-09 | Round 1 lead | Holder of `3C` leads. |
| EC-10 | A player passes | Locked out until the current pile clears. |
| EC-11 | Same rank as the current combination | Not allowed; a play must be strictly higher. |
| EC-12 | The last player to play has already finished | The next active player clockwise leads. |
| EC-13 | Finishing on a `2` | Allowed. |
| EC-14 | Human has no legal play | Auto-pass after a short visible pause. |
| EC-15 | Several equal-ranked "highest" cards for the exchange | Interchangeable. |
| EC-16 | AI memory | The AI may remember cards it gave and received, plus public play. |
| EC-25 | Cut rank (trial) | A cut works on any single or pair, including a `2`, and with a lower or equal rank. |
| EC-26 | A player who passed holds a cut (trial) | Locked out as in EC-10: no cut until the pile clears. |
| EC-27 | A cut with the last cards (trial) | Allowed. The cutter finishes in the next place; the next player clockwise with cards leads. If that was the third player out, the round ends. |
| EC-28 | Other sizes (trial) | Only three on a single and four on a pair cut. Four of a kind on a single is not a cut, but three of those four cards are. A triple on a pair, or anything on a triple or a four, is not a cut. |

## AI information boundary

May use: own hand; all cards played this round; hand sizes; who passed in the current pile; finishing order;
scores; cards it gave and received in the exchange (EC-16). May not use: other hands, AI-to-AI exchange cards it
did not take part in, RNG state.

## Termination

Every play removes at least one card and every pass removes a player from the pile, so a pile ends within four
actions of the last play and a round within 52 plays. A special cut ends its pile at once. Simulator cap: 500 actions per round; reaching it is a
correctness failure.
