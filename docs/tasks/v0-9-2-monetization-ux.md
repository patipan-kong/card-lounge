# V0.9.2: Monetization and UX Refinement

18 December 2026, branch `feat/v0.9.2-monetization-ux` from `main` at `997b666` (V0.9.1 code and its documentation). The owner
approved immediate implementation from live production playtest feedback; this supersedes the hold until the review of
21 December (A-95, A-96). `v0.9.1` and its archive are unchanged.

## Status

**Approved and completed** (A-96, 18 December 2026): final human acceptance PASS 9 of 9, and a focused independent source review of
candidate `87c86e5` against `v0.9.1`: GO, no P0, P1 or P2 findings. Merged into `main`, tag `v0.9.2`. **Published for Playgama
Qualification on 18 December 2026, 07:45:55 UTC** (14:45 in Thailand), with the owner's approval (A-97); see [Playgama](#playgama).
**Frozen until the performance review of 21 December 2026**, except for critical production bugs.

- Tests 716 of 716, type check and production build pass.
- Archive `release/card-lounge-playgama-0.9.2.zip` in the `card-lounge-v092` worktree: 133 files, 8,236,667 bytes, SHA-256
  `f44dbc2b65486ac24fd785e117ca0520d6126b7d559ceb19059b91fa8582c21f` (with the table HUD of section 3).
- No change to game rules, scoring, AI, the economy, Double Coins, the save format, artwork, sound or dependencies. One message
  changes in all 12 catalogs (below).

## 1. Interstitials

| Where | V0.9.1 | V0.9.2 |
| --- | --- | --- |
| Old Maid Extended (8 rounds), 3 to 6 players | After each of rounds 1 to 7 | **After rounds 2, 4 and 6 only** |
| Old Maid Standard | None between rounds | Unchanged |
| Results → Menu, all six games | Interstitial opportunity | **None**; no `ad_opportunity` event |
| Results → Play Again, all six games | Interstitial opportunity | Unchanged |
| Every other boundary between rounds | Unchanged | Unchanged |

Unchanged: protection of the first match, Double Coins (amount and settlement), a requested Double Coins ad still uses up the
interstitial of those results, the Bridge's own frequency control, and the ad lifecycle (lock, sound, pause, save first).
The Menu button keeps the guards of the other buttons: nothing happens while an ad is active or the game is paused or hidden.

Code: `ROUND_BREAKS` in `src/profile/ad-breaks.ts` names the rounds; `leaveResults` in `src/ui/ad-flow.ts` is the Menu button.

Tests: Old Maid Extended with 3, 4, 5 and 6 players has breaks after rounds 2, 4 and 6 and nowhere else; every format of every
game keeps its other boundaries; the Menu leaves without an ad or event and leaves the Play Again break open. In the production
build in Chrome (V0.9.1 beside it): Menu sends no ad event in V0.9.2 and one in V0.9.1; Play Again sends one in both.

## 2. Hearts and Hearts Deluxe hand summary

Scores come from the engine as before; the summary only reads the cards each player took (`capturedCards`).

| Game | Column | V0.9.1 | V0.9.2 |
| --- | --- | --- | --- |
| Hearts | First column | "Taken": the hand's penalty points | **"♥ Q♠": the number of heart cards taken**, with the Q♠ mark as before. Hand and Total unchanged |
| Hearts Deluxe | ♥ | Point subtotal of the hearts | **Count and subtotal**, e.g. `6♥ −140` |
| Hearts Deluxe | Q♠ J♦ | One sum of both cards | **Each card with its own value**: `Q♠ −100`, `J♦ +100` |

Bonus hands keep their banner, the explanation line (for example `hearts −194 → +194 · Q♠ −100 → +100 · J♦ +100 = +394`) and the
highlighted row. In that row the hearts show `13♥ +194` and the Q♠ `+100`, the values after the reversal, as the line above explains.

Languages: the Hearts header is a new message `he.summary.cards` = `♥ Q♠` in all 12 catalogs, replacing `he.summary.taken`
("Taken"; the Korean text meant points). Card badges are kept left to right in Arabic.

Layout, measured in Chrome against V0.9.1 with normal, All Hearts and Grand Slam hands, in English, Thai, Arabic, Russian, German,
Vietnamese and Japanese, at 360×640, 640×360, 852×393 and 1366×768:

- The table stays inside the dialog everywhere. Below 480 px wide the Deluxe cells are slightly tighter to make room.
- Row heights and scrolling are the same as V0.9.1, except a **Grand Slam** row on a narrow phone: both card badges stack, 18 px
  taller. At 360×640 that adds 18 px to the scrolling some languages already had (Russian, German, Arabic, Vietnamese) and 8 px in
  Japanese. Grand Slams are rare.

## 3. Hearts and Hearts Deluxe on the table during a hand

Owner's additional feedback, the same day, included before acceptance. The existing status above each name plate (and under the
player's own) now starts with the number of hearts taken this hand:

| | V0.9.1 | V0.9.2 |
| --- | --- | --- |
| Hearts | `Taken 16` `Q♠` | `3♥` `Taken 16` `Q♠` |
| Hearts Deluxe | `Taken -205` `Q♠` | `5♥` `Taken -205` `Q♠` |
| Portrait phones up to 500 px wide | Same | The word "Taken" is left out: `5♥ -205 Q♠` |

- It is read from the completed tricks, so it changes after each trick, as the points did.
- The points are the hand's own, before any bonus; the match total stays on the name plate (`0 pts`). Bonuses still apply when the hand ends.
- Nothing else on the table moves. Measured in Chrome at 360×640, 393×852, 640×360, 852×393 and 1366×768, in English, Thai and
  Arabic, with a mid-hand save: the statuses overlap the same table parts as in V0.9.1. Without the shorter form, at 360×640 the
  table's centre covered part of the left and right statuses.

## Analytics: telling V0.9.1 from V0.9.2

Events carry no version, so the publication time separates them.

| Version | Live on Playgama |
| --- | --- |
| V0.9.1 | 17 December 2026, 13:48:46 UTC, to 18 December 2026, 07:45:55 UTC |
| V0.9.2 | From **18 December 2026, 07:45:55.719 UTC** (revision `cmxsooyrm1k64pf0h5i6u8pb5`) |

Matches started before the update and finished after it may report under V0.9.2. The organic window of A-95 (18 to 20 December)
and the review of 21 December will mix both versions; compare them by date.

## Playgama

| Step | Result |
| --- | --- |
| Upload | Archive `card-lounge-0.9.2`, id `cmxsnlgea0z2wrj0hl2z7x3g6`, 8,236,667 bytes, the approved SHA-256 checked before the upload; not rebuilt |
| Build check | **PASSED**, Bridge 2.5.3 found |
| "Don't move to catalog" | **On** (`verdictHandoverOff: true`), set by the owner; read before and after the publication |
| Publication | Release `cmxsoouyy1k5ppf0hdw2qo5i3`, started 07:45:50.805 UTC, **PUBLISHED 07:45:55.719 UTC**; revision `cmxsooyrm1k64pf0h5i6u8pb5` serves archive `cmxsnlgea0z2wrj0hl2z7x3g6`. Page active and visible; content check PASSED (kept) |
| Not done | No update note, boost, partner distribution, metadata change or catalog submission |

Focused QA in the QA Tool on the hosted files (Chrome on Windows, test ads), before the publication:

| # | Check | Result |
| --- | --- | --- |
| 1 | Build check | PASS |
| 2 | Version and Bridge | PASS: Settings shows "Version 0.9.2"; Bridge 2.5.3 on `qa_tool`, both ad types supported; loading 2.06 s |
| 3 | A save made with the V0.9.1 code | PASS: Level 3 and 150 XP kept; the three matches under way (Old Maid Extended, Hearts, Hearts Deluxe) resume. The Coins differ by the daily gift given on loading, the same in V0.9.1 and V0.9.2 when run locally |
| 4 | Old Maid Extended, resumed from that save and played to the end | PASS: exactly three interstitials, on leaving the summaries of rounds 2, 4 and 6 |
| 5 | Results → Menu | PASS: no interstitial, back in the lobby |
| 6 | Play Again and Double Coins | PASS: interstitial on Play Again (locked, silent, one new match); rewarded watched: +45 Coins once (170 → 215); cancelled: nothing granted |
| 7 | Hearts and Hearts Deluxe | PASS: table statuses `3♥ Taken 16 Q♠`, `5♥ Taken -205 Q♠`; hand summaries with hearts counts, subtotals and Q♠ / J♦ values |
| | Pause, mute, both | PASS; no errors from the game |

Live smoke test after the publication, https://playgama.com/game/oc4sdc7nxnn3ux, Chrome on Windows: the game frame loads the V0.9.2
archive; Bridge 2.5.3 on `playgama` with both ad types supported; lobby, "Version 0.9.2" in Settings, a Crazy Eights match starts
and plays; no errors from the game. This visit counts in the analytics.

## Owner acceptance checklist

Use `npm run dev` or the production build in the `card-lounge-v092` worktree, with a player who has finished a first match.

| # | Check | Expected | Owner |
| --- | --- | --- | --- |
| 1 | Old Maid Extended, any number of players: play through the rounds | Ad opportunity after rounds 2, 4 and 6 only; none after 1, 3, 5, 7 | PASS |
| 2 | Old Maid Standard | As before: none between rounds | PASS |
| 3 | Any game: results → Menu | Straight to the menu, no ad | PASS |
| 4 | Any game: results → Play Again | As before: the ad may come (the Bridge decides how often) | PASS |
| 5 | Hearts: hand summary | Number of hearts per player, Q♠ marked; hand points and totals as before | PASS |
| 6 | Hearts Deluxe: hand summary | `n♥` with the hearts subtotal; Q♠ and J♦ each with its value; a bonus hand still shows its banner and explanation | PASS |
| 7 | One summary in Thai and one on a phone | Readable, nothing cut | PASS |
| 7a | Hearts and Hearts Deluxe during a hand, also on a phone in landscape | Each player's status shows `n♥`, the hand's points and Q♠ / J♦; it changes after each trick; the total stays on the name plate | PASS |
| 8 | Existing save | Continues with progress, Coins and collection unchanged | PASS |

**Result: PASS 9 of 9** (18 December 2026). The approved build is the archive above, unchanged since; the implementation was not changed
after acceptance.

- On `localhost:5528` (production build without Playgama) the Bridge runs in `mock` mode and supports neither interstitial nor
  rewarded ads, so no ad and no Double Coins appear there. Expected, not a regression (owner confirmed).
- The two remaining ad checks were accepted in AD LAB with the same V0.9.2 code (`/?engagement=historical` or `/?ads` on the
  dev server). The implementer's own AD LAB run, Old Maid Extended with four players: test interstitial after rounds 2, 4 and 6 only;
  Double Coins offered on the results (125 Coins).
- A summary reopened from the save has no interstitial, by design (A-66), so ad checks need a round that ends on screen.

Source review: GO (no P0, P1 or P2). Merged and tagged `v0.9.2`. Upload and publish only with the owner's explicit approval;
record the publication time above.
