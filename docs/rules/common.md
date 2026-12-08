# Common conventions for all three games

These apply to Crazy Eights, President and Hearts unless a game's rules file says otherwise.
Baseline: Concept Review V2.1 and Development Plan, as consolidated in the Phase 0 reconciliation (8 December 2026).

## Players and seats

- Four players: the human and three AI opponents.
- Seats are numbered 0–3. Seat 0 is the human, at the bottom of the table. Seat 1 is on the left, seat 2
  across, seat 3 on the right.
- **Play passes clockwise**: 0 → 1 → 2 → 3 → 0. "Left" means the next seat clockwise.
- One AI profile per game. There are no difficulty levels, personalities or character stats.
- **AI characters:** a shared pool of six named characters, each using one of the six collectible avatars. At match
  start three distinct characters are chosen with the seeded RNG and seated at 1–3. They stay for the whole match,
  including after save/resume. They may use avatars the human has not unlocked. Names and avatars are cosmetic only
  and never affect play.

## Cards

- One standard 52-card deck, no jokers.
- Card id notation used in docs, tests and saves: rank then suit, e.g. `QS`, `TH`, `8C`, `2D`.
  - Ranks: `2 3 4 5 6 7 8 9 T J Q K A`
  - Suits: `C` clubs, `D` diamonds, `H` hearts, `S` spades
- Rank order is game-specific (President puts `2` highest; the others put `A` highest).
- Where the engine needs a deterministic choice between otherwise equivalent cards, suit order is `C < D < H < S`.
  This never changes a game outcome.

## Randomness

- Every match has a 32-bit seed. All shuffles use the seeded RNG, so a seed plus the same sequence of player
  actions always reproduces the same match.
- AI decisions use a separate RNG stream derived from the match seed, so AI behaviour is reproducible too.

## Rounds, matches and placement

- A **round** (Hearts: a **hand**) is one deal played to its end. A **match** is several rounds in a chosen
  **format**. Formats are listed in each rules file and in `docs/product-spec.md` §3.
- At the end of every match each seat gets a **placement** 1–4, from the game's cumulative score.
- **Ties:** players tied on cumulative score are ordered by their **result in the final round** (game-specific,
  see each rules file). Players still tied **share the better placement** (two tied for 1st both place 1st; the
  next player is 3rd).
- The human **wins** the match when their placement is 1, including a shared 1st.

## Information

**Public information**, visible to everyone:
- every card played face up, in order, and who played it;
- hand sizes, stock size, scores, whose turn it is;
- that a player drew or passed (not which card was drawn);
- the number of cards moved in an exchange or pass (not which cards, unless the player took part).

**Each AI receives only its own seat view:** its hand, public information, and what that seat legitimately knows
(e.g. cards it gave or received in an exchange or pass). It never sees other hands, the stock order or the RNG
state. See `docs/architecture.md` → AI.

## Edge-case numbering

Edge cases **EC-01 to EC-24** are the 24 approved edge-case decisions, numbered in the baseline order: Crazy Eights
EC-01–08, President EC-09–16, Hearts EC-17–24. Tests reference these ids.
