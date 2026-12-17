# Pre-Sandbox Engagement Expansion: specification for owner review

**Superseded where it differs by the owner's final decisions: [Hybrid decisions](pre-sandbox-hybrid-decisions.md) (A-69).** Kept as the
reasoning behind them.

**Status: proposal, not approved. Nothing here is implemented.** Written 17 December 2026 against `main` `2f1fd00`
(V0.7.0). [Supplement](pre-sandbox-economy-supplement.md): revises the daily ad, and evaluates a Coin-to-XP exchange. Covers V0.8.0 to V0.9.0 of the roadmap (A-68), plus the owner's "Living Lobby & Game Feel" requirement.

Numbers carry their origin:

- **[M] measured** from this code or build: 400 simulated all-AI matches per game and format, file sizes, screen measurements.
- **[S] simulated** economy, 600 runs per profile. It assumes AI-level play, default formats, 15 minutes of play per day
  and every mission and daily gift claimed. It is a model, not player data.
- **[A] assumption** or design judgement.
- **[R] Playgama rule**, read live on 17 December 2026 at wiki.playgama.com.

Contents: 1 Executive recommendation · 2 Catalog · 3 Economy · 4 Missions and Daily Login · 5 Collection, Mission and Lobby
UI, with Living Lobby · 6 Old Maid · 7 Localization · 8 Art and audio production · 9 Saves and reward integrity · 10 Analytics
and monetization · 11 Implementation plan · 12 Acceptance · 13 Effort · 14 Risks and decisions · 15 Scope cuts

---

## 1. Executive recommendation

**Go, with the scope the owner proposed and six changes.** All of it fits the existing React, CSS and save code: no new
dependency, server or engine, and no rule or AI change.

| # | Recommended change to the brief | Why |
| --- | --- | --- |
| 1 | Choose the language from the Playgama platform only, never from the browser | [R] 3.4.2 forbids browser, system or location. The current code still falls back to the browser and must change too |
| 2 | Replace **all** current sound effects with audio files in V0.9.0 | [R] 3.3.2 does not accept sound synthesized in code. This answers O-15: replacement is required, not optional |
| 3 | Lower the top level gates from 35 to 25 | [S] Level 35 takes an all-games player about 17 hours (204 matches). Level 25 takes about 8.7 |
| 4 | Daily gift: 50 Coins, plus an optional ad for 50 more | Covers both of the owner's values (50 and 100). Playgama's monetization guide recommends doubling a daily login reward |
| 5 | Ship the catalog in two waves, the first with 4 Places and 4 Characters | Art is the bottleneck, and [R] 4.3.1 says games made entirely from AI assets may be rejected. Fewer, better-finished pieces are safer |
| 6 | No Coin missions at 100 or 200 matches | [S] An all-games player can already afford the whole catalog at about match 81. Use an exclusive cosmetic there later |

**Best order for conversion:** Living Lobby and Old Maid Discard All come first because they need no new art.

**18 December:** the code is not the constraint. I estimate about three hours of my implementation time in total (section 13).
Art, audio files, native-speaker review, playtests and the first hosted run decide the date. Section 15 gives the cut order.

---

## 2. Final catalog: Places and Characters

### 2.1 Places

A Place is the room behind every screen: Lobby, game setup and table. It also sets the table's wooden rim colour.
**Each game keeps its own cloth colour**, which is part of the approved game identity.

| Place | Source | Wave | Identity | Watch out |
| --- | --- | --- | --- | --- |
| Cozy Café | Default | Now | Existing art | None |
| Sakura Garden | 400 Coins | 1 | Tea terrace under blossom, pink and fresh green, daylight | [R] 4.1.3: no shrine, torii or temple |
| Beach Club | 800 Coins | 1 | Open wooden deck, turquoise sea, shade sails | No swimwear, no alcohol |
| Starlight Rooftop | 2,000 Coins | 1 | City roof at night, string lights, deep blue | Dark scene: needs the text scrim |
| Magic Library | **Level 15** (brief: 20) | 1 | Tall shelves, floating candles, warm purple | No occult or religious symbols |
| Mountain Lodge | 1,200 Coins | 2 | Fireplace, snow outside the window | Keep distinct from the café's wood |
| Aurora Lounge | **Level 25** (brief: 35) | 2 | Glass dome under northern lights | Dark scene: needs the text scrim |

Wave 1 covers a cheap, a middle and an expensive goal plus one level goal, and four clearly different palettes.

Seven Places are enough for the RC. More would dilute the Coins goal and add art risk without data.

### 2.2 Characters

The existing six stay at 200 Coins; I found no reason to change them. Two prices and two level gates are added.

| Character | Source | Wave | Silhouette and colour (no clash with the existing six or the cat) |
| --- | --- | --- | --- |
| Liam → suggest **Kai** | 400 Coins | 1 | Boy, silver-white short hair, teal jacket |
| Lily → suggest **Ruby** | 400 Coins | 1 | Girl, straight black bob, red beret |
| Chloe | 800 Coins | 1 | Girl, long blonde side braid, sky-blue overalls |
| Ethan | **Level 10** (brief: 15) | 1 | Boy, dark skin, curly hair, mustard sweater, camera strap |
| Lucas → suggest **Hugo** | 800 Coins | 2 | Boy, sandy hair tied back, chef's apron |
| Luna | **Level 20** (brief: 25) | 2 | Girl, navy hair with star clips, long coat |

**Names:** Leo, Liam, Lily, Lucas and Luna would be five short L-names at one table, hard to tell apart in small type and
in other scripts. Luna stays because it suits her look. The owner's original names work technically too.

**Behaviour**

- The avatar list and the opponent pool are the same list, as today. Characters a player does not own **do appear as
  opponents**, which advertises them.
- The player's avatar never sits opposite itself; the existing seat code already ensures it.
- A saved match keeps the opponents it started with.
- No new AI personality: a character is a picture and a name.

**Unlock ladder after the change:** Level 2 Cat Paw back, 5 Starlight back, 10 Ethan, 15 Magic Library, 20 Luna,
25 Aurora Lounge. Today nothing unlocks after Level 5 [M].

### 2.3 Technique

- One data table: `id → source, landscape image, portrait image, thumbnail, rim colours, scrim`. Adding a Place later is
  one row and three files. No theme engine.
- The table sets CSS variables on the app root. The chosen id is saved in a new field, `equipped.place`.
- Only the equipped Place loads. The Collection shows thumbnails of about 10 KB and loads the full image for a preview.
- Every place-dependent colour sits behind one scrim value, so text keeps contrast on dark scenes.
- Level unlocks currently support card backs only. That code must be widened to Places and Characters.
- `preloadPortraits()` now loads every mood of every character at startup. With twelve it should load only those at the table.

**Size:** about 345 KB per Place [M, from the two café images] and 75–115 KB per Character. Wave 1 adds about 1.8 MB to
the archive (today 2.0 MB), but nothing to the first load of a player who stays in the café.

---

## 3. Combined economy analysis

**Recommendation: no change to base match rewards, the XP curve or the existing prices.** Missions and daily gifts fill
the early game; the new catalog absorbs them.

### 3.1 What a match pays today [M]

Average over four-player matches, seat 0, AI-level play, before any ad.

| Game and format | Coins | XP | Model minutes (Normal) | Coins per minute |
| --- | --- | --- | --- | --- |
| Crazy Eights Quick | 36 | 51 | 2.0 | 18 |
| Sum Ten Standard | 25 | 50 | 2.3 | 11 |
| Old Maid Standard | 83 | 108 | 6.3 | 13 |
| President Quick | 47 | 62 | 3.9 | 12 |
| Hearts Quick | 71 | 95 | 6.0 | 12 |
| Hearts Deluxe Standard | 120 | 160 | 10.1 | 12 |

Minutes are the duration model, not timed play.

### 3.2 What a player has earned [S]

| Total Coins earned after | V0.7.0 today | Proposed, no ads | Proposed, 35% of offers watched | Proposed, every offer watched |
| --- | --- | --- | --- | --- |
| 1 match | 40 | 115 | 155 | 185 |
| 5 matches | 265 | 525 | 650 | 840 |
| 10 matches | 575 | 1,260 | 1,520 | 1,970 |
| 20 matches | 1,210 | 2,615 | 3,130 | 4,080 |
| 50 matches | 3,130 | 6,065 | 7,390 | 9,820 |
| First day | 265 | 525 | 650 | 840 |
| Seven days | 1,800 | 3,360 | 4,130 | 5,510 |

These rows are the **six-game explorer**, who rotates through all games. At this pace a day is about four matches.
A Crazy Eights Quick specialist plays about eight matches a day and earns 420 on the first day and 4,170 in seven.
For the explorer, a flat 100 Coins a day without an ad would give 3,735 after seven days.

### 3.3 Time to reach goals [S], no ads unless stated

| Total Coins or level | Explorer | Explorer, every ad | Crazy Eights Quick only | Sum Ten only | Old Maid only | Hearts Deluxe only |
| --- | --- | --- | --- | --- | --- | --- |
| 200: a first character | match 2 | 2 | 3 | 3 | 2 | 1 |
| 400: first Place or new character | 4 | 3 | 8 | 9 | 3 | 3 |
| 800 | 7 | 5 | 12 | 15 | 7 | 5 |
| 2,000: Starlight Rooftop | 18 (day 5) | 11 | 29 | 37 | 17 | 12 |
| 6,420: existing items and Wave 1 | 54 (4.6 h, day 14) | 35 | 109 (3.6 h) | – | – | – |
| 8,420: everything sold for Coins | 81 (6.8 h, day 20) | 48 | 155 (5.2 h) | 204 (7.8 h) | 67 (7.0 h) | 50 (8.4 h) |
| Level 10 | 17 (1.4 h) | same | 27 (0.9 h) | – | – | – |
| Level 15 | 36 (3.1 h, day 9) | same | 62 (2.1 h) | – | – | – |
| Level 20 | 66 (5.6 h, day 17) | same | 111 (3.7 h) | – | – | – |
| Level 25 | 103 (8.7 h, day 26) | same | 175 (5.8 h) | – | – | – |
| Level 35 | 204 (17.3 h, day 51) | same | 347 (11.6 h) | – | – | 112 (18.9 h) |

"–" means not calculated. Each row is total Coins *earned*, so buying something on the way delays the next goal.
Without any missions or gifts, the 8,420 goal would take an explorer 132 matches (11.2 h).

### 3.4 Findings

- **First purchase.** The cheapest card back (60) is affordable after one match. A 200-Coin character moves from match 5
  to match 2.
- **Inflation is front-loaded and bounded.** Missions pay 2,300 Coins once: 150 for first matches, 450 for first wins and
  1,700 for milestones. After that only the daily gift adds to the V0.7.0 income.
- **Short-format farming.** Crazy Eights Quick pays the most per minute [M] and already did in V0.7.0. The milestones add
  to that per hour, but only once. I would not rebalance before real data.
- **Weaker players.** Halving first and second places lowers seven-day Coins from 3,360 to 3,080, so the progression does
  not depend on winning.
- **Choices.** Around day five a player can take the Rooftop, or two or three cheaper items. That is the choice wanted.
- **End of content.** A steady player finishes the Coin catalog in about three weeks. That is acceptable for a Sandbox,
  and Wave 2 or later Places extend it.

---

## 4. Mission and Daily Login rules

### 4.1 Daily gift

| Topic | Rule |
| --- | --- |
| Amount | 50 Coins by pressing **Claim**. Then an optional ad adds 50 more |
| Claim | By hand. Never a popup at startup and never in front of Play Now |
| Day | UTC calendar day from Playgama's server time, or the device's UTC time if that is unavailable |
| Repeat protection | The last claimed day is saved in the same write as the Coins. A claim needs a **later** day |
| Clock moved forward | With server time it has no effect. Offline it can yield an early gift, then locks until the real day catches up. Accepted: Coins have no money value |
| Missed days | Nothing is lost and nothing accumulates. No streak, calendar or penalty |
| The ad's extra 50 | Once per claimed day. Paid only when the ad reports the reward. Expires with the day |

I recommend no streak for the RC: it adds state and pressure, and the Sandbox can first show whether players return.

**Not the Bridge's own daily-rewards module.** It exists, but it keeps its record in a separate storage key and marks the
claim before the game pays. A crash in between would lose the reward. Our own small field is simpler and safe.

### 4.2 Missions: 15, all lifetime

| Group | Missions | Reward each | Total |
| --- | --- | --- | --- |
| First completed match | One per game | 25 | 150 |
| First win | Crazy Eights, Sum Ten | 50 | 100 |
| First win | Old Maid, President | 75 | 150 |
| First win | Hearts, Hearts Deluxe | 100 | 200 |
| Matches completed, all games | 10 / 20 / 50 | 200 / 500 / 1,000 | 1,700 |

- **Source of truth: the existing Records.** Progress is calculated, never counted twice. Only the ids of claimed
  missions are saved.
- **Existing players** keep their history. Whatever their Records already prove is immediately claimable.
- **Win** means first place as Records counts it, so a shared first place counts.
- Only completed matches count, because only those reach Records.
- **Claim** by hand per mission, plus **Claim all** when two or more are ready. The gesture gives the reward its moment.
- Mission Coins never enter a match's earnings, so **Double Coins cannot double them**.
- A fixed list in one file. No quest framework, expiry or daily missions for the RC.

Daily missions (for example "play two different games today") are the natural next step if the Sandbox shows weak returns.

---

## 5. Collection, Mission and Lobby UI/UX

### 5.1 Lobby

The approved layout stays. One control is added.

```text
[ cat  Level 7  ▓▓▓░  1,260 ]                 (🌐) (🏆•) (⚙)
                     friends / logo
                  [   ▶ PLAY NOW   ]
      [ Crazy Eights ] [ Sum Ten ] [ Old Maid ] ...
```

- **Globe** opens the language selector. At 360 px wide there is room for exactly one more round button [M: a 74 px gap,
  a button needs 50]. At 320 px the gap is 34 px, so the profile plate must tighten there.
- **Trophy** opens one dialog with two tabs, **Missions** (first) and **Records**. This is why missions need no extra button.
- A dot on the trophy means something can be claimed. Nothing else asks for attention.

### 5.2 Missions dialog

```text
Missions | Records
┌ Daily gift ───────────────── 50 ● [ Claim ] ┐
└ after claiming: [ ▶ +50 ]   "Next gift in 5 h" ┘
Ready (2)                                [ Claim all ]
  First win: Old Maid            75 ●    [ Claim ]
In progress
  Complete 20 matches   ▓▓▓▓░░ 13 / 20   500 ●
Done ✓ (6)  collapsed
```

After a match, the results screen may show one quiet line, "Mission ready: First win, 75 Coins", separate from match Coins.
It has no button, and Next Match stays the main action.

### 5.3 Collection

- Three tabs: **Places**, **Characters**, **Card backs**.
- Each item has one state: equipped, owned, price, or level needed with progress to it.
- Tapping an unowned Place previews it behind the dialog. Leaving without buying restores the equipped one.
- Buying asks for a second tap showing the price and remaining Coins. It then offers **Use now**.
- Too few Coins shows how many are missing. There is no ad offer here.

### 5.4 Living Lobby and game feel

CSS animation of position, scale and opacity only, using artwork already in the game.

| Element | Design | With today's art? |
| --- | --- | --- |
| Friends | Landscape: left and right groups breathe out of step, Oliver separately. Portrait: the whole group breathes | Yes, as groups. **No blinking or individual movement**: the friends are one flattened picture |
| Floating cards | 3–4 small cards drifting slowly beside the logo, using the player's card back | Yes |
| Sunlight | Two soft rays and 5–6 dust motes from the left windows | Yes |
| Coffee steam | Rises from a **new small cup in the foreground** | Needs one small cup picture. The background has no cup near the front, and it crops differently per screen, so steam tied to it would drift |
| Play Now | Keep the current 2.6 s pulse and add a light sweep about every 6 s | Yes |
| Game tiles | Keep the hover lift; add a press-down and a quick icon bounce, which also work on touch | Yes |
| Unlock | Item pops in with a glow and existing confetti, under 1 s, skippable by any tap | Yes |
| Mission reward | Coins fly to the profile plate and the number counts up, under 0.8 s, never blocking | Yes |
| Other Places | Each Place names one ambient effect: petals, sparkles, snow or stars | Yes |

**Limits:** at most 12 moving elements. Everything stops outside the Lobby, under a dialog, when the page is hidden,
when the platform pauses and during an ad. "Reduced motion" in the system turns off all ambient movement.
No intro animation, wait or extra tap before Play Now.

If the owner later wants blinking, it needs layered character art. I do not recommend it before the Sandbox.

### 5.5 Music and sound

| Topic | Design |
| --- | --- |
| Tracks | Two loops: upbeat café (Lobby, setup) and relaxed (gameplay, results). One set for all Places |
| Loading | After the game reports ready, so it never delays the first screen. One track in memory at a time |
| Start | With the player's first normal tap, because browsers block sound earlier. No "tap to start" screen |
| Change | About 0.8 s crossfade between Lobby and table |
| Controls | Separate, saved **Music** and **Sound effects** switches in Settings and in the table menu |
| Silence | Music obeys the same rule as effects: the switch, ad, platform mute, platform pause, hidden page |
| Level | Music sits clearly below card sounds |

`settings.music` is already in the save format, so old saves need no change.

---

## 6. Old Maid: Discard All Pairs

One button, **Discard all pairs**, appears whenever the player holds at least one pair and may discard.

- It runs the game's **existing** pair finder and the **existing** single-pair discard, one pair after another, about
  0.2 s apart (faster at Fast speed). There is no new rule, engine action or save field.
- Manual selection, manual discard and rearranging the hand remain exactly as they are.

| Case | Result |
| --- | --- |
| Three of a rank | One pair goes, one card stays |
| Four of a rank | Two pairs go |
| The Old Maid | Never part of a pair |
| Opening phase | All opening pairs go, then play continues as now |
| After drawing a card | There is at most one pair, so one tap replaces three |
| Hand becomes empty | The existing "player is safe" path runs after the last pair |
| Reload, pause or ad midway | Discarded pairs stay discarded; the rest remain in hand with the button |
| Pressed twice | Ignored while running |

**Benefit [M + A]:** a four-player Standard match needs about 94 taps for pairs today and about 20 with the button. The
time saved is about 28 s, roughly 7% of the match, so rewards need no change.

**Auto Sort: leave out.** After discarding, every card has a different rank, and hand order gives no advantage because
the AI draws at random.

---

## 7. Localization and language selector

### 7.1 Languages

English (default), ไทย, 简体中文, 日本語, 한국어, العربية, Русский, Tiếng Việt, Deutsch, Français, Español, Português.

- **Portuguese: Brazilian.** It is the larger casual-game audience. Playgama's code has no region, so there is one variant.
- **Spanish:** neutral, readable in Spain and Latin America.

### 7.2 Choice of language

1. The player's saved choice.
2. Otherwise the Playgama platform's language, if it is one of the 12.
3. Otherwise English. **Not the browser** [R 3.4.2].

### 7.3 Selector

- A standalone dialog from the Lobby globe, with the 12 native names in a grid and the current one marked. **No flags.**
- It applies immediately, is saved, and never interrupts a match.
- The table menu's language row opens the same dialog. The row in Settings is removed.

### 7.4 Architecture

- One catalog file per language, loaded before the first render. English stays bundled so a failed download cannot
  break the game. Today there are 340 texts per language, about 2,500 English words [M], half of them rules and tips.
- The compiler already refuses a missing text. Added tests check placeholders, empty texts and text left in English.
- Numbers and dates use each language's format. Arabic uses Latin digits, as card ranks do.

### 7.5 What needs care

| Topic | Approach |
| --- | --- |
| Arabic | Right-to-left text, Lobby and dialogs. **The card table keeps its physical layout**, so seats, turn direction and card flights stay correct. About 79 left/right style lines need review [M] |
| Plurals (Russian, Arabic) | Rephrase 18 counting texts as "label: number" rather than add a plural engine |
| Gender (Russian, Arabic and others) | Rephrase 19 texts with a name into neutral or present tense |
| Long text (German, Russian, French) | Wrap or shrink inside buttons; check the six longest labels on a 360 px screen |
| Character names | One fixed spelling per language in the catalogs; Latin scripts share one spelling |
| Game names | Use each market's familiar name where one exists (Old Maid is ババ抜き in Japan). Sum Ten is ours and is translated by meaning |
| Card terms | A short glossary first: suit, trick, pass, meld, draw pile, discard pile. Then all texts |

### 7.6 Fonts

The current font, Mitr, covers Latin, Vietnamese and Thai but not the other scripts. Fonts must ship inside the archive
[R 1.2.5] and load only when used.

| Script | Font (all Open Font License) | Size for one weight [M] |
| --- | --- | --- |
| Vietnamese | Mitr, extra subset | Small, not measured |
| Cyrillic / Arabic | Rubik | 8 KB / 18 KB |
| Japanese | M PLUS Rounded 1c, only glyphs we use | about 40 KB |
| Korean | Noto Sans KR, only glyphs we use | about 42 KB |
| Chinese | Noto Sans SC, only glyphs we use | about 96 KB |

The glyph subset must be rebuilt whenever those texts change, and a test must fail if a used character is missing.

### 7.7 Quality

I can write the translations. They should be labelled **not reviewed by native speakers** until someone checks them.
Priority for review: the how-to-play pages, then buttons. [R 3.4.3] requires every text in a declared language to be
translated, so a weak language is better left undeclared than half finished.

---

## 8. Art and audio production plan

The owner approves concepts before any file enters the repository. I cannot draw images or record audio. The
existing art came from Codex's image generation, with masters kept outside the repository.

### 8.1 Art

| Asset | Count | Composition | Production size | In game |
| --- | --- | --- | --- | --- |
| Place, landscape | 1 per Place | Calm centre and lower half; interest at the top and sides | 1536×1024 | WebP, about 170 KB |
| Place, portrait | 1 per Place | Same room recomposed, **not a crop**; interest in the top third | 1024×1536 | WebP, about 170 KB |
| Place thumbnail | 1 per Place | Cut from the landscape picture | – | about 10 KB |
| Character | 3 moods | Head and shoulders, same camera and light as the existing six; moods change the face only | 1024×1024, transparent | 320×320 WebP, 25–39 KB each |
| Foreground cup | 1 | Three-quarter view, café style, no steam | 512×512, transparent | under 15 KB |

Wave 1: 8 room pictures, 12 portraits and the cup. Wave 2: 4 room pictures and 6 portraits.

- **Directions shared by all:** the approved anime style, warm light, no people in rooms, no readable text, logos or
  religious symbols.
- **Test for acceptance:** recognisable at avatar size, and not confusable with any existing character in greyscale.
- **Human finishing is recommended** on faces, hands and edges, because of [R 4.3.1].
- The lobby group pictures stay as they are: the new Characters do not join them.

### 8.2 Audio

| Asset | Count | Requirement |
| --- | --- | --- |
| Music loop | 2 | 60–90 s, seamless, MP3, about 0.7–1.1 MB each at 96 kbit/s |
| Sound effect | 8 replacements | Same roles and character as approved: tap, deal, draw, play, pair, round, win, bonus |

- Source: original work made in audio tools, CC0, or a commercial licence that covers web games.
- For each file, record source, author, licence and proof in `docs/audio-manifest.md`.
- Rendering today's code-made sounds to files is **not** a safe answer; the rule targets how the sound was made.
- The archive with everything stays near 7–8 MB [A]. The first load stays below Playgama's 5 MB guide because music,
  other languages and other Places load on demand.

---

## 9. Save compatibility and reward integrity

The save version stays 1. Every addition is optional, so V0.7.0 saves and all six saved-match slots load unchanged.

| New field | Meaning | If missing or damaged |
| --- | --- | --- |
| `equipped.place` | Chosen Place | Cozy Café |
| `profile.owned` (existing) | New Place and Character ids | Unknown ids are ignored |
| `profile.missions` | Claimed mission ids | Nothing claimed; costs only itself |
| `profile.daily` | Last claimed day and whether the ad was used | No gift claimed yet |
| `settings.language` (existing) | Accepts 12 codes | Platform language |

**Reward rules**

1. A reward and its "claimed" mark are one change to the save and one write. Never two.
2. A claim checks the mark inside that change, so a double tap or reload pays once.
3. The daily ad's reward belongs to a day, not to whatever is open, and has no link to a match.
4. For every ad, the game saves before the request, as now.
5. A failed write shows the existing storage notice. Nothing is claimed silently.

**Accepted consequences**

- If the claimed list alone is damaged, missions can be claimed again: at most 2,300 Coins, and no lost progress.
- Going back to V0.7.0 after using a new Character or Place falls back to a default, and may drop a saved match that
  seats a new Character. This matters only for rollback and must be confirmed in V0.8.0.
- A player already above a new item's level gets it, but without the "new" mark.

---

## 10. Analytics and monetization

### 10.1 Events

Few, and only where they answer a question.

| Event | Data | Question |
| --- | --- | --- |
| `daily_claimed` | doubled: yes/no | Do players return for it? Is the ad wanted? |
| `mission_claimed` | id, Coins | Which goals are reached? |
| `item_purchased` (existing) | new item ids | What do players value? |
| `item_equipped` | item | Are level items used, not only bought ones? |
| `language_changed` | from, to | Is the platform's language right? |
| `pairs_discarded_all` | phase | Is the button used? |

Start Play Conversion already has its events. Change the Lobby in **one** release, so a difference can be attributed.

### 10.2 Advertising

- **One new rewarded placement**, `daily_double`, through the existing ad controller. It is optional and appears only
  after the free claim.
- No ad for buying, unlocking or missions. No banner.
- Rewarded opportunities rise by at most one per day. The larger effect should come from more matches, because each
  finished match offers Double Coins. This is a hypothesis for the Sandbox.
- **Old Maid Extended, first interstitial: no change.** The first round lasts about 76 s in the model, while Playgama's
  guide describes typical intervals of 120–240 s and holds back the first ad. The local ad simulator has no such limit, so
  the early feel probably will not occur on the host. Check it there in V0.9.0.

### 10.3 Freeze exceptions this specification needs

| Freeze | Exception |
| --- | --- |
| A-63 visual and audio | Living Lobby movement, globe button, Places behind the table, replacement of all sounds |
| A-65 economy | New one-time and daily Coins, new items and level unlocks. **Match rewards, XP curve and prices stay** |
| A-67 monetization | The `daily_double` placement only |
| Gameplay and AI | **None** |

---

## 11. Implementation plan

Each version ends at the usual gate: tests, build, independent review, owner playtest.

**V0.8.0 Collection Expansion**
1. Living Lobby, tile feedback and Old Maid Discard All. No new art needed.
2. Place and Character tables, `equipped.place`, general level unlocks, portrait loading, three Collection tabs, unlock
   animation. Built with the Cozy Café and placeholders.
3. Wave 1 art, after the owner accepts the concepts.

**V0.8.1 Daily Login and Missions**
1. Mission list, calculation from Records, claims, daily gift with server time.
2. Dialog with two tabs, badge, results line, reward animation.
3. `daily_double` and the events.

**V0.8.2 Global Localization**
1. On-demand catalogs, platform-only language, selector.
2. Glossary, then rephrase the 37 difficult texts in English and Thai.
3. Ten new languages, fonts and checks.
4. Arabic layout, then fixes for long texts.

V0.8.2 comes after missions on purpose: their texts are then translated once.

**V0.9.0 Audio, polish and Sandbox RC**
1. Replace the sound effects; add music and its switch.
2. Wave 2 art, only if already accepted.
3. Playgama QA Tool, then a hosted run: save, analytics, ads, server time, O-11 (public token) and O-16 (an ad that
   never ends).
4. Release candidate. **Upload and qualification each need the owner's explicit approval.**

**V0.9.x** acts on Sandbox data. **V1.0** follows.

---

## 12. Acceptance criteria and focused verification

Automated tests cover rewards and saves. Screens are checked on a small fixed set, not every combination.

| Version | Accept when |
| --- | --- |
| V0.8.0 | A V0.7.0 save loads with profile and all six matches intact. A purchase charges once. A Place shows in Lobby, setup and table in both orientations, with readable text. The café player downloads no other Place. Discard All matches the manual result on seeded hands, including three and four of a rank, an empty hand and a reload midway. No ambient animation runs at the table, under a dialog, hidden, paused or with reduced motion |
| V0.8.1 | Each mission pays exactly once after a double tap and a reload. Old Records make missions claimable. Double Coins ignores mission Coins. The daily gift pays once per UTC day, and never for an earlier day. A skipped or failed ad pays nothing and keeps the free 50 |
| V0.8.2 | All 12 catalogs are complete with the right placeholders and glyphs. Unsupported platform language gives English even when the browser is Thai. The player's choice survives a reload. Arabic is right-to-left while the table is unchanged |
| V0.9.0 | No synthesized sound remains. Every file has a recorded licence. Both switches are independent and survive a reload. No sound during an ad, pause, mute or hidden page. QA Tool passes. The hosted checks are recorded as observed, not assumed |

**Screens:** 360×640, 412×915, 640×360 and 1366×768. Full set in English, Thai, German and Arabic; Lobby, one table and one
rules page in the other eight. **Device:** the owner's phone, for smoothness and sound.

**Existing safety net:** all 614 tests stay green. No long simulation is needed, because rules and AI do not change.

---

## 13. Estimated effort

My own working time, based on how long V0.6.0 (about 36 min) and V0.7.0 (about 39 min) took between commits:

| Version | My implementation time |
| --- | --- |
| V0.8.0 | about 40 min |
| V0.8.1 | about 40 min |
| V0.8.2 | about 60 min, translations included |
| V0.9.0 | about 40 min |
| Corrections after each review | about 10 min each |
| **Total** | **about 3 to 4 hours** |

**Not included, and not mine to estimate:** art generation and finishing, finding or producing audio, native-speaker
review, independent reviews, owner playtests, and Playgama's processing and moderation.

---

## 14. Risks, trade-offs and owner decisions

### 14.1 Risks

| Risk | Effect | Response |
| --- | --- | --- |
| AI-made art in moderation [R 4.3.1] | The catalog may reject the game | Fewer pieces, human finishing, consistent style. The risk **already exists** with today's art |
| Audio files not found in time | V0.9.0 cannot meet 3.3.1 and 3.3.2 | Start sourcing now, in parallel. This is the longest item outside the code |
| Unreviewed translations | Poor first impression in that market | Review in order of priority; leave a weak language undeclared |
| First hosted run is late | Saves, ads, analytics and server time are proven only locally | Do an early private hosted check, if the owner approves |
| Lobby movement on weak phones | Stutter, the opposite of the aim | Hard limit of 12 elements; test on the phone in step 1 |
| More content, slower start | Lower conversion | Everything new loads on demand |
| Generous early Coins | Collection finished in about three weeks | Wave 2 and later Places; tune on Sandbox data |

### 14.2 Contradictions found

1. The brief allows the browser's language; rule 3.4.2 forbids it. **Follow the rule.**
2. The approved sound effects are frozen (A-63); rule 3.3.2 rejects them. **The freeze must yield.**
3. A-68 names V0.8.0 "Places and Old Maid UX"; the new brief adds Characters and the Living Lobby. **Amend A-68.**

### 14.3 Decisions for the owner

| # | Decision | My recommendation | Alternative |
| --- | --- | --- | --- |
| 1 | Catalog waves | 4 Places and 4 Characters first | All at once, when the art is ready |
| 2 | Level gates | 10 / 15 / 20 / 25 | Brief: 15 / 20 / 25 / 35 |
| 3 | Names | Kai, Ruby, Hugo instead of Liam, Lily, Lucas | Brief's names |
| 4 | Daily gift | 50 + optional ad 50 | Flat 50 or flat 100 |
| 5 | Missions | Claim by hand, with Claim all | Automatic payment |
| 6 | 100 and 200 matches | No Coins; a cosmetic later | Extra Coins |
| 7 | Portuguese | Brazilian | European |
| 8 | Freeze exceptions | Approve section 10.3 as a whole | Item by item |
| 9 | Audio source | The owner chooses, by licence | – |
| 10 | Who finishes the art and reviews translations | The owner names them | Release without, and accept the risk |

Decisions 1, 2, 3 and 8 are needed before V0.8.0. The others can wait for their version.

---

## 15. Scope cuts if 18 December is unrealistic

Cut from the top; each line is independent.

1. Wave 2 of the catalog. It becomes a content update.
2. Coffee steam, the only Living Lobby element that needs new art.
3. Starlight Rooftop and Chloe from Wave 1, leaving three new Places and three new Characters.
4. Languages without a reviewer. Release with those that are ready; the rest follow in V0.9.x.
5. The ad for the daily gift. The free 50 Coins stay.

**Do not cut:** replacement of the sound effects and music (rule), platform-only language (rule), the hosted check of
saves and ads, one owner playtest, or the save tests.

**Smallest release candidate worth testing:** Living Lobby, Discard All, two or three new Places, missions and the daily
gift, English and Thai plus the reviewed languages, and compliant audio. If quality and the date conflict, move the date.
