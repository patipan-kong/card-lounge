# V0.8.0-A: Living Lobby and Old Maid Discard All Pairs

Authorized by the owner on 17 December 2026 (A-69). Branch `feat/v0.8.0-a-living-lobby` from `2f1fd00`.

## Status

**Implemented. Awaiting the owner's playtest and an independent review.** Not merged, tagged, packaged or uploaded.

| Check | Result |
| --- | --- |
| Automated tests | 625 of 625 (614 before, 11 new) |
| Type check, production build | Pass |
| Browser (headless Chrome, mocked SDK) | Pass, see Verification |
| Owner playtest, physical phone | **Not done** |

`src/games`, `src/core`, `src/profile` and `src/platform` are unchanged. No new dependency or asset; save version still 1. The version
number still says 0.7.0, because V0.8.0 is not finalized.

## Living Lobby

All motion is in `src/ui/lobby-motion.css`; the decoration is `LobbyAmbience` in `src/ui/App.tsx`.

| Element | Behaviour |
| --- | --- |
| Friends | Each group breathes at its own pace, Oliver separately. Portrait: one picture, so one movement |
| Floating cards | Landscape four, portrait two beside the logo. Two show the player's own card back (landscape) |
| Sunlight and dust | A slow ray from the windows and drifting specks |
| Play Now | Stronger pulse, a light sweep every 4.8 s, and it gives way when pressed |
| Game tiles | Lift on hover; sink with an icon bounce when pressed, also by touch |
| Setup screen | Opens with a 0.22 s movement; its buttons work from the first frame |

- Only transform and opacity move, in at most 12 elements. Play Now's former brightness animation, which repainted, is gone.
- Everything rests under a dialog, during a platform pause, on a hidden page and during an ad (`data-live`). With reduced motion
  nothing moves.
- **Coffee steam is left out:** neither café picture has a cup near enough to steam. It can come with the art of V0.8.0-C.
- Friends move as groups and cannot blink, because each group is one flat picture.

## Discard All Pairs

- **Discard All Pairs (N)** / **ทิ้งไพ่คู่ทั้งหมด (N)** appears when the player may discard and holds a pair. Nothing happens without a press.
- One press repeats the engine's own single-pair discard, in hand order, as **one** step for the table and the save
  (`discardAll` in `src/match/old-maid.ts`). Of three equal ranks the first two go.
- The cards fly to the pile together, within 350 ms. The flying cards are copies: they cannot change a match.
- Selecting pairs by hand, rearranging, drawing and the AI are unchanged.
- The tips and analytics see an ordinary `discard`, so event meanings stay the same.

## Verification

- **Equivalence:** for 3 to 6 players, at every moment of whole matches where the human may discard, one press gives exactly the state
  that discarding by hand gives: turn, phase, target, random streams, scores and pay. Also tested: three and four of a rank, Queens, hand and
  bulk mixed, becoming safe, the end of a round, a second press, and saving.
- **Lobby:** the same button lies under every point as in V0.7.0 (about 29,000 points on four screens). Play Now works on the first press, also by
  touch. Continue, all six setups, dialogs, pause, hidden page and reduced motion pass.
- **Old Maid in the browser:** eight screen, language and player combinations from 320×568 to 1366×768; pressing twice in the same
  instant discards once; a reload right after it resumes without the pairs. Two whole matches with 3 and 6 players.
- **Performance**, processor slowed 4 times: 60 frames per second before and after, no layout work. Main thread on desktop 9% → 21%,
  on a phone-size screen 10% → 17%. Headless Chrome, not a phone.

## Known limits

- Smoothness on the Galaxy S24 and the look of the motion need the owner.
- At 320 px wide, the three Old Maid buttons take two rows.
- Advertising at rest is covered by the same switch as pause; it was not replayed with a real ad.
- Headless Chrome only; Safari and Firefox were not run.

## Owner playtest

1. Open the lobby and wait five seconds. Does it feel alive, and not restless?
2. Does Play Now invite a press? Is the light sweep pleasant or too much?
3. Press and hold a few game tiles, on the phone as well. Does the answer feel good?
4. Open Settings, Records and Collection. The lobby should rest behind them.
5. Turn the phone. Are the cards beside the logo well placed both ways?
6. Is this still the approved Cozy Café look?
7. Old Maid, 3 players: press Discard All Pairs in the opening. Is it clearly quicker?
8. Draw until you get a pair, then use the button again. Then discard one pair by hand and rearrange.
9. Leave in the middle of a round and continue.
10. Galaxy S24: is everything smooth, also after a few minutes in the lobby?
