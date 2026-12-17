# V0.8.1 Engagement & Missions

## Status

Implemented on `feat/v0.8.1-engagement` from finalized V0.8.0-B commit `173ad25801202d3c89e532b9b60dcd025e365456`. The review corrections (`f624a58`) are integrated with the finalized V0.8.0-C (`0d71d4a`). **Awaiting the owner's playtest and Astra's independent final review.** Not merged into `main`, tagged, packaged, deployed or uploaded.

- Daily Login adds 50 Coins for a new eligible UTC day from Bridge time. Failed or delayed time can retry without delaying Play Now.
- Fifteen lifetime missions pay up to 2,000 Coins. Existing Records and restored unpaid completions are included once at startup. Newly earned match missions update the wallet, Records and payment markers in one save.
- V2 gains optional `profile.engagement` and a match's optional `missionCoins` receipt. Match Double Coins continues to read the original base reward. The new fields carry no XP.
- EN/TH Missions, Next Goal, and reward summaries use the existing Collection catalog and Modal. V0.8.0-C still owns asset activation and Place naming.

## Verification

- Focused corrections: 22/22 tests across Daily Time, Engagement and the existing Hearts simulations. Type checking passed. The affected Hearts test uses the neighboring simulation's 30-second timeout.
- Headless Chrome at 320×568 in English and 360×640 in Thai: the gift leaves the Lobby controls clear, Missions has a distinct checklist icon, returning from simulated overnight sleep pays once without a reload, and unavailable time recovers.
- **Integrated candidate:** 650 of 650 tests, type check and production build passed. The bundle contains neither the engagement nor the ad lab.
- The merge had no conflict. Two Next Goal expectations were updated for the larger catalog: with 350 Coins the goal is Kai, and nothing is left only when every item is owned. The algorithm is unchanged.
- Production build in headless Chrome, six window sizes, English and Thai: historical missions and the gift pay 475 Coins once, also after a reload. With the page hidden, the clock a day ahead and the monotonic clock stopped, the next gift arrives on return, once.

### Open findings of the integration

- **Version label over a game tile.** On a phone in landscape (780×360, 844×390) the Next Goal line pushes the tiles down, and the version label covers part of the President tile. At 780×360 the Lobby is also 15 px too tall. V0.8.0-C has neither. Related to requirement 1.6.4.
- **Tiles move with the gift message.** The message takes its own line for 2.7 seconds, so the game tiles move down by 40 to 73 px and back. A tap at that moment can hit another tile. Play Now does not move.

## Owner playtest

Use the isolated development server at `http://127.0.0.1:5518/`. Each fixture stores its progress in its own sessionStorage key. Open a fresh tab from the address bar for a fresh run. The controls and mock ads are development-only.

| Fixture | Check |
| --- | --- |
| `?engagement=sleep` | Start at 50 Coins. Open Engagement playtest, press **Simulate sleep**, then **Resume**. The same page should show 100 Coins. Repeat the two presses and confirm the balance stays at 100. |
| `?engagement=clean` | Play Now responds while the daily gift appears. Reload leaves the balance unchanged. Enable Time unavailable, then advance to the next UTC day. Clear Time unavailable and check that the gift arrives automatically. |
| `?engagement=historical` | Open Missions. Historical progress pays 425 Coins and the daily gift pays 50. Reload leaves the total at 475. |
| `?engagement=final` | Continue and play the 7♥. Open Results and check the 275-Coin mission receipt. Complete the mock rewarded ad and check that it adds 45 Coins. Reload and reopen Results to check the retained breakdown. |

Check readability and prompt placement on a physical phone in English and Thai. Verify the normal build on the real host for Bridge UTC time, storage durability and live analytics.

The Bridge caches a server offset. After suspension, a fresh forward Bridge sample can re-anchor elapsed time. The saved UTC day still prevents duplicate and backward-day payouts. Forward device-clock manipulation after suspension remains an accepted risk for this reward. A malformed payment ledger conservatively suppresses uncertain historical payments. Hosted write durability and concurrent stale-tab behavior follow the existing save contract.
