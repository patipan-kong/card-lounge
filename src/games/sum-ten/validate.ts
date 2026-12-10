import { isCard, isCompleteDeck } from '../../core/cards'
import { isSeed } from '../../core/rng'
import { canPair } from './rules'
import { FORMATS, PLAYER_COUNTS, ROUNDS, type Format, type MatchState, type PlayerCount, type RoundResult } from './types'

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

function validResult(value: unknown, count: number): value is RoundResult {
  if (!record(value) || !natural(value.winner) || value.winner >= count || !isCard(value.indicator)) return false
  if (!Array.isArray(value.pairs) || value.pairs.length !== 3) return false
  const indicator = value.indicator
  return value.pairs.every(pair => Array.isArray(pair) && pair.length === 2 &&
    isCard(pair[0]) && isCard(pair[1]) && canPair(pair[0], pair[1], indicator)) &&
    new Set(value.pairs.flat()).size === 6
}

export function isValidSumTenState(value: unknown): value is MatchState {
  if (!record(value) || value.game !== 'sum-ten' || !FORMATS.includes(value.format as Format) ||
    !PLAYER_COUNTS.includes(value.playerCount as PlayerCount)) return false
  const format = value.format as Format
  const count = value.playerCount as PlayerCount
  if (!isSeed(value.seed) || !isSeed(value.rng) || !isSeed(value.aiRng)) return false
  if (value.phase !== 'playing' && value.phase !== 'roundOver' && value.phase !== 'matchOver') return false
  const live = value.phase === 'playing'
  const round = value.round
  if (!record(round) || !natural(round.number) || round.number < 1 || round.number > ROUNDS[format] ||
    !natural(round.start) || round.start >= count || !natural(round.turn) || round.turn >= count || !natural(round.turns)) return false
  if (!live && (value.phase === 'matchOver') !== (round.number === ROUNDS[format])) return false
  if ((round.phase !== 'draw' && round.phase !== 'discard') || !isCard(round.indicator)) return false
  if (!Array.isArray(round.stock) || !Array.isArray(round.discard) ||
    !Array.isArray(round.hands) || round.hands.length !== count || !round.hands.every(Array.isArray)) return false
  const hands = round.hands
  const turn = round.turn
  if (!round.hands.every((hand, seat) => hand.length === (round.phase === 'discard' && turn === seat ? 6 : 5))) return false
  if (!isCompleteDeck([round.indicator, ...round.hands.flat(), ...round.stock, ...round.discard])) return false
  if (!live && round.turns === 0) return false
  const priorTurns = live ? round.turns : round.turns - 1
  if (turn !== (round.start + priorTurns) % count) return false
  if (round.phase === 'draw') {
    if (!live || priorTurns === 0 || round.drawn !== null || !round.discard.length) return false
  } else if (round.drawn === null) {
    if (priorTurns !== 0 || round.discard.length) return false
  } else if (priorTurns === 0 || !record(round.drawn) ||
    (round.drawn.source !== 'stock' && round.drawn.source !== 'take') ||
    !isCard(round.drawn.card) || !hands[turn].includes(round.drawn.card)) return false

  if (!Array.isArray(value.history) || value.history.length !== round.number - Number(live) ||
    !value.history.every(result => validResult(result, count))) return false
  const expected = Array(count).fill(0)
  for (const { winner } of value.history) expected[winner]++
  if (!Array.isArray(value.scores) || value.scores.length !== count ||
    !value.scores.every((score, seat) => score === expected[seat])) return false
  if (round.number > 1 && round.start !== value.history[round.number - 2].winner) return false
  if (!live) {
    const result = value.history.at(-1)!
    if (result.winner !== turn || result.indicator !== round.indicator ||
      result.pairs.flat().some(card => !hands[turn].includes(card))) return false
  }
  return true
}
