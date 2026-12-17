# Audio manifest (V0.5.1)

Every sound is made in code by `src/ui/sound.ts` with the browser's Web Audio. There are **no audio files, samples, sound
libraries or downloads**, so there is nothing third-party to license: the sounds are original work of this project, written
for it on 16 December 2026, and belong to it like the rest of the source code. They add no weight to the archive beyond that file.

| Sound | Played when | Made of |
| --- | --- | --- |
| `tap` | A button is pressed (not cards or the buttons that play them) | One soft sliding sine note |
| `deal` | A round or hand is dealt | Five soft, overlapping, unevenly spaced noise flutters |
| `draw` | A card is drawn, taken or passed | One slow-starting noise slide that rises |
| `play` | A card is played or discarded | A faint paper slide, then a soft muffled noise touch; no note |
| `pair` | A pair is made or discarded, or a President cut | A noise tick and two notes |
| `round` | A round ends well or neutrally | Three rising notes |
| `win` | The player wins the match, alone or shared | A rising figure and a chord |
| `bonus` | All Hearts, Shoot the Moon, Grand Slam | A quick sparkle and a chord |

Card movements use no notes, no low frequencies and no sharp starts: the first version did, and the owner heard drums (16 December 2026).

## Behaviour

- **Setting:** Sound effects On / Off in Settings and in the table menu, on by default, saved in `settings.sfx` (a field the save
  format already had, so old saves load unchanged). There is no music and no music control until V0.9.0 (A-68).
- **First sound:** nothing is created before the player's first press, as browsers require.
- **Silence:** off, platform mute, platform pause or a hidden page stop all sound at once, including one that is sounding. Nothing is queued
  for later. The next press after coming back wakes the audio again.
- **Fast speed:** card sounds within 110 ms of each other merge into one.
- **Menus:** opening a menu stops the game's sounds; only the press that opened it may finish. Switching off makes no sound itself.
- **Failure:** missing or broken audio is ignored; the game never waits for a sound.

Tests: `src/ui/sound.test.ts`. To listen to each sound: `npm run dev`, then `/sound-preview.html` (not in the build). Still to check in V0.9.0: music, and sound on the live platform, with its advertisements and on real phones.
