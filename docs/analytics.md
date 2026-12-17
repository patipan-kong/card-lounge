# Analytics

Custom events and internal metrics since V0.5.0 (A-55). Everything goes through `bridge.analytics.send`; there is no
external service and no personal data. These metrics are **internal diagnostics, not Playgama's qualification
definitions**, which are unknown until Sandbox publication.

## Not sent by the game

The Bridge records these itself: SDK initialisation, platform messages such as `game_ready`, session start and end,
advertisements, purchases, periodic pings and uncaught errors. Earlier projects' telemetry also shows `gameplay_30s`
and `gameplay_60s`. Use them where available; do not duplicate them.

## Events

Common data on match events: `game`, `format`, `players` (3–6), `speed` (`normal`, `fast`).

| Event | Sent when | Extra data |
| --- | --- | --- |
| `play_now_clicked` | The primary title button is used | `mode` (`new`, `continue`, `again`), `new_player` |
| `game_selected` | New match is pressed on a tile (opens setup) | only `game`, `has_saved` |
| `match_started` | A new match exists and its table opens | `source` (`play_now`, `home_again`, `setup`, `results`), `first_match`, `session_match` (1–20), `session_games` (1–6), `ready_seconds` |
| `first_human_action` | The player's first accepted play of a match, once per match | `source`, `first_match`, `action`, `start_seconds`, `ready_seconds` |
| `match_resumed` | A match in progress is reopened | `source` (`play_now`, `tile`), `round` |
| `round_completed` | A round or hand ends, including the last | `round` |
| `match_completed` | A match ends | `rounds`, `place`, `shared`, `source`, `first_match` |
| `play_again_clicked` | Play again on the results screen | — |
| `match_left` | Save and leave with a match in progress | `round` |
| `match_abandoned` | A new match over one in progress is confirmed | `round` (of the old match) |
| `onboarding_started` | The first tip of a game is shown, once per game | only `game` |
| `onboarding_completed` | Every tip of a game has been learned | only `game` |
| `onboarding_skipped` | Skip tips | `game`, `learned` (tips learned before) |
| `level_up` | A payment raises the level; one event however many levels | `level` (reached), `game` |
| `collection_opened` | The Collection is opened from the lobby | `level`, `coins`, `new_items` (unseen level items) |
| `item_purchased` | An item is bought | `item`, `price`, `level` |
| `ad_opportunity` | The player goes on from a boundary where an interstitial may come up (A-66) | `placement` (`round_continue`, `match_exit`), `game`, `format`, `result`: `requested` (the Bridge was called), `first_match` (protected), `used` (a rewarded ad was requested there, or it was reopened from the save), `unavailable` (skipped by the game, without a call; the reason is in `ad_unavailable`) |
| `reward_offer_shown` | The Double Coins offer appears, once per match and session | `game`, `format`, `coins` (the bonus), `first_match` |
| `reward_offer_clicked` | Its button is pressed; again for a retry | as above |
| `reward_granted` | The bonus is added to the Coins | as above |
| `ad_unavailable` | An ad could not be requested, or a rewarded ad ended before it opened | `placement`, `game`, `reason`: `unsupported`, `unsaved`, `paused` (paused or hidden before the call), `ignored`, `error`, `failed` (rewarded only) |

The V0.8.1 engagement events carry only the fields listed below.

| Event | Sent when | Data |
| --- | --- | --- |
| `daily_login_rewarded` | The daily gift is added to the save | `coins`, `source` (`startup`, `resume`, `midnight`, `retry`) |
| `mission_completed` | A lifetime mission pays for the first time | `mission_id`, `coins`, `source` (`historical` or `match`) |
| `missions_opened` | The player opens Missions | `source` (`lobby` or `next_goal`), `completed_count` |
| `next_goal_clicked` | The player activates the Lobby goal | `goal_type` (`mission`, `coins`, `level`), `goal_id`, `source` (`lobby`) |

Use `source=match` for organic mission completion. A replayed Results screen generates no new settlement event.

- The last eight match and progression events carry only the data listed. `first_match` on the reward events means the first **completed** match.
- **Requests are counted at the call.** `requested` is sent when the Bridge's show function is called, not at the press. If
  that call is ignored or throws, `ad_unavailable` follows it. A save that is not confirmed, a pause and a hidden page come before the call and
  count as `unavailable`.
- **Not a fault:** an interstitial that ends as `failed` is no `ad_unavailable`: the Bridge uses the same state when it only holds an ad
  back. It records `advertisement_interstitial_failed` itself.
- `level_up`, `collection_opened` and `item_purchased` exist since V0.6.0, the advertisement events since V0.7.0. Rewards for matches kept from V0.5.1 are paid when the game loads and can send `level_up` then.
- **Not a first action:** starting a match, AI turns, rejected actions, President's automatic pass, confirming a summary,
  and rearranging an Old Maid hand.
- `first_match` means the player had never started a match in any game, including in older versions.
- `ready_seconds` counts from the title screen accepting input; `start_seconds` from the match start. Both are whole
  seconds, capped at 3,600, and include time with the page hidden. `start_seconds` is missing after a reload or a
  leave, where it would mislead. A V0.4.0 match resumed in V0.5.0 sends no `first_human_action`: earlier plays are unknown.
- **The first action is a save point.** Its save is written at once and handed to the platform before
  `first_human_action` (and any event of the same step) is sent, so a match restored from that save does not send it again.
  Sending waits for at most three seconds; after a failure or that limit the event is sent anyway.
- **Not exactly once.** Closing the page during that wait can lose the event. A save that never reached storage, or an
  older copy restored on another device, can repeat it. Later events may arrive before a delayed first action.
- Closing the page sends no event of its own; the Bridge records the session end.

## Internal metrics

Count unique **sessions** unless stated.

| Metric | Definition |
| --- | --- |
| Start Play Conversion proxy | `match_started` or `match_resumed` ÷ `game_ready` |
| New-player start rate | `match_started` with `first_match` ÷ new users with `game_ready` (approximate) |
| First Human Action conversion | `first_human_action` ÷ `match_started` |
| Time to first new match | distribution of `ready_seconds` on `match_started` with `session_match` = 1 ; matches resumed from a save are not counted |
| Time to first meaningful human action | distribution of `ready_seconds` on `first_human_action`; `start_seconds` isolates the table itself |
| First-match completion rate | users with `match_completed` and `first_match` ÷ users with `match_started` and `first_match` |
| Second-match start rate | `match_started` with `session_match` = 2 ÷ `match_started` with `session_match` = 1 |
| Cross-game engagement | `match_started` with `session_games` ≥ 2 ÷ `match_started` |
| Onboarding completion, skip | `onboarding_completed`, `onboarding_skipped` ÷ `onboarding_started`, per game, by users |
| Session duration | Bridge session measurements |
| Interstitial show rate | Bridge `advertisement_interstitial_opened` ÷ `ad_opportunity` with `requested` (events). In total only: the Bridge event carries no placement |
| Double Coins interest | `reward_offer_clicked` ÷ `reward_offer_shown` |
| Double Coins completion | Bridge `advertisement_rewarded_rewarded` ÷ `advertisement_rewarded_opened` (events) |
| Reward delivery | `reward_granted` ÷ Bridge `advertisement_rewarded_rewarded` (events); should be close to 100% |
| Replay after results | `match_started` with `source` = `results` ÷ `match_completed`, with and without an ad. A comparison, not a cause |

Onboarding completion in Crazy Eights depends on the cards: a player learns the 8 and the draw only when they come up, so
completion may take more than one match. The adapter sends nothing on localhost, so local tests use a stub Bridge.

## To verify in the Sandbox

1. Custom events arrive in the console and are attributed to the game, with or without `saas.publicToken` (O-11).
2. Counts match a scripted session: one start, one first action, one completion.
3. Which session and play-time fields the Bridge supplies.

4. How long the platform takes to confirm a save on a live host, and that an interrupted session restores the first action.
   Local checks read the Bridge source and use mocked platform storage.
5. Advertisement events: names, `placement`, and which failures only mean that the Bridge held an ad back.

Not implemented: the `performance_sample` event that Playgama's telemetry guide recommends (not a publication gate, and
outside the V0.5.0 brief); `level_started` and `level_completed` platform messages, which the Bridge would record beside
`match_started` and `match_completed`.
