# V0.8.0-C: Places and Characters

Authorized by the owner on 17 December 2026 (A-75). Branch `feat/v0.8.0-c-places-characters` from `4f750de`. Artwork: [production notes](v0-8-0-c-art-pilot.md).

## Status

**Completed. Finally approved by the owner on 17 December 2026 (A-77)** at `b0aa9e3fcdb40b4385c699b2720b97452b26d61c` and merged into `main`.
Not tagged, packaged, deployed or uploaded.

| Check | Result |
| --- | --- |
| Automated tests | 638 of 638 (635 before; 3 new, 2 adapted: the gate test, and twelve opponents instead of six) |
| Type check, production build, playtest build | Pass |
| Production build in headless Chrome, 1366×768, 412×915, 360×640, English and Thai | Pass: bought and used Places and Chloe, right prices, kept after a reload, six version 1 matches kept, no console errors |
| Every new Place at the lobby and one table, new Characters seated | Pass, 1366×768 and 412×915, in the artwork preview with the same files |
| Owner playtest | **Pass**, 7 of 7, Samsung Galaxy S24 portrait and landscape included |
| Independent final review (Astra) | **Go**; P0 0, P1 0, P2 0, P3 1 (P3-01, below); no fix required. All 26 items and 59 production artwork assets verified |

## What changed

- **36 picture files** in `src/assets`: six Places (landscape, portrait, thumbnail) and six Characters (Normal, Happy, Surprised).
- **`ART_PENDING` is empty**, so all 26 items are offered in a normal build. The gate itself stays, for items added later.
- **Enchanted Café** (Thai: คาเฟ่ต้องมนตร์) replaces the name Magic Library. The id `magic-library`, level 15 and saves stay.
- **All twelve Characters take seats** in new matches. Saved matches keep their friends.

Prices, levels, rewards, game rules, AI, ads, save version and dependencies are unchanged.

## To know

- **Size:** the unpacked build grows from about 2.7 to 5.4 MB. A player downloads only the Place in use; the thumbnails load with the Places tab.
  The new portraits add about 440 KB, loaded after the lobby appears.
- **New marks:** a player whose Collection was last opened at level 10 or higher owns Ethan at once, without a "New" mark. The same holds for the
  other level items. This is the behaviour approved in V0.8.0-B.
- **D-13 is closed** without a code change: no item lacks art, so a saved unlock always names an item that can be used.
- **O-18 stays open:** AI-made artwork and Playgama's requirement 4.3.1.
- **V0.8.1** is being built on `173ad25` in its own branch and also changes `Progress.tsx` and the text catalogs. This phase touches one line in
  each catalog and not `Progress.tsx`.

## For the V0.8.1 integration

Not blocking V0.8.0-C (A-77); to be handled when V0.8.1 is integrated on top of this version:

- **P3-01** of Astra's final review, assigned to the V0.8.1 integration by the owner. Its wording is in the review report, not repeated here.
- Found in the review of V0.8.1 (`6bab014`): two Next Goal expectations in `src/profile/engagement.test.ts` (lines 145 and 159) assume that the
  new items are unavailable. The two branches merge without conflict, but those tests fail until they are updated; the game is right.

## Owner playtest (passed)

1. Open the Collection. Do all Characters and Places have their own picture, and no "Coming soon" or "Test art"?
2. Buy and use a Place and a Character. Is the room right in the lobby and at a table, upright and sideways?
3. Start a new match. Do new friends join, and do their faces change?
4. Is Enchanted Café named correctly in English and Thai?
5. Reload and continue an older match. Is everything still there?
