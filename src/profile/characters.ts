// The six AI characters (A-24–A-26). Cosmetic only: names and avatars never affect play. Each character uses the
// collectible avatar with the same id.
import { deriveSeed, shuffle, STREAM } from '../core/rng'

export const CHARACTER_IDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const
export type CharacterId = typeof CHARACTER_IDS[number]

/** Owner-approved names (A-47). International names shown unchanged in every language, so not in the i18n catalogs. */
export const CHARACTER_NAMES: Record<CharacterId, string> = {
  c1: 'Oliver', c2: 'Leo', c3: 'Noah', c4: 'Emma', c5: 'Sophie', c6: 'Mia',
}

/** Avatar frame colour per character (A-58). */
export const AVATAR_COLORS: Record<CharacterId, string> = {
  c1: '#a9cdf5', c2: '#f7b1ae', c3: '#a9dcc2', c4: '#ffd98a', c5: '#d3bdf5', c6: '#fbbdd3',
}

export const isCharacterId = (value: unknown): value is CharacterId => CHARACTER_IDS.includes(value as CharacterId)

/**
 * Distinct characters for the seats from 1, from the match seed's character stream, without the one the human plays as.
 * Six characters fill the five other seats of the largest table even then.
 */
export function seatCharacters(seed: number, count: number, avatar: string = 'cat'): CharacterId[] {
  const [order] = shuffle(CHARACTER_IDS, deriveSeed(seed, STREAM.characters))
  return order.filter(id => id !== avatar).slice(0, count)
}
export const pickOpponents = (seed: number, avatar?: string) => seatCharacters(seed, 3, avatar) as [CharacterId, CharacterId, CharacterId]
