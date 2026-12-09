// Structural validation of a saved President MatchState. A save that fails is discarded, never repaired.
import { isCard, isCompleteDeck, rankOf, type Card } from '../../core/cards'
import { isSeed } from '../../core/rng'
import { SEATS, type Seat } from '../../match/result'
import { allCards, currentPlay, follows } from './rules'
import { FORMATS, HAND_SIZE, ROUND_POINTS, ROUNDS, type MatchState, type Play } from './types'

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const seat = (value: unknown): value is Seat => SEATS.includes(value as Seat)
const numbers4 = (value: unknown): value is number[] => Array.isArray(value) && value.length === 4 && value.every(natural)
const cards = (value: unknown): value is Card[] => Array.isArray(value) && value.every(isCard)
const isOrder = (value: unknown): value is Seat[] => Array.isArray(value) && value.length === 4 && value.every(seat) && new Set(value).size === 4
const pointsOf = (order: Seat[]) => { const points = [0, 0, 0, 0]; order.forEach((s, place) => { points[s] = ROUND_POINTS[place] }); return points }
const isPlay = (value: unknown): value is Play => object(value) && seat(value.seat) && cards(value.cards) &&
  value.cards.length >= 1 && value.cards.length <= 4 && value.cards.every(card => rankOf(card) === rankOf((value.cards as Card[])[0]))

/** PR-13: who gives how many cards to whom at each exchange step, from last round's finishing order. */
function expectedTransfer(roles: Seat[], step: number): { from: Seat; to: Seat; count: number } | undefined {
  const [first, second, third, fourth] = roles
  return [
    { from: fourth, to: first, count: 2 }, { from: first, to: fourth, count: 2 },
    { from: third, to: second, count: 1 }, { from: second, to: third, count: 1 },
  ][step - 1]
}

export function isValidPresidentState(value: unknown): value is MatchState {
  if (!object(value) || value.game !== 'president' || !FORMATS.includes(value.format as never)) return false
  if (!isSeed(value.seed) || !isSeed(value.rng) || !isSeed(value.aiRng)) return false
  if (!['exchange', 'playing', 'roundOver', 'matchOver'].includes(value.phase as string)) return false
  if (!numbers4(value.scores) || !Array.isArray(value.history) || !value.history.every(numbers4)) return false
  const round = value.round
  if (!object(round) || !natural(round.number) || round.number < 1 || !natural(round.actions)) return false
  if (!Array.isArray(round.hands) || round.hands.length !== 4 || !round.hands.every(cards)) return false
  if (!Array.isArray(round.played) || !round.played.every(isPlay) || !Array.isArray(round.pile) || !round.pile.every(isPlay)) return false
  if (!Array.isArray(round.transfers) || !Array.isArray(round.finished) || !round.finished.every(seat)) return false
  if (new Set(round.finished).size !== round.finished.length || round.finished.length > 3) return false
  if (!Array.isArray(round.passed) || round.passed.length !== 4 || !round.passed.every(flag => typeof flag === 'boolean')) return false
  if (!seat(round.turn) || !(round.roles === null || isOrder(round.roles))) return false

  const state = value as unknown as MatchState
  const r = state.round
  if (r.number > ROUNDS[state.format] || !isCompleteDeck(allCards(state))) return false
  // Every completed round awards 3, 2, 1 and 0 once each; the totals are their sum.
  if (state.history.some(row => [...row].sort().join() !== '0,1,2,3')) return false
  if (state.scores.some((score, s) => score !== state.history.reduce((sum, row) => sum + row[s], 0))) return false

  // Exchange roles are last round's finishing order, and every transfer follows PR-13.
  if ((r.roles === null) !== (r.number === 1)) return false
  if (r.roles && pointsOf(r.roles).join() !== state.history[r.number - 2]?.join()) return false
  const transfers = r.transfers as unknown[]
  const handSizes = SEATS.map(() => HAND_SIZE)
  for (let i = 0; i < transfers.length; i++) {
    const move = transfers[i]
    if (!r.roles || !object(move) || move.step !== i + 1 || !cards(move.cards)) return false
    const expected = expectedTransfer(r.roles, move.step)
    if (!expected || move.from !== expected.from || move.to !== expected.to || move.cards.length !== expected.count) return false
    handSizes[expected.from] -= expected.count
    handSizes[expected.to] += expected.count
  }
  const exchangeDone = r.number === 1 ? transfers.length === 0 : transfers.length === 4
  if (state.phase === 'exchange') {
    if (!r.roles || (transfers.length !== 1 && transfers.length !== 3)) return false
    if (r.turn !== (transfers.length === 1 ? r.roles[0] : r.roles[1])) return false
    if (r.played.length || r.pile.length || r.finished.length || r.passed.some(Boolean)) return false
    if (r.hands.some((hand, seat) => hand.length !== handSizes[seat])) return false
    return state.history.length === r.number - 1 && r.end === null
  }
  if (!exchangeDone) return false

  // The pile is the tail of the round's plays, each beating or cutting the one before (PR-6, PR-18).
  const tail = r.played.slice(r.played.length - r.pile.length)
  if (r.pile.length > r.played.length || r.pile.some((play, i) => play.seat !== tail[i].seat || play.cards.join() !== tail[i].cards.join())) return false
  if (r.pile.some((play, i) => !follows(play.cards, i ? r.pile[i - 1] : null))) return false
  // Seats that are out have no cards, and only they.
  if (SEATS.some(s => (r.hands[s].length === 0) !== r.finished.includes(s))) return false

  if (state.phase === 'playing') {
    if (r.end !== null || state.history.length !== r.number - 1 || r.finished.length === 3) return false
    if (r.hands[r.turn].length === 0 || r.passed[r.turn] || currentPlay(r)?.seat === r.turn) return false
    if (r.pile.length === 0 && r.passed.some(Boolean)) return false
    return true
  }
  const end = r.end
  if (!object(end) || !isOrder(end.order) || !numbers4(end.points) || r.finished.length !== 3) return false
  if (end.order.slice(0, 3).join() !== r.finished.join() || pointsOf(end.order).join() !== end.points.join()) return false
  if (state.history.length !== r.number || state.history[r.number - 1].join() !== end.points.join()) return false
  return (state.phase === 'matchOver') === (r.number === ROUNDS[state.format])
}
