// Structural validation of a saved Hearts MatchState. A save that fails is discarded, never repaired.
import { isCard, isCompleteDeck, suitOf, type Card } from '../../core/cards'
import { isSeed } from '../../core/rng'
import { nextSeat, SEATS, type Seat } from '../../match/result'
import { allCards, matchEnds, passDirection, passTarget, scoreHand, takenPoints, trickWinner } from './rules'
import { FORMATS, HAND_POINTS, HAND_SIZE, HANDS, PASS_SIZE, type MatchState, type TrickPlay } from './types'

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const seat = (value: unknown): value is Seat => SEATS.includes(value as Seat)
const numbers4 = (value: unknown): value is number[] => Array.isArray(value) && value.length === 4 && value.every(natural)
const cards = (value: unknown): value is Card[] => Array.isArray(value) && value.every(isCard)
const isPlay = (value: unknown): value is TrickPlay => object(value) && seat(value.seat) && isCard(value.card)

/** A hand's scores: the 26 points shared out (HE-9), or a moon: 0 for the shooter and 26 for the rest (HE-10). */
const isHandScore = (row: number[]) =>
  row.reduce((sum, points) => sum + points, 0) === HAND_POINTS || [...row].sort((a, b) => a - b).join() === `0,${HAND_POINTS},${HAND_POINTS},${HAND_POINTS}`

/** Plays in clockwise order from the leader, each by a different seat. */
const clockwise = (leader: Seat, plays: TrickPlay[]) => plays.every((play, i) => play.seat === (leader + i) % 4)

export function isValidHeartsState(value: unknown): value is MatchState {
  if (!object(value) || value.game !== 'hearts' || !FORMATS.includes(value.format as never)) return false
  if (!isSeed(value.seed) || !isSeed(value.rng) || !isSeed(value.aiRng)) return false
  if (!['passing', 'playing', 'handOver', 'matchOver'].includes(value.phase as string)) return false
  if (!numbers4(value.scores) || !Array.isArray(value.history) || !value.history.every(numbers4)) return false
  const round = value.round
  if (!object(round) || !natural(round.number) || round.number < 1 || typeof round.heartsBroken !== 'boolean') return false
  if (!Array.isArray(round.hands) || round.hands.length !== 4 || !round.hands.every(cards)) return false
  if (!Array.isArray(round.choices) || round.choices.length !== 4 || !round.choices.every(choice => choice === null || cards(choice))) return false
  if (!Array.isArray(round.passes) || !round.passes.every(move => object(move) && seat(move.from) && seat(move.to) && cards(move.cards))) return false
  if (!Array.isArray(round.tricks) || !round.tricks.every(trick => object(trick) && seat(trick.leader) && seat(trick.winner) &&
    Array.isArray(trick.plays) && trick.plays.length === 4 && trick.plays.every(isPlay))) return false
  if (!(round.trick === null || (object(round.trick) && seat(round.trick.leader) && Array.isArray(round.trick.plays) &&
    round.trick.plays.length >= 1 && round.trick.plays.length <= 3 && round.trick.plays.every(isPlay)))) return false
  if (!seat(round.turn)) return false

  const state = value as unknown as MatchState
  const r = state.round
  const fixed = HANDS[state.format]
  if ((fixed !== null && r.number > fixed) || !isCompleteDeck(allCards(state))) return false

  // Every completed hand scores 26 points in total, or a moon; totals are the sums; no earlier hand ended the match.
  if (!state.history.every(isHandScore)) return false
  if (state.scores.some((score, s) => score !== state.history.reduce((sum, row) => sum + row[s], 0))) return false
  const running = [0, 0, 0, 0]
  for (let i = 0; i < state.history.length - (r.end ? 1 : 0); i++) {
    state.history[i].forEach((points, s) => { running[s] += points })
    if (matchEnds(state.format, i + 1, running)) return false
  }
  const over = state.phase === 'handOver' || state.phase === 'matchOver'
  if (state.history.length !== (over ? r.number : r.number - 1)) return false

  const direction = passDirection(r.number)
  if (state.phase === 'passing') {
    if (direction === 'none' || r.passes.length || r.tricks.length || r.trick || r.heartsBroken || r.end) return false
    if (r.hands.some(hand => hand.length !== HAND_SIZE)) return false
    // Seats choose in order 0 → 3; the seat to act is the first without a choice.
    if (SEATS.some(s => !!r.choices[s] !== s < r.turn)) return false
    return r.choices.every((choice, s) => choice === null ||
      (choice.length === PASS_SIZE && new Set(choice).size === PASS_SIZE && choice.every(card => r.hands[s].includes(card))))
  }
  if (r.choices.some(choice => choice !== null)) return false
  // HE-2: one pass per seat in this hand's direction, or none on a no-pass hand.
  if (direction === 'none' ? r.passes.length !== 0 : r.passes.length !== 4 ||
    r.passes.some((move, i) => move.from !== i || move.to !== passTarget(move.from, direction) || move.cards.length !== PASS_SIZE)) return false

  // Tricks: clockwise from the leader, the 2C leads the first, the winner is right and leads the next (HE-4, HE-8).
  const tricks = r.tricks
  if (tricks.length > HAND_SIZE) return false
  for (let i = 0; i < tricks.length; i++) {
    const trick = tricks[i]
    if (!clockwise(trick.leader, trick.plays) || trick.winner !== trickWinner(trick.plays)) return false
    if (i === 0 ? trick.plays[0].card !== '2C' : trick.leader !== tricks[i - 1].winner) return false
  }
  const current = r.trick
  if (current) {
    if (!clockwise(current.leader, current.plays)) return false
    if (tricks.length === 0 ? current.plays[0].card !== '2C' : current.leader !== tricks[tricks.length - 1].winner) return false
  }
  const played = [...tricks.flatMap(trick => trick.plays), ...(current?.plays ?? [])]
  if (r.heartsBroken !== played.some(play => suitOf(play.card) === 'H')) return false
  // HE-5: a seat that did not follow suit must not hold that suit now (passing is over, so its hand only shrank).
  for (const trick of [...tricks, ...(current ? [current] : [])]) {
    const led = suitOf(trick.plays[0].card)
    if (trick.plays.some(play => suitOf(play.card) !== led && r.hands[play.seat].some(card => suitOf(card) === led))) return false
  }
  // Hand sizes: 13 less one per completed trick, and one less again for seats already in the current trick.
  if (SEATS.some(s => r.hands[s].length !== HAND_SIZE - tricks.length - (current?.plays.some(play => play.seat === s) ? 1 : 0))) return false

  if (state.phase === 'playing') {
    if (r.end !== null || tricks.length === HAND_SIZE) return false
    if (current) return r.turn === nextSeat(current.plays[current.plays.length - 1].seat)
    return tricks.length === 0 ? r.hands[r.turn].includes('2C') : r.turn === tricks[tricks.length - 1].winner
  }
  if (tricks.length !== HAND_SIZE || current || !object(r.end)) return false
  const end = scoreHand(takenPoints(tricks))
  if (!numbers4(r.end.taken) || !numbers4(r.end.points) || r.end.taken.join() !== end.taken.join() ||
    r.end.points.join() !== end.points.join() || r.end.moon !== end.moon) return false
  if (state.history[r.number - 1].join() !== end.points.join()) return false
  return (state.phase === 'matchOver') === matchEnds(state.format, r.number, state.scores)
}
