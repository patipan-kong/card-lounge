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
| A-10 | President rules, card exchange and EC-09–EC-16 (`docs/rules/president.md`). No alternative variants. Special cuts PR-18 / EC-25–EC-30 approved by the owner with the V0.2.2 counterable behaviour: the cut becomes a triple or four pile answered only by a stronger one, and the pile clears by PR-8 (O-4, O-5 resolved). V0.2.3 (owner instruction): suit ranking. Cards compare by rank, then suit `C < D < H < S`; a combination counts as its highest card (PR-2, EC-11, EC-15, EC-31, EC-32). One ruleset, not a variant setting. |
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
| A-38 | Interstitials: Crazy Eights, President and Hearts Quick at match completion only; Hearts Standard after hand 4 and at completion; Hearts Classic after every 4 completed hands if the match continues, and at completion. **Superseded by A-66.** |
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
| A-46 | Versions: V0.1.0 initially; 0.1.0 → 0.6.0 by milestone; RC as 1.0.0-rc.1. Superseded in part by A-48: the milestone numbering follows the revised phases (Hearts 0.3.0). |
| A-48 | Scope revision (owner, Phase 3 brief, 9 December 2026). V1.0 has five games: Crazy Eights, President, Hearts, Sum Ten (ผสมสิบ), Old Maid (อีแก่กินน้ำ). Phases: 0 Specification (done), 1 Crazy Eights (approved), 2 President (frozen), 3 Hearts, 4 Sum Ten, 5 Old Maid, 6 Shared Progression & Economy, 7 Visual & Polish, 8 Playgama Sandbox RC. Sum Ten and Old Maid need separate owner-approved specifications before implementation. Dummy stays a future candidate; Leabtui is removed from the roadmap. Supersedes the three-game scope in A-01 and the 11-day plan in A-43. |
| A-49 | Hearts Deluxe (owner, Phase 3B brief, 9 December 2026): V1.0 adds a sixth game, Hearts Deluxe, a separate picker entry and save slot, not a Hearts setting (`docs/rules/hearts-deluxe.md`). Weighted signed scores (HD-3), All Hearts / Shoot the Moon / Grand Slam bonuses (HD-4), Standard −500 (default) and Extended −1000 thresholds checked after the whole hand (HD-5), highest score wins (HD-6). Owner confirmed the brief's proposed interpretations on 9 December: J♦ is always +100 to whoever takes it and other players keep their own scores (no transfer); ties go to the higher final-hand score, then shared; J♦ may be played on the first trick; every other Standard Hearts rule is unchanged, including O-8. Phase 3B, so Sum Ten and Old Maid keep Phases 4 and 5. Standard Hearts gameplay and saves are unchanged. |
| A-50 | Hearts gameplay approval (owner, Phase 3 / 3B final review brief, 10 December 2026): Standard Hearts and Hearts Deluxe passed owner human gameplay testing. Names, tie-break, the unbroken-hearts lead and the Deluxe formats are settled by O-3 and O-6 to O-10. Accepted limitation: unconfirmed pass selections and first-tap card selections may reset after a reload; confirmed actions always persist, and the save schema is not extended for transient selections. Version 0.4.0 is reserved for the integrated six-game build. |
| A-51 | Sum Ten and Old Maid (owner, Phase 4 and 5 briefs, 9–10 December 2026): the owner-approved specifications `docs/rules/sum-ten.md` (ST-01 to ST-14) and `docs/rules/old-maid.md` are implemented on `feature/old-maid` (`519dfeb`, which contains Sum Ten). Both are 3–6 player games (one human, two to five AI), Standard 5 rounds (default) and Extended 8 rounds, default four players, remembered player count and format; shared competition placement (1, 1, 3, 4). Both passed owner human gameplay testing. Independent review outcomes: ST-1 (an invalid remembered player count reset the save) fixed by dropping only that field; ST-2 (taking and returning a discard) accepted as legal, no deadlock; ST-3 (picker CSS in `sum-ten.css`) moved to the shared stylesheet in the integration; OM-1 (predictable AI hand order) fixed by reshuffling each changed AI hand with a separate seeded stream (`handRng`), saved with the match; OM-2 (multi-round coverage) strengthened. Old Maid Auto Drop, shared-placement rewards and reward balancing are future backlog. Sum Ten is luck-heavy by design and is not rebalanced. |
| A-52 | Six-game integration (owner, Phase 5.5 brief, 10 December 2026): V0.4.0 combines `main` (`d789d4f`) and `feature/old-maid` (`519dfeb`) on `integration/six-games-v0.4.0`, one merge, no gameplay change. Picker order: Crazy Eights, President, Hearts, Hearts Deluxe, Sum Ten, Old Maid; three columns on wide screens, two columns by three rows on portrait phones, three by two on short landscape screens, scrolling inside the title screen when every game is resumable. Formats stay per game (`GAME_FORMATS`); six save slots, six validators; the save version is unchanged. Merging into `main` waits for owner smoke testing and the Codex integration review. |
| A-53 | V0.4.0 approval and Gameplay Freeze (owner, final merge brief, 10 December 2026). All six games passed owner human gameplay testing and independent technical review; every final gameplay review finding is resolved or explicitly accepted (A-50, A-51). The six-game integration passed the Codex independent review (technical GO, `08e398c`) and the owner smoke test (10/10). V0.4.0 is approved for merging into `main`, and Phase 5.5 is complete. **Gameplay Freeze, 10 December 2026:** the core gameplay of Crazy Eights, President, Hearts, Hearts Deluxe, Sum Ten and Old Maid (rules, scoring, formats, AI strategy and balance) changes only through a separate approved task. The freeze does not block genuine bug fixes, UI improvements, platform compatibility fixes or approved progression and monetisation work. The Gameplay Freeze is **not** Playgama production-release approval: physical-device testing, live SDK and QA Tool checks, and the Sandbox submission are still open, and nothing is uploaded without explicit owner approval. |
| A-54 | V0.5.0 direction (owner, Conversion & Engagement brief, 16 December 2026): **Time to Sandbox** comes before a complete monetisation system. Conversion first, then the minimum progression and monetisation, then optimisation against real qualification metrics, whose targets are unknown until Sandbox publication and must not be invented. Version plan: 0.5.0 Conversion & Engagement, 0.6.0 Basic Shared Progression & Economy, 0.7.0 Minimum Monetization, 0.8.0 Presentation, Audio & Sandbox RC, 0.9.x Data-driven Optimization, 1.0.0 Production Release (version plan revised by A-57). Later versions are planning targets, not approval to implement. Replaces the Phase 6–8 plan of A-48. The Gameplay Freeze (A-53) stays in force. |
| A-55 | V0.5.0 scope (same brief): Play Now starts Crazy Eights Quick at the default speed with no setup; Continue resumes the most recent match; Play Again repeats the last completed configuration; duration labels are estimates; guidance is contextual, skippable and remembered, with no scripted tutorial; analytics go only through the Playgama Bridge. Guidance explains controls and goals; it does not suggest moves, so the spec's "no hints" exclusion stands. |
| A-56 | V0.5.0 playtest (owner, review-fixes brief, 16 December 2026): functional human playtest **PASS**. Lobby visual appeal **NOT APPROVED**. Gameplay visual appeal **NOT APPROVED**. The visual redesign is separate work in V0.5.1 and does not extend V0.5.0. Same brief: the first human action of a match is a save point, added to those of O-1. |
| A-57 | Art direction and version plan (same brief). Direction for V0.5.1: bright, colourful, family-friendly casual card game; original anime-inspired cartoon characters; the friendly feel of playing cards with friends; a distinct visual identity for each game; no casino-like presentation; approved gameplay and functional UX preserved. Versions: 0.5.0 Conversion & Engagement, 0.5.1 Casual Anime Visual Redesign, 0.6.0 Basic Progression & Economy, 0.7.0 Minimum Monetization, 0.8.0 Final Polish & Sandbox RC, 0.9.x Data-driven Optimization, 1.0.0 Production Release. Time to Sandbox stays the priority. Future product ideas from the brief are candidates in the roadmap backlog, not approved specifications. |
| A-58 | V0.5.1 Casual Anime redesign (owner brief, 16 December 2026). The six attached concepts are the approved visual references (`docs/art/v0.5.1/concept-*.webp`), not pixel-perfect specifications: game rules and application state win where a mockup is wrong. **2D first:** React, CSS, SVG and WebP stay; no Phaser, Three.js, PixiJS, WebGL or new engine unless human playtesting finds a concrete limit. Milestones: A assets, B vertical slice (lobby, setup, Crazy Eights), C the other five tables, only after the owner approves B in a human playtest. Lobby order and approximate durations: Crazy Eights 2–6 min, Sum Ten 3–6 (revised), Old Maid 5–15, President 4–13 (provisional, from the extended-format playtest), Hearts 6–16, Hearts Deluxe 10–23. Supersedes the picker order in A-52; the save order is unchanged. Brand line: "Good Friends. Great Card Games!" Faces are cosmetic and use public information only. |
| A-59 | Future collections (same brief), candidates only: Card, Friends, Outfit, Lounge and Game Collections. V0.5.1 has the default Cozy Cafe only. The visual layers (lounge, table, characters, cards, controls) stay separate so cosmetics can change later; no theme engine, unlock system or economy now. |
| A-60 | V0.5.1 visual review of build `5c8b4ae` (owner, 16 December 2026). Artwork, character illustrations, logo and game icons: **approved**. Lobby: close to approval, to be made compact without desktop scrolling. Game Detail & Setup as a full-screen split: **not approved**; replaced by a centred, bounded panel over the Cozy Cafe in all six games. Milestone C is still not authorised. |
| A-61 | V0.5.1 Milestone C authorised (owner brief, 16 December 2026). Compact lobby: **approved**. Setup panel: suitable, small polish only. The Crazy Eights table is the approved visual direction for the other five games. This does not yet pass physical-device testing, animation quality or the other gameplay screens; those wait for the final human playtest. **Technology freeze:** React, CSS, SVG and WebP stay; no new artwork without a concrete need. The cat stays the player's avatar and mascot. Expressions follow public events only. Short original sound effects with a saved On / Off setting belong to V0.5.1; background music and the final live-platform audio check belong to V0.8.0. No Old Maid Auto Drop. |
| A-62 | V0.5.1 final review fixes (owner brief, 16 December 2026). Independent review of `f1a5edb`: CONDITIONAL GO, four P2 and three P3 findings, all to be fixed in one cycle without new features. A playable V0.5.1 has priority over pixel-perfect behaviour at every width. Real-phone usability of the President exchange remains an owner approval requirement. |
| A-63 | V0.5.1 release approval (owner, 16 December 2026). Build `aad52e5`: independent Codex review **GO**, all four P2 and three P3 findings resolved; owner human playtest **11/11 PASS** for all six games, lobby, Game Detail, Results and the refined sound effects, including a physical Samsung Galaxy S24. Accepted, non-blocking limitation: cards are transparent until their copy lands during the deal. **Gameplay, Visual Design and Basic SFX Freeze:** besides A-53, the approved look and the eight sound effects change only through a separate approved task. Merged into `main`, tag `v0.5.1`. This approves neither an upload to Playgama nor the start of V0.6.0. |
| A-64 | V0.6.0 Basic Progression & Economy (owner's Final Hybrid Specification, 16 December 2026). Exact round XP, match Coins, levels, prices and unlocks: [task](tasks/v0-6-0-progression-economy.md); provisional Sandbox values in one file. Match XP equals the match Coins before any advertisement bonus. Collection: six card backs and seven avatars, **no table themes** (replaces the amounts in A-14). The cat becomes the default avatar, and six friends can be bought (extends A-61). The avatar is fixed when a match starts, and that character is not among its opponents. Win streaks per game and format (A-15, A-29), without rewards. New events: `level_up`, `collection_opened`, `item_purchased`. The freeze of A-53 and A-63 holds except for the progression screens and cosmetics. Approves the work on a branch up to the human playtest, not a merge, tag, upload or V0.7.0. |
| A-65 | V0.6.0 release approval (owner, 16 December 2026). Build `1c0b7c9`: independent incremental re-review (Astra 6.3) **GO**, all three findings resolved; owner human playtest **8/8 PASS** (on `e2f1628`), including a physical Samsung Galaxy S24. Accepted limitations: [task](tasks/v0-6-0-progression-economy.md). **Progression & Economy Freeze:** besides A-53 and A-63, the approved rewards, levels, prices, Collection, Records and their screens change only through a separate approved task; tuning with Sandbox data (D-01, D-02) is such a task. Merged into `main`, tag `v0.6.0`. This approves neither an upload to Playgama nor the start of V0.7.0. |
| A-66 | V0.7.0 Minimum Monetization (owner's hybrid specification, 16 December 2026; [task](tasks/v0-7-0-minimum-monetization.md)). **Interstitials:** on leaving the results of every match, and on going on after every non-final round or hand of Crazy Eights Extended, Old Maid Extended, President Extended, Hearts Standard and Classic, and Hearts Deluxe. One request per boundary; the Bridge alone decides how often one is shown: no counter, cooldown or ad timer. None until the player has left the results of their first completed match (by Records), nor at a boundary reopened from the save. **Double Coins:** one optional rewarded ad on the results, also after the first match; it pays `earned.coins` once more, only on `rewarded`. Not opened: may be retried. Opened without a reward: used up. Any request replaces that result's interstitial. No time limit on loading. Replaces A-38, refines A-39 and A-40. Bridge pinned to 2.5.3. |
| A-67 | V0.7.0 release approval (owner, 17 December 2026). Build `87b1159`: independent incremental re-review (Astra 6.3) **GO**, P2-01 and P3-01 resolved, the reviewer's own rebuild of the ZIP is identical; owner human playtest completed, **GO**. Accepted limitations: [task](tasks/v0-7-0-minimum-monetization.md). **Minimum Monetization Freeze:** besides A-53, A-63 and A-65, the approved ad placements, first-match rule, Double Coins, its offer and the ad lifecycle change only through a separate approved task; a review with Sandbox data (D-04) is such a task. Merged into `main`, tag `v0.7.0`. This approves neither an upload to Playgama nor the start of further development. |
| A-68 | Pre-Sandbox roadmap (owner, 17 December 2026; revises the version plan of A-57 and the target of A-43). 0.8.0 Places Collection and Old Maid UX; 0.8.1 Daily Login and Mission System; 0.8.2 Global Localization, 12 languages, with a prominent language selector of its own, separate from Settings; 0.9.0 Audio Compliance, background music, final polish and Sandbox RC; 0.9.x Data-driven Sandbox Optimization; 1.0 Production Release. Sandbox target: **18 December 2026**, a target and not a mandatory deadline; product quality and the acceptance gates come first. **A plan, not approval to implement:** detailed specifications, economy balancing, artwork, unlock conditions, mission rules and localization requirements wait for the owner's approval. All freezes stay until an approved specification revises them. |
| A-69 | **Final Hybrid Pre-Sandbox Expansion Specification** (owner, 17 December 2026; after the independent Opus 5.5 and Astra 6.3 proposals). Exact values, with what is and is not implemented: [task](tasks/pre-sandbox-hybrid-decisions.md). Seven Places, six more Characters, automatic Daily Login (50 Coins) and missions (2,000 Coins in all), 12 languages, two music tracks and eight compliant sound effects. Match Double Coins stays the only rewarded placement: no Daily Login double and no Coin-to-XP exchange before the Sandbox. Roadmap split: 0.8.0-A Living Lobby and Old Maid UX; 0.8.0-B Collection architecture and save compatibility; 0.8.0-C Places and Character assets. **Authorizes the implementation of 0.8.0-A only**, with narrow exceptions to A-53 and A-63 for the lobby's motion and press feedback, Old Maid's Discard All Pairs and their English and Thai texts ([task](tasks/v0-8-0-a-living-lobby.md)). All other freezes stay. |
| A-70 | **V0.8.0-A is approved and completed** (owner, 17 December 2026) at `ba0ecaa180173a4ddba7449f41d9917039f96e5e`: owner playtest 8 of 8, Galaxy S24 smoke test 3 of 3, automated tests 625 of 625, independent gameplay equivalence 737 of 737, Astra's final re-review Go. Merged into `main`; no tag, ZIP, deployment or upload. Two older display limits are accepted as backlog (D-11, D-12). O-17 stays open for 0.8.0-B, which needs its own implementation authorization ([report](tasks/v0-8-0-a-living-lobby.md)). |
| A-71 | **V0.8.0-B is authorized** (owner, 17 December 2026): Collection architecture and save compatibility, within the values of A-69. The owner asked for O-17 to be settled from source evidence, with V2 preferred: **save version 2** with a migration from version 1. No final art, Daily Login, missions, languages, music or ads ([report](tasks/v0-8-0-b-collection-architecture.md)). |

## Deferred

| Id | Decision | When |
| --- | --- | --- |
| D-01 | Exact round XP, match XP, Coins, level curve and level-up bonuses. | Decided in A-64; tuned with Sandbox data |
| D-02 | Cosmetic prices and level gates. | Decided in A-64; tuned with Sandbox data |
| D-03 | Choice of card-face art. Characters, card back and table are in V0.5.1 (A-58); faces stay as they are for now. | After V0.5.1 |
| D-04 | Final advertising behaviour and frequency. Placement is decided in A-66; frequency belongs to the Bridge. Owner's playtest observation, not a defect: in Old Maid Extended, an interstitial after the first round felt slightly premature. | Reviewed with Sandbox data and the real Playgama frequency |
| D-05 | Optional gameplay boosts. | After the Sandbox RC |
| D-06 | Whether to keep the shortest format (Quick) for each game. Formats stay 3 / 5 / 8 rounds until then. | After Hearts and an overall match-duration review |
| D-07 | Shared progression, economy, rewards and advertising, reviewed together. | Progression and economy decided in A-64; advertising in A-66 |
| D-08 | President **Finish Reverse**, the owner's proposed experiment: when the winning player empties their hand and nobody beats their final play, reverse the playing direction before selecting the next active player to lead the new pile. **Not approved and not an implementation task:** the current President rules stay. | After the Sandbox release |
| D-09 | **Pre-Sandbox expansion**, requested by the owner on 17 December 2026 and planned in A-68: unlockable Places using Coins and levels; daily login and mission rewards; localization from 2 to 12 languages; a prominent standalone language selector, separate from Settings; Old Maid UX improvements; audio compliance, background music and final release polish. Details decided in A-69; each phase still needs its own authorization. It touches the freezes of A-53, A-63 and A-65. | V0.8.0 to V0.9.0, each after its specification |
| D-10 | Old Maid **Discard All Pairs**: one action instead of selecting every pair by hand (owner's playtest, 17 December 2026). A future improvement, not a V0.7.0 defect; related to the automatic opening discard of A-51. | Implemented and approved in 0.8.0-A (A-69, A-70) |
| D-11 | Old Maid with 4 players in a nearly square window (700×700): the tip covers 21 px of two friends' cards. The same in V0.7.0. | Backlog, not blocking (A-70) |
| D-12 | Ordinary buttons, setup Start included, move 2 px when pressed, also with reduced motion. Older than V0.8.0. | Backlog, not blocking (A-70) |

## Open questions

O-3 and O-6 to O-10 were closed by the owner on 10 December 2026 (see Resolved issues and A-50).

| Id | Question | Raised | Current behaviour |
| --- | --- | --- | --- |
| O-11 | Does Card Lounge need its own `saas.publicToken` in `playgama-bridge-config.json` for its events to appear in the developer console's telemetry? The game has no application in the console yet, so it has no token. The analytics page asks for none; the telemetry guide says error reports need one. | V0.5.0 | Config stays `{}`. Bridge 2.5.3 sends events without a token, identified by the game id in the host URL. Verify in the Sandbox; add the token once the application exists. |
| O-15 | **Sound effects and requirement 3.3.2.** Playgama's live [sound page](https://wiki.playgama.com/playgama/guides/game-development/sound.md) (read 16 December 2026) says sound synthesized in code is not accepted, and 3.3.1 asks for background music. All eight approved effects are synthesized with Web Audio. To verify officially with Playgama before V0.9.0 (A-68). Publishing for qualification skips moderation; the catalog does not. | V0.7.0 research | Unchanged (A-63 freeze). If confirmed, proposal for V0.9.0: render the eight approved sounds once, offline, from the same recipe into audio files, so that they sound the same, and play those. Whether pre-rendered synthesis satisfies the rule is part of the question. |
| O-16 | An advertisement that the provider never ends (stuck in `loading` or `opened`) keeps the game locked until the page is reloaded. The owner ruled out a loading time limit (A-66). | V0.7.0 | Everything earned is saved before the request, so a reload loses nothing. Check in the QA Tool and the Sandbox whether it happens. |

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
| O-4 | Keep President's special cuts (PR-18: three of a kind on any single, four of a kind on any pair)? | Owner, V0.2.3 brief: the V0.2.2 counterable special cuts are approved and kept (A-10). |
| O-5 | Cut details the trial brief did not state: (a) three of a player's four cards of one rank may cut a single; (b) four of a kind on a single, or a triple on a pair, is not a cut; (c) a cut can use a rank lower than or equal to the single or pair it cuts; (d) cuts happen only on the player's own turn; (e) after a cut is answered, the cutter may answer again on their next turn if they have not passed. | Owner, V0.2.3 brief: the V0.2.2 implementation details are approved as listed (EC-25, EC-28, EC-29). |
| O-3 | Thai name of the game President (the build used the transliteration "เพรสซิเดนต์"). | Owner, 10 December 2026: the title is **President** in English and Thai. The role names inside the game stay localised (ประธานาธิบดี for 1st place). |
| O-6 | Thai name of the game Hearts (the build used the transliteration "ฮาร์ทส์"). | Owner, 10 December 2026: the title is **Hearts** in English and Thai, also where Thai text names the game (abandon prompt, Hearts Deluxe tagline and How to Play). Suits keep their catalog names (โพแดง, โพดำ). |
| O-7 | HE-12 tie-break: raw points taken in the final hand, or points scored after Shooting the Moon? | Owner, 10 December 2026: the final-hand score **after** Shooting the Moon conversion (the shooter 0, the others 26); lower ranks higher; still tied, shared placement. HE-12 is reworded; the implemented behaviour is unchanged. |
| O-8 | HE-7 when hearts are unbroken and the leader holds only hearts plus `QS`. | Owner, 10 December 2026: `QS` must be led. Both Hearts games, as implemented. |
| O-9 | Thai names of the Hearts Deluxe bonuses (the build used โพแดงครบ / ยิงพระจันทร์ / แกรนด์สแลม). | Owner, 10 December 2026: **All Hearts**, **Shoot the Moon**, **Grand Slam** in English and Thai. Descriptions and explanations stay localised. Standard Hearts' Thai "ยิงพระจันทร์" in its own summary and How to Play describes the play, not a Deluxe bonus name, and is unchanged. |
| O-10 | Hearts Deluxe match length (simulated: Standard about 10 minutes, Extended about 23 minutes at Normal speed). | Owner, 10 December 2026: both thresholds approved, Standard −500 (default) and Extended −1000, no hand limit, no rebalancing. Extended duration remains a human-playtest observation, not a gameplay-freeze blocker. |
| O-13 | Which version adds music and sound effects? | Owner, 16 December 2026 (A-61): sound effects in V0.5.1, background music in V0.8.0; moved to V0.9.0 by A-68. |
| O-14 | The player is shown as the lounge cat, not Oliver as in the mockups. | Owner, 16 December 2026 (A-61): the cat stays. |
| O-12 | A-38 counted hands for Hearts interstitials, while the Bridge SDK (required step 7) leaves frequency to the Bridge. | Owner, 16 December 2026 (A-66): the game names natural boundaries only; the Bridge decides the frequency. |
| O-17 | Save Schema V2, or version 1 with optional fields, for the Collection expansion? | 17 December 2026 (A-71): **version 2** with a migration. Run on V0.7.0's own loader: a version 1 save with new characters at the table loses those matches and is written back without them; a version 2 save is left untouched. Every release since V0.4.0 has that protection ([report](tasks/v0-8-0-b-collection-architecture.md)). |
