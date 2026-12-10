# Phase 4: Sum Ten

Owner-approved core gameplay is in [the Sum Ten rules](../rules/sum-ten.md). Implementation is isolated on
`feature/sum-ten` from `9e2a784`. The preview uses port 5511.

## Status

**Integrated in V0.4.0** (10 December 2026, `integration/six-games-v0.4.0`, A-52): the owner approved Sum Ten after
human gameplay testing (A-51). ST-1 and ST-2 are as below; ST-3 is resolved in the integration (the picker grid now
lives in `ui/styles.css`; `sum-ten.css` styles only the Sum Ten table). See `phase-5-5-integration.md`.

The branch includes the engine, AI, game-specific save validation, simulator, dynamic seats, English and Thai
table and picker, and automated tests. Opus independently reviewed `b72249d`. The owner approved the core gameplay after human playtesting.

- Shared registration touches `src/profile/save.ts`, `src/ui/App.tsx`, `src/ui/Overlays.tsx` and the two
  localization catalogs. Hearts integration should reconcile the game IDs, save validators and picker routes.
- The existing match hook, hand, menu and cards are reused. `DynamicSeats` defines 3–6 seat layouts for reuse
  when a second game needs them. Sum Ten styles and rules live in separate files.
- The diagnostic cap reports a deliberately repeated pickup-and-return cycle. Live games allow that action.
  The AI favors stock if a pickup offers no improvement and prefers an equally good discard over an immediate return.

## Final review decisions

| Finding | Disposition |
| --- | --- |
| ST-1 — Invalid remembered player count | Owner approved dropping only the invalid preference. Numeric counts from 3 through 6 remain valid. The two reported values, `7` and `"4"`, fall back to the default in the picker while profile data, settings and saved matches load. |
| ST-2 — Repeated discard pickup | Reviewed and accepted by the owner. Returning a picked-up discard remains legal. The independent review's directed stalling-human rounds completed against AI opponents, and it found no stock-related deadlock. |
| ST-3 — Shared title-screen CSS | Resolved in the V0.4.0 integration: the six-tile picker grid is in `ui/styles.css`. |

The final review rerun matched the original seeded gate results for all four player counts. All 400,000 all-AI rounds and 20,000 mixed rounds completed with zero correctness failures or cap hits. The remembered-count regression passed for both corrupt values and all four valid counts. A separate corrupt-match test checked that the other matches and settings still load.

## Owner playtest

Check player-count persistence and all four table sizes. Try an opening knock, taking an unmatched discard,
saving after a draw, leaving at a reveal and revisiting results. Check both languages and Normal/Fast on phone
and desktop. Hearts regression remains an integration check.

## Automated verification

- 200 tests passed with files run sequentially. TypeScript passed.
- 100,000 seeded all-AI rounds per player count, with zero correctness failures and zero cap hits.
  Each count also ran 5,000 rounds with one heuristic AI at seat 0 against random legal players.

| Players | Mean / max turns | Recycled rounds / total recycles | All-AI wins by seat (%) | Heuristic wins vs random | Standard / Extended at Normal |
| ---: | ---: | ---: | --- | ---: | ---: |
| 3 | 8.62 / 36 | 0% / 0 | 33.41, 33.17, 33.42 | 95.76% | 2.31 / 3.70 min |
| 4 | 9.42 / 38 | 0.001% / 1 | 25.11, 24.88, 24.91, 25.10 | 92.74% | 2.29 / 3.67 min |
| 5 | 10.14 / 66 | 0.15% / 149 | 20.17, 20.10, 19.92, 19.71, 20.11 | 91.38% | 2.31 / 3.70 min |
| 6 | 10.79 / 82 | 1.95% / 2,035 | 16.73, 16.51, 16.63, 16.85, 16.50, 16.78 | 89.34% | 2.35 / 3.75 min |

Duration estimates use 0.85 s per AI action, 2.5 s per human action and 5 s per round summary. No all-AI
game immediately returned a just-picked discard. Some mixed runs did. A synthetic test with every player deliberately
returning the same card reached the diagnostic cap. Stock recycling occurs when an empty-stock draw needs to be resolved.


- Crazy Eights and President each passed their separate 100,000-round regression gate. Hearts remains
  an integration check.
- Chromium with a stubbed Bridge passed Sum Ten layouts for 3, 4, 5 and 6 players at 360×640 and 640×360.
  It also verified setup defaults and persistence, independent saves, paused and duplicate input, draw
  and pickup, reload with six cards, one AI action after resume, immediate knock, pair reveal, next-round
  leadership, Thai results and corrupt-save isolation. Real devices and a live Playgama host remain untested.
- Production build and the five-file Playgama ZIP passed. The local development preview answered on
  `http://127.0.0.1:5511/`. The archive inherits version 0.2.4 from the baseline.
