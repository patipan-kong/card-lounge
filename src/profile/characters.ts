// The six AI characters (A-24–A-26). Cosmetic only: names and avatars never affect play. Placeholder avatar
// colours until Day 9 (D-03). Each character uses the collectible avatar with the same id.
import { deriveSeed, shuffle, STREAM } from '../core/rng'

export const CHARACTER_IDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const
export type CharacterId = typeof CHARACTER_IDS[number]

/** Owner-approved names (A-47). International names shown unchanged in every language, so not in the i18n catalogs. */
export const CHARACTER_NAMES: Record<CharacterId, string> = {
  c1: 'Oliver', c2: 'Leo', c3: 'Noah', c4: 'Emma', c5: 'Sophie', c6: 'Mia',
}

/** Placeholder avatar colour per character. */
export const AVATAR_COLORS: Record<CharacterId, string> = {
  c1: '#c2410c', c2: '#0369a1', c3: '#7c3aed', c4: '#047857', c5: '#be123c', c6: '#a16207',
}

export const isCharacterId = (value: unknown): value is CharacterId => CHARACTER_IDS.includes(value as CharacterId)

/** Three distinct characters for seats 1–3, from the match seed's character stream. */
export function pickOpponents(seed: number): [CharacterId, CharacterId, CharacterId] {
  const [order] = shuffle(CHARACTER_IDS, deriveSeed(seed, STREAM.characters))
  return [order[0], order[1], order[2]]
}
