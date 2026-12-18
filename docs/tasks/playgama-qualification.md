# Playgama Qualification: V0.9.1, then V0.9.2 and V0.9.3

## Status

**V0.9.3 live since 18 December 2026, 09:56:50 UTC** (16:56 in Thailand), revision `cmxstdbp600ynmr0hhi5siohp`, archive
`card-lounge-0.9.3` (A-99, [upload, QA and smoke check](v0-9-3-monetization-proposal.md#playgama)). **V0.9.3 is the qualification
observation baseline.** "Don't move to catalog" is still on (`verdictHandoverOff: true`). V0.9.3 is frozen until the performance
review of **Monday, 21 December 2026**, except for critical production bugs. The V0.9.2 paragraph below is history.

**V0.9.2 live since 18 December 2026, 07:45:55 UTC** (14:45 in Thailand), revision `cmxsooyrm1k64pf0h5i6u8pb5`, archive
`card-lounge-0.9.2` (A-97, [upload, QA and smoke test](v0-9-2-monetization-ux.md#playgama)). **"Don't move to catalog" is on**
(`verdictHandoverOff: true`). V0.9.2 is frozen until the performance review of **21 December 2026**, except for critical production
bugs. Analytics before that time are V0.9.1. The rest of this page records V0.9.1.

**Published for qualification by the owner on 17 December 2026**, 13:48 UTC (20:48 in Thailand), A-94. Development Day 3 is closed.

**Content check PASSED on 18 December 2026** (A-95). The game is active and listed in the New section of playgama.com at its public
address **https://playgama.com/game/oc4sdc7nxnn3ux**; the first address leads there. The live build is still the V0.9.1 archive, unchanged.

| Item | State, read from Playgama on 18 December 2026 |
| --- | --- |
| Public page | https://playgama.com/game/oc4sdc7nxnn3ux, active, in the New section |
| Live build | `card-lounge-0.9.1` (`cmxrl2goi09vill0h8zxoxhlt`), unchanged |
| Playgama's content check | **PASSED** |
| **Don't move to catalog** | **Still off** (`verdictHandoverOff: false`). Reread after the owner confirms the setting in the console |
| Boosts, partner distribution, catalog review | None started, off, not submitted |

**Plan (owner, A-95):** organic traffic is observed from 18 to 20 December 2026, with no boost, monetization change or partner distribution. The
first performance review and the boost decision are on **Monday, 21 December 2026**. O-18 and O-19 stay open. Listing in the New section brings
players without a boost, so the catalog hand-over matters sooner; settling it stays task 1 below.

The table below is the state at publication.

| Item | State, read from Playgama on 17 December 2026, 13:50 UTC |
| --- | --- |
| Public page | https://playgama.ai/play/oc4sdc7nxnn3ux (active, shown in Playgama's discovery lists) |
| Live build | Archive `card-lounge-0.9.1` (`cmxrl2goi09vill0h8zxoxhlt`), SHA-256 `be5a280438d92ea5d03fddbc79ea45a563877e8834c28bade6616d976deea891` |
| Application | `cmxrkeq2n04xkh50h9wtepxln` |
| Playgama's content check | Waiting; usually within one business day |
| **Don't move to catalog** | **Off in Playgama's answer, although the owner enabled it. Open: see below** |
| Boosts, partner distribution, catalog review | None started, off, not submitted |

**Open: the catalog hand-over.** Two reads after the publication, and the application record, say `verdictHandoverOff: false`. While that is so,
the game goes to catalog review by itself once it meets all three targets (100 gameplays, 9:00 average play time, 0.5 ads per gameplay), which are
counted once a day. O-18 and O-19 are not settled for the catalog. Only the owner can change it, on the game's qualification card in the console.

## Build validation and QA Tool

Playgama's automatic build check: **PASSED**, Bridge 2.5.3 found. The uploaded file had the approved version, size and SHA-256.

QA Tool on the hosted files, Chrome on Windows, test ads:

| Check | Result |
| --- | --- |
| Start | PASS: 2.4 s, 3 MB at first, "optimal size"; `game_ready` sent; no errors from the game |
| Save and resume | PASS: reload in mid-match, continued at round 2 of 3 |
| Rewarded ad | PASS: watched, 115 to 155 Coins once, no second claim; closed early, 105 to 105 |
| Interstitial | PASS: locked and silent, next match starts once |
| Pause, mute, both together | PASS |
| Language from the host | PASS: all 12; Turkish, which is not supported, gives English |
| Phone layouts, emulated | PASS: Lobby and Crazy Eights table at 393×852, 852×393, 360×640 and 640×360 |
| Analytics | Accepted by Playgama's server with `stage` and `active_seconds`, but without a game id in the QA Tool. O-11 stays open |

**Owner's pre-publication acceptance: PASS 5 of 5** (17 December 2026), as reported by the owner.

## Tasks for 18 December 2026

Playgama processes analytics once a day, at about 02:00 UTC (09:00 in Thailand), so read them after that.

| # | Task | Who | Settles |
| --- | --- | --- | --- |
| 1 | **First:** set Don't move to catalog again if needed; read `verdictHandoverOff` until it is `true` | Owner, then implementer | Catalog hand-over |
| 2 | Read the content check. `LOAD_FAILED` means stop and report. **Done: PASSED on 18 December 2026 (A-95)** | Implementer | |
| 3 | Public page on a computer: start, Play Now, one match, reload, resume; version 0.9.1 | Implementer | 3.1 to 3.4, 3.14 |
| 4 | Real interstitial and rewarded ads: silent, the game returns, Coins once; note any ad that never ends | Owner | 3.7 to 3.10, O-16 |
| 5 | Android with Chrome and iPhone with Safari: sound, lock and return, rotation, full screen | Owner | 4.1 to 4.3, O-15, O-20 |
| 6 | Saves on a second device, if the account allows | Owner | 3.4 |
| 7 | Our events arrive under this game with `stage` and `active_seconds`, without a token | Implementer | 3.12, O-11 |
| 8 | Error reports for the game | Implementer | |
| 9 | Baseline against the three targets: gameplays, average play time, ads per gameplay. Own test visits count in them | Implementer | Input for 0.9.x |
| 10 | Daily gift on the second day: 50 Coins once | Owner | 3.11 |

Numbers such as 3.12 refer to the [hosted checklist](playgama-sandbox-qa.md). A correction needs a new version and archive.

**Still open:** O-11, O-15, O-16, O-18, O-19 (the exception covers qualification only, A-93) and O-20. The page is unpublished after 30 days without
activity if the targets are not met. Screenshots and the trailer are deferred.
