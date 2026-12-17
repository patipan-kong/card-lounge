# Supplement: Coin-to-XP exchange and rewarded-ad sufficiency

**Superseded where it differs by the owner's final decisions: [Hybrid decisions](pre-sandbox-hybrid-decisions.md) (A-69).** Kept as the
reasoning behind them.

**Status: proposal, not approved. Nothing here is implemented.** Written 17 December 2026 for owner review, as an addition
to [the Pre-Sandbox expansion specification](pre-sandbox-expansion-spec.md). Section 13 lists what it changes there.

Origin of the numbers:

- **[M] measured:** average Coins and XP per match and places, from 400 simulated all-AI matches per format; existing code.
- **[S] modelled:** those averages run through the owner's pending Hybrid economy and the duration model. No new gameplay
  simulation was run.
- **[A] assumption** or judgement. All play times assume AI-level results and the stated daily play time.
- **[R] Playgama text**, read live on 17 December 2026.

**Hybrid baseline used:** catalog 8,420 Coins; 50 Coins daily, automatic; first plays 150; first wins 450; milestones
200 / 400 / 800; level items at 10 / 15 / 20 / 30; match rewards and XP curve unchanged.

---

## 1. Verdicts

| Question | Verdict |
| --- | --- |
| Coin-to-XP exchange | **DEFER to V0.9.x.** Sound idea for a problem that starts after about 50 matches. If built: 3 Coins = 1 XP, two packs, from Level 10 |
| Rewarded ads | **Keep Match Double Coins as the only placement for the first Sandbox.** The daily double becomes the first candidate afterwards |

**The three findings behind this**

1. **The owner is right that Coins run out of uses.** A player who watches every ad can afford the whole catalog at match 50,
   while Level 30 comes at match 150 [S]. For those 100 matches Coins, and so the ad offer, have no purpose.
2. **The exchange does not extend the game; it shortens it.** The same player completes everything at match 114 instead of
   150. After Level 30 neither Coins nor XP buys anything, so it is not an endless Coin sink either.
3. **Very few first-Sandbox players will get that far.** Match 50 is about day 13 at 15 minutes a day. The exchange cannot
   help Start Play Conversion or a first session.

A cheaper first step exists: **set the top level item at 25 instead of 30.** A no-ads explorer then reaches it at match 103
with no new feature. At 3:1, spending every Coin on XP would bring Level 30 only to match 111.

---

## 2. Game design rationale

| Topic | With an exchange | Coins and XP kept separate |
| --- | --- | --- |
| First session | One more decision before the player knows the game | Clear: play for levels, spend Coins on looks |
| Session length | Small pull to finish "one more pack" [A] | Pull of the next level itself |
| Long-term progress | Faster to the end | Longer, but Coins are idle late |
| Spending choice | Real: a cosmetic now or a level item sooner | Only which cosmetic first |
| Ad motive | Stays alive after the catalog is complete | Ends when the catalog is complete |
| Meaning of a level | Mixed: played and bought | Pure: shows experience |
| Complexity | One more price, panel and rule in 12 languages | None |

**Should levels show play experience only?** In this game, mostly yes. Levels have no other function, and nobody else sees
them, so the achievement is personal. Buying part of a level is acceptable when play remains the main source.
That is the test used for the rate below.

**Would players watch ads instead of playing?** No. The only rewarded ad follows a completed match, so every ad needs a match.
The actual effect is different: fewer matches are needed per level item, so a goal-driven player may stop sooner.

**Do missions and daily gifts make XP too easy?** At 1:1 yes. One daily gift would equal a whole Crazy Eights Quick match
(51 XP). At 3:1 it is worth 17 XP.

---

## 3. Exchange rates compared

Player spends **every** Coin on XP: the most extreme case. Matches needed to reach a level [S].

| Rate (Coins : XP) | Explorer, no ads: L15 / L20 / L30 | Every ad: L15 / L20 / L30 | XP from actual play at L30, every ad | One ad, as share of that match's XP |
| --- | --- | --- | --- | --- |
| No exchange | 36 / 66 / 150 | 36 / 66 / 150 | 100% | 0% |
| 1 : 1 | 17 / 29 / 69 | 12 / 22 / 50 | 33% | 50–77% |
| 2 : 1 | 22 / 42 / 96 | 18 / 34 / 78 | 52% | 25–38% |
| **3 : 1** | **25 / 48 / 111** | **22 / 41 / 93** | **62%** | **17–26%** |
| 4 : 1 | 28 / 50 / 119 | 24 / 45 / 103 | 69% | 13–19% |
| 5 : 1 | 30 / 53 / 124 | 27 / 48 / 111 | 74% | 10–15% |

- **1:1 breaks the level goals.** Two thirds of the XP would be bought.
- **2:1 is borderline.** For a heavy ad viewer, half of Level 30 is bought.
- **3:1 is the recommendation.** Play stays clearly the main source, yet a pack is still noticeable.
- **4:1 and 5:1 are safe but weak.** A 100 XP pack would cost 400–500 Coins, as much as a new character or Place.
- Starting too expensive is the safer error: lowering a price later pleases players, raising it does not.

| Mechanism | Assessment |
| --- | --- |
| Fixed rate with fixed packs | **Recommended.** Easy to read and translate |
| Free amount or slider | Poor on small phones, and adds error cases |
| Daily or weekly limit | Not needed: income already limits it. Adds a clock and one more rule |
| Rising cost | Not justified. The level curve already makes each pack worth less |
| **More Coin cosmetics instead** | **Better long-term sink:** it adds goals rather than shortening them. Needs art |

---

## 4. Combined progression

### 4.1 Coins, natural XP and exchanged XP at 3:1 [S]

"XP bought" is for spending 25 / 50 / 100% of all Coins earned so far. The Coins left for cosmetics are the remaining 75 / 50 / 0%.
For other rates multiply the XP bought: 1:1 ×3, 2:1 ×1.5, 4:1 ×0.75, 5:1 ×0.6.

| Profile | After matches | Coins earned | Natural XP (level) | XP bought 25 / 50 / 100% | Level at 100% |
| --- | --- | --- | --- | --- | --- |
| **Crazy Eights Quick only**, no ads, 15 min/day | 5 | 295 | 257 (4) | 25 / 49 / 98 | 5 |
| | 10 | 736 | 513 (6) | 61 / 123 / 245 | 7 |
| | 20 | 1,551 | 1,027 (8) | 129 / 259 / 517 | 10 |
| | 50 | 3,641 | 2,566 (13) | 303 / 607 / 1,214 | 16 |
| | 100 | 5,757 | 5,132 (19) | 480 / 960 / 1,919 | 22 |
| **Six-game explorer**, no ads, 15 min/day | 5 | 539 | 367 (5) | 45 / 90 / 180 | 6 |
| | 10 | 1,255 | 799 (7) | 105 / 209 / 418 | 9 |
| | 20 | 2,501 | 1,683 (11) | 208 / 417 / 834 | 13 |
| | 50 | 5,738 | 4,319 (17) | 478 / 956 / 1,913 | 20 |
| | 100 | 9,560 | 8,706 (24) | 797 / 1,593 / 3,187 | 28 |
| **Casual explorer**, 10% of ads, 10 min/day | 5 | 616 | 367 (5) | 51 / 103 / 205 | 6 |
| | 10 | 1,362 | 799 (7) | 114 / 227 / 454 | 9 |
| | 20 | 2,721 | 1,683 (11) | 227 / 454 / 907 | 13 |
| | 50 | 6,250 | 4,319 (17) | 521 / 1,042 / 2,083 | 21 |
| | 100 | 10,641 | 8,706 (24) | 887 / 1,774 / 3,547 | 29 |
| **Regular ads**, explorer, 50% of ads | 5 | 671 | 367 (5) | 56 / 112 / 224 | 6 |
| | 10 | 1,542 | 799 (7) | 129 / 257 / 514 | 9 |
| | 20 | 3,105 | 1,683 (11) | 259 / 518 / 1,035 | 13 |
| | 50 | 7,299 | 4,319 (17) | 608 / 1,216 / 2,433 | 21 |
| | 100 | 12,716 | 8,706 (24) | 1,060 / 2,119 / 4,239 | 29 |
| **Every ad**, explorer | 5 | 802 | 367 (5) | 67 / 134 / 267 | 7 |
| | 10 | 1,829 | 799 (7) | 152 / 305 / 610 | 10 |
| | 20 | 3,710 | 1,683 (11) | 309 / 618 / 1,237 | 14 |
| | 50 | 8,860 | 4,319 (17) | 738 / 1,477 / 2,953 | 22 |
| | 100 | 15,873 | 8,706 (24) | 1,323 / 2,645 / 5,291 | 31 |
| **Daily returner**, one Crazy Eights Quick match a day, no ads | 5 | 495 | 257 (4) | 41 / 83 / 165 | 5 |
| | 10 | 1,136 | 513 (6) | 95 / 189 / 379 | 8 |
| | 20 | 2,401 | 1,027 (8) | 200 / 400 / 800 | 11 |
| | 50 | 5,791 | 2,566 (13) | 483 / 965 / 1,930 | 17 |
| | 100 | 10,107 | 5,132 (19) | 842 / 1,685 / 3,369 | 24 |

The table assumes exchange from the first match. With the recommended start at Level 10, saved Coins can be spent from
that point, so the later rows are unchanged.

### 4.2 Time to each goal [S], 3:1

These figures also assume exchange from the first match; starting at Level 10 removes the gain shown for L10.
Matches needed when 0 / 25 / 50 / 100% of Coins go to XP. Level 30 is also the moment the level collection is complete.

| Profile | L10 | L15 | L20 | L30 | Whole Coin catalog at 0 / 25 / 50% |
| --- | --- | --- | --- | --- | --- |
| Crazy Eights only | 27 / 24 / 22 / 20 | 62 / 56 / 50 / 45 | 112 / 102 / 94 / 80 | 255 / 236 / 220 / 192 | 163 / 229 / 361 |
| Explorer, no ads | 17 / 15 / 13 / 12 | 36 / 34 / 30 / 25 | 66 / 60 / 54 / 48 | 150 / 138 / 127 / 111 | 85 / 121 / 196 |
| Casual, 10% ads | 17 / 15 / 13 / 11 | 36 / 33 / 30 / 24 | 66 / 60 / 54 / 47 | 150 / 137 / 126 / 107 | 75 / 107 / 172 |
| Regular ads, 50% | 17 / 15 / 12 / 11 | 36 / 33 / 29 / 24 | 66 / 59 / 52 / 44 | 150 / 134 / 121 / 101 | 60 / 87 / 138 |
| Every ad | 17 / 14 / 12 / 10 | 36 / 32 / 28 / 22 | 66 / 57 / 50 / 41 | 150 / 131 / 115 / 93 | 50 / 66 / 107 |
| Daily returner | 27 / 23 / 20 / 16 | 62 / 52 / 47 / 37 | 112 / 96 / 84 / 66 | 255 / 221 / 195 / 157 | 81 / 113 / 178 |

In time, the explorer's natural Level 10 / 15 / 20 / 30 take 1.4 / 3.1 / 5.6 / 12.7 hours, and the Coin catalog 7.2 hours.
Crazy Eights only takes 0.9 / 2.1 / 3.7 / 8.5 hours, and 5.4 for the catalog.

### 4.3 Completing everything: 8,420 Coins **and** Level 30 [S]

Player buys every cosmetic first, then turns the surplus into XP.

| Profile | No exchange | 1:1 | 2:1 | 3:1 | 4:1 | 5:1 |
| --- | --- | --- | --- | --- | --- | --- |
| Crazy Eights only | 255 | 213 | 228 | 235 | 239 | 242 |
| Explorer, no ads | 150 | 120 | 130 | 135 | 138 | 140 |
| Regular ads, 50% | 150 | 101 | 115 | 124 | 129 | 132 |
| Every ad | 150 | 87 | 104 | 114 | 120 | 125 |
| Daily returner | 255 | 146 | 175 | 192 | 203 | 211 |

### 4.4 What the model says

- For every profile **levels, not Coins, are the last goal**. The daily returner shows the widest gap: catalog at day 81,
  Level 30 at day 255.
- At 3:1 a level item remains more valuable than any Coin item. Level 15 to 20 alone needs 2,550 XP, or 7,650 Coins,
  against 2,000 for the dearest Place.
- Spending on XP early is a poor deal: 100% spending brings Level 10 forward by about five matches and costs the player
  the first characters and Places. New players could regret it.

---

## 5. Recommended rate and packs, if approved later

| Pack | XP | Coins |
| --- | --- | --- |
| Small | 100 | 300 |
| Large | 500 | 1,500 |

Two packs, the same rate, no bonus for the large one. 250 and 1,000 XP packs add choice without adding a decision.

The panel appears **from Level 10**, so the first level Character is always earned by play and beginners see one economy.
It disappears once the player owns every level item, because more XP would then buy nothing.

## 6. Limits

No daily, weekly or rising limit. Coins come only from finished matches, one-time missions and 50 a day. At 3:1, even
spending everything leaves 62% of the XP to play. If Sandbox data disagrees, change the price, not the rules.

---

## 7. UI

One row at the top of the Collection. No new tab, no Lobby button and nothing on the results screen.

```text
Collection
┌ Level 14  ▓▓▓▓▓░░  330 XP to Level 15 ──────────┐
│ Next: Magic Library at Level 15     [ Get XP ]  │
└─────────────────────────────────────────────────┘
Get XP                              Your Coins 1,640
 ( 100 XP · 300 ● )   ( 500 XP · 1,500 ● )
 Level 14 → Level 15     Coins 1,640 → 140
 Unlocks: Magic Library
 [ Cancel ]                    [ Use 1,500 Coins ]
```

- Choosing a pack shows the resulting level, remaining Coins and new items **before** the confirm button, which states the cost.
- Too few Coins: the pack is inactive and shows how many are missing. No ad offer here.
- Several levels in one purchase give **one** celebration that lists every unlocked item.
- The bar fills in under a second, can be skipped by a tap and respects reduced motion.
- About six short texts. Use "Get XP" and "Use Coins", not "exchange" or "rate", which translate poorly and sound financial.

---

## 8. Save and reward integrity

- **No new save field and no new save version are needed.** Only existing Coins and XP change.
- One function takes Coins, adds XP and recalculates the level in **one** change and one write.
- Unlike an item, the same pack may be bought twice on purpose. The request therefore carries the Coin balance and XP shown
  on screen. If either has changed, it is refused. That stops double taps; the button also locks while saving.
- Level items are derived from the level, so every crossed unlock is covered automatically. The unlock code must first
  support Places and Characters (already planned for V0.8.0).
- It never touches a match, `earned`, Records, streaks or missions, so Double Coins cannot include it.
- A saved match may be in progress when XP is bought. Its results screen must show only levels gained by that match.
- There is no way back from XP to Coins.

**Warning about "Save Schema V2".** The current loader resets any save whose version is not exactly 1. Raising the number
without a tested conversion would **erase every V0.7.0 player's progress**. All planned additions fit version 1 as optional
fields, so I recommend staying at 1. If V2 is chosen, conversion from V1 is a release blocker, and going back to an older
build would no longer accept the save.

**Freeze exceptions if built:** A-65 only, for the new use of Coins. Match rewards and the XP curve stay. A-67 is not touched.

---

## 9. Expected benefits

| Effect | Expectation | Certainty |
| --- | --- | --- |
| Double Coins stays attractive after the catalog is complete | The strongest benefit; only for players past about match 50–85 | Modelled timing, unproven behaviour |
| More choice in mid-game | Moderate | Assumption |
| First session, Start Play Conversion | None | Follows from the timing |
| Session length and matches | Unclear: more motive per match, fewer matches needed | Needs data |
| Qualification results | No claim. The thresholds are visible only in the console | Unknown |

It adds no ad placement, purchase, delay, gameplay advantage or interstitial change. I found no Playgama rule against it.

## 10. Risks

| Risk | Response |
| --- | --- |
| Content is finished sooner | Defer; add Coin cosmetics; keep 3:1 |
| Bought levels feel empty | Play stays the main source; Level 10 is always earned |
| A new player spends on XP and regrets it | Hidden before Level 10; preview before confirming |
| More text and cases in 12 languages | Six short texts, two packs |
| Harder to read Sandbox results | Do not add it together with missions and daily gifts |

## 11. Version

**V0.9.x, after Sandbox data.** It depends on the level items of V0.8.0 and should not blur the first reading of the
missions. Adding it later costs little: six texts per language.

Build it when **either** holds in the Sandbox:

- at least 10% of players who return on three or more days own every Coin item or hold 2,000 unused Coins [A]; or
- players who completed the Coin catalog clearly click Double Coins less than before [A].

If the owner prefers it before the Sandbox, use V0.8.1, so its texts are translated once in V0.8.2.

## 12. Effort

About 15 minutes of my implementation time with tests, and about 10 for review corrections. This is scaled from earlier
versions and excludes independent review and the owner's playtest. It does not threaten 18 December; focus is the reason
to wait, not cost.

---

# Rewarded ads: is one placement enough?

## A. Terms

| Term | Meaning | Where it is seen |
| --- | --- | --- |
| Opportunity | A match is completed | `match_completed` |
| Offer | The Double Coins button is shown | `reward_offer_shown` |
| Acceptance | The button is pressed | `reward_offer_clicked` |
| Availability | An ad could actually open | `ad_unavailable` shows the failures |
| Completed view | The ad was watched and paid | `reward_granted` |
| Revenue | Fill rate, price per view, country | **Console only.** The game cannot see it |

## B. How often each format offers one

Four players, Normal speed [M for Coins, duration model for time]. "Finished" is whole matches inside 15 minutes.

| Format | Minutes | Offers finished in 15 min | Coins per offer | Offered Coins per 15 min |
| --- | --- | --- | --- | --- |
| Crazy Eights Quick / Standard / Extended | 2.0 / 3.3 / 5.3 | 7 / 4 / 2 | 36 / 61 / 109 | 272 / 275 / 308 |
| Sum Ten Standard / Extended | 2.3 / 6.0 | 6 / 2 | 25 / 62 | 165 / 156 |
| President Quick / Standard / Extended | 3.9 / 6.5 / 13.0 | 3 / 2 / 1 | 47 / 79 / 138 | 182 / 183 / 160 |
| Old Maid Standard / Extended | 6.3 / 10.1 | 2 / 1 | 83 / 124 | 198 / 183 |
| Hearts Quick / Standard / Classic | 6.0 / 12.0 / 15.9 | 2 / 1 / 0 | 71 / 143 / 191 | 177 / 179 / 180 |
| Hearts Deluxe Standard / Extended | 10.1 / 22.6 | 1 / 0 | 120 / 267 | 178 / 177 |

Old Maid with six players: 9.6 and 15.4 minutes, one and no finished match, 119 and 188 Coins. Fast speed gives
about 35–45% more offers for most formats.

- **Players of long formats are treated fairly.** Offers are rarer but larger: about 160–200 Coins per 15 minutes
  everywhere. Crazy Eights is the exception, at about 270–310.
- **The views are not equal.** A 20-minute Hearts Deluxe Extended player sees none. Round-boundary interstitials already
  cover those formats.
- **New players land in the best case.** Play Now starts Crazy Eights Quick, so the first offer comes after about two minutes.

## C. Answers to the nine questions

1. **Is Double Coins enough for the first Sandbox?** Yes as a test, not as a final design. The guide hopes for
   3–5 rewarded views per average session and 30–40% of players clicking [R, a guide, not a requirement]. In 15 minutes,
   only Crazy Eights Quick and Standard and Sum Ten Standard finish enough matches for three views at all.
   In Crazy Eights Quick, 3–5 views mean accepting 43–71% of offers.
2. **Do more Coin uses make it attractive?** Yes, and the catalog does most of that work: it raises what Coins can buy from
   1,620 to 8,420. The exchange matters only once that is spent.
3. **Frequency by game?** From seven offers to none in 15 minutes (table above).
4. **Do long formats get too few?** Few views, but fair Coins. The open risk is a player who leaves mid-match and never sees an offer.
5. **Would more placements help?** One more daily offer adds at most one view per day; it cannot close the gap in answer 1.
   More matches per session would help more, and that serves the player as well.
6. **Candidates:** section D.
7. **Cannibalization?** Likely for anything that gives Coins or XP without a match, and near certain for a second button on
   the results. Low for the daily double.
8. **Before or after Sandbox?** Before: Double Coins only, with the new catalog, missions and free daily gift. After: at most
   one new placement at a time.
9. **Which metrics?** Section E.

## D. Candidate placements

| Candidate | Extra offers | Takes from Double Coins | Cost and risk | Advice |
| --- | --- | --- | --- | --- |
| **Daily gift double** (+50) | 1 per day | Low | Small; recommended by Playgama's guide | **First candidate after Sandbox** |
| Top-up when slightly short of a price (max 50 Coins, once a day) | Up to 1 per day | Medium | Needs a cap; ad no longer tied to play | Second candidate |
| Cosmetic trial for one match | Occasional | Low | Expiry state, saved-match cases; may reduce purchases | Later, if purchases are weak |
| Choice of double Coins **or** XP on results | None | Total: same ad | Adds a decision after every match | No |
| Separate XP ad | 1 per match | High | Weakens the meaning of levels | No |
| Free bonus Coins at any time | Many | High | Rewards watching instead of playing; inflation | No |
| Offer between rounds of long formats | 1–4 per match | Medium | Interrupts play; conflicts with interstitial boundaries | No |

My earlier specification placed the daily double in V0.8.1. **I now recommend leaving it out of the first Sandbox.** The Hybrid
gift is automatic, so there is no claim moment to attach it to, it adds at most one view a day, and one placement gives a
clean baseline.

## E. Sandbox measurement and decisions

Judge after about **350 offers**: enough to know an acceptance rate near 35% to within about 5 points. The other limits are my
suggestions [A], except the two marked [R].

| Reading | Meaning | Action |
| --- | --- | --- |
| Under 90% of accepted offers open an ad | Availability problem | Check integration and platform. More placements will not help |
| Under 30% of players ever click [R benchmark] | Weak or unnoticed offer | Improve wording, position or what Coins buy |
| 30% or more click, but under 3 views per session [R benchmark] | Too few opportunities | Add the daily double, then measure again |
| Clicks fall with the number of owned items | Coins have lost their use | More cosmetics, or the Coin-to-XP exchange |
| Many matches are left unfinished in long formats | Missed offers **and** a play problem | Look at match length before ads |
| After a change, views rise but matches per session or next-day return fall | Ads replace play | Remove the change |

Always compare by game and format, since the mix alone can move the average. All needed events exist; revenue comes from
the console. Qualification targets must be read there too, not guessed.

**Minimum sufficient design:** existing interstitials, Match Double Coins, a richer catalog, free missions and a free daily gift.

---

## 13. Changes to the previous specification

| Section | Change |
| --- | --- |
| 1, 4.1, 5.2, 9, 10.2, 11, 12 | Remove `daily_double` from V0.8.1; it becomes the first V0.9.x candidate. The daily gift is free and, under the Hybrid, automatic |
| 10.3 | The A-67 monetization freeze then needs **no** exception |
| 3 | Use Hybrid milestones 200 / 400 / 800 (missions total 2,000). Whole catalog for the no-ads explorer moves from about match 81 to 85 |
| 2 | I still prefer 25 over 30 as the top level; the owner decides |
| 9 | Add the save version warning from section 8 |
| 11 | Add the exchange and the rewarded-ad review to V0.9.x |

If the gift is automatic, it should arrive when the Lobby opens as a short "+50" at the Coin counter, saved in the same
write as its day, never as a popup.

## 14. Owner decisions

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Coin-to-XP exchange | Defer to V0.9.x, with the trigger in section 11 |
| 2 | If built | 3 Coins = 1 XP; packs 100 and 500; from Level 10; no limit |
| 3 | Rewarded placements for the first Sandbox | Match Double Coins only |
| 4 | Top level item | Level 25 rather than 30 |
| 5 | Save format | Stay at version 1 |
