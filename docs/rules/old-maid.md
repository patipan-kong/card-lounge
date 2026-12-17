# Old Maid · อีแก่กินน้ำ

Phase 5 implements the owner-approved Old Maid specification. Play with one human and two to five AI opponents. The default is four players and Standard (five rounds). Extended has eight rounds.

## Deck and opening

- Remove the queen of clubs and deal all 51 remaining cards clockwise, beginning with the starter. Some hands can have one more card than others.
- The seeded match chooses the first starter. The previous round's loser starts each later round.
- Any two distinct cards of the same rank form a pair, including Queens of different suits. Suit and color have no effect.
- Beginning with the starter, each player clears all pairs from their opening hand. The human selects two cards and confirms each discard, or presses **Discard All Pairs** (A-69): a shortcut for the same discards in hand order. Of three equal ranks the first two go and the third stays. AI discards automatically. Empty hands are safe.
- Once everyone has cleared their opening pairs, the starter takes the first normal turn. If safe, skip clockwise to the next player with cards. If only the final Queen remains, score the round immediately.

## Turns

- Draw one hidden card by position from the next clockwise player with cards. The human selects a face-down card. AI chooses a position with the seeded RNG.
- If the drawn card forms a pair, discard the pair before advancing. Otherwise keep the drawn card.
- After a draw or pair discard, reshuffle each affected AI hand with two or more cards. The shuffle uses seeded randomness and takes effect before the next interaction. Saved hands resume in their recorded order.
- Advance clockwise from the drawing player, skipping all empty hands. Either the drawing player or the source player can become safe, and both can become safe on one turn.
- On their own turn, the human can enter **Rearrange** mode and tap two cards to swap positions in the actual hand. Exit that mode to resume drawing or selecting pairs.

## Results

The sole remaining card is a Queen. Reveal it and add one penalty point to its holder. After all scheduled rounds, rank lowest penalty totals first. Equal totals share placements using competition ranking, such as 1, 1, 3, 4.
