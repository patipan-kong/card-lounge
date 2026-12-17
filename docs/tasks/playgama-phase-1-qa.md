# Playgama Integration, Phase 1: QA Tool and analytics audit

17 December 2026, on the frozen V0.9.0 production build (archive SHA-256 `7c97a95a…e93f`, unchanged). Nothing was created in the console or uploaded.

**Result: no blocker for creating the game and uploading V0.9.0 to a hosted test.** One layout fault and two analytics gaps should be corrected in
V0.9.1 before public traffic.

## QA Tool (real Bridge 2.5.3, Playgama's own tool, Chrome on Windows)

| Check | Result |
| --- | --- |
| Bridge starts, `game_ready` once, loading screen gone | PASS; 1.6 to 1.8 s, "optimal size" |
| Version, language from the host | PASS; 0.9.0, `en` |
| Saves through the Bridge; reload in mid-match | PASS; match offered to continue, Coins kept |
| Pause | PASS; silent, table stands still, goes on |
| Mute, and mute with pause in both orders | PASS; sound only when both are gone |
| Rewarded ad watched | PASS; locked and silent, +30 Coins once |
| Rewarded ad closed early | PASS; nothing granted, nothing lost |
| Interstitial on Play again | PASS; locked and silent, next match starts once |
| Server time, daily gift | PASS; within 0.1 s of this computer, 50 Coins once, not again after the reload. Change of day not tried |
| Errors | None |

Ads were the tool's test ads. Still open: real ads, an ad that never ends (O-16), physical phones, Safari, cloud saves on a second device.

## Full screen on phones (O-20): PASS by the host, no change recommended

- Playgama's page asks for full screen **on its own page** when a phone player presses Play; on iOS it fills the window instead. Read in its live code;
  on an emulated Android phone the call was seen on the page's root element. Headless Chrome refused the mode itself, and the iOS page did not get past
  a browser notice, so a look at real phones remains.
- The host's ads are part of that page. A game that asks for full screen from inside its frame is drawn above them. That was the Kingdom Clash RC5
  failure, according to the comments in The Merchant's Journey, which has to leave full screen before every ad. The Kingdom Clash source is not here.
- So the game should **not** ask for full screen on Playgama. Another portal may need its own decision.

## Viewports

| Window | Result |
| --- | --- |
| 640×480 | PASS: Lobby, Settings, menu, six tables. In Old Maid with six players the cards cover part of the friends' "Lost" counts |
| 800×640 | Tables, Settings, menu PASS. **Lobby FAIL:** Missions covers 111 px of the logo, whose top is cut by 14 px |

The Lobby fault appears in landscape windows about 740 to 1024 px wide (9 px at 1024×768, 59 px at 971×940). In the Playgama desktop frame measured for
Game #2 (1167×535) nothing overlaps, but the logo's top is cut by 12 px. It touches 1.6.2 and 1.6.4. Buttons stay usable.

## Analytics

### Do events arrive?

| Evidence | Finding |
| --- | --- |
| Card Lounge, real uploads intercepted on this computer under a Playgama-like address | The Bridge sends our events with the game id from the address, version 0.9.0 and no token. 19 of the 25 events were seen with the documented data; the other six, `game_selected`, `match_abandoned`, `onboarding_skipped`, `item_purchased`, `next_goal_clicked` and `ad_unavailable`, are covered by code and tests only |
| Kingdom Clash, live on Playgama **without a token** | Playgama received its custom events, with fields, and an error report |
| The Merchant's Journey | Standard events received before it had a token, custom events with one |

**O-11: no token is needed on Playgama.** It serves leaderboards and multiplayer, which this game does not have. The config stays `{}`. Receipt of Card
Lounge's own events can be confirmed only on a hosted page: the Bridge sends nothing from localhost, and in the QA Tool it has no game id.

### How Playgama stores them

1. Events are uploaded every 30 seconds and when the page is hidden. **All events of one upload show the same time** and are listed alphabetically.
2. Session duration is the span between uploads with custom events. Half of both older games' sessions show **0 seconds**.
3. Values are counted one field at a time. "By game and round together" needs paging through sessions.
4. Session lists contain custom events only. Data is processed once a day, at about 02:00 UTC.

So times must be inside our events, as `ready_seconds` and `start_seconds` already are.

### What can be answered

Source: **P** recorded by Playgama, **C** our event. All are readable through MCP; the console's own screens were not inspected.

| Question | Source | State |
| --- | --- | --- |
| Visits, users, starts | P | Yes |
| Session length | P | Average only: `core_ping` × 30 s ÷ sessions. Not per session |
| Active play time | P, C | **Missing.** `gameplay_30s` and `gameplay_60s` count the Lobby too |
| Time to first match, first action | C | Yes |
| Match length | – | **Missing** |
| Drop-off by game or by format | C | Yes: started against completed |
| Drop-off by game, format and round together | C | **Only by paging through sessions** |
| Drop-off by screen | P, C | Mostly: ready, setup opened, started, first action, rounds. Closing the page itself is not tied to a screen |
| Completion, leaving, abandoning, resuming, replay | C | Yes |
| Rewarded: offer, click, bonus paid | C | Yes |
| Rewarded: opened, watched | P | Yes |
| Interstitials by placement | C, P | Requests by placement; shown only in total |
| Purchases, levels, missions, gift | C | Yes. Coins held are known only when the Collection opens |
| D1 and D7 retention | P | **No ready figure in MCP.** Can be estimated by matching the anonymous user reference across days; not tried |
| Errors | P | Yes, automatic |
| Frame rate | – | Not sent; optional (`performance_sample`) |

## Proposed V0.9.1

| # | Change | Why |
| --- | --- | --- |
| 1 | Keep the logo clear of the buttons and uncut in landscape windows | Moderation rule, and the first screen a player sees |
| 2 | `active_seconds` on `round_completed`, `match_completed`, `match_left`, `match_abandoned`: visible, unpaused table time, without ads | Otherwise play time and match length stay unknown |
| 3 | `stage` on the same events and `match_started`, such as `hearts/quick/2` | Shows where players stop in one query |

Not proposed: full screen, a token, a new service, `performance_sample`, GamePix changes. The save format, economy and ads stay as they are.
