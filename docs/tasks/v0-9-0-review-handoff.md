# V0.9.0: handoff for the independent final RC review

**Closed (A-90):** the owner accepted the scoped source review, Go, for this Sandbox RC. The text below is the handoff as it was.

| | |
| --- | --- |
| Review | Branch `feat/v0.9.0-sandbox-rc`, its latest commit |
| Base | `6fcbd0b6b5e0996290a0dc25ab00270d5385680f` (`main`, finalized V0.8.2) |
| Code accepted by the owner, 8 of 8 | `5aed457e53dee9fa43b06b7980dffeef024a9bac`; after it only `src/ui/sound.ts` and its tests changed in code (A-89) |
| Archive | `G:\work\playgama\card-lounge-v090\release\card-lounge-playgama-0.9.0.zip` (not in git), 8,235,738 bytes |
| Archive SHA-256 | `7c97a95a78f648f7b54c740b0a906bb77ab9f337550aec86ada9d8d3993ee93f` |

Read first: [report](v0-9-0-sandbox-rc.md), [audio manifest](../audio-manifest.md), A-87 to A-89 and the open questions in the
[decision log](../decision-log.md).

## What changed

| Area | Files |
| --- | --- |
| Sound: one controller, ten recorded files, no synthesis | `src/ui/sound.ts`, `sound.test.ts`, `src/assets/audio/` |
| Ad lock can be observed | `src/platform/ads.ts` (`onAdActive`) |
| Music per screen, download after `game_ready`, settings | `src/ui/App.tsx`, `TableParts.tsx` |
| One new text in 12 languages, Korean fonts exported again | `src/i18n/`, `src/assets/fonts/` |
| Layout corrections | `engagement`, `hearts`, `languages`, `old-maid`, `president` and `styles` `.css` in `src/ui/` |
| Version 0.9.0, sound and credit checks in packaging | `package.json`, lock file, `vite.config.ts`, `scripts/package.mjs` |

Expected to be unchanged: `src/games`, `src/core`, `src/match`, `src/profile`, the save format, dependencies, prices, rewards, ad placements, artwork.

## Please check

1. **Silence always wins.** Ads, platform mute, platform pause and a hidden page may overlap in any order; sound returns only when the last one ends.
2. **Ads:** watching the ad lock changes nothing in its behaviour, also when an ad fails or a listener throws.
3. **Start:** no sound file is requested before `game_ready`, and none for a switch that is off.
4. **Failure:** missing or undecodable audio never stops the game or leaves a rejected promise unhandled.
5. **Scope:** the unchanged areas above really are unchanged.
6. **Archive:** hash, root files, version 0.9.0, the ten audio hashes, `licenses/Audio-CREDITS.txt`, and a run from a nested folder.
7. **Layout:** Hearts passed cards, Old Maid in square windows, the "new" dot, in Arabic too.

Useful commands: `git diff --stat 6fcbd0b HEAD`, `git diff --name-only 5aed457 HEAD`, `npx vitest run src/ui/sound.test.ts src/platform`.

## Evidence so far

By the implementer: 704 of 704 tests in 42 files, type check, production build, 20 of 20 audio checks in Chrome. By the owner: 8 of 8 playtest checks.
Independent: a [scoped source review](v0-9-0-sandbox-rc.md#scoped-source-review) by ChatGPT, without running tests or opening the archive.

## Already known

- Limits: [list](v0-9-0-sandbox-rc.md#known-limits).
- Open gates: O-15 (hosted verification), O-11 (public token), O-16 (an ad that never ends), O-18 (AI-made artwork), O-19 (native-language review),
  the QA Tool, and physical devices with Safari.

## Verdict wanted

Go or No-Go for merging into `main` as the Sandbox RC, with findings as P0 to P3. An upload to Playgama is a separate decision of the owner.
