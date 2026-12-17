# V0.8.1 Engagement & Missions

## Status

Implemented on `feat/v0.8.1-engagement` from finalized V0.8.0-B commit `173ad25801202d3c89e532b9b60dcd025e365456`. The focused independent review corrections are ready for handoff. Opus owns the V0.8.0-C integration and the two catalog-dependent Next Goal test updates. The Next Goal algorithm is unchanged.

- Daily Login adds 50 Coins for a new eligible UTC day from Bridge time. Failed or delayed time can retry without delaying Play Now.
- Fifteen lifetime missions pay up to 2,000 Coins. Existing Records and restored unpaid completions are included once at startup. Newly earned match missions update the wallet, Records and payment markers in one save.
- V2 gains optional `profile.engagement` and a match's optional `missionCoins` receipt. Match Double Coins continues to read the original base reward. The new fields carry no XP.
- EN/TH Missions, Next Goal, and reward summaries use the existing Collection catalog and Modal. V0.8.0-C still owns asset activation and Place naming.

## Verification

- Focused corrections: 22/22 tests across Daily Time, Engagement and the existing Hearts simulations. Type checking passed. The affected Hearts test uses the neighboring simulation's 30-second timeout.
- Headless Chrome at 320×568 in English and 360×640 in Thai: the gift leaves the Lobby controls clear, Missions has a distinct checklist icon, returning from simulated overnight sleep pays once without a reload, and unavailable time recovers.
- The full suite, production build and production bundle inspection are deferred to the integrated candidate. The playtest controls still load through the existing development-only entry point.

## Owner playtest

Use the isolated development server at `http://127.0.0.1:5517/`. Each fixture stores its progress in its own sessionStorage key. Open a fresh tab from the address bar for a fresh run. The controls and mock ads are development-only.

| Fixture | Check |
| --- | --- |
| `?engagement=sleep` | Start at 50 Coins. Open Engagement playtest, press **Simulate sleep**, then **Resume**. The same page should show 100 Coins. Repeat the two presses and confirm the balance stays at 100. |
| `?engagement=clean` | Play Now responds while the daily gift appears. Reload leaves the balance unchanged. Enable Time unavailable, then advance to the next UTC day. Clear Time unavailable and check that the gift arrives automatically. |
| `?engagement=historical` | Open Missions. Historical progress pays 425 Coins and the daily gift pays 50. Reload leaves the total at 475. |
| `?engagement=final` | Continue and play the 7♥. Open Results and check the 275-Coin mission receipt. Complete the mock rewarded ad and check that it adds 45 Coins. Reload and reopen Results to check the retained breakdown. |

Check readability and prompt placement on a physical phone in English and Thai. Verify the normal build on the real host for Bridge UTC time, storage durability and live analytics.

The Bridge caches a server offset. After suspension, a fresh forward Bridge sample can re-anchor elapsed time. The saved UTC day still prevents duplicate and backward-day payouts. Forward device-clock manipulation after suspension remains an accepted risk for this reward. A malformed payment ledger conservatively suppresses uncertain historical payments. Hosted write durability and concurrent stale-tab behavior follow the existing save contract.
