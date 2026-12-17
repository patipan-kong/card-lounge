# Architecture

Keep it small. Three games, one table UI style, one profile, no server.

## Dependencies

| Package | Why |
| --- | --- |
| `react`, `react-dom` | UI |
| `@playgama/bridge` (pinned exact version) | Platform SDK and its Vite plugin |
| `typescript`, `vite`, `vitest` | Build and tests |
| `@types/react`, `@types/react-dom`, `@types/node` | Types |

Nothing else without owner approval: no state library, router, CSS framework, animation library, i18n library,
test DOM environment or card-game package. Animations use CSS transitions and the Web Animations API.

## Source structure

```
index.html
vite.config.ts            Bridge plugin, base './', __APP_VERSION__ from package.json
scripts/package.mjs       Builds the Playgama ZIP (copied from The Merchant's Journey)
src/
  core/
    cards.ts              Card, Suit, Rank types; card id helpers; 52-card deck
    rng.ts                Seeded RNG (uint32 state), shuffle, deriveSeed
  games/
    crazy-eights/
      types.ts            State, Action, Event, PlayerView, Format
      rules.ts            newMatch, legalActions, applyAction, playerView, matchResult
      ai.ts               chooseAction(view, rng)
      sim.ts              runSimulation(options) → { failures, stats }
      *.test.ts           rules.test.ts (EC-xx cases), ai.test.ts, sim.test.ts
    president/            same shape, plus validate.ts (save validation)
    hearts/               same shape, plus validate.ts (save validation); also Hearts Deluxe:
                          scoring.ts (per-game card values, hand scoring, match end, placement),
                          deluxe-ai.ts (the Deluxe AI), deluxe.test.ts, hearts-deluxe.sim.test.ts
  match/
    controller.ts         Drives a match: human input, AI turns, save after each action (pure + small hook)
    result.ts             MatchResult (placements) shared by all games
  profile/
    economy.ts            Every number of the economy, and the level curve (A-64)
    settlement.ts         settle(): the only place that grants XP and match Coins
    collection.ts         Card backs, characters and places: source, ownership, buying, equipping
    records.ts            Records per game and format
    characters.ts         Twelve characters (id, name, colour); seeded pick of distinct opponents
    pending-art.ts        Collection items without final art: locked in a normal build (V0.8.0-B)
    save.ts               SaveData, versioning, validation, migration
  platform/
    bridge.ts             Thin Bridge adapter (adapted from The Merchant's Journey)
    storage.ts            Bridge storage when hosted, localStorage otherwise
    ads.ts                One advertisement request at a time (A-66)
  i18n/
    en.ts, th.ts, i18n.ts
    locales/              Ten more languages (V0.8.2)
    languages.ts          The 12 languages; which one to use
    catalogs.ts           Loads a language when it is needed
  ui/
    main.tsx, App.tsx     Screens: title, picker, format select, table, results, collection, records, settings
    table/                Table layout, Hand, Card, Pile, Seat, SuitPicker …
    styles/               CSS
```

"Same shape" is a convention, not an interface or framework. Each game owns its types. The table UI may have
per-game components (`CrazyEightsTable.tsx`) that share smaller pieces (`Card`, `Hand`, `Seat`).

**When to extract shared code:** only when the second game (President, Day 4–5) needs the same thing. Likely
candidates then: deal/turn helpers in `core/`, `Hand` and `Seat` components, the controller loop.

## Layers

```
 ui (React, DOM, CSS, animation)  ──reads──▶  match/controller  ──calls──▶  games/<game>/rules + ai
        │                                          │
        └── i18n                                   └── profile/save ──▶ platform/storage ──▶ Bridge / localStorage
```

### Rules engine (`games/<game>/rules.ts`)

Pure functions over plain data:

```ts
newMatch(config: { format: Format; seed: number }): MatchState
legalActions(state: MatchState, seat: Seat): Action[]
applyAction(state: MatchState, action: Action): { state: MatchState; events: GameEvent[] }   // throws on illegal
playerView(state: MatchState, seat: Seat): PlayerView
matchResult(state: MatchState): MatchResult | null      // null until the match is over
```

- `MatchState` is JSON-serialisable: arrays, strings, numbers, booleans, plain objects. No classes, `Map`, `Set`,
  `undefined` in arrays, or functions. It includes the RNG states.
- `applyAction` never mutates its input. It validates the action against `legalActions` and throws on an illegal
  action: an illegal action reaching the engine is a bug.
- `events` describe what happened (card played, cards drawn, suit declared, trick taken, round ended …) so the UI
  can animate and play sounds without diffing states. Events carry ids and numbers, never display text.
- Phases (e.g. `exchange`, `passing`, `playing`, `roundOver`, `matchOver`) live in the state, so any state can be
  saved and resumed.
- Advancing from a round summary to the next round is an explicit action (`{ type: 'nextRound' }`), so the human
  controls the pace and the summary can be resumed.

### AI (`games/<game>/ai.ts`)

```ts
chooseAction(view: PlayerView, rng: RngState): { action: Action; rng: RngState }
```

- **Information boundary by type:** the AI takes a `PlayerView`, built by `playerView(state, seat)`, which contains
  only that seat's hand, its private knowledge (Hearts passes, President exchange) and public information
  (see each rules file). The AI module must not import the `MatchState` type. A test asserts that a `PlayerView`
  contains no other seat's cards.
- Heuristic, rule-based play. One strength. Aim: competent and believable, not optimal. No look-ahead search
  unless a heuristic proves inadequate.
- Must always return an action from `legalActions`; the simulator checks this.
- AI randomness (tie-breaking between equal moves) uses the AI RNG stream stored in `MatchState`.

### Match controller (`match/controller.ts`, `match/president.ts`, `match/hearts.ts`)

Per game: an AI step and the saved-match session. The React hook `ui/useMatch.ts` is shared and takes a small
`Driver` (`humanAction`, `aiStep`, `aiToAct`, optional `extraDelay`) from each game (`match/session.ts`).
`extraDelay(match)` lengthens the next AI delay by a multiple of the speed setting; Hearts uses it to hold a
completed trick on the table before it is cleared.


- Pure part: `step(state)`: if the seat to act is AI, get its action and apply it. Returns the new state and events.
- React part: a small hook that owns the current `MatchState`, applies human actions, schedules AI steps with a
  delay (speed setting), and queues events for animation. Every applied action updates the in-memory save.
- The UI never calls rules functions directly except `legalActions`/`playerView` for display.

### Presentation (`ui/`)

- DOM cards: one element per card, with text and suit glyph faces (a card-face set is still D-03). The card backs are SVGs; the equipped one is the CSS variable `--card-back` on `.app`. The equipped table sets `--table-landscape` and `--table-portrait` there (one is loaded) and `data-table`, which gives the mat its edge and tint (`table.css`).
- **Artwork (V0.5.1, A-58)** lives in `src/assets` and goes through Vite, so file names are hashed. `ui/art.ts` names each
  picture by meaning; `docs/asset-manifest.md` lists sources and sizes. The layers stay separate: `.lounge` (the place),
  `.felt` (the table, CSS), `Portrait` (characters), cards, then plates and controls. No text a player reads is baked
  into a picture except the logo.
- `main.tsx` waits at most 2.5 s for the logo and the group illustration before the first render, then loads the portraits.
- `ui/moods.ts` picks each face from the last public move: every draw looks the same. The Sum Ten and Old Maid engines report only deals and
  round ends, so `ui/moves.ts` names the move by comparing two snapshots; a move never carries a card.
- Styles: `styles.css` shared, `lobby.css` lobby and setup, `table.css` the table of all six games (a game changes only `--cloth`), then
  `sum-ten.css`, `old-maid.css`, `president.css` and `hearts.css` for what lies in the middle of each table.
- **Sound (A-61, A-87):** `ui/sound.ts` plays eight recorded effects and two music loops ([audio manifest](audio-manifest.md)). It checks the
  settings, the platform state, ads and page visibility itself; callers just name a sound or a track and never wait for it.
- Responsive layout with CSS grid and container-relative units: portrait and landscape are both first-class. The
  layout must also fit near-square browser windows (Playgama 1.6.8) without page scroll; there is no fixed or
  square game area. Game #2's layout constraints are not reused.
- Animations: Web Animations API on card elements (FLIP: measure, move, animate). Animation never blocks game
  logic; the controller waits for the animation queue before the next AI step.
- The human's hand is rendered from their `PlayerView`, so the UI cannot leak hidden information either.
- Shared table pieces (frame, friends, hand, menu, round summary, results, card movement) live in `ui/TableParts.tsx`; each game keeps its
  own table and prompts (`Table.tsx` for Crazy Eights, `PresidentTable.tsx`, `HeartsTable.tsx`, `SumTenTable.tsx`, `OldMaidTable.tsx`).

### Hearts and Hearts Deluxe: one engine, two games

Hearts Deluxe (A-49) is a separate game with its own picker tile and save slot, but it shares the Hearts engine:
`MatchState.game` is `'hearts'` or `'hearts-deluxe'`. Dealing, passing, legal plays, tricks and turns in
`games/hearts/rules.ts` are identical for both. What differs sits in one small table, `RULES` in
`games/hearts/scoring.ts`: formats and default format, card values, hand scoring (moon or bonuses), match end, the
placement key (lowest or highest wins), the save validator's possible hand rows and the simulator's hand cap. Each
game has its own AI (`ai.ts`, `deluxe-ai.ts`); `match/hearts.ts` picks by `view.game`. The table
(`ui/HeartsTable.tsx`) is shared; Deluxe adds signed scores, card-value badges, a scoring reference and an explained
hand summary. Standard Hearts states have no `bonus` field and load unchanged.

**Six-game integration (V0.4.0, A-52).** `isDynamicGame` in `profile/save.ts` marks the 3–6 player games; `App.tsx`
routes them to their own tables; since V0.5.1 one `GameSetup` serves all six.

**Shared files changed for Hearts Deluxe** (for merging Sum Ten, which forks from 0.2.4): `profile/save.ts`
(`GameId`, `GAME_IDS`, `GAME_FORMATS`, new `DEFAULT_FORMAT`, `matches`, the validator map), `ui/App.tsx`
(`isHearts`, the per-game `TAGLINE` and `ABANDON_BODY` records, `DEFAULT_FORMAT` in the format screen,
`formatLength`), `ui/Overlays.tsx` (`HOW_TO`, `GAME_NAME`, `DeluxeScoring`), `ui/TableParts.tsx` (optional
`formatScore` on `Opponent` and `Results`), `i18n/i18n.ts` (`signed`), the i18n catalogs (keys added after
`results.lowestWinsHearts`) and `ui/styles.css` (the phone game-picker grid and the Deluxe block). A new game
needs its id in `GameId`/`GAME_IDS`, `GAME_FORMATS`, `DEFAULT_FORMAT`, the validator map, `TAGLINE`,
`ABANDON_BODY`, `HOW_TO` and `GAME_NAME`.

## Save format

One storage key holds everything, so a single write is atomic (rewards and match clearing happen together):

Key: `card-lounge/save`

```ts
interface SaveData {
  version: 2
  profile: {
    xp: number; level: number; coins: number
    owned: string[]                                    // cosmetic ids
    equipped: { cardBack: string; table: string; avatar: string; place: string }
    settings: { language: 'en' | 'th' | null; music: boolean; sfx: boolean; speed: 'normal' | 'fast' }
    lastFormat: { [game in GameId]?: FormatId }        // Quick when absent; must be one of that game's formats
  }
  records: { [game in GameId]: { [format in FormatId]?: FormatRecord } }
  matches: { [game in GameId]?: SavedMatch }          // at most one per game
}

interface FormatRecord {
  places: number[]              // completed matches by the human's place, six numbers; first place is a win
  streak: number; bestStreak: number
  best: number | null           // best match score; null before the first match and in Old Maid
  abandoned: number
}

interface SavedMatch {
  id: string                    // unique per match, derived from the seed
  format: FormatId
  opponents: [CharacterId, CharacterId, CharacterId]   // seats 1–3, distinct, chosen from the seed at match start
  state: MatchState
  roundsRewarded: number        // completed rounds whose round XP is already granted
  matchRewarded: boolean        // match XP, Coins and Records already applied
  coinsDoubled: boolean         // rewarded-ad bonus already granted
  adBreaksUsed: number          // the last round whose boundary is used up for interstitials; the final round: leaving the results
  doubleUsed?: true             // since 0.7.0: a Double Coins ad opened, so it is not offered again
}
```

**V0.5.0 additions**, all optional, so the version stays 1 and older saves load unchanged. A broken value is dropped alone:
- `profile.recent`: games by last start or resume, newest first (Continue);
- `profile.lastCompleted`: `{ game, format, playerCount? }` (Play Again);
- `profile.guides`: learned tips per game, with `'skipped'` when dismissed; an empty list means started;
- `SavedMatch.track`: `{ source, first, acted }`, analytics bookkeeping; absent in matches from before 0.5.0.

**V0.6.0 additions** (A-64), also optional, version still 1: `profile.collectionSeen` (the level when the Collection was last opened),
`SavedMatch.avatar` (the human's avatar for the whole match; absent: the cat) and `SavedMatch.earned` (what the match has paid: the results
show it, and Double Coins adds `earned.coins` once). `profile.level` follows from `xp`; code reads `levelOf(xp)`. An equipped item that is
unknown or not owned counts as the default. A broken record reads as empty. Legacy credit, the table's stale copy and the Double Coins
contract: [V0.6.0 task](tasks/v0-6-0-progression-economy.md).

**V0.8.0-B: version 2** (A-71). `equipped.place` is new, and saved tables may seat characters `c7` to `c12`. Version 1 is migrated in memory when it is
read and written back with the next ordinary write; only `equipped.place` is added. The number was raised because versions up to 0.7.0 discard
a match with an unknown character, but leave a save with a higher number alone.

**Broken data** costs only itself. Each profile field is recovered alone: `level` always follows from `xp`; broken `xp` becomes the start of
the saved level, or 0 without a usable level; broken Coins become 0; unreadable entries of `owned`, `equipped`, `settings` and `lastFormat`
are dropped or take their default. Matches and Records stay. Only text that is not a version 1 or 2 save resets everything, and a save from a
newer version is never overwritten. `recordStep` ignores a match whose id is not in the slot; only `startMatch` fills a slot.
`SavedMatch.earned.unlocked` (optional) lists the items that match's own payments unlocked; the announcements read only this list.

**Reward idempotency.** A grant and the flag that records it are written together:
- When a round completes, `settle` grants round XP for rounds `roundsRewarded + 1 …` up to the completed
  count and updates `roundsRewarded` in the same write. Leaving the match keeps that XP.
- When the match completes, match XP, Coins and Records are applied and `matchRewarded` is set in one write. The
  saved match stays until the player leaves the results screen, so the results (and the double-Coins offer) survive
  a reload without granting again.
- The rewarded-ad bonus is granted only on Bridge's `rewarded` event and sets `coinsDoubled` in the same write.
- Abandoning (confirming a new match over one in progress) increments `abandoned`, resets `currentStreak`, and
  replaces the saved match in one write. Leaving to the menu or closing the app changes nothing.
- Overall Records are derived from the per-format records rather than stored separately.
- AI characters live in `SavedMatch`, not in the rules engine's `MatchState`: they are cosmetic and the engine
  never reads them. They are chosen with an RNG stream derived from the match seed.

Other rules:
- `version` is bumped on any incompatible change, with a migration in `save.ts`. Unknown newer versions are never
  overwritten.
- Formats belong to their game (`GAME_FORMATS` in `save.ts`): Crazy Eights and President `quick | standard |
  extended`, Hearts `quick | standard | classic`, Hearts Deluxe, Sum Ten and Old Maid `standard | extended`. A
  saved match or remembered format outside its game's list is discarded as foreign data. Adding Hearts, Hearts Deluxe,
  Sum Ten and Old Maid did not change the save version: older saves load unchanged.
- Sum Ten and Old Maid save `opponents` with `playerCount - 1` characters; the profile remembers
  `sumTenPlayers` and `oldMaidPlayers` (3–6), and an invalid value is dropped without touching anything else.
  Old Maid's `handRng` (AI hand reshuffling, OM-1) is optional: matches saved before it load in their recorded order.
- Each game's `MatchState` has its own validator (structure, card conservation: all 52 cards present exactly once).
- Persist the dirty snapshot at meaningful checkpoints and every 15 seconds during play (A-08, O-1). Page-hide and
  page-close writes are best effort.
- Size estimate: under 20 KB with six matches in progress (about 7 KB measured in the V0.4.0 fixture).
- Phase 1 already wrote the progression fields with default values, so V0.6.0 needed no migration.

## Conversion, guidance and analytics (V0.5.0)

- `profile/journey.ts` (pure): the title screen's primary action (`homeAction`), starting a match (`startMatch`) and
  recording each step (`recordStep`). The last two return the next save and the analytics events that the change stands
  for. An event belongs to a transition between two states, so a reload cannot repeat it. Engines, AI and `match/` are
  not involved.
- `useMatch` passes the human's own action to `onChange`, and null for AI steps and President's automatic pass.
- `profile/guidance.ts` (pure): tip ids per game and which action teaches each. `ui/Tip.tsx` shows a tip in the prompt
  line; each table chooses the tip for its current state (`crazyEightsTip`, `presidentTip`, `sumTenTip`; tests in
  `ui/tips.test.ts`).
- `profile/duration.ts`: the duration table behind the labels.
- `ui/analytics.ts` adds in-memory session counts and times, then calls `sendAnalytics` in `platform/bridge.ts`, which
  sends only on a real host and ignores every failure, including a rejected Promise. `commit` applies a step and reports
  it. Bridge 2.5.3 `storage.set` only queues: it settles once the value is in Bridge's local pending copy, and the
  platform gets it on `flush` or within about five seconds. So the first human action is written at once and its event
  waits for `persistNow` (set, then flush, at most three seconds). Events and metrics: `docs/analytics.md`.

## Localisation

- `i18n/en.ts` exports a flat object of message ids → English strings with `{placeholder}` slots.
- `i18n/th.ts` and `i18n/locales/*.ts` are typed `Record<MessageId, string>`, so a missing string is a compile error. English is in the main
  bundle; `i18n/catalogs.ts` loads the others one at a time, and the game stays in English if that fails.
- `t(id, values?)` reads the active language; a React context re-renders on language change.
- Engines and saves contain ids only (`'QS'`, `'president'`, `'roundOver'`), never text.
- Numbers through `Intl.NumberFormat`. Thai text needs a font with Thai glyphs and line-breaking care (no-break
  space between number and unit); the font choice is made on Day 9.
- Language: the saved choice, else Bridge `platform.language` on a real host, else English; never the browser (V0.8.2, Playgama 3.4.2).
- Arabic sets `dir="rtl"` on the document. Use logical CSS properties (`margin-inline-start`) outside the table; the table stays physical.
- Fonts are subsets of the characters in use. `i18n/fonts.test.ts` fails when a text needs a character that no shipped file has.

## Testing and simulation

- **Correctness tests** (Vitest, `npm test`): one or more tests per rule id and edge case (`EC-01` …), built from
  hand-constructed states, plus save round-trip and validation tests.
- **Invariant checks**, run after every action in simulation:
  - all 52 cards accounted for exactly once;
  - every action taken was in `legalActions`;
  - turn/phase consistency (exactly one seat to act, or none when over);
  - scores match the rules' formulas;
  - termination within the per-game simulator cap. The caps are diagnostic safeguards in the simulator only:
    reaching one is reported as a failure with its seed, never discarded. The live game has no caps.
- **Seeded simulation** (`sim.ts`): four AI seats play N rounds from a base seed. `npm test` runs a short run
  (about 2,000 rounds). `npm run sim` runs **100,000 rounds** at the game's completion gate. Any failure prints the
  seed and round to reproduce it.
- **Balance report** (printed, not asserted): win rate by seat, average turns/tricks per round (used to estimate
  match length per format and to weight round XP), game-specific stats (Crazy Eights reshuffles and blocked
  rounds; President role persistence; Hearts moon frequency). Balance observations never fail the build.
- **Save/resume tests:** serialise → parse → continue must produce the same match as playing straight through,
  for random seeds and random save points.
- **UI:** no automated DOM test environment. UI is verified by building and playing on desktop and mobile; the
  owner is the primary human tester.

## Playgama integration

Adapt The Merchant's Journey's integration (`src/platform/bridge.ts`, `storage.ts`, `scripts/package.mjs`): it
passed the same requirements. Copy and trim; do not share code between repositories.

- **Bridge**: `@playgama/bridge` pinned to the newest stable release at integration time (2.4.4 in Game #2,
  December 2026; 2.5.1 in this project from Task 1C, 2.5.3 since V0.7.0), via its Vite plugin in local mode, so `playgama-bridge.js` is the first script. `initBridge`
  with a timeout; on failure the game runs standalone.
- **Early compatibility:** the Bridge plugin is in the build from Task 1C, and Task 1D builds the archive and runs
  the Playgama local QA Tool on the Crazy Eights build. Day 11 is then a completion step, not a discovery phase.
- **Storage**: on a host, only Bridge storage (requirement 3.2.1); read once at start-up; if the read fails, warn
  and write nothing, so a cloud save is never overwritten. Flush before an advertisement.
- **Lifecycle**: `game_ready` once the title screen accepts input; pause on `PAUSE_STATE_CHANGED`; mute on
  `AUDIO_STATE_CHANGED`, page hidden and ads; recover from ads that never open or never close (Game #2 lesson).
- **Advertisements** (A-66): interstitials are a platform requirement (2.1.2). Three parts:
  - `profile/ad-breaks.ts` (pure): the placement table of product-spec §9, the first-completed-match rule and the markers.
    `adBreaksUsed` holds the last used round number, so one number covers every boundary of a match. Reopening a summary or
    result marks it. `recordStep` keeps both markers against the table's older copy.
  - `platform/ads.ts`: one request at a time. The press takes the lock; then the save is handed over with `persistNow`
    (at most three seconds; not confirmed: no ad); then, if the game is neither paused nor hidden, the Bridge is called. A press
    while paused or hidden does nothing. An interstitial uses up its boundary before the save; a rewarded ad only when the Bridge
    is called, so a skipped one leaves the offer and the interstitial of leaving as they were. The lock ends when the ad has
    ended **and** the platform has resumed the game on a visible page; then the pending step runs once. While locked the app is
    `inert`, tables are paused and no sound starts. The platform's own pause, mute and visibility stay in charge.
  - `ui/ad-flow.ts`: joins both to navigation, `doubleCoins` and analytics.
- Placement ids go to the Bridge as they are: `round_continue`, `match_exit`, `double_coins`. The config file stays `{}`.
- **Rewarded ad**: `doubleCoins(save, game, matchId)` runs only on the `rewarded` event of an ad that opened, for exactly the
  match it was requested for, and changes Coins and `coinsDoubled` in one write. `rewarded` is not the end of an ad.
- **Known limits.** (1) Bridge events carry no request id. Every request must begin with `loading`, a reward must follow
  `opened`, and anything else is ignored; a late event of an earlier ad of the same kind that arrives in a fitting order cannot be
  told apart. (2) A `rewarded` event after `closed` is ignored. (3) The Bridge reports a held-back ad and a missing ad alike, as
  `failed`. (4) An ad that never ends keeps the game locked until a reload (O-16).
- **Local ads**: `npm run dev`, then `/?ads`: pretend ads from `src/dev/ad-lab.ts`, absent from builds and refused by
  `npm run package`.
- **Layout requirements**: no page scrolling (1.6.3); fits near-square windows (1.6.8, a window shape, not a square
  game area); touch wording on touch devices (1.4.7); nothing relies on Esc (1.5.2). Mobile full
  screen on the first tap (1.4.1) is **not implemented** (O-20).
- **Reused from Game #2**: Bridge initialisation with timeout and standalone fallback, Bridge-only storage and the
  no-overwrite-on-failed-read rule, pause/audio/ad lifecycle and recovery, flush before ads, touch detection,
  the packaging script. **Not reused**: its screen layouts and layout constraints.
- **Declared features**: no leaderboards, purchases or multiplayer.
- **Package**: `npm run package` → `release/card-lounge-playgama-<version>.zip`, refusing non-Latin names and
  development files.
