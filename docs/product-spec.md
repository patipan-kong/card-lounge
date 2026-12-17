# Product specification

**The Card Lounge: Classic Card Games.** Version V0.1.0 onward. Target: Playgama Sandbox RC on 18 December 2026 (a target, not a mandatory deadline, A-68).

Baseline: Concept Review V2.1 and the Development Plan, reconciled and approved in Phase 0 (8 December 2026).
Items marked **(deferred)** are decided later, at the day shown; see `docs/decision-log.md`.

## 1. MVP scope

**In scope**
- **Six games** (scope revision, owner, Phase 3 brief, 9 December 2026, A-48; Hearts Deluxe added in the Phase 3B
  brief, A-49), all available from the start: Crazy Eights, President, Hearts, Hearts Deluxe, Sum Ten (ผสมสิบ) and Old
  Maid (อีแก่กินน้ำ). Rules in `docs/rules/`.
  Sum Ten and Old Maid follow their owner-approved specifications (A-51). All six games are integrated in V0.4.0
  (A-52).
- Single player: the human at the bottom seat against named AI characters with avatars: three in Crazy Eights,
  President, Hearts and Hearts Deluxe; two to five in Sum Ten and Old Maid (3–6 players, chosen at setup). One AI
  profile per game.
- Two or three match formats per game (§3).
- Shared progression: XP, levels, Coins (§4).
- Cosmetic collection: card backs, characters and places (§5).
- Records by game and format (§6).
- Save and resume (§7).
- English and Thai; ten more languages since V0.8.2.
- Desktop and mobile; responsive portrait, landscape and near-square windows.
- Playgama integration with interstitial and rewarded advertisements (§9).

**Excluded from the MVP**
- Multiplayer, online play, accounts, chat.
- Backend, server, database (Playgama Bridge storage is the only remote storage).
- Games beyond the six above, or alternative rule variants. Future game candidates (Dummy) are listed in the
  roadmap backlog only.
- AI difficulty levels, personalities or character stats (names and avatars are cosmetic only).
- Daily goals, achievements, platform leaderboards.
- Gameplay boosts (may be considered after the Sandbox RC).
- In-app purchases.
- Undo, hints (except Hearts' Suggest Cards), replays.

## 2. Game selection

- Title screen → **game picker** with one tile per game, all unlocked: Crazy Eights, President, Hearts, Hearts
  Deluxe, Sum Ten, Old Maid. Three columns by two rows on wide screens; two columns by three rows on portrait phones
  and three by two on short landscape screens, without the one-line description or the tile's How to play link (How
  to play stays on the format screen and in the table menu). When the tiles outgrow the window (every game
  resumable on a small phone), the title screen scrolls inside itself; the page never scrolls.
- **Game tiles** (V0.5.1, A-58), in the approved order with approximate durations. A tile opens the game's setup screen, which also
  holds How to play; Resume or See results sits on the tile when there is a saved match. Language, AI speed and sound effects are in Settings.
- **Primary action** (V0.5.0, A-55), the one dominant button above the tiles. It never replaces a match in progress:
  - a match in progress: **Continue** the most recently started or resumed one, naming the game, format and round;
  - otherwise, after a completed match: **Play Again** with that match's game, format and player count;
  - otherwise: **Play Now**, Crazy Eights Quick at once, with no setup screen.
- A tile shows the game name, a short description, an approximate duration and **Resume** when that game has a match in
  progress (**See results** when a finished match's results were not closed). Durations are simulation estimates for the
  chosen AI speed and, for Sum Ten and Old Maid, the remembered player count; the setup screens show them per format.
- **Guidance** (V0.5.0): short tips replace the turn prompt when they apply: Crazy Eights three, the other games two each,
  most with an opening line about the goal. A tip disappears for good once the player does what it describes;
  **Skip tips** ends them for that game. When a President cut is possible or on the pile, the turn prompt stays instead. No scripted match, and no move is suggested or blocked.
- Choosing a game opens **format selection**. **Quick** is the default for new players (Hearts Deluxe, Sum Ten and
  Old Maid: Standard); afterwards the **last selected format for that game** is preselected. Sum Ten and Old Maid
  also choose 3–6 players (default 4); the last player count per game is remembered.
- Starting a new match while one is in progress for that game asks for confirmation; confirming **abandons** the
  old match (§6).
- A short **How to play** panel per game, reachable from format selection and the in-game menu.
- Product title **The Card Lounge** in both English and Thai; the subtitle is translated.
- Phase 1 ships Crazy Eights alone; the picker arrives on Day 5.

## 3. Match formats

| Game | Quick (default) | Standard | Long format |
| --- | --- | --- | --- |
| Crazy Eights | 3 rounds | 5 rounds | **Extended**: 8 rounds |
| President | 3 rounds | 5 rounds | **Extended**: 8 rounds |
| Hearts | 4 hands (one passing cycle) | 8 hands | **Classic**: until someone reaches 100 at the end of a hand |
| Hearts Deluxe | — (no Quick) | **Standard (default)**: until a hand ends with someone at −500 or below | **Extended**: −1000 |
| Sum Ten | — (no Quick) | **Standard (default)**: 5 rounds | **Extended**: 8 rounds |
| Old Maid | — (no Quick) | **Standard (default)**: 5 rounds | **Extended**: 8 rounds |

Winners: Crazy Eights lowest cumulative penalty; President highest cumulative score; Hearts lowest cumulative score;
Hearts Deluxe highest cumulative score (signed; HD-6); Sum Ten most round wins (ST-09); Old Maid lowest penalty total
(one point per round ending with the Queen). Sum Ten and Old Maid ties are shared placements (1, 1, 3, 4) with no further tie-break.
Ties: better final-round result, then shared placement (`docs/rules/common.md`).

## 4. Progression and economy

Shared across all games.

**Grant rules**
- **Round XP** is granted when each round completes and is kept if the player leaves or abandons the match.
- **Match XP and Coins** are granted only when the match completes. An abandoned match grants none.
- An optional **rewarded ad doubles the match Coins** (not XP) after a completed match.
- No reward is ever granted twice by reload or resume, and none is lost: each grant is saved in the same write as
  the state change that earns it (architecture → Save format).
- Coins are spent only on cosmetics.

**Values (A-64, V0.6.0).** All tables: [V0.6.0 task](tasks/v0-6-0-progression-economy.md). They follow reference match durations, not the
time taken or the AI speed, and are provisional until Sandbox data exists. Match XP equals the match Coins; first place pays 1.5 times and
second place 1.25 times the base, shared places in full. Level *n* to *n* + 1 takes 30 × *n* XP. Levels 2, 5 and 25 unlock a card back and level 8 a table.

The round summary shows the round's XP; the results show the match's Coins and XP, a win streak of two or more, and a level-up with
what it unlocked.

## 5. Cosmetics and AI characters

**Ten card backs, thirteen characters, seven places and five tables** (A-64, A-69, A-76), 35 items, 10,170 Coins in all. Items without final art cannot be bought or used in a
normal build (V0.8.0-B). A table keeps
its shape in every game, with a mat in the game's own colour in the middle (A-81).
- Royal Lounge, the lounge cat, the Cozy Café and Café Oak are free and equipped at the start. Cat Paw comes with level 2 and Starlight with level 5. Café Latte,
  Cherry Blossom, Ocean Wave and the six friends are bought with Coins. Buying equips at once; level items need no claim.
- The player's avatar is shown at seat 0. It is fixed when a match starts; another choice applies from the next match.
- Purely visual. Card faces stay standard and readable for every card back.
- Card faces: openly licensed vector playing-card artwork (licence must permit commercial use and is recorded in
  the repository). Phase 1 uses simple CSS placeholder cards.

**AI characters**
- A shared pool of **twelve named characters**, each with a collectible avatar; all twelve take seats since V0.8.0-C.
- Each match seats distinct characters, chosen with the seeded RNG; no duplicate avatars in a match, the player's own included.
- The same opponents stay for the whole match and after save/resume.
- AI characters may use avatars the human has not unlocked.
- Cosmetic only: no personality-specific AI, stats or difficulty.
- Final names and artwork are decided during visual polish (Day 9); Phase 1 uses placeholders.

## 6. Records

Kept **per game and per format** (15 tables; Sum Ten and Old Maid combine all player counts), plus an overall summary.

Per game and format, from **completed matches only**:
- matches played, wins, win rate;
- current and best win streak;
- average placement;
- best score: lowest total in Crazy Eights and Hearts; highest in President, Hearts Deluxe and Sum Ten; none in Old Maid;
- **abandoned matches**, counted separately.

A shared placement counts as that placement (a shared 1st is a win).

**Abandoning** means explicitly confirming a new match over a match in progress for the same game (§2). It:
- adds 1 to that game-and-format's abandoned count;
- resets that game-and-format's current win streak;
- does **not** count as played or as any placement, and does not affect win rate or average placement;
- keeps round XP already earned and grants no match rewards.

Closing the application, reloading, or leaving a resumable match to the menu is **not** abandonment.

Overall: total completed matches, total wins, total abandoned, level, total XP.

## 7. Save and resume

- Every human or AI action updates the in-memory save. The game writes it at round and match checkpoints and
  periodically while dirty. Page-hide and page-close writes are best effort (A-08, O-1).
- **One match in progress per game** (up to six). Leaving to the menu keeps it; the picker offers Resume.
- A resumed match continues from the exact state, including the AI's next decision (deterministic RNG) and the
  same AI characters.
- Resume covers every phase: mid-turn, after a draw, the suit picker, President exchange, Hearts passing, round
  summaries, and match results before the rewards are shown.
- Round XP, match rewards and Records are written in the same save as the state change that earns them, and the
  match records which rewards it has already granted, so reload can neither duplicate nor lose them.
- An invalid match save is discarded with a notice; a valid profile is kept. A save from a newer version is never
  overwritten.
- Settings (language, music, sound effects, AI speed), the last selected format per game and the last player count
  for Sum Ten and Old Maid are saved. An invalid remembered player count is dropped on its own (A-51, ST-1).

## 8. UX requirements

**Table**
- Human hand at the bottom, face up; three AI characters with name, avatar and card count at left, top and right.
- Centre: stock and discard (Crazy Eights), current pile (President), current trick (Hearts).
- Scores, round counter, turn indicator and an in-game menu (How to play, settings, leave match; the match stays resumable).

**Interaction**
- Tap/click to select and play. Illegal cards are visibly disabled; the engine never accepts an illegal action.
- Crazy Eights: suit picker after an 8 with the most-held suit preselected; Play / Keep after drawing a legal card.
- President: select several cards of one rank, then Play or Pass; auto-pass with a short visible pause when the
  human has no legal play; exchanges show the human's own cards face up and AI-to-AI exchanges face down.
- Hearts: select three cards and confirm, with an optional Suggest Cards button.
- AI speed: **Normal** and **Fast** (starting values about 0.8 s and 0.3 s per AI action).
- Each round and match ends with a summary screen.

**Layout**
- Responsive **portrait and landscape** on phones, tablets and desktop. Smallest supported viewport 360 × 640.
- No browser page scrolling (Playgama 1.6.3). The layout also fits near-square browser windows without scrolling or
  clipping (Playgama 1.6.8); this is a window shape to support, not a square game area.
- Thirteen-card hands (President, Hearts) stay legible and tappable in portrait.
- `prefers-reduced-motion` shortens animations.

**Text**
- Twelve languages (A-68, V0.8.2): the platform's language or English at first, changeable with the globe in the Lobby or in the table menu.
- No keyboard hints on touch devices; nothing depends on the Esc key.

**Audio**
- Sound effects with an On / Off setting (V0.5.1, A-61). Background music with its **own control** since V0.9.0 (A-68, A-87).
- Muted when the platform mutes, the page is hidden, or an advertisement plays.

## 9. Advertising and Playgama

**Interstitial placements (A-66), reviewed with Sandbox data**

| Game and format | Going on after a non-final round or hand | Leaving the results |
| --- | --- | --- |
| Crazy Eights Quick, Standard; Sum Ten, all; Old Maid Standard; President Quick, Standard; Hearts Quick | No | Yes |
| Crazy Eights, Old Maid and President Extended; Hearts Standard, Classic; Hearts Deluxe, all | Yes | Yes |

The number of players and the speed change nothing. No interstitial until the player has left the results of their first
completed match, nor at start-up, in setup, during play, on resume, when abandoning, on Save and leave, or at a summary or
result reopened from the save.

**Rewarded ad:** one optional **Double Coins** offer on the results, also after the first match. It adds the match Coins once
more, and only when the platform reports the reward. An ad that did not open can be tried again; one that opened without a
reward uses up the offer. Without rewarded ads, or while progress cannot be saved, it is not offered.

Rules:
- At most **one ad per break**: no duplicate interstitials, and no interstitial on leaving results on which a rewarded ad
  was requested, whatever became of it. Returning to the game picker is not a separate break.
- No independent ad timer; Bridge controls actual frequency.
- Gameplay and audio pause during ads. A failed, refused or unavailable ad never blocks the game; a rewarded ad
  that does not complete grants no bonus.

Platform: Bridge SDK pinned, `game_ready` when the title accepts input, Bridge storage when hosted, pause/mute
handling, mobile full screen on first interaction, a valid upload archive, and current Chrome, Safari, Firefox and
Edge. Details: `docs/architecture.md` → Playgama integration.
