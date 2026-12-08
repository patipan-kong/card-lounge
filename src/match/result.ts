// Match placement shared by all games (docs/rules/common.md): ordered by keys, ties share the better placement.

export type Seat = 0 | 1 | 2 | 3
export const SEATS: readonly Seat[] = [0, 1, 2, 3]
export const nextSeat = (seat: Seat): Seat => ((seat + 1) % 4) as Seat

export interface MatchResult {
  /** Placement 1–4 per seat. Tied seats share the better placement. */
  placements: number[]
  /** Cumulative match score per seat. */
  scores: number[]
}

/**
 * Placement per seat from comparison keys, compared element by element, lower is better. A seat's placement is one
 * more than the number of seats with strictly better keys, so identical keys share a placement.
 */
export function placementsFrom(keys: readonly (readonly number[])[]): number[] {
  const better = (a: readonly number[], b: readonly number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]
    return false
  }
  return keys.map(own => 1 + keys.filter(other => better(other, own)).length)
}
