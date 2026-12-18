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

## Versions from V0.5.0 (A-54, revised by A-57, A-68 and A-69)

The owner put Time to Sandbox first. This table replaces the former Phases 6 (Shared Progression & Economy), 7 (Visual &
Polish) and 8 (Sandbox RC). Later versions are planning targets, not approval to implement them. Playgama's qualification
thresholds are unknown until Sandbox publication and are not guessed here.

| Version | Work | Status |
| --- | --- | --- |
| 0.4.0 | Gameplay Freeze, six games | Complete |
| 0.5.0 | Conversion & Engagement: Play Now, lobby, guidance, repeat play, analytics | Complete (16 December 2026): review GO, merged, tag `v0.5.0` ([report](tasks/v0-5-0-conversion-engagement.md)) |
| 0.5.1-A | Casual Anime redesign: production artwork and shared visual system (A-58) | Done |
| 0.5.1-B | Vertical slice: lobby, setup, Crazy Eights table and results | Done; lobby and table direction approved (A-61) |
| 0.5.1-C | The other five tables, setup polish, animation, sound effects, results | Complete (16 December 2026, A-63): review GO, playtest 11/11, merged, tag `v0.5.1` ([report](tasks/v0-5-1-casual-anime-redesign.md)) |
| 0.6.0 | Basic Progression & Economy (A-64) | Complete (16 December 2026, A-65): review GO, playtest 8/8, merged, tag `v0.6.0` ([report](tasks/v0-6-0-progression-economy.md)) |
| 0.7.0 | Minimum Monetization (A-66) | Complete (17 December 2026, A-67): review GO, owner playtest GO, merged, tag `v0.7.0` ([report](tasks/v0-7-0-minimum-monetization.md)) |
| 0.8.0-A | Living Lobby and Old Maid Discard All Pairs (A-69) | **Completed**, approved by the owner and merged (A-70) ([report](tasks/v0-8-0-a-living-lobby.md)) |
| 0.8.0-B | Collection architecture and save compatibility (O-17) | **Completed**, approved by the owner and merged (A-72) ([report](tasks/v0-8-0-b-collection-architecture.md)) |
| 0.8.0-C | Places and Character assets; Magic Library renamed Enchanted Café (A-73) | **Completed**, approved by the owner and merged (A-77) ([report](tasks/v0-8-0-c-places-characters.md)) |
| 0.8.1 | Engagement & Missions: Daily Login, missions, Next Goal | **Completed**, approved by the owner and merged; Engagement Freeze (A-80) ([report](tasks/v0-8-1-engagement.md)) |
| 0.8.1.1 | Five painted Card Tables, four more card backs (A-76, A-81); then the catalog is frozen for the Sandbox | **Completed**, approved by the owner and merged; Collection Freeze (A-83) ([report](tasks/v0-8-1-1-tables-card-backs.md)) |
| 0.8.2 | Global Localization: 12 languages, standalone language selector | **Completed**, Localization Freeze (A-86); native-language review stays open as a publication gate ([report](tasks/v0-8-2-global-localization.md)) |
| 0.9.0 | Audio, compliance (O-15), final polish and Sandbox RC; upload only with owner approval | **Completed** (A-90), Sandbox RC Freeze, tag `v0.9.0`; not uploaded ([report](tasks/v0-9-0-sandbox-rc.md)) |
| 0.9.1 | Lobby logo in landscape windows, active play time and drop-off stage (A-91) | **Completed** (A-92), Sandbox RC Freeze, tag `v0.9.1`; published for Playgama Qualification on 17 December 2026 (A-94) ([report](tasks/v0-9-1-lobby-telemetry.md)) |
| 0.9.2 | Monetization and UX Refinement from live playtest feedback (A-96) | **Completed** (A-96): acceptance 9/9, source review GO, tag `v0.9.2`; published for Playgama Qualification on 18 December 2026, 07:45 UTC (A-97), frozen until 21 December ([report](tasks/v0-9-2-monetization-ux.md)) |
| 0.9.3 | Interstitial frequency: one mid-match opportunity after round or hand 6, none in Crazy Eights or Sum Ten (A-98) | **Completed** (A-98, A-99): acceptance 8/8, source review GO, hosted QA 5/5, tag `v0.9.3`; published for Playgama Qualification on 18 December 2026, 09:56 UTC, the qualification observation baseline; frozen until 21 December ([report](tasks/v0-9-3-monetization-proposal.md)) |
| 0.9.x | Data-driven Sandbox Optimization against the actual qualification metrics | Not started |
| 1.0.0 | Production Release | Not started |

**Sandbox target (A-68): 18 December 2026.** A target, not a mandatory deadline: product quality and the acceptance gates come first.
**Reached on 17 December 2026** (A-94).

**Gameplay Freeze (A-53, 10 December 2026):** the core gameplay of all six games changes only through a separate
approved task. Since V0.5.1 the same holds for the visual design and the basic sound effects (A-63), since V0.6.0 for progression and the economy (A-65), since V0.7.0 for monetization (A-67), since V0.8.1 for engagement (A-80), since V0.8.1.1 for the Collection catalog (A-83), and since V0.8.2 for localization (A-86). This is not Playgama production-release approval. A planned development break follows V0.4.0.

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
| Game Collection: Dummy, Go Fish, Sevens | Possible additional, unlockable games (A-57, A-59). Dummy is a rummy-style game. |
| Card Collection | Card backs and visual styles (A-59). |
| Friends Collection and Outfit Collection | Unlockable characters and their outfits (A-59). |
| Lounge Collection | Unlockable places: Sakura Garden, Beach Club, Mountain Lodge, Starlight Rooftop (A-59). |
| Background music | V0.9.0, with the live-platform audio check and the sound-synthesis rule (O-15). Sound effects are in V0.5.1 (A-61). |
| Rewards through normal gameplay | No mandatory advertising (A-57). |
| Start Play conversion optimisation | First version in V0.5.0; tuned with real data in V0.9.x. |
| Ads view and monetisation design | D-04, D-07. |
| Shared Progression and Economy | V0.6.0 (D-01, D-02, D-07). |
| Shared-placement reward handling | Sum Ten and Old Maid ties (1, 1, 3, 4); with V0.6.0. |
| Reward balancing | Across games, formats, player counts and durations; with V0.6.0. |
| President Finish Reverse | **Unapproved gameplay experiment**, after the Sandbox release (owner's proposal, D-08). The current President rules stay. |
| Old Maid Auto Drop | Optional automatic opening-pair discard (owner: future work, A-51). |
| Old Maid Discard All Pairs | Improvement candidate from the V0.7.0 playtest (D-10). |
| Interstitial after the first round of Old Maid Extended | Felt slightly premature in the V0.7.0 playtest (D-04). V0.9.2: only after rounds 2, 4 and 6 (A-96). |
| Visual and UI polish | Redesign in V0.5.1; final polish in V0.9.0. |
| Physical-device verification | Phones and tablets, portrait and landscape. |
| Live Playgama SDK and QA Tool verification | QA Tool passed on the hosted files; live checks are next ([tasks](tasks/playgama-qualification.md)). |
| Playgama Sandbox submission | Published for qualification on 17 December 2026 (A-94); content check passed and listed in the New section on 18 December 2026 (A-95). Organic traffic 18 to 20 December; first performance review and boost decision on 21 December 2026. Catalog review is not approved. |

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
