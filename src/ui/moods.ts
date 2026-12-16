// Which face each seat shows at the Crazy Eights table. Cosmetic, and built only from what everyone at the table can
// see: a draw is a draw whatever the card, so a face never hints at a hidden hand.
import type { GameEvent } from '../games/crazy-eights/types'
import type { Mood } from './art'

/** Faces after one batch of events, by seat. They last until the next batch. */
export function seatMoods(events: readonly GameEvent[]): Mood[] {
  const moods: Mood[] = ['normal', 'normal', 'normal', 'normal']
  for (const event of events) {
    if (event.type === 'draw' || event.type === 'pass') moods[event.seat] = 'surprised'
    else if (event.type === 'play') moods[event.seat] = event.suit ? 'happy' : 'normal'
    else if (event.type === 'roundEnd') return moods.map((_, seat) => event.end.winner === seat ? 'happy' : 'surprised')
  }
  return moods
}

/** Final faces: the winners smile, the last place is taken aback, the others are fine. */
export const placeMood = (place: number, placements: readonly number[]): Mood =>
  place === 1 ? 'happy' : place === Math.max(...placements) ? 'surprised' : 'normal'
