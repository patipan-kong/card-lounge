# Playgama integration and Sandbox QA checklist (V0.9.1)

Written against Playgama's live requirements, read on 17 December 2026. Numbers such as 2.1.6 are Playgama's. Sections 1 and 2 are done; V0.9.1 was
published for qualification on 17 December 2026. Results so far and the next tasks: [qualification](playgama-qualification.md). Section 1 was done with V0.9.0 ([Phase 1](playgama-phase-1-qa.md)); V0.9.1 changed the Lobby layout and analytics only.

**Archive:** `card-lounge-playgama-0.9.1.zip`, 8,236,203 bytes, SHA-256 `be5a280438d92ea5d03fddbc79ea45a563877e8834c28bade6616d976deea891`

## 1. Before any upload

| # | Step | Who | State |
| --- | --- | --- | --- |
| 1.1 | Run the local build in the Playgama QA Tool; nothing is uploaded | Implementer | Done with V0.9.0, PASS |
| 1.2 | Go through section 3 there, as far as the tool allows | Implementer | Done with V0.9.0, PASS: test ads only; no change of day, stuck ad or second device |
| 1.3 | Look at full screen on a phone (O-20) and decide whether it needs a correction first | Owner | Answered as far as possible before hosting: Playgama's page asks for it, no correction. See 4.3 |
| 1.4 | Compare the archive with the SHA-256 above | Implementer | Done on 17 December 2026; repeat just before the upload |

## 2. Integration, each step with the owner's explicit approval

| # | Step | Notes |
| --- | --- | --- |
| 2.1 | Create the application in the console | The account has none for this game |
| 2.2 | Fill in the draft | Title exactly **The Card Lounge** (3.5.1); desktop and mobile, both orientations; no leaderboards, purchases or multiplayer (1.1.3) |
| 2.3 | Choose the languages to declare | O-19: ten of the twelve have had no native review, and every declared language must be complete (3.4.3) |
| 2.4 | Upload the archive and wait for the automatic check | Reads the Bridge, its config and memory use (1.3.3) |
| 2.5 | O-11: public token | Phase 1: none is needed on Playgama. Only if 3.12 shows otherwise does the config change, with a new version and archive |
| 2.6 | Run section 3 on the uploaded archive | Before anything public |

**Not part of the Sandbox step:** publishing for qualification makes a public page without moderation; the catalog needs moderation. Both wait for
section 5 and a separate approval each.

## 3. Hosted checks

| # | Check | Expect | Rule or question |
| --- | --- | --- | --- |
| 3.1 | Start | Playgama's loading screen leaves once, when the Lobby can be used; no errors in the console | SDK steps 2, 6 |
| 3.2 | Version | 0.9.1 in the Lobby and in the console | |
| 3.3 | Language from the host: English, Thai, Arabic, one unsupported | Starts in it; English for the unsupported one; the player's own choice stays after a reload | 3.4 |
| 3.4 | Save: play, buy, reload, rotate, second device if the account allows | Matches, XP, Coins, Collection and settings return | 3.2 |
| 3.5 | Music and effects; the host's mute, at the start too and after a reload | Silent while muted, normal afterwards | **O-15**, 3.3.4 |
| 3.6 | Host pause, other tab, locked phone | Game and sound stop at once and go on from the same place | 3.3.5 |
| 3.7 | Interstitial after a round and on leaving a result | Only at these pauses; silent; the game goes on once | 2.1.3, 2.1.6 |
| 3.8 | Rewarded ad: watched, closed early, failed | Coins doubled once, only when watched; otherwise nothing lost | 2.2.5 |
| 3.9 | Ads missing or blocked | The game goes on without them | 2.1.7 |
| 3.10 | An ad that never ends | Note whether it happens; after a reload nothing is lost | **O-16** |
| 3.11 | Daily gift and missions | The host's time is used; one gift a day, also after the device clock is changed | A-80 |
| 3.12 | Analytics and telemetry | The game's events appear, the day after because Playgama processes them once a day, with `stage` and `active_seconds`, without a token | **O-11** |
| 3.13 | One full match of each game, then resume one halfway | Ends properly, right result and reward | 1.7.2 |
| 3.14 | Lobby in Playgama's own desktop frame | Logo whole, no button over it | 1.6.2, 1.6.4 |

## 4. Devices and browsers

Chrome, Firefox, Opera, Safari and Edge on Windows, macOS, Android and iOS are named by 1.7.3. Only Chrome on Windows and the owner's phone have been used.

| # | Check | State |
| --- | --- | --- |
| 4.1 | iPhone with Safari: sound after the first press, silence and return on lock, layout under the notch | Open; the greatest unknown |
| 4.2 | Android with Chrome: the same, rotation, long press, back button | Partly: the owner's phone check of the sound |
| 4.3 | Full screen on phones | Open, **O-20** (1.4.1) |
| 4.4 | Firefox, Edge and Opera on Windows; Safari on a Mac | Open |
| 4.5 | Smallest phone and a square window | Checked in Chrome; small known limits at 320×568 and up to 560×560 (1.6.4, 1.6.8) |

## 5. Gates before qualification or the catalog

| Gate | What settles it |
| --- | --- |
| O-15 sound | 3.5 to 3.8 pass on the host, and 4.1 and 4.2 |
| O-11 token | 3.12, then the owner's decision |
| O-16 stuck ad | 3.10, then the owner's decision |
| O-18 AI-made artwork, 4.3.1 | The owner's decision or Playgama's answer. Compression, cropping and automated processing are not human refinement |
| O-19 native-language review | Reviewed, or the unreviewed languages are not declared. Not declaring a language does not remove it from the game |
| O-20 full screen on phones, 1.4.1 | 4.3, then a correction or Playgama's answer |

**Stop and report** for a lost save, a reward given twice or without an ad, sound during an ad, a game that cannot be finished, or an error on screen. A
correction gets its own version and archive; `v0.9.0` and `v0.9.1` are never changed.
