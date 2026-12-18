# Analytics

Custom events and internal metrics since V0.5.0 (A-55). Everything goes through `bridge.analytics.send`; there is no
external service and no personal data. These metrics are **internal diagnostics, not Playgama's qualification
definitions**, which are unknown until Sandbox publication.

## Not sent by the game

The Bridge records these itself: SDK initialisation, platform messages such as `game_ready`, session start and end,
advertisements, purchases, periodic pings and uncaught errors. Earlier projects' telemetry also shows `gameplay_30s`
and `gameplay_60s`. Use them where available; do not duplicate them. They include time in the Lobby.

## Events

Common data on match events: `game`, `format`, `players` (3–6), `speed` (`normal`, `fast`).

| Event | Sent when | Extra data |
| --- | --- | --- |
| `play_now_clicked` | The primary title button is used | `mode` (`new`, `continue`, `again`), `new_player` |
| `game_selected` | New match is pressed on a tile (opens setup) | only `game`, `has_saved` |
| `match_started` | A new match exists and its table opens | `source` (`play_now`, `home_again`, `setup`, `results`), `first_match`, `stage`, `session_match` (1–20), `session_games` (1–6), `ready_seconds` |
| `first_human_action` | The player's first accepted play of a match, once per match | `source`, `first_match`, `action`, `start_seconds`, `ready_seconds` |
| `match_resumed` | A match in progress is reopened | `source` (`play_now`, `tile`), `round` |
| `round_completed` | A round or hand ends, including the last | `round`, `stage` |
| `match_completed` | A match ends | `rounds`, `place`, `shared`, `source`, `first_match`, `stage`, `active_seconds` |
| `play_again_clicked` | Play again on the results screen | — |
| `match_left` | Save and leave with a match in progress. The match **can be resumed** | `round`, `stage`, `active_seconds` |
| `match_abandoned` | A new match over one in progress is confirmed. The old match **is gone** | `round`, `stage`, `active_seconds` (all of the old match) |
| `onboarding_started` | The first tip of a game is shown, once per game | only `game` |
| `onboarding_completed` | Every tip of a game has been learned | only `game` |
| `onboarding_skipped` | Skip tips | `game`, `learned` (tips learned before) |
| `level_up` | A payment raises the level; one event however many levels | `level` (reached), `game` |
| `collection_opened` | The Collection is opened from the lobby | `level`, `coins`, `new_items` (unseen level items) |
| `item_purchased` | An item is bought | `item`, `price`, `level` |
| `ad_opportunity` | The player goes on from a boundary where an interstitial may come up (A-66; since V0.9.2, A-96: `match_exit` only from Play Again, and Old Maid Extended only after rounds 2, 4 and 6) | `placement` (`round_continue`, `match_exit`), `game`, `format`, `result`: `requested` (the Bridge was called), `first_match` (protected), `used` (a rewarded ad was requested there, or it was reopened from the save), `unavailable` (skipped by the game, without a call; the reason is in `ad_unavailable`) |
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

## Active play time

`active_seconds`, since V0.9.1: whole seconds in which a round of this match could be played.

- **Counts:** the player's turns, the friends' turns, dealing and card movement, and the card exchanges of Hearts and President.
- **Does not count:** the in-game menu with its dialogs, How to play, the scoring sheet, round summaries and results, a platform pause, a
  hidden page, ads, the Lobby, and the time between closing and resuming.
- A visible table that nobody touches counts. There is no guess about absent players, and no upper limit; prefer the median to the average.
- **Cumulative:** the value is the total since the match started, kept in the save through leaving, reloading and resuming. It is
  not the time since the previous event.
- The clock is monotonic (`performance.now`). Some systems let it run while the computer sleeps.
- **Absent** for a match started before V0.9.1, whose earlier time is unknown.
- **When it is saved:** played time joins the match with every move of any player, and when the page is hidden or closed, the platform pauses,
  or the player leaves. Moves are written to storage within 15 seconds, the other moments at once. Opening the menu is not such a moment.
- **After a crash or a killed process** everything since the last write is missing: the time since the latest move, **however long the player
  had been thinking or had the menu open after it**, and up to 15 seconds of earlier moves. The total is then too low, never too high. This is an
  accepted limit; there is no periodic saving for it. A save restored from an older copy goes back to that copy's total.

**Adding up without counting twice.** A match ends at most once, in `match_completed` or `match_abandoned`:

- Total play time of ended matches = sum over `match_completed` + sum over `match_abandoned`.
- **Never add `match_left`.** One match can be left many times, and each value contains the one before it and is contained in the final one.
  Use it alone, for how far into a match players leave.
- Matches that are never ended are in neither sum, so the total is a lower limit.

## Stage

`stage`, since V0.9.1: `game/format/round`, with the number of players in Sum Ten and Old Maid: `hearts/quick/2`, `old-maid/standard/6p/3`.
Ids, never translated. The round stops at 20, meaning 20 or later, because Hearts Classic and Deluxe have no last round; `round` stays exact.
On `match_started` it is round 1 of the new match; on `match_completed` the last round played.

| The player | What is sent |
| --- | --- |
| Uses Save and leave | `match_left`. Not a loss yet: `match_resumed` may follow, in this session or a later one |
| Replaces an unfinished match with a new one | `match_abandoned`. Final. It follows an earlier `match_left` of the same match, or a closed page |
| Closes the tab or browser, or the device stops | **No event of the game.** The latest `round_completed` is the last trace. Events from the last 30 seconds go out as the page closes, which no browser guarantees |

## Asking Playgama

Checked on 17 December 2026 on another game of this account. The tool reads **one field of one event** at a time, for a period:

- **A number** (`active_seconds`): count, sum, average, smallest, largest, p10, p50, p90 and p99.
- **A text** (`stage`): each value with its events, sessions and users, then one remainder. How many values it lists is not documented. All games
  together have about 200 stages, so a rare one can fall into the remainder; `game`, `format` and `round` still answer separately.
- **No filter by a second field and no joins between events.** Play time *per stage or per game* can only be collected by paging through
  session facts.

| Question | Ask for | Then |
| --- | --- | --- |
| Where do players stop? | `stage` on `match_started` and on `round_completed` | Compare the counts of one game and format by hand: starts, round 1, round 2. The fall between two rounds is a **proxy** ([below](#reading-the-round-counts)) |
| Where do they leave or give up? | `stage` on `match_left` and on `match_abandoned` | Two separate lists |
| How long is a completed match? | `active_seconds` on `match_completed` | Median; all games together |
| How much is played? | `active_seconds` on both ending events | Add the two sums, divide by sessions or users |

### Reading the round counts

The difference between two `round_completed` counts is a **drop-off proxy, not an abandonment rate**. The counts are events in a period, not one
group of matches followed from start to end:

- A match started before the period and resumed in it adds later rounds without its start, so a later round can even outnumber an earlier one.
- A match still unfinished when the period ends looks like drop-off, although it may be resumed later. Nothing tells the two apart.
- A crash or a lost upload removes a round that was played; a match restored from an older save can repeat one.

Use it to find the rounds worth a closer look, over longer periods and with the number of sessions and users beside it. For confirmed
abandonment use `match_abandoned`, which misses everyone who never came back. An exact rate would need each match followed on its own,
which the tool does not do.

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
| Session duration | Average only: Bridge `core_ping` × 30 seconds ÷ sessions. Playgama's own duration spans uploads and is often 0 ([audit](tasks/playgama-phase-1-qa.md#how-playgama-stores-them)) |
| Active play time, match length | `active_seconds` ([above](#active-play-time)) |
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
