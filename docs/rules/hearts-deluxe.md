# Hearts Deluxe rules

Hearts with weighted, signed scores: expensive hearts, a −100 queen of spades, a +100 jack of diamonds and bonuses for
taking every heart. **Highest** cumulative score wins. A separate game in the picker (decision A-49), not a Hearts
setting. Common conventions are in [common.md](common.md); play is Standard Hearts ([hearts.md](hearts.md)).

Approved by the owner on 9 December 2026 (Phase 3B brief and answers to its open interpretations).

## Setup and play

- **HD-1 Game.** Four players: the human and three AI. Standard 52-card deck, seeded shuffle, 13 cards each.
- **HD-2 Play.** Exactly Standard Hearts HE-1 to HE-8: the pass cycle left, right, across, no pass (HE-2, HE-3,
  manual three-card passing with optional Suggest Cards), the 2♣ leads (HE-4), follow suit (HE-5), no hearts or Q♠ on
  the first trick unless there is no other legal card (HE-6), hearts are not led until broken unless the leader holds
  only hearts, Q♠ does not break hearts and may be led any time (HE-7; with only hearts plus Q♠, Q♠ must be led, O-8), the highest card of the led
  suit wins (HE-8).
- **HD-7 J♦ on the first trick.** J♦ is a positive card, not a penalty card: a player void in clubs may play it on
  the first trick. Only hearts and Q♠ are restricted there (HE-6 unchanged).

## Scoring

- **HD-3 Card values.** Each player scores the cards in the tricks they took:

  | Card | Value |
  | --- | ---: |
  | 2♥ … 10♥ | −2 … −10 (face value) |
  | J♥ / Q♥ / K♥ / A♥ | −20 / −30 / −40 / −50 |
  | Q♠ | −100 |
  | J♦ | +100 |
  | Every other card | 0 |

  The 13 hearts total −194; all negative cards −294; all positive +100. Without a bonus the four players' hand
  scores add up to −194.
- **HD-4 Bonuses.** A player who takes all 13 hearts turns their −194 into **+194**. If that player also took Q♠, its
  −100 becomes **+100**. J♦ is always +100 to whoever took it, independently. Other players keep their own captured
  values; nothing is transferred to them.

  | The bonus player took | Hand score | Label |
  | --- | ---: | --- |
  | All hearts | +194 | All Hearts |
  | All hearts + J♦ | +294 | All Hearts (J♦ +100 separately) |
  | All hearts + Q♠ | +294 | Shoot the Moon |
  | All hearts + Q♠ + J♦ | +394 | Grand Slam |

  Without all 13 hearts there is no bonus: Q♠ with J♦ is 0; A♥ with J♦ is +50.

  The labels **All Hearts**, **Shoot the Moon** and **Grand Slam** are used as written in English and Thai; their
  descriptions and explanations are localised (owner, O-9).

## Formats and placement

- **HD-5 Formats.** Standard (the default): the match ends after a hand in which any cumulative score is at or below
  **−500**. Extended: at or below **−1000**. Both thresholds are owner-approved (O-10). The end is checked only after the whole hand is scored, bonuses
  included. Scores may be positive and are never clamped. There is no fixed hand limit.
- **HD-6 Placement.** Highest cumulative score first. Tie: the higher score in the final hand. Still tied: shared.

## Edge cases (approved)

| Id | Situation | Rule |
| --- | --- | --- |
| EC-33 | All hearts and J♦, but not Q♠ | +194 + 100 = +294, labelled All Hearts; Q♠'s holder scores −100. |
| EC-34 | Q♠ and J♦ without all hearts | They cancel: 0. |
| EC-35 | A player near the threshold takes all hearts | The bonus is applied first; the match ends only if a total is still at or below the threshold. |
| EC-36 | A total exactly at the threshold | The match ends (at or below). |
| EC-37 | J♦ on the first trick | Allowed (HD-7). |
| EC-38 | Several totals cross the threshold in one hand | The match ends and HD-6 orders everyone. |

## AI information boundary

- **HD-8.** As Standard Hearts: the AI uses only its own hand, the cards played and who took them, the passes it gave
  and received, scores and the threshold. Its strategy is its own (weighted card values, J♦, bonuses and blocking,
  the match situation); it never sees other hands or RNG state.

## Save

- **HD-9.** Hearts Deluxe has its own save slot (`hearts-deluxe`). A saved match holds everything needed to resume
  deterministically; a hand's score is applied once, when its last trick completes, so reloading never scores it
  again.

## Termination

- **HD-10.** Every hand is 13 tricks. Without a bonus the hand removes 194 points from the table in total; a bonus
  hand adds +194 or +394, which can lengthen a match. Bonuses are rare, so matches end, but there is no strict bound.
  The simulator caps a match at 400 hands and treats reaching it as a correctness failure; the live game has no cap
  (A-35).
