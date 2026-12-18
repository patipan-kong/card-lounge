# V0.9.3: Monetization Strategy Proposal

18 December 2026. **Proposal only: not approved, not implemented.** Nothing was changed, rebuilt or published. V0.9.2 is
live and frozen until the performance review of 21 December 2026, except for critical production bugs (A-97). Open
question O-21 tracks the decision.

## Status

The strategy review is done; this file records it. The owner recorded a consensus on the direction (below), then, after
reviewing the Astra and Opus recommendations, chose a simpler unified policy: **the owner's preferred V0.9.3 policy**,
one mid-match opportunity after round or hand 6 ([below](#owners-preferred-v093-policy-for-the-review-of-21-december)).
It is the policy put to the review of 21 December 2026. It is confirmed or adjusted after the production analytics are
looked at on that day. The Opus, Astra and Hybrid alternatives stay recorded for comparison.

## Objective

The best balance of player enjoyment, retention, session length and ad revenue, within the Playgama Qualification targets:
at least 100 qualifying gameplays, 9 minutes average playtime and 0.50 ad shows per gameplay. The direction is rewarded
ads first, interstitials as few as needed.

## Owner feedback from live production playtesting

- Old Maid Extended: interstitials after rounds 2, 4 and 6 still feel slightly annoying.
- Hearts Deluxe: interstitials after every hand feel excessive and interrupt the enjoyment.
- Double Coins feels attractive, especially after a long match with a substantial reward.
- Results → Main Menu without an interstitial feels better.

## Current V0.9.2 policy (verified in the source)

Where an interstitial may be requested: `src/profile/ad-breaks.ts` (`ROUND_BREAKS`, `breakAt`). The Bridge alone decides
whether one is shown, so an opportunity is never an impression.

| Game | Formats with mid-match opportunities | After |
| --- | --- | --- |
| Crazy Eights | Extended (8 rounds) | Every non-final round |
| President | Extended (8 rounds) | Every non-final round |
| Old Maid | Extended (8 rounds, 3 to 6 players) | Rounds 2, 4 and 6 |
| Hearts | Standard (8 hands), Classic (to 100 points) | Every non-final hand |
| Hearts Deluxe | Standard (−500), Extended (−1000) | Every non-final hand |
| Sum Ten, and every Quick or Standard format not listed | None | — |

All formats: an opportunity on Results → Play Again, none on Results → Menu. The first completed match is protected from
interstitials. Requesting the Double Coins rewarded ad uses up the interstitial of the same results. Results or summaries
reopened from the save never show one. A boundary after the final round cannot have a mid-match opportunity, because
`breakAt` returns nothing once the match is over. Double Coins is offered on the first match too.

## Evidence, assumptions and estimates

**Verified (source and Playgama, 18 December 2026, 08:21 UTC):**

- Round counts: `ROUNDS` in each game's `types.ts` and `src/match/dynamic-config.ts`; `HANDS` and `DELUXE_THRESHOLD` in
  `src/games/hearts/types.ts`.
- Hands per match, from the simulation gates: Hearts Classic average 10.56, max 16 ([phase 3](phase-3-hearts.md)).
  Hearts Deluxe Standard average 6.70, median 7, p90 9; Extended average 15.04, median 15, p90 19
  ([phase 3B](phase-3b-hearts-deluxe.md)).
- Economy (`src/profile/economy.ts`):
  - Match Coins run from 30 (Crazy Eights Quick, third place) to 225 (Hearts Deluxe Extended), × 1.5 for first place.
  - The Collection costs 10,170 Coins in all, and its price list is the only Coin sink found.
  - Double Coins pays the match Coins once more.
- Playgama telemetry for 17 and 18 December has 4 sessions and 4 users. Almost every game event comes from one user: the
  owner's playtests and the release QA.
  - That data: 15 `ad_opportunity` events, 11 interstitials opened, and 5 rewarded ads granted out of 6 offers.
  - **None of this represents players, and there is no organic traffic to measure yet.**

**Estimates:**

- Match lengths come from `src/profile/duration.ts`. They are model estimates from the simulations (2.5 s per human action), not
  measured human times. Real players may be slower, which spreads round-based breaks further apart.

**Assumptions, unverified:**

- Playgama counts a "gameplay" per session that reaches play.
- The Bridge spaces interstitials by about a minute or more.

## Production analytics limitations

1. **No representative sample yet.**
   - The only V0.9.1 and V0.9.2 data is the owner's and the release QA.
   - Organic observation runs from 18 to 20 December (A-95).
   - By 21 December the sample may still be too small to compare policies. Below about 30 completed matches outside the
     owner's, decide on principle and do not read rates.
2. **No version on the game's events.**
   - V0.9.1 and V0.9.2 data are told apart only by the publication time, 18 December 2026, 07:45:55.719 UTC
     ([V0.9.2 record](v0-9-2-monetization-ux.md#analytics-telling-v091-from-v092)).
3. **An opportunity is not an impression.**
   - `ad_opportunity` with `requested` counts requests. Impressions are the Bridge's `advertisement_interstitial_opened`.
   - A request the Bridge holds back for spacing ends as `failed` and is not a fault.
4. **Playgama's ad shows per gameplay is computed by Playgama.**
   - Its definition of a gameplay is not verified, so the game's own events can only approximate it.
5. **`active_seconds` has an accepted gap.**
   - After a crash, the play time since the latest move is missing (A-92).
   - `round_completed` differences are a drop-off proxy, not an abandonment rate.
6. **Owner and QA sessions inflate the ad and rewarded rates.**
   - Exclude them where the console allows; otherwise note them.

## Key observation

New players rarely meet mid-match interstitials:

- Only Extended formats and Hearts have them.
- The first completed match is protected.
- A first session's ads come from Play Again (from the second match) and Double Coins.

So reducing mid-match frequency mainly affects returning players of long formats. They already have the highest ad rate,
and they are the ones the owner's feedback is about. The larger risk to 0.50 is a player who plays one match and leaves
(no interstitial, only an optional rewarded ad). That risk exists in V0.9.2 already and none of the alternatives makes it
worse.

## Consensus (owner, 18 December 2026)

- Remove every mid-match interstitial from Crazy Eights Extended. With rounds of about 40 seconds, round 4 comes about 2.6
  minutes into a 5.3-minute match, close to the previous match's Play Again ad.
- Significantly reduce mid-match interstitial frequency in the longer formats.
- Preserve the following unchanged:
  - Double Coins
  - Play Again's opportunity
  - First Match Protection
  - Rewarded suppression on the same results
  - An ad-free Results → Menu
- No new timer, rewarded placement, economy change or SDK change.

## Owner's preferred V0.9.3 policy for the review of 21 December

Recorded on 18 December 2026, after the owner reviewed the Astra and Opus recommendations. **Objective:** put
uninterrupted gameplay and voluntary rewarded ads first, and keep limited interstitial monetization.

- **Crazy Eights and Sum Ten:** no mid-match interstitial in any format.
- **Every other format that has mid-match interstitials today:** exactly one opportunity, after round or hand 6.
- **Formats with no mid-match interstitials today:** unchanged.
- **Never after the final round.** This is already guaranteed: `breakAt` returns nothing once the match is over.
- **At most one mid-match opportunity per match.**
- **Unchanged:**
  - Results
  - Double Coins
  - Play Again's opportunity
  - First-match protection
  - Resume protection (no ad on summaries or results reopened from the save)
  - Rewarded suppression
  - The Bridge lifecycle

### Policy matrix

| Game | Quick | Standard | Extended / Classic |
| --- | --- | --- | --- |
| Crazy Eights | None | None | **None** (V0.9.2: every non-final round) |
| Sum Ten | — | None | None |
| President | None | None | **After round 6** (V0.9.2: every non-final round) |
| Old Maid, 3 to 6 players | — | None | **After round 6** (V0.9.2: rounds 2, 4 and 6) |
| Hearts | None | **After hand 6** (V0.9.2: every non-final hand) | Classic: **after hand 6** (V0.9.2: every non-final hand) |
| Hearts Deluxe | — | **After hand 6** (V0.9.2: every non-final hand) | **After hand 6** (V0.9.2: every non-final hand) |

All formats:

- Results → Play Again: one opportunity.
- Results → Menu: none.
- The first completed match: no interstitial.
- Requesting Double Coins uses up the interstitial of the same results.
- A boundary reopened from the save: no ad.
- The Bridge decides whether any requested interstitial is shown.

### What the policy means per format (estimates)

| Format (Normal length) | Mid-match opportunities | Where the break falls |
| --- | --- | --- |
| President Extended (13.0 min) | 1 | About 9.8 minutes in, 2 rounds before the end |
| Old Maid Extended (8 to 15 min) | 1 | About 6 to 11.5 minutes in, 2 rounds before the end |
| Hearts Standard (12.0 min) | 1 | About 9 minutes in, 2 hands before the end |
| Hearts Classic (15.9 min, ~10.6 hands) | 1 when the match goes past hand 6 | About 9 minutes in |
| Hearts Deluxe Standard (10.1 min, median 7 hands) | 1 when the match goes past hand 6 | About 9 minutes in |
| Hearts Deluxe Extended (22.6 min, median 15 hands) | 1 | About 9 minutes in, then about 13 minutes uninterrupted |

Points for the review (observations, not contradictions):

1. **Hearts Deluxe Standard.**
   - The simulated median is 7 hands, and a match ending at hand 6 or earlier gets no mid-match opportunity, because hand 6
     is then the final hand. By the simulations that is a large share of Deluxe Standard matches, roughly up to half
     (estimate, not measured).
   - The same holds for short Hearts Classic matches.
   - This fits the objective. It also means these formats rely mostly on Play Again and Double Coins.
2. **Hearts Deluxe Extended** gets 1 opportunity in about 22 minutes, against about 14 in V0.9.2. This is the largest
   reduction of interstitial inventory, and the format the owner found most interrupted.
3. **A late break.** In the 8-round and 8-hand formats the break falls two rounds before the end. A player who stops there
   has seen the ad, and a player who finishes reaches Play Again and Double Coins soon after.
4. **Ad shows per gameplay.**
   - New players are hardly affected: their ads come from Play Again and Double Coins, and their first match is protected.
   - Long-format players drop to one mid-match opportunity per match.
   - Check against 0.50 on 21 December (see the analytics below) before approving.

### Implementation scope, if approved

- `src/profile/ad-breaks.ts`:
  - Remove Crazy Eights Extended from `ROUND_BREAKS`.
  - Set `[6]` for President Extended, Old Maid Extended, Hearts Standard and Classic, and both Hearts Deluxe formats.
  - The `'every'` value would then be unused and could go. `roundBreak` and `breakAt` stay as they are.
  - The existing rules already give "never after the final round" and "at most one": one listed boundary, and the final
    round is never a mid-match boundary.
- `src/ui/ad-flow.test.ts`:
  - The expected break per format and per Old Maid player count.
  - Hearts Deluxe Standard and Hearts Classic matches that end at or before hand 6, with no mid-match opportunity.
- Version 0.9.3, CHANGELOG, a decision entry and the task record.
- No i18n, UI, save format, economy, SDK or dependency change.

## Alternatives recorded for comparison

Mid-match opportunities per match. All three include the consensus: Crazy Eights Extended has none. They were open until the owner chose the preferred policy above.

| Format (Normal length) | V0.9.2 | Opus: every 4th round or hand | Astra: at most one per match | Hybrid |
| --- | --- | --- | --- | --- |
| Crazy Eights Extended (5.3 min) | 7 | 0 | 0 | 0 |
| President Extended (13.0 min) | 7 | 1 (round 4) | ≤ 1 | 1 |
| Old Maid Extended (8 to 15 min) | 3 | 1 (round 4) | ≤ 1 | 1 |
| Hearts Standard (12.0 min) | 7 | 1 (hand 4) | ≤ 1 | 1 |
| Hearts Classic (15.9 min) | ~9.6 | ~1.9 (hands 4, 8, 12, …) | ≤ 1 | 1 |
| Hearts Deluxe Standard (10.1 min) | ~5.7 | ~0.9 (hand 4, if the match goes on) | ≤ 1 | 1 |
| Hearts Deluxe Extended (22.6 min) | ~14 | ~3 (hands 4, 8, 12, …) | ≤ 1 | 2 (hands 4 and 10) |

Values with ~ are averages from the simulated hand counts. The round or hand of the single opportunity under Astra and the
Hybrid is not yet set; it is part of the decision. A match that ends before a listed boundary has no opportunity there.

- **Opus: every fourth round or hand.**
  - Hearts, President and Old Maid rounds take about 1 to 1.9 minutes, so a break every fourth one is about every 5 to 7
    minutes of play.
  - Simplest rule, and it scales with match length: Deluxe Extended keeps about three breaks in 22 minutes.
- **Astra: at most one mid-match opportunity per match.**
  - Fewest interruptions and the most predictable for players.
  - Gives up the most interstitial inventory in the longest matches: Deluxe Extended has one in about 22 minutes.
- **Hybrid: one opportunity in most long formats, and two in Hearts Deluxe Extended (hands 4 and 10).**
  - Close to Astra for player experience, with a second break only in the longest format.
  - The median Deluxe Extended match has 15 hands, so most matches reach hand 10 (estimate).

Alternatives considered and set aside:

- **Elapsed active time with natural breaks.**
  - Needs a timer, pause and hidden-page handling and saved time, which is against the consensus.
  - Round numbers calibrated to the estimated round length give almost the same spacing.
- **Results-only interstitials.**
  - Leaves the longest matches with no ad at all, and none when the player goes to the menu.
- **More rewarded placements.**
  - Out of scope under the consensus. Wait for real Double Coins acceptance.

## Estimated trade-offs

Every row is an estimate, unmeasured until production data exists.

| Effect | Opus | Astra | Hybrid |
| --- | --- | --- | --- |
| Player annoyance | Much lower (mid-match −65 to −100% by format) | Lowest | Very low |
| Match completion and playtime | Likely better in long formats | Likely best | Likely best |
| Interstitial opportunities | Highest of the three | Lowest | Between, only Deluxe Extended differs from Astra |
| Rewarded acceptance | May rise (less ad fatigue before the results; assumption) | Same | Same |
| Ad shows per gameplay | New short-format players unaffected; long-format players about 1 to 3 interstitials per match plus Play Again and rewarded | Lowest for long-format players | Close to Astra |

## Double Coins and the economy

**Strong mid-game.** A Hearts Standard win pays 180 Coins, so doubling adds 180, close to a 200-Coin card back. A Deluxe
Extended win adds 340. Rewards follow reference match length, matching the owner's feedback that the offer is most
attractive after long matches.

**Weak in two places:**

- Short matches: Crazy Eights Quick adds 30 to 45 Coins.
- Players who own the whole Collection have no use for Coins. This is long-term and not urgent during qualification.

Motivation is sufficient for now. No change proposed (the consensus excludes economy changes).

## Production analytics to examine on 21 December

Split every figure at 18 December 2026, 07:45:55.719 UTC, and leave out the owner's and QA sessions where possible.

1. **Sample size:** sessions, users and completed matches outside the owner's (see the limitations above).
2. **Ad shows per gameplay** as Playgama reports it, against 0.50.
3. **Interstitial requests against impressions:**
   - `ad_opportunity` by `result` (`requested`, `first_match`, `used`, `unavailable`) and by game and format.
   - Compare them with `advertisement_interstitial_opened` to see how much the Bridge holds back.
4. **Completion:**
   - `match_started` against `match_completed` by format.
   - `match_left` and `round_completed` drop-off, especially Old Maid Extended and Hearts Deluxe.
5. **Session length:** average and p50 against 9 minutes. Also `active_seconds` on completed matches.
6. **Double Coins funnel:**
   - `reward_offer_shown` → `reward_offer_clicked` → `reward_granted`, by format and Coin amount.
   - `first_match` offers apart.
7. **Format mix:** the share of matches in formats with mid-match opportunities, which shows how much the choice matters.
8. **Play Again and return:** matches started after a completed match in the same session, and users returning the next
   day.

If ad shows per gameplay is clearly below 0.50, first check whether one-match sessions cause it. Do not answer with more
mid-match interstitials.

## Minimal implementation scope for the alternatives

- `src/profile/ad-breaks.ts`:
  - Remove Crazy Eights Extended from `ROUND_BREAKS`.
  - Set the chosen boundaries for the other formats. For Opus, a "multiple of four" entry in `roundBreak`; for Astra or
    the Hybrid, explicit round lists.
- `src/ui/ad-flow.test.ts`: the expected breaks per format and player count.
- Version 0.9.3, CHANGELOG, a decision entry and the task record.
- No i18n, UI, save format, economy, SDK or dependency change. `adBreaksUsed` works unchanged.
