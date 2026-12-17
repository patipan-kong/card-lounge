# V0.8.1.1: Card Tables and more card backs

Scope approved by the owner on 17 December 2026 (A-76), amended the same day (A-81): the tables are painted. **Status: completed,
Collection Freeze (A-83).** Approved implementation `597654d2835f5775553510ee4e3af6839eceae31`, reviewed at
`9b76bafe09309c259b1869fbcb24d3fdfbc7977d`, branch `feat/v0.8.1.1-collection`, from `9aa9a8f`. It ends before V0.8.2, so that the new names are
translated once.

| Item | Kind | Unlock |
| --- | --- | --- |
| Café Oak | Table | Default |
| Walnut | Table | 160 Coins |
| Picnic Gingham | Table | 320 Coins |
| Blue Mosaic | Table | 640 Coins |
| Moonlit Marble | Table | Level 8 |
| Matcha Garden | Card back | 90 Coins |
| Palm Breeze | Card back | 180 Coins |
| Snowflake | Card back | 360 Coins |
| Aurora | Card back | Level 25 |

The catalog grows from 26 to 35 items and from 8,420 to 10,170 Coins.

- **Tables:** painted, image-generated WebP artwork (A-81), under O-18. **Card backs:** small SVG files drawn for this project.
- **Default table:** light café oak. The felt weave and the faint card suits, which looked like a casino, are gone on every table.
- **Each game keeps its own colour** as a centre mat, on every table (A-81; the inner ring of A-76 is dropped).
- **Unchanged:** table shape, card positions, existing items, ownership, prices, unlock levels and match rewards.
- **Readable everywhere:** cards and texts clear on every table, in all seven Places and six games, on phone and computer.
- **Save:** `equipped.table` exists since version 1 and holds `green`; an unknown value becomes the default, so old saves show Café Oak. Confirmed:
  no new save version.

Afterwards the catalog is frozen for the first Sandbox release. Victory effects, themed presets, avatar frames and other categories wait for
Sandbox data.

## Implementation

- **Catalog:** `economy.ts` has the prices and levels, `collection.ts` the new slot `table`. Buying, level unlocks, New tags, level-up messages and the
  Next Goal read the catalog, so none of them changed.
- **Table art:** `.felt` keeps its size and position. Its picture is stretched over the same rounded shape, so the painted rim follows the table at
  every window size. The plain table colour shows until the picture is there.
- **Mat:** only as large as each game's cards need, so that the rim stays in view. Sum Ten's tray and Old Maid's hand to draw from are the mat
  themselves. Crazy Eights' green is slightly calmer.
- **Text for V0.8.2 to translate:** `reward.unlockedTable`, `collection.tables`, `collection.tableNote`, `item.matchaGarden`, `item.palmBreeze`,
  `item.snowflake`, `item.aurora` and five `tabletop.*` names are new; `collection.backNote` now also names level 25.

## Owner acceptance

Verdict of the owner on 17 December 2026: **PASS**, for `597654d2835f5775553510ee4e3af6839eceae31` (A-82). Later commits on this branch are documentation only.

Approved visual direction, as implemented:

| Item | Direction |
| --- | --- |
| Tables in general | Painted tops with a visible rim and their own ornaments; a mat in the game's own colour in the middle |
| Café Oak | Light oak planks in warm sunlight; carved rope rim with coffee beans, leaves and a coffee cup. The default |
| Walnut | Dark polished walnut burl; carved leaves, gold berries, gold plates and a thin gold line |
| Picnic Gingham | Pink and cream gingham cloth with a lace edge; woven basket rim with ribbons, strawberries and daisies |
| Blue Mosaic | Small pale blue tiles, slightly less bright and saturated than the concept; wave mosaic rim in gold with shells and pearls |
| Moonlit Marble | Midnight blue marble with violet veins; silver and gold rim with moonstones, moon phases and stars |
| Matcha Garden | Bowl of matcha and tea leaves on soft green |
| Palm Breeze | Palm on a small island, low sun and sea on an orange to coral sky |
| Snowflake | One large white snowflake with small ones in the corners, on ice blue |
| Aurora | Green and violet northern lights over mountains, on a dark blue night sky |

The catalog stays at 35 items, 10,170 Coins: 10 card backs, 13 characters, 7 Places and 5 tables.

## Independent final review and Collection Freeze

Astra, 17 December 2026, at `9b76bafe09309c259b1869fbcb24d3fdfbc7977d`: **Go**. P0, P1, P2 and P3: 0 each. No required fixes. 146 of 146 independent focused
tests passed. The 654 of 654 tests, type check and production build below were not repeated for the finalization, which changes documentation only.

**Collection Freeze (A-83):** 35 items in four categories; everything sold for Coins costs 10,170 in total. Items, names, artwork, prices and
unlock levels change only through a separate approved task. Translating the names in V0.8.2 is not a change of the catalog.

## Handoff to V0.8.2 localization

Start from `main` with A-83 in the decision log. Compared with the preparation base `0d71d4a`, the English and Thai catalogs grew from 384 to 420 texts.
The ten drafts on `codex/v0.8.2-global-localization` (`1fe9abb`) hold 346 each and no key that is gone, so **74 texts are missing in each**:

| Group | Texts | Source |
| --- | --- | --- |
| Deferred Collection, item, Place and Records texts, without the removed `records.streakValue` | 37 | Preparation base |
| New in V0.8.1: `daily.*`, `mission.*`, `goal.*`, `records.winRate`, `records.percent`, `records.bestStreak` | 25 | A-80 |
| New in V0.8.1.1 (below) | 12 | A-83 |

- **New in V0.8.1.1:** `reward.unlockedTable` (keep `{item}`), `collection.tables`, `collection.tableNote`, `item.matchaGarden`, `item.palmBreeze`,
  `item.snowflake`, `item.aurora`, `tabletop.cafeOak`, `tabletop.walnut`, `tabletop.picnicGingham`, `tabletop.blueMosaic`,
  `tabletop.moonlitMarble`.
- **Source text changed since the preparation base:** `records.streak`, `records.empty` and `collection.backNote` (now levels 2, 5 and 25). Use the
  text on `main`.
- **Names:** `place.magicLibrary` is Enchanted Café. `item.aurora` is a card back and `place.auroraLounge` a Place; keep them distinct.
- **Tight places:** the four Collection tabs at 320 to 390 px wide, and the names on the item tiles. English and Thai fit; longer languages need a look.

## Verification

- 654 of 654 tests, type check and production build pass. Later changes were CSS only; type check and build were repeated.
- Production build in headless Chrome: 35 combinations (every table in every Place, rotating the six games and six window sizes): right picture for
  the orientation, only the room and one table picture loaded, no scrolling, no errors.
- Mat against rim, six games at ten sizes from 320×568 to 1920×1080: clear on the normal rims; see the limits for Blue Mosaic.
- Collection in English and Thai at five sizes: 10, 13, 7 and 5 items, nothing cut off. Buy, use and reload tested on phone and computer.

## Known limits

- Blue Mosaic has the thickest rim. In short sideways windows (600 px high or less) the mat reaches up to 14 px over it, most in Sum Ten at
  640×360. Cards and texts stay readable; moving them was not allowed.
- A player already at level 8 or 25 owns the new level item at once, but gets no New tag for it, as with the Places in V0.8.0.
- The friend's name plate and, with six players in Old Maid, the plates of three friends cover parts of the upper rim.
- Older than this version: on a phone, the last card in Hearts' "Cards passed" list reaches 13 px past its panel. Deferred to V0.9.0 Final Polish
  (A-82).
- The pictures are image-generated. O-18 stays open and must be settled before a release.

## Owner playtest

Development fixtures, separate from the normal save: `/?engagement=shop` (2,000 Coins, 5 XP below level 8) and `/?engagement=collector` (everything).

| # | Check | Expected |
| --- | --- | --- |
| 1 | Open your own save and start any game | Café Oak; Coins, items and saved matches as before |
| 2 | `shop`: Collection, Tables. Buy one | Coins go down by the price; the table is in use at once and after a reload |
| 3 | `shop`: finish one round of any game | Level 8: Moonlit Marble is announced, marked New and can be used |
| 4 | `collector`: each of the five tables, on computer and phone, upright and sideways | Beautiful, clearly different, worth its price; ornaments in view |
| 5 | `collector`: one table in all six games | The game's own colour is easy to recognise; cards and texts are easy to read |
| 6 | `collector`: the four new card backs on a table | Clear and attractive, also small in the friends' hands |
| 7 | Play one full match on your favourite table | Nothing distracts; moves, rewards and speed as before |
