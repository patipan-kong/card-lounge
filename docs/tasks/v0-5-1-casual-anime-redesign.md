# V0.5.1: Casual Anime Visual Redesign

Owner brief of 16 December 2026 (A-58, A-59). Branch `feature/v0.5.1-casual-anime-redesign` from `dd773c4` (`v0.5.0`).

## Status

**Milestones A, B and C are implemented** (Claude; artwork by Codex) and wait for an independent review, then the **final Human Playtest Gate**.
Not merged, tagged or uploaded. The build shows version 0.5.1 (the Bridge takes plain x.y.z numbers only); it is a playtest build, not a release.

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

## Differences from the brief and the concepts

- **Records:** the game has no Records screen yet (V0.6.0), so no button is shown. Settings is new and holds the language and speed controls.
- **Card faces:** the brief says to reuse the SVG faces. The game has DOM faces, not SVG; those are reused.
- **You:** the player is the lounge cat, not Oliver (O-14).
- **Draw Card and Play Card buttons** in the concept are not added: a tap on a card or on the stock already does it in one step.
- **Four players** in Crazy Eights, not the seven of the concept.
- **Durations:** lobby ranges are fixed and no longer follow the speed and player count. Old Maid Extended with six players is
  estimated at 16 minutes on the setup screen, one more than the approved range.

## Verification

- `npm test`: 449 tests in 32 files pass (nine new: sound, moves, expressions). Type check and production build pass. The long simulations were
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
| Build, unpacked | 0.80 MB | 2.51 MB | 2.52 MB |
| Upload archive | 0.23 MB | 1.92 MB | 1.92 MB |

## Limitations

- Not tested on a real phone (Galaxy S24), Safari, Firefox or Edge. Nobody has listened to the sounds yet: they were checked by behaviour, not by ear.
  The Thai wording has not been checked by a native reader.
- In President the hand briefly holds 14 or 15 cards during an exchange; at 360 px about 20 to 22 px of each card is then visible.
- In Hearts Deluxe the header has no speed button on screens up to 400 px wide; the speed is in the menu.
- With many saved matches the lobby scrolls inside itself on a small phone, as in V0.5.0. Skip tips is 32 to 36 px high.
- Still open before the Sandbox RC: background music (V0.8.0), the public token and live analytics (O-11), live storage timing, sound on the live platform,
  QA Tool, physical devices. Hearts Classic ads (O-12) before V0.7.0.

## Final human playtest checklist (owner)

Desktop and Galaxy S24, portrait and landscape, English and Thai. Play at least one whole match of each game.

1. **One collection:** do the six games look like one product, and does each still have its own character?
2. **Friends:** are their reactions lively without being distracting? Do they ever give a hidden card away?
3. **Sum Ten (6 players):** are stock, discard and wild indicator obvious? Is it clear when to Knock?
4. **Old Maid (6 players):** is it clear whose hand to draw from? Are rearranging and discarding pairs comfortable by touch?
5. **President:** can you read and select from 13 cards on the phone? Are cuts and the exchange easy to follow?
6. **Hearts:** are the passing direction, the winning card and captured points clear?
7. **Hearts Deluxe:** are plus and minus values clear? Is a bonus exciting enough, and not too long?
8. **Movement:** do dealing, playing and winning feel good in Normal? Is Fast calm enough?
9. **Sound:** pleasant, not tiring, right volume? Does it stop when the phone is locked or the tab changes, and does Off stay off?
10. **Results:** do you want to press Play Again?
11. **Performance:** smooth, without heating the phone?
