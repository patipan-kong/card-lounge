# V0.5.1: Casual Anime Visual Redesign

Owner brief of 16 December 2026 (A-58, A-59). Branch `feature/v0.5.1-casual-anime-redesign` from `dd773c4` (`v0.5.0`).

## Status

**Finalized (16 December 2026, A-63): independent re-review GO, owner human playtest 11/11 PASS, merged into `main` and tagged `v0.5.1`, not uploaded.**
Implemented by Claude, artwork by Codex. The independent review of `f1a5edb` was a CONDITIONAL GO (no P0 or P1); its [seven findings](#review-fixes) are resolved.

- **Approved build:** `aad52e5666d66dd43ab19a891d4a0013cdca0840`; the release commit after it changes documentation only.
- **Archive:** `release/card-lounge-playgama-0.5.1.zip`, 2,021,500 bytes, SHA-256 `ae834bb281d4b8fbcc8d7cade74822e566a21257d171efa792f4ead67f26c0f5`.
- **Owner approvals:** all six games, lobby, Game Detail, Results, the refined sound effects, and play on a physical Samsung Galaxy S24.
- **Freeze:** Gameplay (A-53), Visual Design and Basic SFX.

**Refinement after the owner's review of `5c8b4ae` (A-60):** done in `a9659fb`; lobby approved, setup to be polished only (A-61).

- **Lobby, landscape:** scene 23% lower (35.5% of the height instead of 46%), smaller logo and tiles. No scrolling from 1280×600
  upwards, checked at 1366×625 and 1920×940 too (a browser's own bars take that much) and with six saved matches.
  On a tile with a saved match, Resume takes the place of the tagline; on a phone in landscape, of the duration.
- **Setup:** the split screen is replaced by one bounded panel (740 px, 800 px in large windows) in the game's colour over the cafe, with
  the friends looking over its edge. Same choices, order, defaults and buttons. One row of actions: Back, Start Game, How to play.
  On a narrow phone Start Game has its own row; on a short one the panel stands alone, players beside formats.
- No new artwork.

## Asset readiness assessment

The concepts were not a production pack: portraits about 110 px wide, backgrounds and lettering baked in, ragged transparency.
Nothing was cropped from them. With the owner's permission Codex produced new artwork from them; two pictures were redone once
because the first versions did not match the character sheets (Leo's hair colour, drawing style). Result: [asset manifest](../asset-manifest.md).

## What changed

- **Lobby:** illustrated scene per orientation, unchanged primary action, tiles in the approved order.
- **Setup:** one `GameSetup` replaces two screens; remembered choices, formats, player counts and the overwrite question are unchanged.
  Milestone C adds a small card picture per format (one fast card, three, five, a star for Classic) and a clearer selection.

### Milestone C: all six games

- **Shared:** one table, frame, friends, hand, round summary and results (`ui/TableParts.tsx`, `ui/table.css`); a cloth colour per game.
- **Sum Ten:** stock with its count, discard and wild indicator on one tray; only the piles that can be used glow; wild cards have a star; the winning
  pairs appear one by one.
- **Old Maid:** the target friend and the cards to draw from are marked; every card keeps a full tap target, in two rows when the hand is large;
  finished friends stay and watch as Safe; the last queen turns over. Pairs are still discarded by hand.
- **President:** the pile names who played and what beats it; cuts stay orange; the exchange panel shows each transfer; roles and places on the plates.
- **Hearts and Hearts Deluxe:** the card winning the trick is framed, the trick travels to its winner, captured Q♠ and J♦ stay on the plate, the friend who
  receives the pass is marked. Deluxe shows signed values and totals, and a banner with confetti for All Hearts, Shoot the Moon and Grand Slam.
- **Expressions** follow public moves only; a face never depends on a hidden card (`moods.test.ts`).
- **Movement:** short, never waited for, no input blocked; none with reduced motion. AI timing is unchanged.
- **Sound effects:** eight, made in code, On / Off saved ([audio manifest](../audio-manifest.md)).
- **Results:** the same screen in six games: winners' portraits, headline, places with ties, scores, a wide Play Again. No rewards are shown, as none exist.

Screenshots: `docs/art/v0.5.1/built-*.webp`.

## Review fixes

Each finding was first reproduced on the reviewed build, then checked with the same script on the new one.

| Finding | Resolution | Source | Before → after |
| --- | --- | --- | --- |
| P2-01 Deal blocks cards | Only copies fly, in one `inert` layer. The real cards stand at their place from the first frame, transparent until their copy lands. Timing unchanged; nothing moves with reduced motion. | `ui/TableParts.tsx` (`FlyerLayer`, `animateFrom`, `flyBack`) | Seed 17, 360×640, Normal and Fast: 3 of the enabled cards covered during the deal, a tap missed → all reachable in every frame, a tap during the deal plays the card |
| P2-02 President exchange | While giving: two rows on a phone in portrait, one full-width row in short landscape. Selected cards are gold with a ✓; the button counts (1/2). Order, rules and selection unchanged. Other hands keep their layout; the label "10" is set slightly tighter everywhere. | `ui/president.css` (`.giving`), `Hand` in `ui/TableParts.tsx` | Seeds 2 and 4, 14–15 cards, 360×640: 19–20 px per card, 10♠ cut off → 39–46 px, every rank and suit visible. 640×360: 24–26 → 39–42 px |
| P2-03 Sound cutoff | Off stops every sounding and scheduled voice and makes no tap. A menu stops the game's sounds. A sound still waiting is dropped, never played late. | `ui/sound.ts`, `ui/App.tsx` | 4 voices after Off and one new → 0 and 0 |
| P2-04 Mitr licence | The build writes `licenses/Mitr-OFL.txt`; packaging stops if it is missing or changed, or if an unlicensed font appears. | `vite.config.ts`, `scripts/package.mjs` | Absent → present, identical to `src/assets/fonts/OFL.txt`, covers all four font files |
| P3-01 Settings button | Localised name; closing the last dialog returns focus to its opener. | `ui/App.tsx`, `returnFocus` in `ui/Overlays.tsx` | No name, focus lost → "Settings" / Thai name, focus back on the button |
| P3-02 Stale flying cards | The layer belongs to the table, so it leaves with it; its animations are cancelled. | as P2-01 | 3 cards over the lobby → 0, in six games and both speeds; also Play Again and quick switching |
| P3-03 Lobby overflow | The table edge is exactly as wide as the screen. | `ui/lobby.css` | 26–43 px sideways scroll → 0; vertical scrolling kept |

Regression tests: `TableParts.test.ts`, `sound.test.ts`, `Overlays.test.ts`. Ten new tests; all ten fail on `f1a5edb`.
For listening only, not in the build: `npm run dev`, then `/sound-preview.html`.

**Sound refinement after the owner's desktop playtest.** The owner passed all six games, the lobby, Game Detail and Results on desktop; the
one remark was that drawing and playing cards sounded like drums. `deal`, `draw` and `play` in `ui/sound.ts` are now soft filtered noise only.
Rendered offline: the start of `play` went from 5 to 45 ms and of `draw` from 10 to 65 ms; the low thump (190 to 110 Hz), which carried nearly all of
the energy of `play`, is gone; `play` peaks at 0.07 instead of 0.20. The other five sounds and the cutoff and pause behaviour are unchanged. The owner
then approved the sounds (A-63).

Screenshots: `built-president-exchange-*.webp`, and `before-president-exchange-360x640-th.webp`.

## Differences from the brief and the concepts

- **Records:** the game has no Records screen yet (V0.6.0), so no button is shown. Settings is new and holds the language and speed controls.
- **Card faces:** the brief says to reuse the SVG faces. The game has DOM faces, not SVG; those are reused.
- **You:** the player is the lounge cat, not Oliver (O-14).
- **Draw Card and Play Card buttons** in the concept are not added: a tap on a card or on the stock already does it in one step.
- **Four players** in Crazy Eights, not the seven of the concept.
- **Durations:** lobby ranges are fixed and no longer follow the speed and player count. Old Maid Extended with six players is
  estimated at 16 minutes on the setup screen, one more than the approved range.

## Verification

- `npm test`: 459 tests in 33 files pass. Type check and production build pass. The long simulations were
  not run: no gameplay code changed.
- **Gameplay Freeze:** `git diff v0.5.0 -- src/games src/core src/match src/platform src/profile/save.ts src/profile/journey.ts src/profile/guidance.ts src/ui/analytics.ts src/ui/useMatch.ts`
  is empty. The save format is unchanged; `settings.sfx` was already in it.
- **Browser (headless Chrome, stub Bridge):** 24 complete matches, all six games at 360×640, 640×360, 700×700 and 1366×768 in English
  and Thai, each with Play Again; events, guidance and saves as in V0.5.0. Play Now, Continue, Play Again, reload, resume of older saves, overwrite,
  skip tips, keyboard play, Fast, and missing or failing analytics pass.
- **Layout:** lobby and six setups at ten sizes; the six tables, round summaries and dialogs at 360×640, 640×360, 700×700, 1366×625, 1366×768,
  1920×940 and 1920×1080, in both languages, Sum Ten and Old Maid with three and six players. Match results of all six games
  at 360×640, 640×360 and 1366×768 at least.
- **Sound in the page:** nothing before the first press; silent and suspended while hidden; back on the next press; Off stays off after a reload.
- **Fast with reduced motion:** a complete match of each game, no movement, no errors.
- **Frame rate:** about 60 fps in lobby and Crazy Eights table at 412×915, 3× pixels, processor slowed four times. This is a desktop emulation, not a phone.

| Size | V0.5.0 | V0.5.1 slice (`a9659fb`) | V0.5.1 milestone C |
| --- | --- | --- | --- |
| Illustrations (WebP) | 0 | 1.61 MB | 1.61 MB |
| Audio files | 0 | 0 | 0 |
| Build, unpacked | 0.80 MB | 2.51 MB | 2.53 MB |
| Upload archive | 0.23 MB | 1.92 MB | 1.93 MB |

## Limitations

- Accepted, not blocking (A-63): during the deal a card can be pressed while it is still transparent, until its flying copy lands.
- Not tested on Safari, Firefox or Edge.
  The Thai wording has not been checked by a native reader.
- The touch checks in this report are emulated; real-phone play was approved by the owner on a Galaxy S24.
- The normal 13-card hands of President and Hearts keep one row, about 22 px per card at 360 px.
- In Hearts Deluxe the header has no speed button on screens up to 400 px wide; the speed is in the menu.
- With many saved matches the lobby scrolls inside itself on a small phone, as in V0.5.0. Skip tips is 32 to 36 px high.
- Still open before the Sandbox RC: background music (V0.8.0), the public token and live analytics (O-11), live storage timing, sound on the live platform,
  QA Tool, physical devices other than the Galaxy S24. Hearts Classic ads (O-12) before V0.7.0.

## Final human playtest checklist (owner)

**Result, 16 December 2026: 11/11 PASS.**

Desktop and Galaxy S24, portrait and landscape, English and Thai. Play at least one whole match of each game.

1. **One collection:** do the six games look like one product, and does each still have its own character?
2. **Friends:** are their reactions lively without being distracting? Do they ever give a hidden card away?
3. **Sum Ten (6 players):** are stock, discard and wild indicator obvious? Is it clear when to Knock?
4. **Old Maid (6 players):** is it clear whose hand to draw from? Are rearranging and discarding pairs comfortable by touch?
5. **President:** can you read and select from 13 cards on the phone, and from 14 or 15 in two rows during the exchange? Are cuts and the exchange easy to follow?
6. **Hearts:** are the passing direction, the winning card and captured points clear?
7. **Hearts Deluxe:** are plus and minus values clear? Is a bonus exciting enough, and not too long?
8. **Movement:** do dealing, playing and winning feel good in Normal? Is Fast calm enough?
9. **Sound:** (`/sound-preview.html` on the dev server plays each one) pleasant, not tiring, right volume? Does it stop when the phone is locked or the tab changes, and does Off stay off?
10. **Results:** do you want to press Play Again?
11. **Performance:** smooth, without heating the phone?
