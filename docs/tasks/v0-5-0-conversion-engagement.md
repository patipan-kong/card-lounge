# V0.5.0: Conversion & Engagement

Owner brief: 16 December 2026 (A-54, A-55). Goal: get a first-time player into a match with one click, reduce friction
between matches, and measure it. Out of scope: XP, Coins, Records, cosmetics, advertisements, audio, final artwork, upload.

## Status

**Finalized (16 December 2026): independent re-review GO, merged into `main` and tagged `v0.5.0` (`dd773c4`), not uploaded.**
Implemented by Claude on `feature/v0.5.0-conversion-engagement` from `3d89296`.
The independent review of `030c17f` returned CONDITIONAL GO: no P0 or P1, four P2, two P3. All six are fixed (below).
The rest of this report describes the build as it was reviewed.

**Owner playtest (A-56):** functional human playtest **PASS**; lobby visual appeal **NOT APPROVED**; gameplay visual appeal
**NOT APPROVED**. The visual redesign is V0.5.1 (A-57), outside this task.

The Claude Phase 6 proposal was used for conversion and onboarding. No Codex proposal was found beside it or in the
Codex worktrees, so it was not considered.

## Review fixes

| Finding | Fix | Regression test |
| --- | --- | --- |
| P2-01 | `dismissResult`: a closed result sets `lastCompleted` only when none is recorded | `journey.test.ts` |
| P2-02 | Sum Ten: taking a card needs no pair; separate text when only the stock or only the discard is available | `tips.test.ts` |
| P2-03 | Crazy Eights: an 8 as the last card mentions no suit choice; matching and the suit picker mention another 8. President: the existing prompt stays while a cut is possible or on the pile | `tips.test.ts` |
| P2-04 | The first human action is written at once; its event waits for the platform save, at most three seconds | `analytics.test.ts` |
| P3-01 | Rejected analytics Promises are ignored | `analytics.test.ts` |
| P3-02 | "Time to first gameplay" is now "Time to first new match" | — |

Both builds were checked in Chromium with the same script. On `030c17f` it reproduced the wrong Play Again, the
repeated first action after an interrupted save, the unhandled rejections and the misleading tips; on the fixed build every
check passed, in English and Thai at 1366×768, 640×360 and 360×640. The discard-only Sum Ten state is covered by a unit
test only. Delivery is not exactly once: limits in [docs/analytics.md](../analytics.md).

## Implemented

| Area | Where |
| --- | --- |
| Play Now, Continue, Play Again | `src/profile/journey.ts` (`homeAction`), `src/ui/App.tsx` |
| Lobby hierarchy, descriptions, durations | `src/ui/App.tsx`, `src/ui/DynamicGameSetup.tsx`, `src/profile/duration.ts`, `src/ui/styles.css` |
| Guidance | `src/profile/guidance.ts`, `src/ui/Tip.tsx`, the five tables, `SuitPicker` |
| Results | `src/ui/TableParts.tsx` (`resultHeadline`), `SumTenTable.tsx`, `OldMaidTable.tsx` |
| Analytics | `src/ui/analytics.ts`, `src/platform/bridge.ts`, [docs/analytics.md](../analytics.md) |
| Save additions | `src/profile/save.ts` (four optional fields) |
| Text | `src/i18n/en.ts`, `src/i18n/th.ts` |

### Guidance per game

| Game | Tips |
| --- | --- |
| Crazy Eights | Goal; play a matching card (also after a suit change); 8s are wild, with a line in the suit picker; draw |
| President | Goal and card order; leading; beating the pile or passing |
| Hearts | Goal and passing; playing to a trick |
| Hearts Deluxe | Its own goal and passing text; playing to a trick |
| Sum Ten | Goal; taking a card; discarding |
| Old Maid | Goal and pairs; drawing |

Left to the existing prompts and How to play: President cuts and exchanges, Hearts' first-trick and broken-hearts limits,
Deluxe bonuses, Sum Ten's wild cards and knock, Old Maid's Rearrange. Deeper teaching is deferred to V0.8.0.

## Duration labels

Simulation estimates (minutes, Normal / Fast), rounded up beyond a 0.2 tolerance. They assume 2.5 s per human action;
first-time players may take longer. Owner playtest (O-2): Crazy Eights Quick "finishes comfortably within five minutes".

| Game | Shortest | Middle | Longest | Source |
| --- | --- | --- | --- | --- |
| Crazy Eights | 2.0 / 1.5 | 3.3 / 2.4 | 5.3 / 3.9 | Gate formula; Fast from a 6,000-round run at 0.32 s per AI action |
| President | 3.9 / 2.8 | 6.5 / 4.7 | 10.4 / 7.5 | Phase 2 report; Fast as above |
| Hearts | 6.0 / 4.3 | 12.0 / 8.5 | 15.9 / 11.2 | Phase 3 report |
| Hearts Deluxe | 10.1 / 7 | — | 22.6 / 16 | Phase 3B report |
| Sum Ten, 3–6 players | 2.3–2.4 / 1.6–1.8 | — | 3.7–3.8 / 2.6–2.9 | 8,000-round run per player count |
| Old Maid, 3–6 players | 5.0–9.6 / 4.1–6.1 | — | 8.0–15.4 / 6.5–9.7 | Phase 5 report |

## Verification

- **Automated:** 435 tests in 29 files pass (369 in V0.4.0; 53 added for V0.5.0, 13 for the review fixes). Type check and production build pass. The new tests play
  every one of the 27 game, format and player-count configurations to the end through the UI's own drivers.
- **Chromium (headless, stub Bridge):** 24 complete matches, all six games at 360×640, 640×360, 1366×768 and 700×700, each
  game in both languages and Sum Ten and Old Maid with 3, 4, 5 and 6 players. Each checked one start, one first action,
  one completion, the right number of rounds, Play Again's configuration, tips inside the window and off the cards,
  no page scroll and no console error. Timers ran 15 times faster than normal.
- **Flows:** clean profile, reload during guidance, during a match and on the results, skipping, a V0.4.0 save with six
  matches, abandoning, keyboard only, touch, Fast speed; analytics failing, absent, no Bridge at all, and the real
  Bridge 2.5.1 script on its mock platform.
- **Save compatibility:** every earlier save test passes unchanged; a six-match save without the new fields kept all six
  matches identical in the browser; broken values in the new fields are dropped alone.
- **Gameplay Freeze:** `git diff main -- src/games src/core src/match` is empty, so the long simulations were not rerun.
  The V0.4.0 results (1,220,018 hands and rounds, no correctness failure) still apply.

## Not verified

- Custom events arriving in Playgama's telemetry: local runs cannot send them (O-11).
- Physical phones and tablets; Safari, Firefox and Edge; human comprehension of the tips; Thai wording by a native reader.

## Known limitations

- With several resumable matches on small screens, and for new players at 360×640 and 640×360, the lobby scrolls inside
  itself. Play Now is always visible without scrolling.
- Players coming from V0.4.0 see the tips once per game, because earlier saves do not say which games they know. Until
  they complete a match in V0.5.0 and with no match in progress, they see Play Now rather than Play Again.
- Crazy Eights guidance can span several matches: the 8 and the draw are taught only when they come up.

## Owner playtest (functional part passed, A-56)

1. Open a private window: Play Now starts a match with one click. Are the tips clear, and easy to skip?
2. Save and leave, start another game, leave again: Continue names the most recent match; the tiles keep the other.
3. Finish a match: Play again repeats it. Main menu then offers Play Again with the same setup.
4. Try Sum Ten or Old Maid with a player count other than four, then Play Again.
5. Read all tips and the lobby in Thai. Check the wording, and whether Hearts and Hearts Deluxe are clearly different.
6. Compare the duration labels with your real playing time, at Normal and Fast.
7. Play on a real phone, portrait and landscape.
8. Reload during a match and on the results screen.

## Suggested independent review

Final re-review of the fixes only:

1. `dismissResult` in `journey.ts`, with several finished slots and with V0.4.0 saves.
2. `crazyEightsTip`, `presidentTip` and `sumTenTip` against `docs/rules/`, and their text in both catalogs.
3. `commit` and `track` in `ui/analytics.ts` with `persistNow`: order, the three-second limit, and the documented limits.
4. `sendAnalytics` with a throwing, rejecting and silent Bridge.
5. That `src/games`, `src/core` and `src/match` still equal `main`.
