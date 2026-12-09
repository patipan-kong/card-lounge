# President rules

A climbing game with same-rank combinations and a card exchange between rounds. Highest cumulative score wins.
Common conventions are in [common.md](common.md). The exchange is part of the game; no alternative rule variants.
Special cuts (PR-18) were trialled in V0.2.1 and V0.2.2 and approved by the owner with the V0.2.2 counterable
behaviour. Suit ranking (PR-2) was added in V0.2.3. Both are recorded in decision A-10.

## Setup

- **PR-1 Deal.** 52 cards, 4 players, 13 cards each.
- **PR-2 Card order (V0.2.3).** Rank first: `3 < 4 < 5 < 6 < 7 < 8 < 9 < T < J < Q < K < A < 2`. Between cards of
  the same rank, suit: `C < D < H < S` (clubs, diamonds, hearts, spades). The lowest card is `3C`, the highest `2S`.
  A combination's strength is that of its **highest card**: for combinations of one size, the higher rank wins, and
  for the same rank, the one holding the highest suit wins (EC-11, EC-31, EC-32).
- **PR-3 First lead.** Round 1: the holder of `3C` leads (EC-09). Rounds 2+: the previous round's 4th place leads,
  after the exchange.

## Combinations and piles

- **PR-4** A combination is a single, pair, triple or four of a kind (cards of the same rank). Nothing else.
- **PR-5 Leading.** The leader plays any combination. They cannot pass. Round 1's lead need not include `3C`.
- **PR-6 Following.** Each next eligible player clockwise either beats the current combination with the **same
  number of cards** and a **strictly stronger** combination (PR-2: higher rank, or the same rank with a higher highest
  suit), makes a special cut (PR-18), or passes. A combination that is not stronger does not beat (EC-11). A player
  may pass even when able to play.
- **PR-7 Lock-out.** A player who passes cannot play again until the pile clears (EC-10).
- **PR-8 Pile clear.** When all other eligible players have passed, the pile is cleared. The last player to play
  leads the next pile if they still have cards; otherwise the next active player clockwise leads (EC-12).
- **PR-9 Auto-pass.** When the human has no legal play, the game passes for them after a short visible pause (EC-14).
- Finishing on a `2` is allowed (EC-13). There are no other special effects.

### Special cuts (approved, counterable)

- **PR-18 Special cut.** On their turn, a player who has not passed may cut:
  - **three cards of one rank** on any **single**, whatever the single's rank;
  - **four cards of one rank** on any **pair**, whatever the pair's rank.

  The cut does **not** clear the pile. It becomes the current combination: a triple pile after a triple cut, a four
  pile after a four cut. Play continues clockwise under PR-6 to PR-8: each next eligible player beats it with a
  **stronger triple** (or **four**) under PR-2, or passes (EC-29, EC-30). Players who passed earlier in the pile stay
  locked out (PR-7, EC-26). The pile clears only as in PR-8; the last player to play leads, or the next active
  player clockwise if they have finished (EC-12, EC-27). Normal plays (PR-6) are unchanged, and nothing else is a
  cut (EC-28).

  Legal plays on each pile: a single takes a higher single or any triple; a pair takes a higher pair or any four; a
  triple takes only a higher triple; a four takes only a higher four. Two triples or two fours can never share a rank,
  so suits never decide an answer to a cut.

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
  1. 4th place gives its **two highest** cards (PR-2 card order) to 1st place.
  2. 1st place returns **any two** cards to 4th place.
  3. 3rd place gives its **highest** card to 2nd place.
  4. 2nd place returns **any one** card to 3rd place.
  Steps 1 and 3 are automatic. In steps 2 and 4 the giver has already received its cards and may return any cards
  in hand, including those just received.
- **PR-14 Highest cards.** "Highest" follows PR-2: rank, then suit. With 2H and 2S in hand, 2S is the highest card
  (EC-15). The choice is fully determined, so nothing is left to the giver.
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
| EC-11 | Not stronger than the current combination | Not allowed. A single of the same rank and a lower suit (KC on KS) does not beat; KS on KC does (V0.2.3). |
| EC-12 | The last player to play has already finished | The next active player clockwise leads. |
| EC-13 | Finishing on a `2` | Allowed. |
| EC-14 | Human has no legal play | Auto-pass after a short visible pause. |
| EC-15 | Several equal-ranked "highest" cards for the exchange | The higher suit is higher (PR-2): the giver gives 2S before 2H (V0.2.3; before V0.2.3 they were interchangeable). |
| EC-16 | AI memory | The AI may remember cards it gave and received, plus public play. |
| EC-25 | Cut rank | A cut works on any single or pair, including a `2`, and with a lower or equal rank. |
| EC-26 | A player who passed holds a cut or a higher triple | Locked out as in EC-10: no cut or answer until the pile clears. |
| EC-27 | A cut with the last cards | Allowed. The cutter finishes in the next place; the pile stays open for answers. If nobody answers, the next player clockwise with cards leads (EC-12). If that was the third player out, the round ends. |
| EC-28 | Other sizes | Only three on a single and four on a pair cut. Four of a kind on a single is not a cut, but three of those four cards are. A triple on a pair, or anything on a triple or a four, is not a cut. |
| EC-29 | Answering a cut (V0.2.2) | A triple cut is answered only by a strictly higher triple, a four cut only by a strictly higher four, and so on until the pile clears. A cut of a cut does not exist. |
| EC-30 | Equal or lower answer (V0.2.2) | Not allowed, as EC-11. A four of a kind does not beat a triple pile; three of its cards may answer as a higher triple. |
| EC-31 | Same-rank pairs (V0.2.3) | Compare the highest suit in each pair: 2S 2C beats 2H 2D; 2H 2D does not beat 2S 2C. |
| EC-32 | Rank before suit (V0.2.3) | Rank decides first: AS does not beat 2C; KS KH does not beat 2C 2D. |

## AI information boundary

May use: own hand; all cards played this round; hand sizes; who passed in the current pile; finishing order;
scores; cards it gave and received in the exchange (EC-16). May not use: other hands, AI-to-AI exchange cards it
did not take part in, RNG state.

## Termination

Every play removes at least one card and every pass removes a player from the pile, so a pile ends within four
actions of the last play and a round within 52 plays. A special cut is a play like any other for this bound. Simulator cap: 500 actions per round; reaching it is a
correctness failure.
