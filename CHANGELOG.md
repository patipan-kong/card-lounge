# Changelog

Versions follow decision A-46. V0.9.1 is the first version uploaded to Playgama.

## 0.9.3 (18 December 2026): Interstitial frequency

Approved for implementation by the owner ahead of the review of 21 December (A-98): owner acceptance PASS 8/8, independent source review GO, owner's hosted QA PASS 5/5. Tag `v0.9.3`. Published for Playgama Qualification on 18 December 2026, 09:56:50 UTC (A-99); the new qualification observation baseline; frozen until 21 December ([report](docs/tasks/v0-9-3-monetization-proposal.md)).

- **During a match:** at most one interstitial opportunity, after round or hand 6, in President Extended, Old Maid Extended, Hearts Standard and Classic, and Hearts Deluxe Standard and Extended. None after the final round.
- **Crazy Eights and Sum Ten:** no interstitial during a match in any format (Crazy Eights Extended had one after every round).
- **Unchanged:** Play Again, an ad-free Results → Menu, Double Coins, first-match and resume protection, rewarded suppression.

## 0.9.2 (18 December 2026): Monetization and UX Refinement

From live playtest feedback (A-96): final human acceptance PASS 9/9, focused source review GO. Tag `v0.9.2`. Published for Playgama Qualification on 18 December 2026, 07:45:55 UTC (A-97); frozen until 21 December ([report](docs/tasks/v0-9-2-monetization-ux.md)).

- **Old Maid Extended:** interstitials only after rounds 2, 4 and 6 (before: after every round).
- **Results:** no interstitial on going to the menu, in all six games; Play Again unchanged.
- **Hearts:** the hand summary shows how many hearts each player took, with the Q♠ mark.
- **Hearts Deluxe:** the hand summary shows the hearts count and subtotal, and the Q♠ and J♦ each with its value.
- **Hearts and Hearts Deluxe at the table:** each player's status shows the hearts taken this hand beside the hand's points and the Q♠ / J♦.

## 0.9.1 (17 December 2026): Lobby layout and play telemetry

The Sandbox Release Candidate, approved by the owner (A-92): acceptance 6/6, focused source review GO
([report](docs/tasks/v0-9-1-lobby-telemetry.md)). Tag `v0.9.1`. Sandbox RC Freeze.
Published for Playgama Qualification on 17 December 2026 (A-94, [status](docs/tasks/playgama-qualification.md)). Content check passed on 18 December 2026; listed in the New section at https://playgama.com/game/oc4sdc7nxnn3ux (A-95).

- **Lobby:** in narrow or low landscape windows no button covers the logo and its top is no longer cut.
- **Old Maid and Sum Ten** with five or six players in low landscape windows: the friends' cards no longer cover their counts.
- **Analytics:** `active_seconds` (active play time of the match) and `stage` (game, format, players, round) on the match events.
- **Accepted limit:** after a crash, play time since the latest move is missing from `active_seconds`.

## 0.9.0 (17 December 2026): Audio, Final Polish & Sandbox RC

The Sandbox Release Candidate (A-87 to A-90, [report](docs/tasks/v0-9-0-sandbox-rc.md)). Not uploaded to Playgama. It is the first version number
since 0.7.0 in `package.json`, so it also contains the approved steps 0.8.0 to 0.8.2, which had no tag or archive of their own.

- **Music and sound:** background music for the Lobby and for matches with its own switch; recorded effects replace the synthesized ones.
- **Layout:** the list of passed cards in Hearts, the "new" dot on phones, Old Maid in square windows, the Russian tagline.
- **0.8.2 Localization:** twelve languages, a language dialog, right-to-left Arabic (A-86).
- **0.8.1 and 0.8.1.1:** daily gift, missions, next goal (A-80); five card tables, four more card backs (A-83).
- **0.8.0:** Places, more Characters, Living Lobby, Discard All Pairs; save version 2 (A-77).

## 0.7.0 (17 December 2026): Minimum Monetization

Approved by the owner (A-67): human playtest GO, independent re-review GO ([report](docs/tasks/v0-7-0-minimum-monetization.md)). Tag `v0.7.0`.
Not uploaded to Playgama. Monetization is frozen, besides Gameplay, Visual Design, Basic SFX, Progression & Economy.
No gameplay or economy change: `src/games`, `src/core` and `src/match` are identical to V0.6.0.

- **Interstitials:** on leaving the results, and between the rounds of long formats. None until a first completed match has been left.
  The Bridge decides how often one is really shown.
- **Double Coins:** one optional rewarded ad on the results pays the match Coins once more.
- **Analytics:** five advertisement events.
- **Playgama Bridge 2.5.3.**
- **Development:** `/?ads` on the dev server plays pretend ads; it is not in the build.

## 0.6.0 (16 December 2026): Basic Progression & Economy

Approved by the owner (A-65): human playtest 8/8, independent re-review GO. Tag `v0.6.0`. Not uploaded to Playgama.
Progression & Economy are frozen, besides Gameplay, Visual Design and Basic SFX.
No gameplay change: `src/games` and `src/core` are identical to V0.5.1.

- **XP and levels:** every round pays XP and every completed match pays more. The first completed match always reaches level 2.
- **Coins:** completed matches pay by reference duration and place, the same at Normal and Fast speed.
- **Collection:** six card backs and seven avatars; two card backs come with levels 2 and 5, the rest with Coins. A friend the player
  plays as does not sit at the same table.
- **Records:** matches, wins, average place, win streak, best score and abandoned matches per game and format.
- **Screens:** a profile plate and a Records button in the lobby; rewards and level-ups in the round summaries and results.
- **Saves:** rewards are paid exactly once across reloads and resumes. V0.5.1 saves load unchanged, and the matches they hold are paid once.
- **Review corrections:** a broken profile field no longer resets the save; a step of a replaced or closed match is ignored; a result
  names only the items its own match unlocked.
- **Layout:** at 640×360, Old Maid's revealed queen no longer covers a score, and the version label moved to the bottom.

## 0.5.1 (16 December 2026): Casual Anime redesign

Approved by the owner (A-63): human playtest 11/11, independent re-review GO. Tag `v0.5.1`. Not uploaded to Playgama.
Gameplay, Visual Design and Basic SFX are frozen. No gameplay change: `src/games`, `src/core` and `src/match` are identical to V0.5.0.

- **Artwork:** logo, Cozy Cafe background, six friends and the lounge cat with three expressions each, group
  illustrations, six game icons, a new card back (`docs/asset-manifest.md`). Mitr typeface for English and Thai.
- **Lobby:** illustrated scene, the same one-click primary action, six picture tiles in the owner's order with the
  approved durations. A tile opens the game's setup; Resume and See results stay one click. Language and AI speed
  moved into Settings. How to play moved from the tiles to the setup screen.
- **Game setup:** one screen for all six games with picture, objective, players, formats and How to play.
- **After the owner's review (A-60):** a more compact landscape lobby that fits without scrolling, and a centred setup panel
  in place of the full-screen split.
- **Crazy Eights:** three friends around a cafe table, expressions, name plates, a speed button and How to play in the
  header, new round and match results with confetti for the player's wins.
- **All six tables (milestone C):** the same cafe table, friends, plates, prompts, dialogs and results, each game on its own cloth.
  - Sum Ten: stock, discard and wild indicator on one tray; wild cards marked in the hand; the winning pairs appear one by one.
  - Old Maid: the target friend and their face-down hand are marked; finished friends stay at the table as Safe; the last queen is revealed.
  - President: the pile names its player and combination; the exchange panel shows who gave what; roles and places on the plates.
  - Hearts and Hearts Deluxe: the card winning the trick is framed, tricks travel to their winner, taken Q♠ and J♦ show on the plate, the
    passing target is marked, and the three Deluxe bonuses have their own banner.
- **Setup:** each format has its own small card picture, and a clearer selected state.
- **Movement:** dealing, playing, drawing, passing and trick taking use one shared, short set of animations; none delays a turn.
- **Review fixes:** cards can be pressed while they are dealt; a roomier card exchange in President on phones; sound stops at once when
  switched off; no flying cards left over the lobby; no sideways scrolling in the lobby; Settings button named for screen readers;
  the Mitr licence is in the archive.
- **Sound effects:** eight original sounds made in code, with soft paper-like card sounds and an On / Off setting (`docs/audio-manifest.md`). No music yet.
- **Durations:** the Extended formats of Sum Ten (about 6 min) and President (about 13 min) follow the approved ranges.

## 0.5.0 (16 December 2026): conversion and engagement

Branch `feature/v0.5.0-conversion-engagement`, from `main` (`3d89296`). Independent re-review: GO.
Fast-forwarded into `main` (`dd773c4`) and tagged `v0.5.0`. Not uploaded. The owner's functional playtest passed; the visual design is not approved (A-56). No gameplay change: `src/games`, `src/core` and `src/match` are
identical to V0.4.0.

- **Play Now:** one click on the title screen starts Crazy Eights Quick for a first-time player. With a match in
  progress the same button is **Continue** (most recently played match); otherwise **Play Again** repeats the last
  completed match's game, format and player count. It never replaces a match in progress.
- **Lobby:** one dominant action, shorter game descriptions that separate Hearts from Hearts Deluxe, and approximate
  durations on the tiles and per format, following AI speed and player count. A finished match whose results were not
  closed shows **See results** on its tile instead of Resume.
- **Guidance while playing:** short tips in the prompt line for all six games, learned by doing, skippable per game and
  remembered. They never block an action.
- **Results:** a wider Play Again; Sum Ten and Old Maid now say "You win!" or "You placed 5th" like the other games.
- **Analytics:** 13 custom events through the Bridge (`docs/analytics.md`). The build version is given to the Bridge.
- **Review fixes:** closing an older result no longer changes what Play Again repeats; the Sum Ten, Crazy Eights and
  President tips match the rules in every state; the first action of a match is saved before it is reported; a
  rejected analytics call is ignored.
- **Save:** four optional additions; the save version is unchanged and V0.4.0 saves load unchanged.

## 0.4.0 (10 December 2026): six games integrated

Branch `integration/six-games-v0.4.0`: `main` (`d789d4f`) with `feature/old-maid` (`519dfeb`) merged once, then
fast-forwarded into `main` and tagged `v0.4.0`. Codex integration review: technical GO. Owner smoke test: 10/10.
**Gameplay Freeze** of all six games approved on 10 December 2026 (A-53); this is not Playgama release approval,
and nothing has been uploaded.

- **Six games in one picker:** Crazy Eights, President, Hearts, Hearts Deluxe, Sum Ten (ผสมสิบ) and Old Maid
  (อีแก่กินน้ำ). Sum Ten and Old Maid are 3–6 player games with Standard (5 rounds) and Extended (8 rounds); the
  setup screen remembers the player count. No gameplay, AI or balance change in any game: every simulation report is
  identical to its pre-integration baseline.
- **Sum Ten and Old Maid final review fixes (from the feature branch):** an invalid remembered player count no longer
  resets the save (ST-1); Old Maid reshuffles each changed AI hand with a seeded stream so the Queen cannot be
  tracked (OM-1); stronger multi-round regression (OM-2).
- **Save:** six independent slots with their own validators; formats stay per game (Hearts Classic, Hearts Deluxe and
  the 3–6 player games keep their own lists); a corrupted slot is discarded alone. 0.3.0, 0.3.1 and feature-branch
  saves load unchanged; the save version is unchanged.
- **Title screen:** three columns by two rows on wide screens, two by three on portrait phones, three by two on short
  landscape screens; when every game is resumable on a small screen the title scrolls inside itself. The picker
  layout moved from Sum Ten's stylesheet to the shared one.
- **Docs:** decision log A-51 (Sum Ten, Old Maid) and A-52 (integration), product spec, architecture, roadmap,
  Phase 4, 5 and 5.5 reports.

## Final Hearts review fixes and owner decisions (10 December 2026, `d789d4f`, released in 0.4.0)

Version stayed 0.3.1 at the time; 0.4.0 was reserved for the integrated six-game build.

- **Save validation, both Hearts games (Codex review of 0.3.1):** each hand's deal is recomputed from the match seed,
  so a pass record of a card the passer was never dealt (P2-01) or a changed deal RNG (P2-02) discards that match
  alone. 0.3.0 and 0.3.1 saves load unchanged.
- **Keyboard:** closing the Scoring reference opened from a Hearts Deluxe hand summary returns focus to its button,
  and Tab stays in the summary (P2-03).
- **Owner decisions (A-50):** game titles President and Hearts in English and Thai (O-3, O-6); Hearts Deluxe bonus
  names All Hearts, Shoot the Moon and Grand Slam in both languages (O-9). The HE-12 tie-break (O-7), the Q♠ lead
  (O-8) and the Deluxe thresholds (O-10) are confirmed as implemented. No gameplay or balance change.

## 0.3.1 (9 December 2026): Hearts Deluxe

- **New game (owner, A-49):** Hearts Deluxe, the sixth V1.0 game and a separate picker entry. Hearts play with signed,
  weighted scores: hearts −2 to −10, J♥ −20, Q♥ −30, K♥ −40, A♥ −50, Q♠ −100, J♦ +100. Taking all 13 hearts turns
  them into +194 (All Hearts); with Q♠ also +100 (Shoot the Moon, +294); with J♦ as well +394 (Grand Slam). Other
  players keep their own scores. Standard ends at −500 (default), Extended at −1000, checked after the whole hand;
  highest total wins. The owner confirmed the scoring and rule interpretations before implementation.
- **Shared engine:** dealing, passing, legal plays and tricks are the Hearts code; a small per-game rules table holds
  scoring, match end and placement. Standard Hearts plays as in 0.3.0 (identical 100,000-hand report); its saves load unchanged.
- **AI:** its own weighted strategy: values cards by cost, chases J♦, accepts cheap tricks, tries for and blocks the
  bonuses, and weighs the match threshold. It beats the Standard Hearts AI playing Deluxe.
- **Table:** value badges on scoring cards, signed scores, a Scoring reference, hand summaries that explain bonuses,
  the threshold in the header. English and Thai.
- **Title screen:** on phones the game tiles form a compact 2 × 2 grid so four games and the settings fit.
- **Save:** its own slot; every phase resumes deterministically and no hand is scored twice. 0.3.0 saves load unchanged.
- **Simulation:** Hearts Deluxe 100,014 hands, 0 correctness failures, 0 cap hits; Hearts, Crazy Eights and President
  regressions clean.
- **Hearts review fixes (Codex review of 0.3.0), both Hearts games:** the AI no longer stalls passing with a
  moon hand that has fewer than three spare cards (P1-01); saved matches are replayed play by play, so illegal trick
  plays (P1-02), impossible hand scores (P1-03) and duplicate or misrouted passes (P2-01) are discarded; selected hand
  cards no longer cover their neighbours on phones (P2-02). Unconfirmed pass selections still reset on reload
  (P2-03, accepted). Simulation reports are unchanged.
- **Open questions:** O-9 (Thai bonus names), O-10 (Deluxe match length). O-6, O-7, O-8 still pending.

## 0.3.0 (9 December 2026): Hearts

- **Scope (owner, A-48):** V1.0 grows to five games: Crazy Eights, President, Hearts, Sum Ten (ผสมสิบ) and Old Maid
  (อีแก่กินน้ำ). Phases 0–8 replace the 11-day plan. Sum Ten and Old Maid need approved specifications first.
  Dummy stays a future candidate and Leabtui is removed. President is frozen.
- **Hearts** (HE-1–HE-12, EC-17–EC-24): pass cycle left, right, across, none, with all passes applied together;
  2♣ leads; follow suit; no hearts or Q♠ on the first trick unless unavoidable; hearts break when played;
  hearts 1 point, Q♠ 13; Shooting the Moon adds 26 to every other player; lowest total wins. Quick 4 hands,
  Standard 8, Classic to 100.
- **AI:** passes dangerous cards, ducks tricks, manages Q♠, attempts the moon with strong hands and defends against
  it, using only its own seat view.
- **Table:** manual three-card passing with optional Suggest Cards and an explicit confirm; dimmed unplayable cards;
  the trick in the centre with the winner and points; a hearts-broken indicator; hand summary and results. English
  and Thai, portrait and landscape, Normal and Fast.
- **Title screen:** three game tiles. On short landscape screens they sit in one row; on portrait phones a
  resumable game shows its match instead of its description; the screen scrolls internally if it still does not
  fit, so the settings are always reachable.
- **Save:** Hearts matches saved and resumed in every phase beside the other games; each game's formats are
  validated. 0.2.x saves load unchanged.
- **Simulation:** 100,004 hands, 0 correctness failures, 0 cap hits. Crazy Eights and President regressions clean.
- **Open questions:** O-6 (Thai name), O-7 (tie-break after a moon), O-8 (leading with only hearts and Q♠).

## 0.2.4 (9 December 2026): President final review fixes

- The owner approved the V0.2.3 gameplay playtest.
- Following a pair still suggests a legal pair with one tap. Tap another compatible card to change the chosen suits,
  or tap a selected card to remove it.
- The simulator checks that a pile stays open while an eligible player can respond. It also checks that a clear
  resets pass locks and assigns the next leader correctly.

## 0.2.3 (9 December 2026): President suit ranking

- **Rules (PR-2, owner instruction):** cards compare by rank first, then suit: clubs < diamonds < hearts < spades.
  3♣ is the lowest card and 2♠ the highest. A combination counts as its highest card, so for the same rank the one
  holding the highest suit wins (2♠ 2♣ beats 2♥ 2♦), but rank always comes first (A♠ does not beat 2♣). New edge
  cases EC-31 and EC-32; EC-11 and EC-15 updated. Combination sizes and the V0.2.2 special cuts are unchanged.
- **Decisions:** the V0.2.2 counterable special cuts and their implementation details are approved (O-4, O-5
  closed; A-10).
- **One comparator:** `cardStrength` / `comboStrength` in the President engine now drive legal plays, the exchange's
  highest cards, hand sorting, save validation and automatic pass. Crazy Eights is unchanged.
- **AI:** tracks which individual cards are still unseen, so it knows that a higher suit of the same rank can beat
  its play, and follows a same-rank play with the cheapest higher suit. No difficulty changes.
- **Table:** tapping a card when following picks a legal set that uses it (for example 9♠ on 9♥, not 9♣). How to
  Play explains suit order and same-rank combinations in English and Thai.
- **Simulator:** its independent checker compares rank then highest suit, and it reports how often a play beats the
  same rank on suit alone.
- **Save:** format unchanged. 0.2.0–0.2.2 saves load and continue; every older pile is still valid.

## 0.2.2 (9 December 2026): President counterable cuts (trial)

- **Rules (trial, PR-18, EC-25–EC-30):** a cut no longer clears the pile. Three of a kind on a single makes it a
  triple pile, and four of a kind on a pair makes it a four pile. Play continues clockwise: each next player who has
  not passed answers with a strictly higher triple or four, or passes. Players who passed before the cut stay out
  until the pile clears as usual (PR-8), and the last player to play leads the next pile. The other 0.2.1 cut rules
  are unchanged. Still open for owner confirmation (O-4, O-5).
- **AI:** answers cuts with its cheapest higher triple or four, keeping Aces and 2s back unless someone is close to
  going out. It counts a play as winning the pile when nobody who can still answer has enough cards. Cut choices
  were re-checked by head-to-head simulation.
- **AI fix (bug from 0.2.1):** with exactly three cards and no triple facing a single, or four cards and no four of
  a kind facing a pair, the AI always passed. It now plays normally. This also affected the 0.2.1 simulation figures;
  see `docs/tasks/phase-2-president.md`.
- **Table:** the cut stays on the pile with "✂ … cut!" and a "Now: three/four of a kind" tag; an answer shows
  "… beat the cut!". When you can answer a cut, the prompt says so and those cards carry a ▲ mark. The ✂ marks and
  the Cut button are unchanged. How to Play updated in English and Thai.
- **Simulator:** checks that a cut stays on top of the pile without releasing passed players, and reports how often
  cuts are countered.
- **Save:** format unchanged. 0.2.0 and 0.2.1 saves load; a saved pile may now hold a cut.

## 0.2.1 (9 December 2026): President special cuts (trial)

- **Rules (trial, PR-18, EC-25–EC-28):** three of a kind cuts any single and four of a kind cuts any pair, whatever
  the rank. A cut clears the pile at once, and the cutter leads next. If that was their last card, the next player
  clockwise who still has cards leads. Players who passed can play again after the cut, but cannot cut before the pile
  clears. Normal plays are unchanged. Open for owner confirmation (decision log O-4, O-5).
- **AI:** finds every cut, goes out with one or cuts to finish in one or two leads, and cuts a pile it cannot
  otherwise beat with a four or a triple of 9 or lower. It keeps high triples unless an opponent is about to go out,
  and leads other groups before its triples. It still sees only its own `PlayerView`.
- **Table:** cards that can cut carry a ✂ mark. The prompt says when a cut is possible. One tap selects a normal play
  where that rank can beat the pile, with a separate ✂ Cut button beside Play; otherwise it selects the cut. The cut
  cards stay on the cleared pile with "Cut! The pile is cleared" until the next play. The automatic pass waits when a
  cut is possible. How to Play updated in English and Thai.
- **Simulator:** checks that every play either beats the pile or is a valid cut, and that each cut clears it. It
  reports cut frequency.
- **Save:** format unchanged; 0.2.0 saves load and play on under the new rules.
- **Docs:** decision log (O-4, O-5, D-06, D-07), future game candidates in the roadmap backlog, this changelog.

## 0.2.0 (9 December 2026): President

President with the card exchange, three formats, heuristic AI, a 100,000-round simulation gate, save/resume beside
Crazy Eights, a game picker on the title screen, and English and Thai. Codex review fixes in `a5abe74`.

## 0.1.0 (8–9 December 2026): Crazy Eights

Project scaffold, seeded RNG and card model; Crazy Eights rules, AI, simulator, responsive table, save/resume,
Playgama Bridge wrapper, English and Thai, and the upload archive.
