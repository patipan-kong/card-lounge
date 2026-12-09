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
import { readKey, writeKey } from '../platform/storage'
import { isCharacterId, type CharacterId } from './characters'

export const SAVE_VERSION = 1
export type GameId = 'crazy-eights' | 'president' | 'hearts' | 'hearts-deluxe'
export const GAME_IDS: readonly GameId[] = ['crazy-eights', 'president', 'hearts', 'hearts-deluxe']
/**
 * Crazy Eights and President: Quick, Standard, Extended. Hearts: Quick, Standard, Classic (HE-11). Hearts Deluxe:
 * Standard (-500) and Extended (-1000) (HD-5); a format id means what its game says.
 */
export type AnyFormat = Format | HeartsState['format']
export const GAME_FORMATS: Record<GameId, readonly AnyFormat[]> = {
  'crazy-eights': FORMATS, president: FORMATS, hearts: HEARTS_FORMATS, 'hearts-deluxe': DELUXE_FORMATS,
}
/** The format preselected for a new player (A-06; Hearts Deluxe: Standard, HD-5). */
export const DEFAULT_FORMAT: Record<GameId, AnyFormat> = { 'crazy-eights': 'quick', president: 'quick', hearts: 'quick', 'hearts-deluxe': 'standard' }
export type Language = 'en' | 'th'
export type Speed = 'normal' | 'fast'

export interface Settings { language: Language | null; music: boolean; sfx: boolean; speed: Speed }

/** A match in progress. Each game's state carries its own format. */
export interface SavedMatch<S extends { format: AnyFormat } = MatchState> {
  id: string
  format: S['format']
  opponents: [CharacterId, CharacterId, CharacterId]
  state: S
  /** Completed rounds whose round XP is already granted (Day 8). */
  roundsRewarded: number
  /** Match XP, Coins and Records already applied (Day 8). */
  matchRewarded: boolean
  /** Rewarded-ad bonus already granted (Day 11). */
  coinsDoubled: boolean
  /** Ad breaks already offered in this match (Day 11). */
  adBreaksUsed: number
}

export interface SaveData {
  version: typeof SAVE_VERSION
  profile: {
    xp: number; level: number; coins: number
    owned: string[]
    equipped: { cardBack: string; table: string; avatar: string }
    settings: Settings
    lastFormat: Partial<Record<GameId, AnyFormat>>
  }
  /** Per game and format (Day 8). */
  records: Record<string, unknown>
  matches: { 'crazy-eights'?: SavedMatch; president?: PresidentMatch; hearts?: HeartsMatch; 'hearts-deluxe'?: HeartsMatch }
}

export type PresidentMatch = SavedMatch<PresidentState>
export type HeartsMatch = SavedMatch<HeartsState>
export type AnyMatch = SavedMatch | PresidentMatch | HeartsMatch

export const defaultSave = (): SaveData => ({
  version: SAVE_VERSION,
  profile: {
    xp: 0, level: 1, coins: 0, owned: [],
    equipped: { cardBack: 'classic', table: 'green', avatar: 'c1' },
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
}

export function isValidSavedMatch(value: unknown, game: GameId = 'crazy-eights'): value is AnyMatch {
  if (!object(value) || typeof value.id !== 'string' || !GAME_FORMATS[game].includes(value.format as AnyFormat)) return false
  const opponents = value.opponents
  if (!Array.isArray(opponents) || opponents.length !== 3 || !opponents.every(isCharacterId) || new Set(opponents).size !== 3) return false
  if (!natural(value.roundsRewarded) || typeof value.matchRewarded !== 'boolean' || typeof value.coinsDoubled !== 'boolean' || !natural(value.adBreaksUsed)) return false
  return STATE_VALIDATORS[game](value.state) && (value.state as { format: unknown }).format === value.format
}

function readProfile(value: unknown): SaveData['profile'] | null {
  if (!object(value) || !natural(value.xp) || !natural(value.level) || !natural(value.coins)) return null
  const settings = value.settings, equipped = value.equipped, lastFormat = value.lastFormat
  if (!Array.isArray(value.owned) || !value.owned.every(item => typeof item === 'string')) return null
  if (!object(equipped) || ['cardBack', 'table', 'avatar'].some(key => typeof equipped[key] !== 'string')) return null
  if (!object(settings) || ![null, 'en', 'th'].includes(settings.language as never) || typeof settings.music !== 'boolean' ||
    typeof settings.sfx !== 'boolean' || !['normal', 'fast'].includes(settings.speed as string)) return null
  // A remembered format must belong to its game; unknown game keys are ignored, as before.
  if (!object(lastFormat) || Object.entries(lastFormat).some(([game, format]) =>
    GAME_IDS.includes(game as GameId) ? !GAME_FORMATS[game as GameId].includes(format as AnyFormat) : typeof format !== 'string')) return null
  return value as SaveData['profile']
}

export type LoadNotice = 'none' | 'matchDiscarded' | 'saveReset' | 'newerVersion'

/** Parses stored text. A broken match is dropped (the profile kept); a broken profile resets the save. */
export function parseSave(text: string | null): { save: SaveData; notice: LoadNotice; writable: boolean } {
  if (text === null) return { save: defaultSave(), notice: 'none', writable: true }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { save: defaultSave(), notice: 'saveReset', writable: true } }
  if (object(raw) && natural(raw.version) && raw.version > SAVE_VERSION) {
    // A save from a newer game version is never overwritten.
    return { save: defaultSave(), notice: 'newerVersion', writable: false }
  }
  const profile = object(raw) && raw.version === SAVE_VERSION ? readProfile(raw.profile) : null
  if (!object(raw) || !profile) return { save: defaultSave(), notice: 'saveReset', writable: true }
  const matches: SaveData['matches'] = {}
  let notice: LoadNotice = 'none'
  for (const game of GAME_IDS) {
    if (!object(raw.matches) || raw.matches[game] === undefined) continue
    const match = raw.matches[game]
    try {
      if (isValidSavedMatch(match, game)) {
        (matches as Record<GameId, unknown>)[game] = match
        continue
      }
    } catch (error) {
      console.warn('Could not validate saved match', game, error)
    }
    notice = 'matchDiscarded'
  }
  return { save: { version: SAVE_VERSION, profile, records: object(raw.records) ? raw.records : {}, matches }, notice, writable: true }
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
