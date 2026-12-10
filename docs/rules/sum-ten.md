# Sum Ten (ผสมสิบ)

Owner-approved Final Gameplay Specification V1.0. This game uses the shared seeded RNG and seat 0 for the human.

- **ST-01.** Use one 52-card deck without physical jokers. There are 3–6 players and one human. Default to 4
  players and Standard (5 rounds). Extended is 8 rounds. Remember the last selected player count and format.
- **ST-02.** Natural pairs are A+9, 2+8, 3+7, 4+6, 5+5, 10+10, J+J, Q+Q and K+K. Suits have no effect.
  Each physical card can belong to only one pair.
- **ST-03–05.** Reveal a new wildcard indicator each round and keep it separate throughout. The other three
  cards of that rank pair with any card, including another wild. Deal five cards to every player and six
  to the starter. The first starter is seeded. The previous round winner starts later rounds. The starter
  can knock immediately with three pairs or discard one card.
- **ST-06.** On normal turns, draw from the stock or take the previous player's latest discard. No immediate
  pair is required to take it. After either action, knock with three valid pairs or discard one card to end
  the turn. Play clockwise. Pairs remain concealed until the round ends.
- **ST-07.** An empty stock draw uses a seeded shuffle of the discard pile except its top card. Hands and the
  indicator never enter the shuffle. With no recyclable cards, only the available pickup can be taken.
  Taking and returning the same card is legal. Play continues until a knock.
- **ST-08.** A knock requires exactly six distinct cards partitionable into three disjoint pairs. Search all
  possible pairings until a match is found. Reveal the winner's three pairs.
- **ST-09–10.** Award one point to the round winner. Rank the match by round wins using shared competition
  placement (1, 1, 3, 4). There are no further tie-breaks.
- **ST-11–13.** AI uses its own hand and observable information. The table supports English and Thai, Normal and
  Fast, portrait and landscape, and save/resume. Save the seats, configuration, full round state, seeded RNG
  streams, scores and completed reveals separately from the other games.
- **ST-14.** The simulator's turn cap is diagnostic only. It reports the seed, round and failure type. No live
  cap or forced discard restriction applies.
