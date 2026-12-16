// Every number of the V0.6.0 economy (A-64), in one place: provisional Sandbox values, meant to be tuned from player
// data. Rewards follow reference match durations, never the time actually taken or the AI speed.
import type { PlayerCount } from '../match/dynamic-config'
import type { AnyFormat, GameId, MatchConfig } from './save'

type ByPlayers<T> = Record<PlayerCount, T>

const ROUND_XP: Record<GameId, number | ByPlayers<number>> = {
  'crazy-eights': 5, 'sum-ten': 5, 'old-maid': { 3: 4, 4: 5, 5: 7, 6: 8 }, president: 5, hearts: 6, 'hearts-deluxe': 6,
}

/** Match Coins for third place or lower. Second and first place multiply them. */
const FIXED: Record<Exclude<GameId, 'old-maid'>, Partial<Record<AnyFormat, number>>> = {
  'crazy-eights': { quick: 30, standard: 50, extended: 90 },
  'sum-ten': { standard: 20, extended: 50 },
  president: { quick: 40, standard: 65, extended: 115 },
  hearts: { quick: 60, standard: 120, classic: 160 },
  'hearts-deluxe': { standard: 100, extended: 225 },
}
const OLD_MAID: ByPlayers<Partial<Record<AnyFormat, number>>> = {
  3: { standard: 50, extended: 80 }, 4: { standard: 65, extended: 100 },
  5: { standard: 85, extended: 140 }, 6: { standard: 95, extended: 155 },
}
const PLACE_MULTIPLIER: Record<number, number> = { 1: 1.5, 2: 1.25 }

const XP_STEP = 30

export const PRICES = { 'cafe-latte': 60, 'cherry-blossom': 120, 'ocean-wave': 240 } as const
export const AVATAR_PRICE = 200
export const UNLOCK_LEVELS = { 'cat-paw': 2, starlight: 5 } as const

export function roundXp({ game, playerCount = 4 }: MatchConfig): number {
  const xp = ROUND_XP[game]
  return typeof xp === 'number' ? xp : xp[playerCount]
}

/** Coins for a completed match, rounded up to a multiple of five. Match XP is the same number. A shared place pays in full. */
export function matchCoins({ game, format, playerCount = 4 }: MatchConfig, place: number): number {
  const base = (game === 'old-maid' ? OLD_MAID[playerCount] : FIXED[game])[format]!
  return Math.ceil(base * (PLACE_MULTIPLIER[place] ?? 1) / 5) * 5
}

/** Total XP at which a level begins: going from level n to n + 1 takes 30 × n. */
export const levelStart = (level: number) => XP_STEP * level * (level - 1) / 2

export function levelOf(xp: number): number {
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + 8 * xp / XP_STEP)) / 2))
  // The square root may be off by a rounding error exactly at a threshold.
  while (levelStart(level + 1) <= xp) level++
  while (level > 1 && levelStart(level) > xp) level--
  return level
}
