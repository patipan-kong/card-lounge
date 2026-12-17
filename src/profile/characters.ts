// The characters (A-24–A-26, A-69): AI opponents and player avatars. Cosmetic only: names and avatars never affect play. Each character uses the
// collectible avatar with the same id.
import { deriveSeed, shuffle, STREAM } from '../core/rng'
import { ART_PENDING } from './pending-art'

export const CHARACTER_IDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12'] as const
export type CharacterId = typeof CHARACTER_IDS[number]

/** Owner-approved names (A-47, A-69). International names shown unchanged in every language, so not in the i18n catalogs. */
export const CHARACTER_NAMES: Record<CharacterId, string> = {
  c1: 'Oliver', c2: 'Leo', c3: 'Noah', c4: 'Emma', c5: 'Sophie', c6: 'Mia',
  c7: 'Kai', c8: 'Ruby', c9: 'Hugo', c10: 'Chloe', c11: 'Ethan', c12: 'Luna',
}

/** Avatar frame colour per character (A-58); from c7 provisional until their art exists. */
export const AVATAR_COLORS: Record<CharacterId, string> = {
  c1: '#a9cdf5', c2: '#f7b1ae', c3: '#a9dcc2', c4: '#ffd98a', c5: '#d3bdf5', c6: '#fbbdd3',
  c7: '#9fe0e6', c8: '#f5a3a3', c9: '#d9c2a3', c10: '#cfe39a', c11: '#b4bfe0', c12: '#c3b0ee',
}

export const isCharacterId = (value: unknown): value is CharacterId => CHARACTER_IDS.includes(value as CharacterId)

/** Characters that may sit at a table, whether the player owns them or not: those with finished art. */
const OPPONENTS = CHARACTER_IDS.filter(id => !ART_PENDING.has(id))

/**
 * Distinct characters for the seats from 1, from the match seed's character stream, without the one the human plays as.
 * Six characters fill the five other seats of the largest table even then.
 */
export function seatCharacters(seed: number, count: number, avatar: string = 'cat', pool: readonly CharacterId[] = OPPONENTS): CharacterId[] {
  const [order] = shuffle(pool, deriveSeed(seed, STREAM.characters))
  return order.filter(id => id !== avatar).slice(0, count)
}
export const pickOpponents = (seed: number, avatar?: string) => seatCharacters(seed, 3, avatar) as [CharacterId, CharacterId, CharacterId]
