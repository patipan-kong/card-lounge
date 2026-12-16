// Approximate match lengths for the lobby and the format screens. Model estimates from the simulation gates (2.5 s per
// human action, 0.85 s Normal or 0.32 s Fast per AI action, plus summaries), not measured human times; sources in
// docs/tasks/v0-5-0-conversion-engagement.md. Labels say "about".
import { DEFAULT_CONFIG, type PlayerCount } from '../match/dynamic-config'
import { GAME_FORMATS, type AnyFormat, type GameId, type Speed } from './save'

type Minutes = readonly [normal: number, fast: number]
const FIXED: Record<Exclude<GameId, 'sum-ten' | 'old-maid'>, Partial<Record<AnyFormat, Minutes>>> = {
  'crazy-eights': { quick: [2.0, 1.5], standard: [3.3, 2.4], extended: [5.3, 3.9] },
  president: { quick: [3.9, 2.8], standard: [6.5, 4.7], extended: [10.4, 7.5] },
  hearts: { quick: [6.0, 4.3], standard: [12.0, 8.5], classic: [15.9, 11.2] },
  'hearts-deluxe': { standard: [10.1, 7], extended: [22.6, 16] },
}
const DYNAMIC: Record<'sum-ten' | 'old-maid', Record<PlayerCount, Partial<Record<AnyFormat, Minutes>>>> = {
  'sum-ten': {
    3: { standard: [2.3, 1.8], extended: [3.7, 2.9] }, 4: { standard: [2.3, 1.7], extended: [3.7, 2.7] },
    5: { standard: [2.3, 1.6], extended: [3.7, 2.6] }, 6: { standard: [2.4, 1.6], extended: [3.8, 2.6] },
  },
  'old-maid': {
    3: { standard: [5.0, 4.1], extended: [8.0, 6.5] }, 4: { standard: [6.3, 4.6], extended: [10.1, 7.4] },
    5: { standard: [8.7, 5.8], extended: [13.9, 9.3] }, 6: { standard: [9.6, 6.1], extended: [15.4, 9.7] },
  },
}

/** Whole minutes, rounded up beyond a small tolerance: better to finish early than to overrun the label. */
export function aboutMinutes(game: GameId, format: AnyFormat, speed: Speed, playerCount: PlayerCount = DEFAULT_CONFIG.playerCount): number {
  const row = game === 'sum-ten' || game === 'old-maid' ? DYNAMIC[game][playerCount] : FIXED[game]
  return Math.max(1, Math.ceil(row[format]![speed === 'fast' ? 1 : 0] - 0.2))
}

/** Shortest and longest format of a game. */
export function minutesRange(game: GameId, speed: Speed, playerCount?: PlayerCount): [number, number] {
  const all = GAME_FORMATS[game].map(format => aboutMinutes(game, format, speed, playerCount))
  return [Math.min(...all), Math.max(...all)]
}
