# V0.7.0: Minimum Monetization

Owner's hybrid specification of 16 December 2026 (A-66). Branch `feat/v0.7.0-minimum-monetization` from `53ea010` (`v0.6.0`).

## Status

**Finalized on 17 December 2026 (A-67).** Merged into `main`, tag `v0.7.0`. Not uploaded to Playgama.

| Check | Result |
| --- | --- |
| Owner human playtest | Completed, **GO** |
| Independent review (Astra 6.3) | `814c1d5`: CONDITIONAL GO, two findings; `87b1159`: **GO**, both resolved |
| Approved build | `87b1159`; later commits change documentation only |
| Automated tests | 614 of 614 (555 before, 59 new) |
| Type check, production build | Pass |
| Browser, mocked SDK events | Pass: 1366×768 English Normal, 360×640 Thai Fast, 640×360 English Fast; results layout in both languages at all three sizes |
| Playgama QA Tool, real Bridge 2.5.3, headless desktop Chrome | Pass on the first candidate `814c1d5`: reward, cancellation and interstitial. **Not verified on a real host with the approved build `87b1159`** |
| Physical phone (by the implementer), Sandbox | Not done |
| Artifact | `card-lounge-playgama-0.7.0.zip`, 2,036,635 bytes |
| SHA-256 | `aeba44fc2ad2056d25941ed643fe69e6e6ae12c398e1f317269578a771cebc85` (the reviewer's own rebuild is identical; the first candidate was `f348fe33…`) |

`src/games`, `src/core`, `src/match` and `src/profile/economy.ts` are identical to V0.6.0. No new dependency; save version still 1.

**Minimum Monetization Freeze:** placements, the first-match rule, Double Coins and the ad lifecycle change only through a separate
approved task. The Gameplay, Visual Design, Basic SFX, Progression & Economy Freeze stays.

## What it does

Placement table, first-match rule and Double Coins rules: [product-spec §9](../product-spec.md). Request lifecycle and known
limits: [architecture](../architecture.md), Playgama integration. Events and metrics: [analytics](../analytics.md).

| Part | File |
| --- | --- |
| One request at a time, the lock, event order, missed endings | `src/platform/ads.ts` |
| Where a break is, first completed match, markers | `src/profile/ad-breaks.ts` |
| `doubleCoins(save, game, matchId)` | `src/profile/settlement.ts` |
| Navigation, reward and analytics | `src/ui/ad-flow.ts` |
| The offer on the results | `DoubleCoins` in `src/ui/Progress.tsx` |

**Saved markers.** `adBreaksUsed`, unused until now, holds the last round whose boundary is used up. One optional field is new:
`doubleUsed`, set when a Double Coins ad opens. `coinsDoubled` alone says that the bonus was paid. So a request that failed early
suppresses the interstitial, keeps the retry, and pays nothing.

## Review corrections (16 December 2026)

Independent review of `814c1d5`: CONDITIONAL GO, one P2 and one P3. Both are corrected.

- **P2-01, an ad could be requested while paused or hidden.** The offer is now disabled together with the other result buttons. A press
  while paused or hidden does nothing. The state is read again after the save and directly before the Bridge is called; if the game is paused
  or hidden then, no ad is requested, and the game waits until it can be played. The offer stays for another try, and an interstitial's way on
  runs once. A rewarded ad that was never requested no longer takes the place of the interstitial.
- **P3-01, `requested` was sent before the save.** It is now sent when the Bridge is called. An unconfirmed save, a pause and a hidden page
  are reported as `unavailable`, with the reason in `ad_unavailable` (new reason `paused`).

Reproduced in both production builds with a mocked SDK (after: at 1366×768 and 360×640):

| Case | `814c1d5` | Corrected |
| --- | --- | --- |
| Double Coins pressed while paused | enabled, 1 SDK call | disabled, 0 calls |
| Paused during the save before a rewarded ad | 1 call | 0 calls; retry after the resume pays once |
| Hidden during the save before an interstitial | 1 call, `requested` | 0 calls, `unavailable` (`paused`); one new match once visible |
| Save not confirmed in 3 seconds | 0 calls, `requested` | 0 calls, `unavailable` (`unsaved`) |

The QA Tool check above was made with `814c1d5` and was not repeated.

## Choices made where the specification left room

1. **The offer is used up when the ad opens**, not when it closes. A reload in the middle of an ad therefore does not bring the offer
   back. The bonus is still paid if `rewarded` follows.
2. **A failed storage confirmation skips the ad.** If the platform does not confirm the save within `persistNow`'s three seconds, the
   player simply goes on. Double Coins then shows "The ad did not start".
3. **A V0.5.x player without Records counts as new** once: completed matches from before V0.6.0 were not recorded.
4. **A short "One moment…"** appears at the top after 0.7 seconds of waiting for an interstitial, so that a locked screen is explained.
5. **Rows of five and six player results are slightly lower** while the offer is shown on screens up to 880 pixels high, so that Play again
   stays in view.
6. **Event data** beyond the five approved names is listed in [analytics](../analytics.md).

## Bridge 2.5.3

Separate commit `18d2a18`. It was the latest npm release on 16 December 2026. The advertisement states, frequency rules, pause and
storage code match 2.5.1. The page defaults changed: text selection is now blocked, and the `overscroll-behavior` rule covers
`html, body` only. Touch play and touch scrolling of the Records were checked.

## Seen in the QA Tool

- Rewarded: `loading`, `opened`, pause on, `rewarded`, `closed`, pause off. The bonus was paid once.
- Cancelled: `loading`, `opened`, pause on, `closed`, pause off. No bonus; the offer was gone.
- Interstitial on Play again: `loading`, `opened`, pause on, `closed`, pause off. One new match started.
- After a rewarded ad, Play again started the next match without an interstitial.

## Owner playtest observations

Future improvement candidates, not V0.7.0 defects:

- Old Maid Extended: an interstitial after the first round felt slightly premature. The real Playgama frequency is still to be seen (D-04).
- Old Maid: a Discard All Pairs action would save repeated manual selection (D-10).
- More engagement and localization features are wanted before the Sandbox submission (D-09).

## Known limitations (accepted)

- An ad that the provider never ends keeps the game locked until a reload (O-16). Nothing earned is lost.
- Bridge events carry no request id; see [architecture](../architecture.md).
- A player who plays a single match sees no interstitial. Mention this in the submission notes, as requirement 2.1.2 asks for them.
- With five winners, a streak and a level at 640×360, the results scroll by 7 pixels. All buttons stay in view.
- `play_again_clicked` is sent after the interstitial, so a player who closes the page during the ad is not counted.

## To verify in the Sandbox

1. Event order, real frequency, and how often the Bridge holds an ad back. The Sandbox may differ from playgama.com.
2. Phones: focus, sound and rotation after an ad; whether the game resumes without an extra tap.
3. Whether an ad ever stays in `loading` or `opened` (O-16).
4. How long `persistNow` takes on the live host.
5. Custom and advertisement events in the console, with or without a public token (O-11).

## Owner playtest

Run `npm run dev` and open `/?ads`. The **AD LAB** panel on the left chooses what the next ad does and lists every event. It is not in
the release build. It imitates the order of events, not the look of real ads. Saves on this address are separate.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Clear the site data, finish a first Crazy Eights Quick | The offer shows the bonus and the total; leaving shows **no** ad |
| 2 | On a result, watch the ad to the end | The bonus is added once; leaving shows no ad |
| 3 | Choose "no ad", press the offer, then choose "plays" and press again | A short message, then a normal ad |
| 4 | Press "Close early" | No bonus, base Coins kept, no second offer; leaving shows no ad |
| 5 | Finish a second match, press Play again without watching | One ad, then exactly one new match |
| 6 | Play Crazy Eights Extended for two or three rounds | An ad after each round. Tick "Bridge spacing" to feel the normal distance |
| 7 | Reload on a round summary, resume, go on | No ad for that round |
| 8 | Repeat 2 and 5 on a phone, upright and sideways, in Thai and English | All buttons visible, text reads naturally |
| 9 | Choose "stuck loading", then leave a result | The game waits with "One moment…"; a reload keeps all Coins |

Please judge above all: do the ads disturb the wish to play again?

## Audio backlog (V0.9.0, A-68)

Sound effects and requirement 3.3.2 (O-15): verify with Playgama first. No sound was changed here.
