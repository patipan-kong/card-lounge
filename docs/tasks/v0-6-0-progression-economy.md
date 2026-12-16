# V0.6.0: Basic Progression & Economy

Owner's Final Hybrid Specification of 16 December 2026 (A-64). Branch `feat/v0.6.0-progression-economy` from `b349dca` (`v0.5.1`).

## Status

**Finalized on 16 December 2026 (A-65).** Merged into `main`, tag `v0.6.0`. Not uploaded to Playgama; V0.7.0 is not started.

| Gate | Result |
| --- | --- |
| Owner human playtest | 8/8 PASS, including a Samsung Galaxy S24 (build `e2f1628`) |
| Independent review (Astra 6.3) | `e2f1628`: CONDITIONAL GO, three findings; `1c0b7c9`: **GO**, all resolved |
| Automated tests | 555 of 555 |
| Approved build | `1c0b7c9`; later commits change documentation only |
| Artifact | `card-lounge-playgama-0.6.0.zip`, 2,029,974 bytes; the reviewer's own rebuild is identical |
| SHA-256 | `7a20d8aea936624fe1907bfbb337825f5d91ccd17286731422dfeed37bc4c196` |

**Progression & Economy Freeze:** rewards, levels, prices, the Collection, Records and their screens change only through a separate
approved task. The Gameplay, Visual Design and Basic SFX Freeze stays.

Scope: XP and levels, match Coins, the Collection, Records, reward settlement and their screens. The game rules, AI, sounds and
artwork are unchanged: `src/games` and `src/core` are identical to V0.5.1. No new dependency.

## Economy (provisional Sandbox values)

Every number is in `src/profile/economy.ts`.

- **Levels:** level *n* to *n* + 1 takes 30 × *n* XP (level 2 at 30, 3 at 90, 4 at 180, 5 at 300). No cap. Level 2 unlocks Cat Paw and
  level 5 unlocks Starlight; levels pay no Coins.
- **Round XP:** Crazy Eights, Sum Ten and President 5; Hearts and Hearts Deluxe 6; Old Maid 4 / 5 / 7 / 8 with 3 / 4 / 5 / 6 players.
- **Match Coins**, third or lower / second / first. Multipliers 1 / 1.25 / 1.5, rounded up to a multiple of five. **Match XP is the same number.**

| Game | Shortest | Middle | Longest |
| --- | --- | --- | --- |
| Crazy Eights | 30 / 40 / 45 | 50 / 65 / 75 | 90 / 115 / 135 |
| President | 40 / 50 / 60 | 65 / 85 / 100 | 115 / 145 / 175 |
| Hearts | 60 / 75 / 90 | 120 / 150 / 180 | 160 / 200 / 240 |
| Hearts Deluxe | 100 / 125 / 150 | — | 225 / 285 / 340 |
| Sum Ten, 3–6 players | 20 / 25 / 30 | — | 50 / 65 / 75 |
| Old Maid, 3 players | 50 / 65 / 75 | — | 80 / 100 / 120 |
| Old Maid, 4 players | 65 / 85 / 100 | — | 100 / 125 / 150 |
| Old Maid, 5 players | 85 / 110 / 130 | — | 140 / 175 / 210 |
| Old Maid, 6 players | 95 / 120 / 145 | — | 155 / 195 / 235 |

A shared place pays in full. Normal and Fast pay the same. An abandoned match keeps its round XP and pays nothing else.

- **Collection:** Royal Lounge and the cat are free; Café Latte 60, Cherry Blossom 120, Ocean Wave 240; each of the six friends 200.
  Buying equips at once. Level items need no claim. The five new card backs are small SVGs drawn for this project.

## Reward settlement

`settle(save, game)` in `src/profile/settlement.ts` is the only code that grants XP and match Coins.

1. It reads the match **in the save**. The table keeps its own copy, which never learns about payments, so `recordStep` always takes the
   payment fields from the saved match.
2. It pays rounds beyond `roundsRewarded`, and the match once while `matchRewarded` is false. The last round is paid beside the match.
3. Profile, Records, markers and the summary `earned` change in one save and reach storage in one write.
4. On loading, every slot is settled once. Matches from V0.5.1 are paid for their finished rounds, and a kept result in full with its
   Record. Nothing is invented for matches no longer in the save.

**No migration.** The save stays version 1: V0.5.1 already wrote the markers, always unset. The new fields are optional
(`SavedMatch.earned`, `SavedMatch.avatar`, `profile.collectionSeen`) and a broken one is dropped alone. Older saves name Oliver (`c1`) as the
avatar although the cat was shown; an item that is not owned counts as the default, so these players keep the cat.

**Avatars.** A match stores the avatar it was started with, and that character is left out of the opponents; five others remain for a table of
six. Equipping another avatar affects the next match. The deal and the AI's random streams do not change.

## Double Coins, for V0.7.0 (not implemented)

```ts
doubleCoins(save: SaveData, game: GameId, matchId: string): SaveData
```

- **Identity:** `save.matches[game].id === matchId`, with the id taken when the advertisement was requested.
- **Conditions:** `matchRewarded` is true, `coinsDoubled` is false and `earned.coins` is above 0. Otherwise it returns the same save.
- **Effect:** adds `earned.coins` to the profile once and sets `coinsDoubled`, in one write. No XP, level or Record. `earned` does not change.
- **Call it** only on the Bridge's `rewarded` state. A repeated callback finds `coinsDoubled`; a late one finds another id or an empty slot.
- **The screen** must keep Play again and Main menu disabled while the advertisement is open, because both empty the slot.

## Verification

- **Automated:** 535 tests in 34 files pass, 76 of them new (`src/profile/progression.test.ts`): all 27 reward configurations played to
  the end, thresholds and unlocks, repeated settlement, reload after every step, V0.5.1 saves, abandonment and streaks, purchases, avatars
  and Records. Type check and production build pass.
- **Browser (headless Chrome, stub Bridge):** one full match per game with rewards compared with the save, and a reload on each result.
  Lobby, Collection, Records and table at 1366×768, 360×640 and 640×360 in English and Thai. A level-up in the round summary of all six
  games at 360×640 and 640×360. A finished match in V0.5.1 form paid once.
- **Not run:** long simulations, because no game code changed.

## Review corrections (after `e2f1628`)

- **P2-01, corrupted progression:** every profile field is recovered alone, so one broken field no longer costs the matches and Records.
  Level follows from XP; broken XP becomes the start of the saved level. This also covers settings and remembered formats, which reset the
  save in the same way. If the profile is missing altogether, it starts again with the reset notice, beside the kept matches and Records.
- **P2-02, stale updates:** `recordStep` returns the same save and no events unless the slot holds the same match id.
- **P3-01, unlock announcements:** `settle` stores the item ids each payment unlocked in `earned.unlocked` and `earned.last.unlocked`.
  Summaries saved by `e2f1628` have no list: they load, and name no item.
- **Tests:** 20 new ones; 19 failed before the corrections, and the twentieth guards the existing newer-version protection. Full suite:
  555 tests in 34 files. Three older tests changed: two expected a foreign remembered format to reset the save, and one fixture paired
  1,234 XP with level 5 instead of 9. Economy, rules, AI, styles and sounds are unchanged.

## Known limitations (accepted)

- Two open tabs each keep their own save; the one that writes last wins. This was so before.
- Fast mode earns more Coins per minute, because matches are shorter.
- At 640×360, a Hearts Deluxe hand with a bonus and a level-up scrolls inside its dialog.
- Records for Sum Ten and Old Maid combine all player counts. Old Maid shows no best score.
- Summaries written by the unreleased candidate `e2f1628` may name no unlocked item.
- To verify in the Sandbox: hosted storage durability, live analytics, and the economy balance with real players.

## For the human playtest

1. Finish one Crazy Eights Quick match: Coins, XP, level 2 and the new card back should be clear without explanation.
2. Find the Collection from the lobby, equip Cat Paw and see it on the table.
3. Buy Café Latte after two or three matches: does it come early enough?
4. Buy a friend's avatar: that friend must not sit at the next table.
5. Leave and resume a match, reload on a result, abandon a match; then check Coins and Records.
