# V0.8.0-B: Collection architecture and save compatibility

Authorized by the owner on 17 December 2026 (A-71). Branch `feat/v0.8.0-b-collection-architecture` from `1a68b81`.

## Status

**Completed. Approved by the owner on 17 December 2026 (A-72)** at `c8f5cb3f9124d593133075211ae07a1fb88fa544` and merged into `main`.
Not tagged, packaged, deployed or uploaded.

| Check | Result |
| --- | --- |
| Automated tests | 635 of 635 (625 before; 12 new, 2 replaced) |
| Type check, production build, playtest build | Pass |
| Browser smoke test (headless Chrome, mocked SDK) | Pass |
| Owner playtest | **Pass**, 5 of 5 |
| Independent technical review (Astra 6.3) | **Go**; no P0, P1 or P2 finding. P3-01 accepted as non-blocking (D-13) |

Game rules, AI, match rewards, the XP curve, Records, ads, analytics names, the lobby and sounds are unchanged. No new dependency or asset.

## O-17: save version 2

Every release since V0.4.0 refuses to write over a save with a higher version number. To compare the choices, V0.7.0's own loader was run on
the same save, with all six matches, three of them seating a new character:

| Save given to V0.7.0 | What it does |
| --- | --- |
| Version 1, new items owned and equipped, old opponents | Loads; keeps the unknown ids; shows the cat |
| Version 1, new characters at three tables | **Discards the three matches and writes the save back without them** |
| Version 2, same content | Says that a newer version saved it, starts with a temporary default, **writes nothing** |

An older build can meet a newer save through a rollback, a cached page or a second device. Version 1 would lose matches there, so the version is now 2.

- **Migration:** version 1 is converted in memory when it is read. Only `equipped.place` (Cozy Café) is added; everything else is copied. It is
  written with the next ordinary write, and repeating it gives the same result. No reward is paid for it.
- **Newer saves:** the same protection now applies from version 3.
- **Rollback limit:** after the first write, V0.7.0 or older shows a new game and stores nothing until the newer version is back. The progress
  is safe but not reachable in between.
- **Not protected, as before:** an old page still open in another tab, with a version 1 save in memory, can write over the newer one.

## What was built

- **Catalog:** 6 card backs, 13 characters and 7 places; 26 items and 8,420 Coins. Prices and levels are in `economy.ts`.
- **One set of functions** for all three kinds: buying, owning, equipping, level unlocks and "New" marks (`collection.ts`). A purchase equips
  the item; Coins, ownership and use change in one write. A second purchase, too few Coins or a level item change nothing.
- **Level items** follow from the level, so existing players have them at once. Items at or below the level at which a player last opened the
  Collection carry no "New" mark.
- **Characters** `c7` Kai, `c8` Ruby, `c9` Hugo, `c10` Chloe, `c11` Ethan, `c12` Luna. Opponents are distinct, never the player's own character,
  and stay with a saved match.
- **Places:** the equipped place sets two CSS variables that `.lounge` uses in the lobby and at every table, and `data-place` on `.app` for later
  decoration. A place without both pictures shows the Cozy Café.

### Items without final art

`src/profile/pending-art.ts` lists the twelve new items that have none.

- **Normal build** (`npm run build`, and so the Playgama package): they show "Coming soon". They cannot be bought, used or announced, and the
  characters take no seat. A save that already uses one shows the default and keeps the item.
- **Playtest build** (`npm run build:playtest`, into `dist-playtest`) and the dev server: they can be bought and used, marked "Test art". The new
  characters still do not play as opponents.

A test compares the list with the files, so neither can be forgotten.

## Verification

- **Saves:** a version 1 save with all six matches loads with the profile, Records, settings, matches and payment markers equal; malformed
  fields cost only themselves; all six slots keep new characters; a newer version is not written over.
- **Collection:** approved prices and levels, purchases, duplicates, too few Coins, several levels at once, existing high-level players, the
  fallbacks, and the rules for a normal build. Opponents are distinct with six and with twelve characters.
- **Browser:** version 1 save to purchase to reload in the playtest build at 1366×768, 640×360, 412×915, 360×640 and 320×568, in English or
  Thai; the normal build at 412×915. A saved Old Maid match kept the cat after Kai was bought.

## Asset manifest for V0.8.0-C

**Decided for V0.8.0-C, not implemented (A-73):** Magic Library is renamed **Enchanted Café**. Its id and folder stay `magic-library`, and it still
unlocks at level 15. The owner approved the first landscape concept.

Put the files in `src/assets`; they are found by name. Then delete the id from `pending-art.ts`. Sizes are those of the Hybrid specification.

| Characters | Folder | Files |
| --- | --- | --- |
| `c7` Kai, `c8` Ruby, `c9` Hugo, `c10` Chloe, `c11` Ethan, `c12` Luna | `characters/kai`, `ruby`, `hugo`, `chloe`, `ethan`, `luna` | `normal.webp`, `happy.webp`, `surprised.webp` |

320×320, transparent, 25–39 KB each, from a 1024×1024 master. Head and shoulders, with the camera and light of the existing six; only the face
changes between moods. Fallback: the lounge cat. The frame colours in `characters.ts` are provisional.

| Places | Folder | Files |
| --- | --- | --- |
| `sakura-cafe`, `beach-club`, `mountain-lodge`, `starlight-rooftop`, `magic-library`, `aurora-lounge` | `lounges/<id>` | `landscape.webp`, `portrait.webp`, `thumb.webp` |
| `cozy-cafe` (default, has both rooms) | `lounges/cozy-cafe` | `thumb.webp` is missing |

- Landscape 1536×1024 and portrait 1024×1536, about 170 KB each. The portrait is a recomposed picture, not a crop.
- Thumbnail 3:2, about 10 KB, cut from the landscape picture. Fallback: the café's landscape picture.
- No people, readable text or logos. Calm centre and lower half.
- Only the room in use loads. The portraits of all finished characters still load at the start; with twelve, load only those at the table.

## Known limits

- All new places look like the Cozy Café, and the new characters like the cat, until V0.8.0-C.
- The lobby's friends and table edge are the same in every place.
- The version number still says 0.7.0, because V0.8.0 is not finalized.
- Headless Chrome only.

## D-13: historical unlock announcement

P3-01 of Astra's review. P3, accepted as non-blocking (A-72); documentation only for now.

- **Reproduce:** in a playtest build, start Crazy Eights Quick just below level 10 and finish it, which unlocks Ethan. Open that save in a normal
  build and choose See results on the finished match.
- **Actual:** the results say "Level 10! New character: Ethan", while the Collection shows Ethan as "Coming soon".
- **Cause:** the saved reward summary keeps the unlocked id (`readEarned` in `src/profile/save.ts`), and the announcement (`LevelUp` in
  `src/ui/Progress.tsx`) does not check whether the item is available.
- **Impact:** a misleading announcement only. No early purchase or use, no double reward, no save damage. Normal progress in a normal build does
  not create it.
- **In V0.8.0-C**, once all twelve items have their art: if it can still happen, leave unavailable items out when the announcement is drawn and
  keep the stored history. If it no longer applies, verify and close D-13 without a code change.

## Owner playtest (passed)

1. Open the playtest build with your existing progress. Are level, Coins, Records and saved matches as before?
2. Are the three Collection categories clear, on the phone as well?
3. Buy and use a character and a place. Is it equipped at once, and is the price right?
4. Start a new match: you are the new character, and nobody else is. Continue an older match: you are still who you were.
5. Reload. Is everything still there?
