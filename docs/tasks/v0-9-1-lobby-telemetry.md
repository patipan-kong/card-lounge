# V0.9.1: Lobby layout and play telemetry

17 December 2026, branch `feat/v0.9.1-lobby-telemetry` from `ddad93e`. Scope approved by the owner after
[Phase 1](playgama-phase-1-qa.md). `v0.9.0` and its archive are unchanged.

## Status

**Approved and completed** (A-92, 17 December 2026): the Playgama Sandbox Release Candidate, merged into `main`, tag `v0.9.1`. Published for
Playgama Qualification the same day (A-94). Next: [live checks](playgama-qualification.md).

- Tests 711 of 711, type check and production build pass.
- Archive `release/card-lounge-playgama-0.9.1.zip`: 133 files, 8,236,203 bytes, SHA-256
  `be5a280438d92ea5d03fddbc79ea45a563877e8834c28bade6616d976deea891`; its content is identical to the build tested below.
- No change to game rules, AI, economy, ads, languages, artwork, sound, dependencies or the save version.

## Lobby

| Change | Where it applies |
| --- | --- |
| Missions, Records and Settings show their pictures only, as on phones; their accessible names stay | Landscape windows up to 1160 px wide, or up to 1240 px when at least 770 px high. The limits fit the longest labels of the twelve languages |
| Room above the logo, so it is never cut | Landscape windows over 500 px high. With height to spare nothing moves |
| Slightly smaller gaps, which give most of that height back | Landscape, 501 to 600 px high |
| Old Maid and Sum Ten with five or six players: the hands of the friends across sit above their name plates | Landscape, up to 500 px high |

Measured in Chrome, with and without saved matches:

| Window | V0.9.0 | V0.9.1 |
| --- | --- | --- |
| 640×480 | Clear; "Lost" counts covered in Old Maid with six | Clear; counts free. Lobby unchanged |
| 800×640 | Missions over 111 px of the logo, 14 px cut | Clear, uncut |
| 1167×535 (Playgama desktop frame) | 12 px cut | Uncut; the page scrolls 33 to 35 px instead of 29 to 30 |
| 1024×768 | Missions over 9 px | Clear |
| 390×844, 360×640, 412×690, 844×390, 768×1024, 700×700, 1280×720, 1366×768, 1920×1080 | Clear | Same positions and size as before |

800×640 still scrolls, by up to 50 px in English (33 px before), and more where texts are longer.

## Play time and stage

Definitions and queries: [analytics.md](../analytics.md#active-play-time).

| Check | Result |
| --- | --- |
| Time saved against a stopwatch in Chrome, through the menu, a platform pause, a hidden page, a reload and a resume | Within the script's own 0.3 s at each of four points; none of these added time |
| Leave, then abandon the same match | Both report 18 seconds; only `match_abandoned` is summed |
| A match saved by an older version | Plays on; `stage` is sent, `active_seconds` is left out |
| Real Bridge 2.5.3 under a Playgama-like address, uploads intercepted | `match_started`, `round_completed`, `match_left` and `match_completed` carry the new fields; version 0.9.1; no token |
| Playgama's tools on another game of this account | Numbers come with sum, average and percentiles; text values come with counts. One field at a time, no joins |

Ads need no rule of their own: they open only after a round or match has ended, when the clock is stopped, and the ad lock also stops it.

## Focused source review

ChatGPT read the source of `bdb28ab4a5c62dc63bf5fe677e11c770f4599ec3` (17 December 2026): **Conditional Go**. Scope, save compatibility, cumulative
timing, stage payloads and CSS are satisfactory. Both findings are answered in [analytics.md](../analytics.md#active-play-time); no code
changed, so the archive above stands.

**P2, time lost in a crash: confirmed; the old wording ("at most about 15 seconds after the latest move") was wrong.** Measured in Chrome on the
archive's build, 20 seconds at the table with the player's turn open:

| End of the page | Saved at the table | Saved with the menu open |
| --- | --- | --- |
| Renderer killed | 0.9 s | 2.6 s |
| Page left normally | 21.0 s, which includes one more second at the table | 20.0 s |

- The menu does not make it worse: a crash just before opening it loses the same time. A checkpoint there would cover only that case and leave the
  common one, a player thinking at a visible table, so the limit is documented instead.
- **Order of events:** Chrome sent `pagehide`, then `visibilitychange`. The whole time was already stored at the first, and the second added
  1 ms at most. The reverse order gives the same total, because each call moves only what has passed since the one before.

**P3, round counts: accepted.** They are now described as a drop-off proxy, with the reasons and the limits.

## Not verified

- Receipt by Playgama (O-11) and full screen on real phones (O-20) stay hosted checks, as do real ads, physical phones and Safari.
- How many different text values Playgama lists for one field. The largest list seen had six.

## Approval and RC Freeze

- **Owner acceptance: PASS, 6 of 6** (17 December 2026), the list below.
- **Focused source review by ChatGPT: GO.** It also verified the documentation commit `9bcd3041a07524dd464a3a31559614f21e813591`. It ran no tests;
  test, browser and archive results are the implementer's.
- **P2 is an accepted limit:** play time after the latest move is lost in a crash. No periodic saving. **P3 is resolved** in the documentation.
- **Freeze:** the code of `bdb28ab4a5c62dc63bf5fe677e11c770f4599ec3` and the archive above, kept without a rebuild. Later commits change only
  documentation. A correction gets its own version and archive. `v0.9.0` and earlier releases are unchanged.

## Owner acceptance

1. Desktop, window about 800×640: the logo is whole and no button covers it. The picture buttons open Missions, Records and Settings.
2. Desktop, ordinary window: the Lobby looks as in V0.9.0, with labels on the buttons.
3. Phone, upright and sideways: the Lobby looks as before.
4. Phone sideways, Old Maid with six players: every friend's "Lost" count can be read.
5. Play, open the menu, leave, reload and resume: the match goes on where it was, and Coins and XP are kept.
6. The version at the bottom of the Lobby says 0.9.1.
