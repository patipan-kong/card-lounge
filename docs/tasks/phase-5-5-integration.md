# Phase 5.5: Six-game integration (V0.4.0)

Owner brief: Phase 5.5, 10 December 2026 (A-52). Integrate the six owner-approved games into one tested build
without changing their gameplay. Not in scope: progression, economy, ads, conversion redesign, visual polish.

## Status

**COMPLETE (10 December 2026).** Integrated by Claude on `integration/six-games-v0.4.0` (`08e398c`). The Codex
independent integration review gave a technical GO; its one P3 finding (the catalog count below) is corrected. The
owner smoke test passed 10/10. The owner approved merging V0.4.0 into `main` and the Gameplay Freeze of all six
games (A-53). Merged into `main` by fast-forward and tagged `v0.4.0`. Not uploaded: Gameplay Freeze is not Playgama
production-release approval.

All six games passed owner human gameplay testing before integration: Crazy Eights (Phase 1), President (Phase 2),
Hearts and Hearts Deluxe (A-50), Sum Ten and Old Maid (A-51).

| Source | Revision |
| --- | --- |
| `main` (Hearts final fixes, owner decisions closed) | `d789d4ff04da50debceb8b61b1c1d7b0dcca7095` |
| `feature/old-maid` (Sum Ten + Old Maid with final review fixes) | `519dfeb77087543585d6830d4c96f213a4ccb268` |
| Common base | `9e2a784f723cb6e4e0ce9770814351a749a43175` |

`feature/old-maid` was merged once (`--no-ff`, history kept); `feature/sum-ten` (`b72249d`) is its ancestor and was
not merged separately.

## Earlier review outcomes carried into the build

| Game | Review | Outcome in V0.4.0 |
| --- | --- | --- |
| Hearts, Hearts Deluxe | Codex re-review of 0.3.1: P2-01 pass ownership, P2-02 deal RNG, P2-03 dialog focus | Fixed in `d789d4f` (deal re-derived from the seed; focus returns to the opener). Kept unchanged. |
| Sum Ten | Opus review of `b72249d`: ST-1, ST-2, ST-3 | ST-1 fixed in `519dfeb` (invalid remembered count dropped alone); ST-2 accepted (legal, no deadlock); ST-3 fixed here (picker CSS moved to `styles.css`). |
| Old Maid | Opus review of `b863ea5`: OM-1, OM-2 | OM-1 fixed in `519dfeb` (seeded `handRng` reshuffle); OM-2 coverage strengthened. Kept unchanged. |

## Merge conflicts and resolutions

Git reported conflicts in exactly the three expected files. Both i18n catalogs merged cleanly (289 keys each, no
duplicates, no key missing from either language). Every other file came from one side only.

| File | Conflict | Resolution |
| --- | --- | --- |
| `src/profile/save.ts` | `GameId`/`GAME_IDS`, the `SavedMatch` type, `matches`, validator map, `readProfile` | Six game ids in picker order. Main's per-game `GAME_FORMATS` and `DEFAULT_FORMAT` kept and extended with Sum Ten and Old Maid (`standard | extended`, default Standard). The branch's global format check (Crazy Eights' list for every game, which rejects Hearts Classic) was **not** taken. `SavedMatch` keeps main's per-game format type and the branch's variable-length opponent roster. Six validators. `readProfile` keeps main's per-game format check and the branch's ST-1 handling of `sumTenPlayers`/`oldMaidPlayers`. New `isDynamicGame` helper. |
| `src/ui/App.tsx` | imports, round totals, taglines, abandon prompts, confirm state, `startMatch`, `requestStart`, table routing, setup routing, resume text, format labels | Main's Hearts routing, `resumeDetail` (hands, Classic) and `formatLength` (thresholds, hands) kept. The branch's player-count setup (`DynamicGameSetup`), remembered counts, `confirmStart` with a player count and the Sum Ten / Old Maid tables added. `totalRounds` covers all six games. |
| `src/ui/Overlays.tsx` | `GAME_NAME` and `DeluxeScoring` | Six names; `DeluxeScoring` and main's dialog focus restoration kept; How to Play entries for all six in picker order. |

Integration-specific changes beyond the conflicts: the six-tile picker CSS (below), `sum-ten.css` loses its global
title-screen overrides, version 0.4.0, documentation, and a six-slot save regression test.

## Six-game title screen

Measured in Chromium at 13 viewports, English and Thai, with no saves and with all six games resumable (52 runs):

- 1024 px and wider, and 768×1024: three columns by two rows; all six tiles visible.
- Portrait phones (320–412 px wide): two columns by three rows. With no saves all six tiles fit; with six resumable
  matches 412×915 and 390×844 still fit, 360×640 shows four tiles fully and scrolls inside the title screen.
- Landscape phones (568×320 to 915×412): three columns by two rows, subtitle hidden; with six resumable matches the
  title screen scrolls inside itself.
- In every run: the page itself never scrolls; every tile button and the settings are reachable, at least 44×36 px,
  not covered and without clipped text; no console errors.

The grid lives only in `ui/styles.css`; `sum-ten.css` and `old-maid.css` style their own tables.

## Save compatibility and isolation

`src/profile/six-game-save.test.ts` (24 tests) builds six matches in progress: Crazy Eights Extended, President
Standard, Hearts Classic past hand 2, Hearts Deluxe Extended, Sum Ten with six players and Old Maid with five (AI
hands reshuffled), plus profile progress (coins, XP, level, settings, records, remembered formats and counts).

- All six slots load side by side exactly, including Old Maid's AI hand order and `handRng`.
- Corrupting any one slot discards only that slot (notice shown); the other five and the profile are kept.
- A match stored under another game's slot is foreign data and dropped alone.
- Every supported format of every game is accepted as a remembered format; Hearts Classic survives; a saved match
  with another game's format is rejected in its own slot only.
- Malformed remembered player counts (`7`, `"4"`, `2`, `null`, `4.5`, `"six"`) are dropped on their own; matches,
  coins, XP, settings and records survive. Malformed records fall back to empty.
- A V0.3.1 save (four games, no player counts) and a Sum Ten / Old Maid branch save, including an Old Maid match
  from before `handRng`, load unchanged.
- Resuming each slot continues exactly as playing straight through.

The existing per-game save suites (Crazy Eights, President, Hearts, Hearts Deluxe, Sum Ten, Old Maid) all pass on the
merged code. The save version is unchanged; no schema change was needed.

## Verification

- **Automated:** 369 tests in 26 files pass; TypeScript strict and the production build pass.
- **Simulation gates (`npm run sim`), all 0 correctness failures and 0 diagnostic cap hits, all identical to the
  pre-integration baselines:**

| Gate | Result | Baseline comparison |
| --- | --- | --- |
| Crazy Eights | 100,000 rounds | identical (e.g. Quick 838,418 actions, 25.14 turns per round) |
| President | 100,000 rounds | identical (Quick 1,621,064 plays and passes) |
| Hearts | 100,004 hands | identical (Classic 3,787 matches, 10.56 hands, moon 5.0%) |
| Hearts Deluxe | 100,014 hands | identical (Standard 7,467 matches / 50,005 hands; Extended 3,325 / 50,009) |
| Sum Ten 3 / 4 / 5 / 6 players | 100,000 rounds each, plus 5,000 mixed rounds each | identical to the Phase 4 table: mean/max turns 8.62/36, 9.42/38, 10.14/66, 10.79/82; recycles 0 / 1 / 149 / 2,035; no immediate return by the AI |
| Old Maid 3 / 4 / 5 / 6 players | 100,000 rounds each | identical to the Phase 5 post-OM-1 table: mean/max draws 19.54/58, 35.82/107, 62.66/209, 75.86/257 |

- **Chromium, production build, separate preview port (5532), port 5510 and Codex's 5511 untouched:**
  - Picker: 52 viewport/language/save combinations as above.
  - Full matches to results and back to the lobby: Crazy Eights (360×640), President (Thai, 640×360), Hearts Quick
    (360×640), Hearts Deluxe (Thai, 360×640), Sum Ten six players and Old Maid six players (Thai, 360×640).
  - Sum Ten and Old Maid at 3, 4, 5 and 6 players, 360×640 and 640×360, Thai at six players: two rounds each, no
    offscreen or covered controls; mid-match reload identical.
  - Hearts reload in four phases identical; Hearts Classic reload keeps the same hand.
  - Stubbed Bridge: platform pause holds every game (nothing moves, nothing written) and play continues after
    unpausing.
  - Six saved slots: each resumes into its table and returns to the lobby; all six slots, coins, XP and remembered
    counts kept after switching through every game.
  - Corrupting each slot in turn: notice shown, that slot alone discarded, the other five resume, the profile kept.
  - Old Maid: a rearranged hand survives reload; every hand's exact order and `handRng` are identical after reload.
  - No console errors in any run.
- **Playgama ZIP:** `release/card-lounge-playgama-0.4.0.zip`, 5 files (index.html at the root, Bridge script and
  config, one JS and one CSS asset), relative paths, Latin file names, version 0.4.0 embedded, 0.78 MB unpacked,
  0.22 MB archive. Not uploaded.

## Known limitations

- No physical phone or tablet testing; no live Playgama host or QA Tool run on this build. Chromium emulation only.
- The Bridge pause check used a stub, not the real platform.
- With every game resumable, the title screen scrolls on small phones (360×640 and smaller) and short landscape
  screens. This is an integration-level layout, not the conversion-focused redesign (Phase 7).
- Unconfirmed selections (Hearts passing, first-tap cards, Old Maid pair picks) still reset on reload (accepted).
- Ads placements for Hearts Deluxe, Sum Ten and Old Maid are not specified yet (D-04).

## Deferred backlog (unchanged by this phase)

Old Maid Auto Drop; shared-placement reward handling and reward balancing across games, formats, player counts and
durations (with Phase 6, D-07); progression and economy (D-01, D-02); visual polish (Phase 7); ads (D-04).

## Owner smoke test

1. Title in English and Thai on a phone and a desktop: six tiles; names President, Hearts, Hearts Deluxe in both
   languages; ผสมสิบ and อีแก่กินน้ำ in Thai.
2. Start one match in each game, leave each with Save and leave, and resume each from the title.
3. Sum Ten and Old Maid: pick six players; leave and start again: the player count and format are remembered.
4. Hearts Classic: play into hand 2, reload, resume.
5. Old Maid: rearrange on your turn, reload, check the order.
6. Finish one short match and check results and the return to the title.
