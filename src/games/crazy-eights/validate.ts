// Structural validation of a saved Crazy Eights MatchState. A save that fails is discarded, never repaired.
import { isCard, isCompleteDeck, rankOf, SUITS } from '../../core/cards'
import { isSeed } from '../../core/rng'
import { allCards, handPenalty, isPlayable, topCard } from './rules'
import { FORMATS, ROUNDS, type MatchState } from './types'

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const seat = (value: unknown) => value === 0 || value === 1 || value === 2 || value === 3
const numbers4 = (value: unknown): value is number[] => Array.isArray(value) && value.length === 4 && value.every(natural)
const cards = (value: unknown) => Array.isArray(value) && value.every(isCard)

export function isValidMatchState(value: unknown): value is MatchState {
  if (!object(value) || value.game !== 'crazy-eights' || !FORMATS.includes(value.format as never)) return false
  if (!isSeed(value.seed) || !isSeed(value.rng) || !isSeed(value.aiRng)) return false
  if (!['playing', 'roundOver', 'matchOver'].includes(value.phase as string)) return false
  if (!numbers4(value.scores) || !Array.isArray(value.history) || !value.history.every(numbers4)) return false
  const round = value.round
  if (!object(round) || !natural(round.number) || round.number < 1) return false
  if (!seat(round.startSeat) || !seat(round.turn) || !natural(round.passes) || !natural(round.turns) || !natural(round.reshuffles)) return false
  if (!Array.isArray(round.hands) || round.hands.length !== 4 || !round.hands.every(cards)) return false
  if (!cards(round.stock) || !cards(round.discard) || (round.discard as unknown[]).length < 1) return false
  if (round.chosenSuit !== null && !SUITS.includes(round.chosenSuit as never)) return false
  if (round.drawn !== null && !isCard(round.drawn)) return false

  const state = value as unknown as MatchState
  const format = state.format
  if (!isCompleteDeck(allCards(state))) return false
  if (state.round.number > ROUNDS[format]) return false
  const totals = [0, 1, 2, 3].map(s => state.history.reduce((sum, row) => sum + row[s], 0))
  if (totals.some((total, s) => total !== state.scores[s])) return false
  const top = topCard(state.round)
  const { chosenSuit, drawn, hands, turn } = state.round
  if (chosenSuit !== null && rankOf(top) !== '8') return false

  if (state.phase === 'playing') {
    if (state.round.end !== null || state.history.length !== state.round.number - 1) return false
    if (state.round.hands.some(hand => hand.length === 0)) return false
    if (drawn !== null) {
      const hand = hands[turn]
      if (!hand.includes(drawn) || !isPlayable(drawn, top, chosenSuit) || state.round.passes !== 0) return false
      if (hand.some(card => card !== drawn && isPlayable(card, top, chosenSuit))) return false
    }
    if (state.round.passes > 3) return false
  } else {
    const end = state.round.end
    if (!object(end) || state.history.length !== state.round.number || state.round.drawn !== null) return false
    const final = state.history[state.history.length - 1]
    if (!numbers4(end.penalties) || end.penalties.some((p, s) => p !== handPenalty(hands[s]) || p !== final[s])) return false
    if (end.reason === 'out' ? !seat(end.winner) || state.round.hands[end.winner!].length !== 0 : end.reason !== 'blocked' || end.winner !== null) return false
    if ((state.phase === 'matchOver') !== (state.round.number === ROUNDS[format])) return false
  }
  if (rankOf(top) === '8' && (chosenSuit === null) !== (state.round.end?.reason === 'out')) return false
  return true
}
