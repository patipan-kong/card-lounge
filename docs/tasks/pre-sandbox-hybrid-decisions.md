# Pre-Sandbox expansion: the owner's final Hybrid decisions

Approved on 17 December 2026 (A-69). This page holds the values; each phase still needs its own authorization.
Background: [expansion specification](pre-sandbox-expansion-spec.md) and [economy supplement](pre-sandbox-economy-supplement.md).

| Part | Phase | State |
| --- | --- | --- |
| Living Lobby, Old Maid Discard All Pairs | 0.8.0-A | **Completed** (A-70, [report](v0-8-0-a-living-lobby.md)) |
| Collection architecture, save compatibility | 0.8.0-B | **Completed** (A-72, [report](v0-8-0-b-collection-architecture.md)) |
| Places and Character assets | 0.8.0-C | **Completed** (A-77, [report](v0-8-0-c-places-characters.md)) |
| Daily Login, missions, Next Goal | 0.8.1 | Completed, frozen (A-80) ([report](v0-8-1-engagement.md)) |
| Five Card Tables, four card backs (A-76, A-81) | 0.8.1.1 | **Completed**, Collection Freeze (A-83) ([report](v0-8-1-1-tables-card-backs.md)) |
| 12 languages, language selector | 0.8.2 | **Completed**, Localization Freeze (A-86); native-language review stays open as a publication gate ([report](v0-8-2-global-localization.md)) |
| Music, sound effects, compliance, Sandbox RC | 0.9.0 | **Owner accepted** (A-88), waiting for the independent final RC review ([report](v0-9-0-sandbox-rc.md)) |

18 December 2026 stays a flexible Sandbox target. Quality comes first.

## Collection (implemented in 0.8.0-B, without the final art)

| Place | Unlock | | Character | Unlock |
| --- | --- | --- | --- | --- |
| Cozy Café | Default | | Kai | 400 Coins |
| Sakura Café | 400 Coins | | Ruby | 400 Coins |
| Beach Club | 800 Coins | | Hugo | 800 Coins |
| Mountain Lodge | 1,200 Coins | | Chloe | 800 Coins |
| Starlight Rooftop | 2,000 Coins | | Ethan | Level 10 |
| Magic Library | Level 15 | | Luna | Level 20 |
| Aurora Lounge | Level 30 | | | |

Magic Library will be named **Enchanted Café** from 0.8.0-C, with the same id and level (A-73).

Existing Characters, card backs, prices and levels stay. Everything sold for Coins costs 8,420 in total. Cosmetic only.

## Engagement (completed in 0.8.1, frozen)

- Daily Login: 50 Coins, automatic.
- First completed match: 25 Coins per game.
- First win: Crazy Eights and Sum Ten 50, Old Maid and President 75, Hearts and Hearts Deluxe 100.
- Matches completed: 10, 20 and 50 for 200, 400 and 800 Coins. All missions together: 2,000 Coins.
- Missions are paid automatically, and earlier Records count.
- The next goal is visible in the Lobby and on the results.
- Match rewards and the XP curve stay.

## Monetization (unchanged, A-67)

- Match Double Coins stays the only rewarded ad; the interstitial placements stay.
- Before the Sandbox: no Daily Login double, Coin-to-XP exchange, coupons, XP ads, free Coin ads or other rewarded placement.
- After it, if the data justify them: the Daily Login double is the first candidate. The exchange is deferred to V0.9.x; 3:1 and
  4:1 are candidates, not approved values.

## Languages (not implemented)

English, Thai, Simplified Chinese, Japanese, Korean, Arabic, Russian, Vietnamese, German, French, Spanish, Portuguese, with a
prominent selector of its own. Arabic is right-to-left where that suits the interface, without reversing the card table.

## Audio (not implemented)

Two music tracks (lobby, gameplay), eight compliant sound effects, separate saved switches. Playgama's rules are checked again
before release.

## Open

Nothing. O-17 is settled: save version 2 with a migration (A-71).
