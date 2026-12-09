# Decision log

Status values: **Approved** (owner decision), **Deferred** (to be decided at the stated point), **Open** (needs an
owner answer). Add new entries at the end of each section; never renumber. Agents add new questions under Open.

Phase 0 approved by the owner on 8 December 2026.

## Approved

### Product and scope

| Id | Decision |
| --- | --- |
| A-01 | Games: Crazy Eights, President, Hearts, all available from the start. |
| A-02 | One human at the bottom seat against three AI opponents; clockwise play. No multiplayer. |
| A-03 | Standard 52-card deck, no jokers; seeded shuffle. |
| A-04 | One AI profile per game; AI receives only its own seat view and legitimately known information. |
| A-05 | Formats: Crazy Eights and President Quick 3 / Standard 5 / Extended 8 rounds; Hearts Quick 4 hands / Standard 8 hands / Classic to 100. |
| A-06 | Quick is the default format for new players; the last selected format is remembered per game. |
| A-07 | Match ties: better final-round result, then shared placement. |
| A-08 | Interrupted matches can be resumed. One match in progress per game. Update the in-memory save after every action and persist at meaningful checkpoints and periodically while dirty, as approved in O-1. |
| A-09 | Crazy Eights rules and EC-01–EC-08 (`docs/rules/crazy-eights.md`). Lowest cumulative penalty wins. |
| A-10 | President rules, card exchange and EC-09–EC-16 (`docs/rules/president.md`). No alternative variants. From V0.2.1 the special cuts PR-18 / EC-25–EC-28 are on trial by owner instruction (O-4); still one ruleset, not a variant setting. V0.2.2 (owner instruction): cuts no longer clear the pile; the cut becomes a triple or four pile answered only by a strictly higher one (EC-29, EC-30), and the pile clears by PR-8. |
| A-11 | Hearts rules and EC-17–EC-24 (`docs/rules/hearts.md`). |
| A-12 | Round XP granted per completed round and kept when leaving or abandoning; match XP and Coins only at match completion. |
| A-13 | Rewarded ads double match Coins only, not XP. Rewards are never duplicated or lost by reload or resume. |
| A-14 | Shared XP, levels, Coins and cosmetics: about 3 card backs, 2 table themes, 6 avatars. |
| A-15 | Records per game and format: played, wins, win rate, current and best streak, average placement, best score; abandoned matches counted separately. |
| A-16 | No daily goals, achievements, platform leaderboards or gameplay boosts in the MVP. |
| A-17 | English and Thai; desktop and mobile; responsive portrait, landscape and near-square window support. |
| A-18 | Product title "The Card Lounge" in both languages; subtitle translated. |
| A-19 | President placements: President / Vice President / Citizen / Underdog; Thai ประธานาธิบดี / รองประธานาธิบดี / พลเมือง / มวยรอง. |
| A-20 | Separate background music and sound effect controls. |
| A-21 | Openly licensed vector card artwork (commercial use allowed, licence recorded). |
| A-22 | AI speeds Normal and Fast. |
| A-23 | "How to play" panel per game. |

### AI characters

| Id | Decision |
| --- | --- |
| A-24 | Shared pool of six named characters, each using one of the six collectible avatar assets. |
| A-25 | Three distinct characters per match (no duplicate avatars), chosen with seeded randomness, kept through the match and save/resume. |
| A-26 | AI may use avatars the human has not unlocked. Names and avatars are cosmetic only: no personality AI, stats or difficulty profiles. |
| A-47 | Character names (owner, 9 December 2026): Oliver, Leo, Noah, Emma, Sophie, Mia (ids `c1`–`c6`). International names shown unchanged in English and Thai; never translated or localised. |

### Records and abandoned matches

| Id | Decision |
| --- | --- |
| A-27 | Only completed matches count toward played, win rate and average placement. |
| A-28 | Abandoned matches are tracked separately, are not recorded as 4th place, and grant no match rewards; earned round XP is kept. |
| A-29 | Explicitly abandoning (confirming a new match over one in progress) resets the current win streak. |
| A-30 | Closing the app or leaving a resumable match is not abandonment. |

### Implementation details

| Id | Decision |
| --- | --- |
| A-31 | Crazy Eights round 1 starting seat chosen with seeded randomness. |
| A-32 | Crazy Eights: a legal drawn card may be played immediately or kept, ending the turn. |
| A-33 | Crazy Eights suit suggestion: most-held remaining non-8 suit; ties by fixed suit order `C < D < H < S` (higher wins); none left → the played 8's suit. |
| A-34 | President: the `3C` holder leads round 1 with any legal combination. |
| A-35 | Simulator turn caps are diagnostic only: reaching one is a reported simulation failure, never discarded; the live game has no cap. |
| A-36 | Card id notation `QS`; seats 0–3 clockwise with the human at seat 0. |
| A-37 | Single atomic save key with reward and ad-break flags per match (`docs/architecture.md`). |

### Advertising (provisional baseline; final behaviour reviewed during integration and Sandbox playtests)

| Id | Decision |
| --- | --- |
| A-38 | Interstitials: Crazy Eights, President and Hearts Quick at match completion only; Hearts Standard after hand 4 and at completion; Hearts Classic after every 4 completed hands if the match continues, and at completion. |
| A-39 | Rewarded ad: double Coins after match completion. |
| A-40 | One ad per break: no duplicate interstitials or consecutive ads at the same break. No independent ad timer. |

### Technology and process

| Id | Decision |
| --- | --- |
| A-41 | Stack: React, TypeScript strict, Vite, Vitest, DOM cards, CSS and Web Animations API, pure TS engines and AI, serialisable snapshots, seeded deterministic simulation. |
| A-42 | No Phaser, backend, database, generic card framework, plugin architecture or unnecessary dependencies; extract shared code only when the second game needs it. Reuse Game #2's Playgama patterns, not its layout constraints. |
| A-43 | 11-day AI-assisted schedule; Phase 1 starts 15 December 2026; Sandbox RC target 28 December 2026. |
| A-44 | 100,000-round simulation at each game's completion gate; correctness separate from balance; owner is the primary human tester. |
| A-45 | Claude and Codex alternate implementation and review; `CLAUDE.md` imports the shared `AGENTS.md`. |
| A-46 | Versions: V0.1.0 initially; 0.1.0 → 0.6.0 by milestone; RC as 1.0.0-rc.1. |

## Deferred

| Id | Decision | When |
| --- | --- | --- |
| D-01 | Exact round XP, match XP, Coins, level curve and level-up bonuses. | Before Day 8 |
| D-02 | Cosmetic prices and level gates. | Before Day 8 |
| D-03 | Final AI character artwork (names approved in A-47); card back and table theme designs; choice of card-art set. | Day 9 |
| D-04 | Final advertising behaviour and frequency. | Playgama integration (Day 11) and Sandbox playtests |
| D-05 | Optional gameplay boosts. | After the Sandbox RC |
| D-06 | Whether to keep the shortest format (Quick) for each game. Formats stay 3 / 5 / 8 rounds until then. | After Hearts and an overall match-duration review |
| D-07 | Shared progression, economy, rewards and advertising, reviewed together. | Separate owner review |

## Open questions

| Id | Question | Raised | Current behaviour |
| --- | --- | --- | --- |
| O-3 | Thai name of the game President. | Phase 2, 9 December | "เพรสซิเดนต์" (transliteration, like "เครซีเอตส์"), so it does not read as the role "ประธานาธิบดี" (1st place). |
| O-4 | Keep President's special cuts (PR-18: three of a kind on any single, four of a kind on any pair)? | V0.2.1, 9 December, owner playtest feedback | Trial. V0.2.1 cleared the pile at once; V0.2.2 makes cuts counterable by owner instruction. Three-version simulation comparison in `docs/tasks/phase-2-president.md` (V0.2.2). |
| O-5 | Details the trial brief did not state, implemented as the plainest reading: (a) three of a player's four cards of one rank may cut a single; (b) four of a kind on a single, or a triple on a pair, is not a cut; (c) a cut can use a rank lower than or equal to the single or pair it cuts; (d) cuts happen only on the player's own turn. V0.2.2 adds no new reading: after a cut is answered, the cutter, like any player who has not passed, may answer again on their next turn (PR-6). | V0.2.1, 9 December; V0.2.2 | As listed (EC-25, EC-28, EC-29). Confirm or change with O-4. |

## Resolved issues

| Id | Issue | Resolution |
| --- | --- | --- |
| B-1 | Baseline documents unavailable for the first Phase 0 draft. | Rules reconciled with the consolidated baseline, 8 December. |
| B-2 | Playgama requires interstitials (2.1.2) but no placement was specified. | A-38–A-40. |
| N-1 | "No closely spaced ads" vs no game ad timer. | Placement logic, not a timer (A-40). |
| N-2 | Playgama 1.6.8 vs no square game window. | 1.6.8 is a window shape the responsive layout fits, not a square game area. |
| N-3 | Crazy Eights draw-one with reshuffling has no strict bound on round length. | Simulator cap as a diagnostic (A-35). |
| O-1 | When to persist the in-memory autosave. | Owner approved updating the snapshot after every action and persisting at round end, a new deal, match start or leave, settings changes and platform pause, plus every 15 seconds while dirty. Page-hide and page-close writes are best effort. |
| O-2 | Crazy Eights match duration, AI strength and pacing. | Owner playtest, 9 December 2026: approved. Gameplay enjoyable and clear, AI challenging enough, Quick finishes comfortably within five minutes. Formats stay 3 / 5 / 8 rounds; no gameplay, AI or balance changes. |
