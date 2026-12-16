# V0.5.1: Casual Anime Visual Redesign

Owner brief of 16 December 2026 (A-58, A-59). Branch `feature/v0.5.1-casual-anime-redesign` from `dd773c4` (`v0.5.0`).

## Status

**Milestones A and B are implemented (Claude, artwork by Codex) and wait at the Human Playtest Gate.** Milestone C has not
started. Not merged, tagged or uploaded. The build shows version 0.5.1 (the Bridge takes plain x.y.z numbers only); it is a playtest build, not a release.

**Refinement after the owner's review of `5c8b4ae` (A-60):** done, waiting for the next playtest.

- **Lobby, landscape:** scene 23% lower (35.5% of the height instead of 46%), smaller logo and tiles. No scrolling from 1280×600
  upwards, checked at 1366×625 and 1920×940 too (a browser's own bars take that much) and with six saved matches.
  On a tile with a saved match, Resume takes the place of the tagline; on a phone in landscape, of the duration.
- **Setup:** the split screen is replaced by one bounded panel (740 px, 800 px in large windows) in the game's colour over the cafe, with
  the friends looking over its edge. Same choices, order, defaults and buttons. One row of actions: Back, Start Game, How to play.
  On a narrow phone Start Game has its own row; on a short one the panel stands alone, players beside formats.
- No new artwork. The five other tables are untouched.

## Asset readiness assessment

The concepts were not a production pack: portraits about 110 px wide, backgrounds and lettering baked in, ragged transparency.
Nothing was cropped from them. With the owner's permission Codex produced new artwork from them; two pictures were redone once
because the first versions did not match the character sheets (Leo's hair colour, drawing style). Result: [asset manifest](../asset-manifest.md).

## What changed

- **Lobby:** illustrated scene per orientation, unchanged primary action, tiles in the approved order.
- **Setup:** one `GameSetup` replaces two screens; remembered choices, formats, player counts and the overwrite question are unchanged.
- **Crazy Eights:** table, friends with three expressions, plates, hand, tips, suit picker, round and match results.
- **Shared, so visible in all six games:** dialogs, buttons, portraits instead of initials, card back. The other five tables
  keep their layout, colours and system font.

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

- `npm test`: 440 tests in 30 files pass. Type check and production build pass. The long simulations were not run: no gameplay code changed.
- **Gameplay Freeze:** `git diff v0.5.0 -- src/games src/core src/match` is empty. The save format is unchanged.
- **Browser (headless Chrome, stub Bridge):** 24 complete matches, all six games at 360×640, 640×360, 700×700 and 1366×768 in English
  and Thai, each with Play Again; events, guidance and saves as in V0.5.0. Play Now, Continue, Play Again, reload, resume, overwrite, skip tips,
  keyboard play, Fast, and missing or failing analytics pass.
- **Layout:** lobby, setup and table checked at eleven sizes (all six setups) from 360×640 to 1920×1080 for overflow, clipped text, overlaps and button size.
  Crazy Eights hand of 18 cards fits at 360, 640 and 1366 px.
- **Frame rate:** about 60 fps in lobby and table at 412×915, 3× pixels, processor slowed four times. This is a desktop emulation, not a phone.
- **Reduced motion:** no running animations in the lobby or at the table.

| Size | V0.5.0 | V0.5.1 slice |
| --- | --- | --- |
| Illustrations (WebP) | 0 | 1.61 MB |
| Build, unpacked | 0.80 MB | 2.51 MB |
| Upload archive | 0.23 MB | 1.92 MB |

## Limitations

- Not tested on a real phone (Galaxy S24), Safari, Firefox or Edge. The Thai wording has not been checked by a native reader.
- With many saved matches the lobby scrolls inside itself, as in V0.5.0.
- Skip tips is 32 to 36 px high, as in V0.5.0.
- Still open: audio (O-13), and before the Sandbox RC the public token and live analytics (O-11), live storage timing, QA Tool, physical devices. Hearts Classic ads (O-12) before V0.7.0.

## Human playtest checklist (owner)

Desktop and Galaxy S24, portrait and landscape. Use a private window for the first-time view.

1. **First impression:** does the lobby make you want to press Play Now?
2. **Visual appeal:** does it look like a polished casual game?
3. **Characters:** are the friends attractive and expressive? Is the cat right as "You"?
4. **Social feeling:** does the table feel like playing with friends?
5. **Game feel:** are drawing, playing, choosing a suit and winning satisfying, in Normal and in Fast?
6. **Readability:** ranks, suits, playable cards, tips and buttons, in English and Thai.
7. **Performance:** smooth loading and movement on the phone?
8. **Replay:** do you want another match after the results?
9. **Other five games:** do the new dialogs and portraits look acceptable until milestone C?
