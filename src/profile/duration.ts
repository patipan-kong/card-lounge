// Approximate match lengths for the lobby and the format screens. Model estimates from the simulation gates (2.5 s per
// human action, 0.85 s Normal or 0.32 s Fast per AI action, plus summaries), not measured human times; sources in
// docs/tasks/v0-5-0-conversion-engagement.md. Labels say "about". The longest President and Sum Ten formats follow the
// owner's approved lobby ranges instead (A-58), with Fast scaled in proportion.
import { DEFAULT_CONFIG, type PlayerCount } from '../match/dynamic-config'
import type { AnyFormat, GameId, Speed } from './save'

type Minutes = readonly [normal: number, fast: number]
const FIXED: Record<Exclude<GameId, 'sum-ten' | 'old-maid'>, Partial<Record<AnyFormat, Minutes>>> = {
  'crazy-eights': { quick: [2.0, 1.5], standard: [3.3, 2.4], extended: [5.3, 3.9] },
  president: { quick: [3.9, 2.8], standard: [6.5, 4.7], extended: [13.0, 9.4] },
  hearts: { quick: [6.0, 4.3], standard: [12.0, 8.5], classic: [15.9, 11.2] },
  'hearts-deluxe': { standard: [10.1, 7], extended: [22.6, 16] },
}
const DYNAMIC: Record<'sum-ten' | 'old-maid', Record<PlayerCount, Partial<Record<AnyFormat, Minutes>>>> = {
  'sum-ten': {
    3: { standard: [2.3, 1.8], extended: [6.0, 4.7] }, 4: { standard: [2.3, 1.7], extended: [6.0, 4.4] },
    5: { standard: [2.3, 1.6], extended: [6.0, 4.2] }, 6: { standard: [2.4, 1.6], extended: [6.0, 4.1] },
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

/** Lobby ranges approved by the owner (A-58): approximate, across formats and player counts, at any speed. */
export const LOBBY_MINUTES: Record<GameId, readonly [from: number, to: number]> = {
  'crazy-eights': [2, 6], 'sum-ten': [3, 6], 'old-maid': [5, 15], president: [4, 13], hearts: [6, 16], 'hearts-deluxe': [10, 23],
}
