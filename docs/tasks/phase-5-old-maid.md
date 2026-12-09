# Phase 5 · Old Maid

## Status

Implemented on `feature/old-maid` from `b72249d`. Ready for owner human playtesting and independent review. The owner approved Sum Ten after human gameplay testing and accepted its high luck and low strategic complexity without balance changes. The Sum Ten rules and AI retain the approved behavior.

## Verification

- 221 automated tests passed, including 21 new cases for Old Maid rules, AI information boundaries, simulation invariants and save behavior.
- TypeScript, production build and Playgama ZIP packaging passed.
- Crazy Eights and President each passed their 100,000-round regression gate. Sum Ten passed 100,000 rounds for each supported count, plus the existing 5,000 mixed-strategy rounds per count.
- Headless Chromium checked touch selection for every player count at 360×640 and 640×360. Targeted checks covered setup defaults and remembered configuration, invalid pair feedback, rearrangement, pause, duplicate submissions, hidden draws, reload during a pending pair, Queen reveal, next-round starter, Thai standings and corrupt-save isolation.
- Real-device playtesting, live Playgama host verification, owner approval of Old Maid and independent review remain open. Hearts Deluxe is being developed separately.

### Old Maid simulation

Each count ran 100,000 independently seeded rounds. The simulator checked card conservation, legal hidden draws and discards, skipping safe seats, required pairs, turn advancement, and final scoring. The diagnostic cap was 1,000 draws. All four counts had zero correctness failures and zero cap hits.

| Players | Mean / max draws | Seat loss rates (%) | Normal (5 / 8 rounds) | Fast (5 / 8 rounds) |
| --- | ---: | --- | ---: | ---: |
| 3 | 19.53 / 57 | 33.24, 33.56, 33.20 | 5.01 / 8.01 min | 4.07 / 6.52 min |
| 4 | 35.77 / 108 | 24.93, 24.88, 24.94, 25.26 | 6.32 / 10.12 min | 4.61 / 7.38 min |
| 5 | 62.69 / 206 | 20.01, 19.97, 19.93, 19.99, 20.10 | 8.69 / 13.91 min | 5.81 / 9.30 min |
| 6 | 75.77 / 249 | 16.90, 16.60, 16.57, 16.53, 16.70, 16.71 | 9.63 / 15.41 min | 6.07 / 9.71 min |

Duration estimates use 2.5 seconds per human action, a 0.85-second Normal or 0.32-second Fast delay per visible AI action, and five seconds for each round summary. Rearranging and individual reading times can extend a match. These are model estimates for playtesting.

## Owner playtest checklist

- [ ] Start in English and Thai. Check the Old Maid name, How to Play, four-player Standard default, and remembered player count and format after leaving and reloading.
- [ ] Play at 360×640 and 640×360 with six players. Check every visible card and draw button remains individually accessible.
- [ ] Pick two mismatched cards and confirm to check the feedback. Select your preferred legal pair, then clear all remaining opening pairs.
- [ ] During a human turn, enter Rearrange, swap two cards, leave and resume. Confirm their order survives. Check the controls are unavailable during an opponent turn.
- [ ] Draw from the marked target. Check automatic advancement when no pair forms, required confirmation when a pair forms, and safe players being skipped.
- [ ] Reload with a pending pair and after a round summary. Verify one transfer, one penalty, and the previous loser as the next starter.
- [ ] Finish a Standard match and an Extended match. Check tied places and both AI speed settings. Switch to a saved Sum Ten match and return to Old Maid.

## Integration notes

- `src/profile/save.ts` adds its own match slot and remembered player count for Old Maid. The current turn, draw target and phase are stored; safe and active seats are derived from hand lengths. Unconfirmed tap selections reset on reload, while confirmed swaps are saved in the hand order. Existing game slots keep their format.
- `src/ui/App.tsx`, `src/ui/Overlays.tsx`, and the English and Thai catalogs register Old Maid in the picker and help. Reconcile these registrations with Hearts Deluxe when integrating.
- `src/match/dynamic-config.ts` and `src/ui/DynamicGameSetup.tsx` share the existing Sum Ten configuration and setup markup. Sum Ten re-exports its configuration from the shared module and uses the extracted setup. Dynamic seat placement, the match hook and Bridge code are reused directly.
- No game-specific decisions are awaiting clarification. No live turn limit. Verify saves through the combined picker after integrating the separately developed branches.
