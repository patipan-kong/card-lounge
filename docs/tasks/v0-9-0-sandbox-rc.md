# V0.9.0 Audio, Final Polish & Sandbox RC

## Status

**Approved and completed; Sandbox RC Freeze (A-90).** Merged into `main` and tagged `v0.9.0`. Next: [Playgama integration and QA](playgama-sandbox-qa.md). Branch `feat/v0.9.0-sandbox-rc`, started from the finalized V0.8.2 `main`
(`6fcbd0b6b5e0996290a0dc25ab00270d5385680f`). Not deployed or uploaded to Playgama.

No change to gameplay, AI, economy, monetization, the Collection, artwork or the save format. No new dependency.

## Owner acceptance

**PASS, 8 of 8** (owner, 17 December 2026) at `5aed457e53dee9fa43b06b7980dffeef024a9bac`.

| Human playtest check | Verdict |
| --- | --- |
| Lobby music | PASS |
| Gameplay music | PASS; *Mocha Frapp* approved as the final track |
| Sound effects | PASS |
| Separate Music and Sound effects settings, kept after a reload | PASS |
| Change from one track to the other | PASS |
| Sound on a phone when the app is left and opened again | PASS |
| Sound around pretend ads | PASS |
| Responsive polish | PASS |

**Audio & Final Polish Freeze:** the ten audio files, their behaviour and settings, and the final polish change only for a correctness fault or by the
owner's decision. The only code changed since the accepted commit is the correction below.

## Final verdict and RC Freeze

| Check at `2c83377b6dabe1ba12fb74e202294fba99e44acc` | Verdict |
| --- | --- |
| Owner's audio retest | PASS, 4 of 4 |
| ChatGPT, scoped source review of the correction | **Go** for the Sandbox RC Freeze; both sound findings closed |

**Limits of the review.** ChatGPT read the source, the commit comparison and the list of tests on GitHub. It did not run the tests and did not inspect
the archive; those results come from the implementer alone. The owner accepts this in place of Astra's full independent review for this Sandbox RC.

**Sandbox RC Freeze:** code and archive stay as they are. A change needs a fault found in hosted or device checks, or the owner's decision. Only
documentation changed after the reviewed commit, so the tests were not repeated and the archive was not rebuilt.

## Scoped source review

**ChatGPT, Conditional Go** (17 December 2026), from the source of `eab587e25ef200ffb62a525a8b05d83aacbd4e39` on GitHub. It ran no tests and did not open
the archive. It is **not** Astra's full independent review, which has not taken place.

| Fault | Found by | Correction |
| --- | --- | --- |
| P2: music switched off within the 0.8 s of a crossfade, with effects on: the outgoing track sounded until its fade ended | The review | Tracks that are fading out are remembered and stopped too |
| An effect still downloading or decoding when a mute, pause, hidden page or ad began woke the audio when it was ready, and the music with it | The check of overlapping states the review asked for | An effect that is no longer wanted does not wake the audio |

Both were reproduced in Chrome on the accepted build and are gone in the corrected one. In the crossfade case the music alone measured 0.011 before and 0
after. The second was reproduced with decoding slowed down, for mute, pause and a hidden page; ads are covered by the automated test. Three tests were
added: two fail on the old code, the third guards decoding while the switch or the screen changes. Only `src/ui/sound.ts` and its test file changed.

Both findings are **closed** (A-90).

**Owner retest: PASS, 4 of 4** (17 December 2026):

1. Music and Sound effects on. Start a match and, as the music changes, open the menu at once and switch Music off: silence at once, buttons still tap.
2. Switch Music on again: only the gameplay track plays.
3. On the phone, reload, press a button and lock the screen at once: silence; unlock: the music returns.
4. `/?ads`: leave a result: no sound during the ad, one track afterwards.

## Audio

- The eight synthesized effects are replaced by the approved files. Each sounds at the same moments as before.
- Lobby music (*Coffee House Bump*) and gameplay music (*Mocha Frapp*, approved as final, A-88) are in. All ten files match the hashes of the handoff.
- A Music switch stands beside Sound effects, in Settings and in the table menu, in all 12 languages (one new text, 422 per language).
- Sources, licences, hashes and behaviour: [audio manifest](../audio-manifest.md).

## Final polish

| Item | Before | Now |
| --- | --- | --- |
| Hearts, list of passed cards | On phones cards left the panel and the prompt covered the last row | Everything inside the panel; the four passes are readable from 320 px up |
| "New" dot on the profile plate | Covered the first letter of "Level" on phones up to 390 px | On the picture, clear of the text, also in Arabic |
| Old Maid, four players, square window (D-11) | The tip covered two friends' cards by 21 to 37 px, and the pile | Clear from 560 px; at 500×500 it touches them by 1 px |
| Russian tagline at 640×360 | Touched the profile plate | Clear |
| Buttons with reduced motion (D-12) | Moved 2 px when pressed | Stay in place |

## O-15: sound requirements

Playgama's rules were read again on 17 December 2026.

| Rule | State |
| --- | --- |
| 3.3.1 music, effects and interface sounds | Met |
| 3.3.2 recorded or produced sound in MP3 or OGG, none synthesized in code | Met: ten CC0 files; a test fails if sound is ever made in code again |
| 3.3.3 mute control | Met: two switches in the main menu's Settings and in the table menu |
| 3.3.4 platform audio and pause state, muted start included | Met locally with a simulated host |
| 3.3.5 silence while hidden, correct return | Met locally in Chrome |
| 2.1.6 silence during ads | Met locally with a simulated host and pretend ads |

**Assessment:** the integrated build meets the sound rules as far as they can be checked locally. O-15 stays open only for the confirmation on the real
host (pending hosted verification) and on phones beyond the owner's playtest.

## Verification

| Check | Result |
| --- | --- |
| `npm test` on the final code | 704 of 704 in 42 files, 19 of them for sound (701 at the accepted commit) |
| Type check, production build | Pass |
| Sound in Chrome, production build: start after a press, both switches, mute and pause together, hidden page, crossfade, muted start, files missing | 20 of 20, and again on the corrected build |
| A pretend ad in Chrome | Silent within 30 ms of the request, music back after it closed |
| Loops | Both decode to their exact length, so no gap is added where they repeat |
| Polish items, phones and square windows | See the table above; measured, not only looked at |
| Archive unpacked and run from a nested folder | Same files as the build; starts, reports 0.9.0 to the Bridge and on screen; nothing loaded from outside except the Bridge's own time request |
| Start | 2,621 KB before `game_ready` (V0.8.2: 2,617 KB); sound adds 936 KB after it, the gameplay track later |
| A version 1 save with six matches | Loads with all matches, XP and Coins |
| Languages | Only the chosen language's files are loaded |

The rows from the polish items down were checked on the accepted build. The corrected archive differs from it in the main script and the name of that
script in `index.html` only; all ten sounds match the approved hashes.

## Archive

`card-lounge-playgama-0.9.0.zip`: 133 files, 8.74 MB unpacked, **7.85 MB** (8,235,738 bytes), SHA-256
`7c97a95a78f648f7b54c740b0a906bb77ab9f337550aec86ada9d8d3993ee93f`. By type: artwork 5.4 MB, sound 1.7 MB, scripts 1.1 MB, fonts 0.4 MB, styles 0.1 MB.

The archive of the accepted commit (SHA-256 `4bd8697f761358ac3c8933f2c0b33d6c794258dd23b15f3f11167e438904d5c1`) was checked, found unchanged and kept in
`release/accepted-5aed457/`. It has the two faults above and is superseded.

## Known limits

- The implementer did not hear the sound on phone speakers, iPhone or Safari, nor on the real host. The owner's phone check passed; its phone and
  browser are not recorded, so iPhone and Safari still count as unverified.
- At 320×568 the German list of passed cards still covers the score under the friend across for the moment it is shown; at 500×500 the list does so in
  every language.
- In Old Maid, square windows up to 560 px hide the player's own count while the three buttons are shown.
- The other accepted limits of V0.8.2 and earlier stay as listed in their reports.

## Sandbox readiness

| Item | State |
| --- | --- |
| Version 0.9.0 in `package.json`, lock file, Bridge, screen and archive name | Ready |
| Archive: `index.html` and Bridge files at the root, Latin names, licences and credits, far below 300 MB | Ready |
| Sound rules 3.3.1 to 3.3.5, 2.1.6 | Ready locally; confirm on the host |
| Save, language, pause and ads through the Bridge | Ready locally; confirm on the host |
| Owner acceptance of V0.9.0 and of the gameplay track | Done, 8 of 8 (A-88) |
| Owner's retest of the two sound corrections | Done, 4 of 4 (A-90) |
| Independent final review | Scoped source review, Go, accepted by the owner for this RC (A-90); no full review took place |
| Playgama QA Tool with this archive | **Open**: a local run, or an upload with the owner's approval |
| Hosted checks: saves, analytics, server time, real ads, O-11 (public token), O-16 (an ad that never ends) | **Open**, needs the host |
| Physical phones, iPhone and Safari | **Open**, apart from the owner's phone check of the sound |
| O-20: full screen on phones against 1.4.1 | **Open**: not implemented; first see what the host does |
| O-18: AI-made artwork against 4.3.1 | **Open publication gate** |
| O-19: native-language review of ten languages | **Open publication gate** |
| Tag `v0.9.0` | Done |
| Upload, qualification, catalog | Not done; each needs the owner's explicit approval |

## Owner playtest

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open the game and press anything | Lobby music starts softly; buttons tap |
| 2 | Start a match | The music changes smoothly to the gameplay track |
| 3 | Play two or three rounds of different games | **Is *Mocha Frapp* pleasant for a whole match?** Are the card sounds clear above it? |
| 4 | Turn off Music, then Sound effects, in the menu; reload | Each works alone; both stay as you left them |
| 5 | On the phone: lock the screen or switch apps, then return | Silence at once, music back on return |
| 6 | `/?ads` page: leave a result | No sound during the ad, music afterwards |
| 7 | Hearts on the phone: pass three cards | The list of passed cards is tidy and readable |
| 8 | Lobby on the phone | The red dot no longer covers "Level" |
