// The six AI characters (A-24–A-26). Cosmetic only: names and avatars never affect play. Placeholder names and
// avatar colours until Day 9 (D-03). Each character uses the collectible avatar with the same id.
import { deriveSeed, shuffle, STREAM } from '../core/rng'

export const CHARACTER_IDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const
export type CharacterId = typeof CHARACTER_IDS[number]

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
