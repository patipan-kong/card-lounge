// Which face each seat shows. Cosmetic, and built only from what everyone at the table can see: a draw is a draw
// whatever the card, so a face never hints at a hidden hand.
import type { GameEvent } from '../games/crazy-eights/types'
import type { GameEvent as HeartsEvent, Variant } from '../games/hearts/types'
import type { GameEvent as PresidentEvent } from '../games/president/types'
import type { Mood } from './art'
import type { OldMaidMove, SumTenMove } from './moves'

const calm = (): Mood[] => ['normal', 'normal', 'normal', 'normal']

/** Crazy Eights. Faces after one batch of events, by seat. They last until the next batch. */
export function seatMoods(events: readonly GameEvent[]): Mood[] {
  const moods = calm()
  for (const event of events) {
    if (event.type === 'draw' || event.type === 'pass') moods[event.seat] = 'surprised'
    else if (event.type === 'play') moods[event.seat] = event.suit ? 'happy' : 'normal'
    else if (event.type === 'roundEnd') return moods.map((_, seat) => event.end.winner === seat ? 'happy' : 'surprised')
  }
  return moods
}

/** President: a cut pleases its player, and going out is always good news. */
export function presidentMoods(events: readonly PresidentEvent[]): Mood[] {
  const moods = calm()
  for (const event of events) {
    if ((event.type === 'play' && event.cut) || event.type === 'finish') moods[event.seat] = 'happy'
    else if (event.type === 'roundEnd') return moods.map((_, seat) => placeMood(event.end.order.findIndex(other => other === seat) + 1, [1, 2, 3, 4]))
  }
  return moods
}

/** Hearts: whoever takes penalty cards is taken aback. In Hearts Deluxe a trick can also be worth taking. */
export function heartsMoods(events: readonly HeartsEvent[], game: Variant): Mood[] {
  const moods = calm()
  for (const event of events) {
    if (event.type === 'trick' && event.points !== 0) moods[event.trick.winner] = game === 'hearts-deluxe' && event.points > 0 ? 'happy' : 'surprised'
    else if (event.type === 'handEnd' && event.end.moon !== null) return moods.map((_, seat) => event.end.moon === seat ? 'happy' : 'surprised')
  }
  return moods
}

/** Sum Ten: the taken discard and the knock are open; a draw from the stock shows nothing. */
export const sumTenMoods = (move: SumTenMove | null): Record<number, Mood> =>
  move?.type === 'take' || move?.type === 'knock' ? { [move.seat]: 'happy' } : {}

/** Old Maid: whoever loses a card looks surprised at every draw, whatever the card; a discarded pair is a smile. */
export const oldMaidMoods = (move: OldMaidMove | null): Record<number, Mood> =>
  move?.type === 'draw' ? { [move.target]: 'surprised' } : move?.type === 'pairs' ? { [move.seat]: 'happy' } : {}

/** Final faces: the winners smile, the last place is taken aback, the others are fine. */
export const placeMood = (place: number, placements: readonly number[]): Mood =>
  place === 1 ? 'happy' : place === Math.max(...placements) ? 'surprised' : 'normal'
