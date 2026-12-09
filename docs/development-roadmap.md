# Development roadmap

AI-assisted development target: **11 development days**, 4 flexible buffer days, 3 post-RC testing days.
This is a target, not a rigid deadline.

## Plan

| Day | Work | Gate / output | Version |
| --- | --- | --- | --- |
| 1 | Specification and architecture (Phase 0) | Owner approval of these documents | — |
| 2 | Crazy Eights core, AI, simulation (Tasks 1A, 1B) | All rule tests pass; short simulation clean | 0.1.0 |
| 3 | Crazy Eights UI, complete playable game (Tasks 1C, 1D) | **Crazy Eights gate** (below); first local QA Tool check | 0.1.0 |
| 4 | President core, AI, simulation | Rule tests; extract shared code President actually needs | 0.2.0 |
| 5 | President UI and game picker | **President gate** | 0.2.0 |
| 6 | Hearts core, AI, simulation | Rule tests | 0.3.0 |
| 7 | Hearts UI (13-card portrait hand, passing) | **Hearts gate** | 0.3.0 |
| 8 | Progression, Records, collection | Economy table approved by owner | 0.4.0 |
| 9 | Visual design: card faces, backs, table themes, avatars, screens | Owner visual review | 0.5.0 |
| 10 | Polish, audio, complete Thai localisation | Full English/Thai pass on all screens | 0.6.0 |
| 11 | Playgama integration completion, packaging, Sandbox RC | Requirements check; archive built | 1.0.0-rc.1 |

## Calendar

| Dates | Work |
| --- | --- |
| 8–9 December | Day 1. **9 December: Phase 0 approval.** |
| 15–20 December | Days 2–5 (6 calendar days for 4 development days: 2 buffer days) |
| 21–27 December | Days 6–10 (7 calendar days for 5 development days: 2 buffer days) |
| **28 December** | Day 11: **Playgama Sandbox RC** |
| 29–31 December | Human playtesting, bug fixes, optional boosts |

Uploading to the Sandbox happens only with the owner's explicit approval.

## Game completion gate (each of the three games)

1. Every rule and edge case in `docs/rules/<game>.md` has a passing test.
2. `npm run sim`: **100,000 rounds, zero correctness failures**. Balance report reviewed by the owner.
3. Save/resume works at every phase of the game (automated round-trip test plus a manual reload).
4. A full match in each format is playable by a human to the results screen, in English and Thai.
5. Owner playtest on desktop and on a phone, portrait and landscape. Blocking issues fixed; others logged.

## Platform compatibility, kept early and light

- Task 1C: Bridge Vite plugin in the build from the first UI commit; game runs under the Bridge mock platform.
- Task 1D: `npm run package` plus the Playgama local QA Tool on the Crazy Eights build; record results in the task file.
- Days 5 and 7: quick re-check of no page scroll in portrait, landscape and a near-square window for each new table.
- Day 11: interstitials, storage edge cases, the full requirements checklist and the archive.

## Future product backlog (outside V1.0)

Candidates only, recorded on 9 December 2026. Not designed, not scheduled and not part of V1.0 scope.

| Candidate | Note |
| --- | --- |
| Sum Ten (ผสมสิบ) | Pair-matching game, possibly for 2–6 players. |
| Leabtui (เลี๊ยบตุ่ย) | Traditional game played with Chinese chess pieces. |
| Dummy | Rummy-style game. |

## Risks

| Risk | Mitigation |
| --- | --- |
| Rules differ from Concept Review V2.1 | Resolved: rules reconciled with the consolidated baseline on 8 December (decision log B-1) |
| Openly licensed card art unsuitable or too heavy | Choose and licence-check the set before Day 9; CSS placeholder faces remain a fallback |
| 13-card hands in portrait on small phones | Prototype the fan on Day 3 with 13 cards, even though Crazy Eights hands are small |
| Hearts and President AI quality | Heuristic AI first; owner playtest judges; improve only what the playtest shows |
| Thai text fitting and fonts | Long Thai strings tested from Day 3; font chosen Day 9 |
| Playgama requirement surprises | Early QA Tool run (Task 1D); reuse Game #2's integration |
| Ad lifecycle bugs | Reuse Game #2's recovery logic and tests |
