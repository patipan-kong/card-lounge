// The save (docs/architecture.md → Save format): one key, written atomically.
//
// Persistence policy. Every action updates the in-memory save, so the current match is always complete in memory.
// Storage is written only at meaningful points (Playgama SDK required step 4: "never on every action"): round and
// match ends, starting or leaving a match, settings changes, the page being hidden or closed, and a platform pause.
// During play, pending changes are also written at most once every 15 seconds, so a crash loses little.
import { FORMATS, type Format, type MatchState } from '../games/crazy-eights/types'
import { isValidMatchState } from '../games/crazy-eights/validate'
import { DELUXE_FORMATS, FORMATS as HEARTS_FORMATS, type MatchState as HeartsState } from '../games/hearts/types'
import { isValidHeartsState } from '../games/hearts/validate'
import type { MatchState as PresidentState } from '../games/president/types'
import { isValidPresidentState } from '../games/president/validate'
import type { MatchState as SumTenState } from '../games/sum-ten/types'
import type { MatchState as OldMaidState } from '../games/old-maid/types'
import { isValidOldMaidState } from '../games/old-maid/validate'
import { DEFAULT_CONFIG, FORMATS as DYNAMIC_FORMATS, PLAYER_COUNTS, type Format as DynamicFormat, type PlayerCount } from '../match/dynamic-config'
import { isValidSumTenState } from '../games/sum-ten/validate'
import { savedLanguage, type Language } from '../i18n/languages'
import { readKey, writeKey } from '../platform/storage'
import { isCharacterId, type CharacterId } from './characters'
import { isAvatarId, isItemId, type AvatarId, type ItemId } from './collection'
import { readEngagement, type Engagement } from './engagement'
import { levelOf, levelStart } from './economy'
import { SKIPPED, TIPS, type Guides } from './guidance'

/**
 * 2 since 0.8.0 (O-17): new characters at a saved table. Versions up to 0.7.0 would discard such a match and write the loss
 * back; they leave a save with a higher number alone.
 */
export const SAVE_VERSION = 2
export type GameId = 'crazy-eights' | 'president' | 'hearts' | 'hearts-deluxe' | 'sum-ten' | 'old-maid'
export const GAME_IDS: readonly GameId[] = ['crazy-eights', 'president', 'hearts', 'hearts-deluxe', 'sum-ten', 'old-maid']
/**
 * Crazy Eights and President: Quick, Standard, Extended. Hearts: Quick, Standard, Classic (HE-11). Hearts Deluxe:
 * Standard (-500) and Extended (-1000) (HD-5). Sum Ten and Old Maid: Standard (5 rounds) and Extended (8 rounds).
 * A format id means what its game says.
 */
export type AnyFormat = Format | HeartsState['format'] | DynamicFormat
export const GAME_FORMATS: Record<GameId, readonly AnyFormat[]> = {
  'crazy-eights': FORMATS, president: FORMATS, hearts: HEARTS_FORMATS, 'hearts-deluxe': DELUXE_FORMATS,
  'sum-ten': DYNAMIC_FORMATS, 'old-maid': DYNAMIC_FORMATS,
}
/** The format preselected for a new player (A-06; Hearts Deluxe: Standard, HD-5; Sum Ten and Old Maid: Standard). */
export const DEFAULT_FORMAT: Record<GameId, AnyFormat> = {
  'crazy-eights': 'quick', president: 'quick', hearts: 'quick', 'hearts-deluxe': 'standard',
  'sum-ten': DEFAULT_CONFIG.format, 'old-maid': DEFAULT_CONFIG.format,
}
/** The games played by three to six players; the others always have four. */
export const isDynamicGame = (game: GameId): game is 'sum-ten' | 'old-maid' => game === 'sum-ten' || game === 'old-maid'
export type Speed = 'normal' | 'fast'

/** Everything needed to start the same match again. `playerCount` only for the 3–6 player games. */
export interface MatchConfig { game: GameId; format: AnyFormat; playerCount?: PlayerCount }
/** Where a match was started from (analytics). */
export const START_SOURCES = ['play_now', 'home_again', 'setup', 'results'] as const
export type StartSource = typeof START_SOURCES[number]

/** `language`: the player's own choice; null follows the platform. */
export interface Settings { language: Language | null; music: boolean; sfx: boolean; speed: Speed }

/**
 * What a match has paid so far. Final once `matchRewarded` is set: the results show it, and Double Coins (V0.7.0) adds
 * `coins` once more. `levels`: gained through this match; `level`: after its latest payment; `last`: its latest round.
 * `unlocked`: the items its own payments unlocked. Other matches can raise the level in between, so the levels do not tell.
 * Absent in summaries from before the list was stored; those name no item.
 */
export interface Earned {
  roundXp: number; matchXp: number; coins: number; levels: number; level: number; unlocked?: ItemId[]
  last: { xp: number; levels: number; unlocked?: ItemId[] }
}

/** A match in progress with its game's state and opponent roster. Each game's state carries its own format. */
export interface SavedMatch<S extends { format: AnyFormat } = MatchState, O extends CharacterId[] = [CharacterId, CharacterId, CharacterId]> {
  id: string
  format: S['format']
  opponents: O
  /** The human's avatar for the whole match, never one of the opponents. Absent before 0.6.0: the cat. */
  avatar?: AvatarId
  /** Mission Coins attributed to this result, separate from the base reward. */
  missionCoins?: number
  state: S
  /** Completed rounds whose round XP is already granted. */
  roundsRewarded: number
  /** Match XP, Coins and Records already applied. */
  matchRewarded: boolean
  /** Since 0.6.0; absent until the first payment. */
  earned?: Earned
  /** Rewarded-ad bonus already granted. */
  coinsDoubled: boolean
  /** Since 0.7.0: a Double Coins ad opened for this match, so it is not offered again, whether it paid or not. */
  doubleUsed?: true
  /** The last round whose boundary is used up for interstitials; the final round stands for leaving the results (V0.7.0). */
  adBreaksUsed: number
  /** Analytics bookkeeping since 0.5.0; absent in older matches. `acted`: the human has made a first play. */
  track?: { source: StartSource; first: boolean; acted: boolean }
  /** Active play time so far in milliseconds, since 0.9.1 (analytics). Absent when unknown: matches started before that. */
  activeMs?: number
}

export interface SaveData {
  version: typeof SAVE_VERSION
  profile: {
    xp: number; level: number; coins: number
    owned: string[]
    equipped: { cardBack: string; table: string; avatar: string; place: string }
    settings: Settings
    lastFormat: Partial<Record<GameId, AnyFormat>>
    sumTenPlayers?: PlayerCount
    oldMaidPlayers?: PlayerCount
    // Since 0.5.0; all optional, so older saves load unchanged.
    /** Games by last start or resume, newest first. */
    recent?: GameId[]
    /** The last completed match's configuration (Play again on the title screen). */
    lastCompleted?: MatchConfig
    /** Guidance progress per game. */
    guides?: Guides
    /** The level when the Collection was last opened; later unlocks are marked new. Since 0.6.0. */
    collectionSeen?: number
    engagement?: Engagement
  }
  /** Per game and format; read through records.ts, which tolerates anything. */
  records: Record<string, unknown>
  matches: {
    'crazy-eights'?: SavedMatch; president?: PresidentMatch; hearts?: HeartsMatch; 'hearts-deluxe'?: HeartsMatch
    'sum-ten'?: SumTenMatch; 'old-maid'?: OldMaidMatch
  }
}

export type PresidentMatch = SavedMatch<PresidentState>
export type HeartsMatch = SavedMatch<HeartsState>
export type SumTenMatch = SavedMatch<SumTenState, CharacterId[]>
export type OldMaidMatch = SavedMatch<OldMaidState, CharacterId[]>
export type AnyMatch = SavedMatch | PresidentMatch | HeartsMatch | SumTenMatch | OldMaidMatch

export const defaultSave = (): SaveData => ({
  version: SAVE_VERSION,
  profile: {
    xp: 0, level: 1, coins: 0, owned: [],
    equipped: { cardBack: 'royal-lounge', table: 'cafe-oak', avatar: 'cat', place: 'cozy-cafe' },
    settings: { language: null, music: true, sfx: true, speed: 'normal' },
    lastFormat: {},
  },
  records: {},
  matches: {},
})

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

const STATE_VALIDATORS: Record<GameId, (value: unknown) => boolean> = {
  'crazy-eights': isValidMatchState,
  president: isValidPresidentState,
  hearts: value => isValidHeartsState(value, 'hearts'),
  'hearts-deluxe': value => isValidHeartsState(value, 'hearts-deluxe'),
  'sum-ten': isValidSumTenState,
  'old-maid': isValidOldMaidState,
}

export function isValidSavedMatch(value: unknown, game: GameId = 'crazy-eights'): value is AnyMatch {
  if (!object(value) || typeof value.id !== 'string' || !GAME_FORMATS[game].includes(value.format as AnyFormat)) return false
  const opponents = value.opponents
  if (!Array.isArray(opponents) || !opponents.every(isCharacterId) || new Set(opponents).size !== opponents.length) return false
  if (!STATE_VALIDATORS[game](value.state)) return false
  const expectedOpponents = game === 'sum-ten' || game === 'old-maid'
    ? (value.state as SumTenState | OldMaidState).playerCount - 1 : 3
  if (opponents.length !== expectedOpponents) return false
  if (!natural(value.roundsRewarded) || typeof value.matchRewarded !== 'boolean' || typeof value.coinsDoubled !== 'boolean' || !natural(value.adBreaksUsed)) return false
  return (value.state as { format: unknown }).format === value.format
}

const isGameId = (value: unknown): value is GameId => GAME_IDS.includes(value as GameId)

function readLastCompleted(value: unknown): MatchConfig | undefined {
  if (!object(value) || !isGameId(value.game) || !GAME_FORMATS[value.game].includes(value.format as AnyFormat)) return undefined
  const config = { game: value.game, format: value.format as AnyFormat }
  if (!isDynamicGame(value.game)) return config
  return PLAYER_COUNTS.includes(value.playerCount as PlayerCount) ? { ...config, playerCount: value.playerCount as PlayerCount } : undefined
}

function readGuides(value: unknown): Guides | undefined {
  if (!object(value)) return undefined
  const guides: Guides = {}
  for (const game of GAME_IDS) {
    const learned = value[game]
    if (Array.isArray(learned)) guides[game] = [...TIPS[game], SKIPPED].filter(tip => learned.includes(tip))
  }
  return guides
}

function readEarned(value: unknown): Earned | undefined {
  if (!object(value) || !object(value.last)) return undefined
  if (![value.roundXp, value.matchXp, value.coins, value.levels, value.level, value.last.xp, value.last.levels].every(natural)) return undefined
  const withUnlocked = ({ unlocked, ...rest }: Record<string, unknown>) =>
    ({ ...rest, ...(Array.isArray(unlocked) ? { unlocked: unlocked.filter(isItemId) } : {}) })
  return { ...withUnlocked(value), last: withUnlocked(value.last) } as unknown as Earned
}

const isTrack = (value: unknown) => object(value) && START_SOURCES.includes(value.source as StartSource) &&
  typeof value.first === 'boolean' && typeof value.acted === 'boolean'

/** XP as saved, or the start of the saved level when only XP is broken. */
function readXp(xp: unknown, level: unknown): number {
  if (natural(xp)) return xp
  return natural(level) && level > 0 && Number.isSafeInteger(levelStart(level)) ? levelStart(level) : 0
}

/** Recovers each field on its own: a broken one costs only itself, never the rest of the profile or a match (review P2-01). */
function readProfile(value: Record<string, unknown>): SaveData['profile'] {
  const standard = defaultSave().profile
  const xp = readXp(value.xp, value.level)
  const equipped = object(value.equipped) ? value.equipped : {}
  const settings = object(value.settings) ? value.settings : {}
  const slot = (key: keyof typeof standard.equipped) => typeof equipped[key] === 'string' ? equipped[key] : standard.equipped[key]
  const flag = (key: 'music' | 'sfx') => typeof settings[key] === 'boolean' ? settings[key] : standard.settings[key]
  // A remembered format must belong to its game; unknown game keys are ignored, as before.
  const lastFormat = Object.fromEntries(Object.entries(object(value.lastFormat) ? value.lastFormat : {}).filter(([game, format]) =>
    isGameId(game) ? GAME_FORMATS[game].includes(format as AnyFormat) : typeof format === 'string'))
  const { sumTenPlayers, oldMaidPlayers, recent, lastCompleted, guides, collectionSeen, engagement: _engagement, ...rest } = value
  const completed = readLastCompleted(lastCompleted), readableGuides = readGuides(guides)
  return {
    ...rest,
    xp, level: levelOf(xp), coins: natural(value.coins) ? value.coins : 0,
    owned: Array.isArray(value.owned) ? value.owned.filter(item => typeof item === 'string') : [],
    equipped: { ...equipped, cardBack: slot('cardBack'), table: slot('table'), avatar: slot('avatar'), place: slot('place') },
    settings: {
      ...settings, language: savedLanguage(settings.language),
      music: flag('music'), sfx: flag('sfx'), speed: settings.speed === 'fast' ? 'fast' : 'normal',
    },
    lastFormat,
    ...(PLAYER_COUNTS.includes(sumTenPlayers as PlayerCount) ? { sumTenPlayers } : {}),
    ...(PLAYER_COUNTS.includes(oldMaidPlayers as PlayerCount) ? { oldMaidPlayers } : {}),
    ...(Array.isArray(recent) ? { recent: [...new Set(recent.filter(isGameId))] } : {}),
    ...(completed ? { lastCompleted: completed } : {}),
    ...(readableGuides ? { guides: readableGuides } : {}),
    ...(natural(collectionSeen) ? { collectionSeen } : {}),
  } as SaveData['profile']
}

export type LoadNotice = 'none' | 'matchDiscarded' | 'saveReset' | 'newerVersion'

/** Version 1 (0.4.0 to 0.7.0) knew no places; nothing else changed its meaning. A broken profile is left for `readProfile`. */
function migrateV1(raw: Record<string, unknown>): Record<string, unknown> {
  const { profile } = raw
  return { ...raw, version: 2, profile: object(profile) && object(profile.equipped)
    ? { ...profile, equipped: { place: 'cozy-cafe', ...profile.equipped } } : profile }
}

/** Parses stored text. A broken match or profile field costs only itself; unreadable text resets the save. */
export function parseSave(text: string | null): { save: SaveData; notice: LoadNotice; writable: boolean } {
  if (text === null) return { save: defaultSave(), notice: 'none', writable: true }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { save: defaultSave(), notice: 'saveReset', writable: true } }
  if (object(raw) && natural(raw.version) && raw.version > SAVE_VERSION) {
    // A save from a newer game version is never overwritten.
    return { save: defaultSave(), notice: 'newerVersion', writable: false }
  }
  if (object(raw) && raw.version === 1) raw = migrateV1(raw)
  if (!object(raw) || raw.version !== SAVE_VERSION) return { save: defaultSave(), notice: 'saveReset', writable: true }
  const matches: SaveData['matches'] = {}
  // Without any profile the player starts again, but keeps the matches and Records.
  const profile = object(raw.profile) ? readProfile(raw.profile) : defaultSave().profile
  let notice: LoadNotice = object(raw.profile) ? 'none' : 'saveReset'
  for (const game of GAME_IDS) {
    if (!object(raw.matches) || raw.matches[game] === undefined) continue
    const match = raw.matches[game]
    try {
      if (isValidSavedMatch(match, game)) {
        // Broken bookkeeping never costs the player a match.
        const { track, earned, avatar, doubleUsed, missionCoins, activeMs, ...rest } = match
        const summary = readEarned(earned);
        (matches as Record<GameId, unknown>)[game] = {
          ...rest, ...(natural(missionCoins) && missionCoins > 0 && missionCoins <= 2000 ? { missionCoins } : {}), ...(doubleUsed === true ? { doubleUsed } : {}), ...(isTrack(track) ? { track } : {}), ...(natural(activeMs) ? { activeMs } : {}), ...(summary ? { earned: summary } : {}),
          ...(isAvatarId(avatar) && !(match.opponents as string[]).includes(avatar) ? { avatar } : {}),
        }
        continue
      }
    } catch (error) {
      console.warn('Could not validate saved match', game, error)
    }
    if (notice === 'none') notice = 'matchDiscarded'
  }
  const save: SaveData = { version: SAVE_VERSION, profile, records: object(raw.records) ? raw.records : {}, matches }
  const engagement = readEngagement(save, object(raw.profile) ? raw.profile.engagement : undefined)
  if (engagement) save.profile.engagement = engagement
  return { save, notice, writable: true }
}

// The in-memory save and its persistence.
const KEY = 'card-lounge/save'
const THROTTLE_MS = 15_000
let current: SaveData = defaultSave()
let writable = true
let dirty = false
let timer: ReturnType<typeof setTimeout> | null = null

export function loadSave(): LoadNotice {
  const parsed = parseSave(readKey(KEY))
  current = parsed.save
  writable = parsed.writable
  dirty = false
  return parsed.notice
}

export const getSave = () => current
/** False while a stored save from a newer version is protected: nothing from this session is kept. */
export const saveWritable = () => writable

/** Writes pending changes to storage now. */
export function flushSave() {
  if (timer) { clearTimeout(timer); timer = null }
  if (!dirty || !writable) return
  dirty = false
  writeKey(KEY, JSON.stringify(current))
}

/**
 * Replaces the in-memory save. `meaningful` changes are written at once; others wait for the next meaningful
 * change, a flush, or the throttle.
 */
export function updateSave(change: (save: SaveData) => SaveData, meaningful: boolean) {
  current = change(current)
  dirty = true
  if (meaningful) flushSave()
  else if (!timer) timer = setTimeout(flushSave, THROTTLE_MS)
}

/** For tests. */
export function resetSave(save: SaveData = defaultSave(), canWrite = true) {
  if (timer) clearTimeout(timer)
  current = save
  writable = canWrite
  dirty = false
  timer = null
}
