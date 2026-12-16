// Records (A-15, A-27 to A-30, A-64): totals per game and format from completed matches; no match history. Three to six
// player games keep one record per format, whatever the number of players.
import { GAME_FORMATS, GAME_IDS, type AnyFormat, type GameId, type SaveData } from './save'

export interface FormatRecord {
  /** Completed matches by the human's place, first place first. A shared place counts as that place. */
  places: number[]
  streak: number
  bestStreak: number
  best: number | null
  abandoned: number
}

/** Whether the best match score is the lowest or the highest. Old Maid has none: a total of zero penalties is common. */
export const BEST_SCORE: Record<GameId, 'low' | 'high' | null> = {
  'crazy-eights': 'low', hearts: 'low', president: 'high', 'hearts-deluxe': 'high', 'sum-ten': 'high', 'old-maid': null,
}

const EMPTY: FormatRecord = { places: [0, 0, 0, 0, 0, 0], streak: 0, bestStreak: 0, best: null, abandoned: 0 }
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0

/** A missing or broken record reads as empty, so it never costs the player the others. */
export function recordOf(save: SaveData, game: GameId, format: AnyFormat): FormatRecord {
  const formats = save.records[game]
  const value = object(formats) ? formats[format] : undefined
  if (!object(value) || !Array.isArray(value.places) || value.places.length !== 6 || !value.places.every(natural)) return EMPTY
  if (![value.streak, value.bestStreak, value.abandoned].every(natural) || (value.best !== null && !Number.isSafeInteger(value.best))) return EMPTY
  return value as unknown as FormatRecord
}

const withRecord = (save: SaveData, game: GameId, format: AnyFormat, record: FormatRecord): SaveData => {
  const formats = save.records[game]
  return { ...save, records: { ...save.records, [game]: { ...(object(formats) ? formats : {}), [format]: record } } }
}

/** One completed match. First place, shared or not, is a win. */
export function recordCompleted(save: SaveData, game: GameId, format: AnyFormat, place: number, score: number): SaveData {
  const old = recordOf(save, game, format)
  const streak = place === 1 ? old.streak + 1 : 0
  const better = BEST_SCORE[game]
  const best = better === null ? null : old.best === null ? score : better === 'low' ? Math.min(old.best, score) : Math.max(old.best, score)
  return withRecord(save, game, format, {
    ...old, places: old.places.map((count, index) => index === place - 1 ? count + 1 : count), streak, bestStreak: Math.max(old.bestStreak, streak), best,
  })
}

/** A match given up by confirming a new one over it (A-29): not a place, but the streak of its format ends. */
export function recordAbandoned(save: SaveData, game: GameId, format: AnyFormat): SaveData {
  const old = recordOf(save, game, format)
  return withRecord(save, game, format, { ...old, streak: 0, abandoned: old.abandoned + 1 })
}

export const playedIn = (record: FormatRecord) => record.places.reduce((sum, count) => sum + count, 0)
/** The average place, or null before the first completed match. */
export function averagePlace(record: FormatRecord): number | null {
  const played = playedIn(record)
  return played ? record.places.reduce((sum, count, index) => sum + count * (index + 1), 0) / played : null
}

export function overall(save: SaveData) {
  const records = GAME_IDS.flatMap(game => GAME_FORMATS[game].map(format => recordOf(save, game, format)))
  const total = (value: (record: FormatRecord) => number) => records.reduce((sum, record) => sum + value(record), 0)
  return { played: total(playedIn), wins: total(record => record.places[0]), abandoned: total(record => record.abandoned) }
}
