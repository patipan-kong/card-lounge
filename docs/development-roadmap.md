# Development roadmap

Scope revised by the owner on 9 December 2026 (Phase 3 brief, decision A-48): V1.0 has five games and nine
phases. The Phase 3B brief (A-49) adds Hearts Deluxe as a sixth game without renumbering Phases 4 and 5. The original 11-day plan below is kept for history; the phase table is the current plan.

## Phases (current)

| Phase | Work | Status | Version |
| --- | --- | --- | --- |
| 0 | Specification | Done (8 December 2026) | — |
| 1 | Crazy Eights | Approved; gameplay frozen (A-53) | 0.1.x |
| 2 | President | Approved; gameplay frozen (A-53) | 0.2.x |
| 3 | Hearts | Approved; gameplay frozen (A-50, A-53) | 0.3.0 |
| 3B | Hearts Deluxe (A-49) | Approved; gameplay frozen (A-50, A-53) | 0.3.1 |
| 4 | Sum Ten (ผสมสิบ) (A-51) | Approved; gameplay frozen (A-53) | 0.4.0 |
| 5 | Old Maid (อีแก่กินน้ำ) (A-51) | Approved; gameplay frozen (A-53) | 0.4.0 |
| 5.5 | Six-game integration (A-52) | **COMPLETE** (10 December 2026): Codex GO, owner smoke test 10/10, merged into `main`, tag `v0.4.0` | 0.4.0 |
| 6 | Shared Progression & Economy | Not started (D-01, D-02, D-07) | — |
| 7 | Visual & Polish | Not started | — |
| 8 | Playgama Sandbox RC | Not started; upload only with owner approval | 1.0.0-rc.1 |

**Gameplay Freeze (A-53, 10 December 2026):** the core gameplay of all six games changes only through a separate
approved task. This is not Playgama production-release approval (Phase 8). A planned development break follows V0.4.0.

Version numbers after 0.3.0 are assigned when each phase starts. 0.4.0 is the integrated six-game build, not the
progression milestone of the original plan below.

Original AI-assisted development target: **11 development days**, 4 flexible buffer days, 3 post-RC testing days.
This was a target, not a rigid deadline.

## Original 11-day plan (superseded by the phase table)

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

## Game completion gate (each game)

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

Candidates only. Not designed, not scheduled and not part of V1.0 scope. Sum Ten moved into V1.0 (Phase 4) and
Leabtui was removed on 9 December 2026 (A-48).

| Candidate | Note |
| --- | --- |
| Dummy | Rummy-style game. |
| Start Play conversion optimisation | Lobby and first-match flow (Phase 7). |
| Ads view and monetisation design | D-04, D-07. |
| Shared Progression and Economy | Phase 6 (D-01, D-02, D-07). |
| Shared-placement reward handling | Sum Ten and Old Maid ties (1, 1, 3, 4); with Phase 6. |
| Reward balancing | Across games, formats, player counts and durations; with Phase 6. |
| Old Maid Auto Drop | Optional automatic opening-pair discard (owner: future work, A-51). |
| Visual and UI polish | Phase 7. |
| Physical-device verification | Phones and tablets, portrait and landscape. |
| Live Playgama SDK and QA Tool verification | Before the Sandbox RC (Phase 8). |
| Playgama Sandbox submission | Phase 8; upload only with explicit owner approval. |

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
