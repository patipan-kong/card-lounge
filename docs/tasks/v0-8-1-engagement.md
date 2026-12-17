# V0.8.1 Engagement & Missions

## Status

Implemented on `feat/v0.8.1-engagement` from finalized V0.8.0-B commit `173ad25801202d3c89e532b9b60dcd025e365456`. Awaiting owner playtest and independent review. Integrate the finalized V0.8.0-C assets before release.

- Daily Login adds 50 Coins for a new eligible UTC day from Bridge time. Failed or delayed time can retry without delaying Play Now.
- Fifteen lifetime missions pay up to 2,000 Coins. Existing Records and restored unpaid completions are included once at startup. Newly earned match missions update the wallet, Records and payment markers in one save.
- V2 gains optional `profile.engagement` and a match's optional `missionCoins` receipt. Match Double Coins continues to read the original base reward. The new fields carry no XP.
- EN/TH Missions, Next Goal, and reward summaries use the existing Collection catalog and Modal. V0.8.0-C still owns asset activation and Place naming.

## Verification

- Full suite: 644 passed with one existing Hearts simulation reaching the 5-second timeout. The Hearts simulation file passed all ten tests in isolation, including the timed-out case.
- Type check and production build passed. The final application bundle excludes the engagement and ad labs.
- Headless Chrome, 320×568: Play Now target and Lobby controls, all 15 missions, offline retry, same-day reload, next UTC day, three simultaneous mission payouts, base-only Double Coins and restored Results.

## Owner playtest

Use the isolated development server at `http://127.0.0.1:5516/`. Each fixture stores its progress in its own sessionStorage key. Open a fresh tab from the address bar for a fresh run. The controls and mock ads are development-only.

| Fixture | Check |
| --- | --- |
| `?engagement=clean` | Play Now responds while the daily gift appears. Reload leaves the balance unchanged. Enable Time unavailable, then advance to the next UTC day. Clear Time unavailable and check that the gift arrives automatically. |
| `?engagement=historical` | Open Missions. Historical progress pays 425 Coins and the daily gift pays 50. Reload leaves the total at 475. |
| `?engagement=final` | Continue and play the 7♥. Open Results and check the 275-Coin mission receipt. Complete the mock rewarded ad and check that it adds 45 Coins. Reload and reopen Results to check the retained breakdown. |

Check readability and prompt placement on a physical phone in English and Thai. Verify the normal build on the real host for Bridge UTC time, storage durability and live analytics.

The Bridge caches a server offset. A large discrepancy against monotonic elapsed time defers Daily Login until the clock is consistent or the page reloads and synchronizes again. A malformed payment ledger conservatively suppresses uncertain historical payments. Hosted write durability and concurrent stale-tab behavior follow the existing save contract.
