# Audio manifest (V0.9.0)

Ten MP3 files in `src/assets/audio/`, 1,798,496 bytes together, played by `src/ui/sound.ts` with Web Audio. Nothing is synthesized in code any
more (Playgama 3.3.2, O-15). All sources are recordings or produced samples under **CC0 1.0**, which allows commercial use, editing and
distribution without credit. The credits are given all the same: `src/assets/audio/CREDITS.txt`, shipped as `licenses/Audio-CREDITS.txt`, and one
line with the composers in Settings (Alex McCulloch asks for a credit).

Licence evidence, edit records, source hashes and the unused alternatives are kept outside the repository in `card-lounge-art-source/audio-v090`.

| File | Used | Source | Bytes | SHA-256 | State |
| --- | --- | --- | --- | --- | --- |
| `lobby.mp3` | Lobby and setup, loop of 76.80 s | [Coffee House Bump](https://opengameart.org/content/coffee-house-bump), OatCog | 922,271 | `71682bba4e60e9de03fb2bc3160ea55df2d7168f91c095d9adef3f5ded36b844` | Approved |
| `gameplay.mp3` | Matches and results, loop of 69.94 s | [Mocha Frapp](https://opengameart.org/content/mocha-frapp), Alex McCulloch (Pro Sensory) | 840,143 | `fa8ba358d99f5066eaf4bd61d742b1f5667209e224e8ef56a3db3a538beccdeb` | Approved as the final gameplay music (A-88) |
| `tap.mp3` | A button is pressed (not cards or the buttons that play them) | [Interface Sounds](https://kenney.nl/assets/interface-sounds), Kenney | 1,715 | `67b37f7b5f4d11aaa6e0fccc0ad94de04296c5d7816b3d71b8ea07779aa4d82a` | Approved |
| `deal.mp3` | A round or hand is dealt | [shuffle.wav](https://opengameart.org/content/playing-card-sounds), Brian MacIntosh | 5,059 | `702b62600b50044f74bc216f4251de9a1383df7c624927838bba758a335e17b9` | Approved |
| `draw.mp3` | A card is drawn, taken or passed | [draw.wav](https://opengameart.org/content/card-game-sounds), HaelDB | 2,133 | `b8d4cf331e40514afdeceb1ce03c068d44f33bf576b48bb8a281aec45397ed6a` | Approved |
| `play.mp3` | A card is played or discarded | [contact2.wav](https://opengameart.org/content/playing-card-sounds), Brian MacIntosh | 1,924 | `56438152e8aec474573a4ee09758f70fc6e7176820b2cfdcd09412ca7705fcc0` | Approved |
| `pair.mp3` | A pair is made or discarded, or a President cut | [Casino Audio](https://kenney.nl/assets/casino-audio), [Music Jingles](https://kenney.nl/assets/music-jingles), Kenney | 3,805 | `cc9e409492d0891c77daa51d67adbe0ccbf26d57bda04f3703b014375bfea374` | Approved |
| `round.mp3` | A round ends well or neutrally | [WinJazzGuitar.wav](https://opengameart.org/content/win-jingle), Fupi | 3,596 | `d874ecf7a1bafa77ec909edb7b9cbfd4f993d1546b529f6723e983c7948591d4` | Approved |
| `win.mp3` | The player wins the match, alone or shared | [WinGrandPiano.wav](https://opengameart.org/content/win-jingle), Fupi | 11,955 | `945dc96a13c8503ea464f3e9c711d98ade501905ce00f12447ca32bdf22b3c74` | Approved |
| `bonus.mp3` | All Hearts, Shoot the Moon, Grand Slam | [Music Jingles](https://kenney.nl/assets/music-jingles), Kenney | 5,895 | `214b37f0a3528379bb371ba25b35bbe606eee62b6b06c5c49d2618e0e72a8f9d` | Approved |

Every file plays at its own level: the levels were matched when the files were made.

All ten files are approved and under the Audio & Final Polish Freeze (A-88).

## Behaviour

- **Settings:** Music and Sound effects, each On / Off, in Settings and in the table menu; both on by default, saved in `settings.music` and
  `settings.sfx`. The save format had both fields already.
- **First sound:** with the player's first press, as browsers require. The files download after `game_ready`, and not at all for what is switched off.
- **Music:** Lobby and setup have one track, the table and its results the other, with a crossfade of 0.8 s. Decoded music takes 25 to 30 MB, so only
  the playing track is kept in that form. It goes on while a menu is open. Switched off, it stops at once, also in the middle of a crossfade.
- **Silence:** one controller decides for both. An ad (from the request until the game may go on), platform mute, platform pause and a hidden page each
  stop everything at once, and nothing still downloading, decoding or waking can end that silence. Sound returns when the last reason is gone: music from where it was, effects that were cut off never.
- **Fast speed:** card sounds within 110 ms of each other merge into one. An effect that could only start more than 250 ms late is dropped.
- **Menus:** opening a menu stops the game's effects; only the press that opened it may finish. The sound switches make no tap of their own.
- **Failure:** missing or broken audio is ignored; the game never waits for it.

Tests: `src/ui/sound.test.ts`. To listen: `npm run dev`, then `/sound-preview.html` (not in the build). `npm run package` stops if a sound or the
credits in the build differ from the approved files.
