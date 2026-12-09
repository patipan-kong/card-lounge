import { fullDeck, rankOf, type Card, type Rank } from '../../core/cards'
import { deriveSeed, nextInt, shuffle, STREAM } from '../../core/rng'
import { placementsFrom, type MatchResult } from '../../match/result'
import { ROUNDS, type Action, type Config, type GameEvent, type MatchState, type Pair, type PlayerView, type RoundState } from './types'

const partner: Record<Rank, Rank> = {
  A: '9', '2': '8', '3': '7', '4': '6', '5': '5', '6': '4', '7': '3', '8': '2', '9': 'A',
  T: 'T', J: 'J', Q: 'Q', K: 'K',
}

export const partnerRank = (rank: Rank): Rank => partner[rank]
export const isWild = (card: Card, indicator: Card) => card !== indicator && rankOf(card) === rankOf(indicator)

export function canPair(a: Card, b: Card, indicator: Card): boolean {
  return a !== b && a !== indicator && b !== indicator &&
    (isWild(a, indicator) || isWild(b, indicator) || partnerRank(rankOf(a)) === rankOf(b))
}

/** Pair the first remaining card in every possible way before ruling out a hand. */
export function winningPairs(hand: readonly Card[], indicator: Card): Pair[] | null {
  if (hand.length !== 6 || new Set(hand).size !== 6 || hand.includes(indicator)) return null
  function search(remaining: readonly Card[]): Pair[] | null {
    if (!remaining.length) return []
    const [first, ...rest] = remaining
    for (let index = 0; index < rest.length; index++) {
      if (!canPair(first, rest[index], indicator)) continue
      const pairs = search(rest.filter((_, candidate) => candidate !== index))
      if (pairs) return [[first, rest[index]], ...pairs]
    }
    return null
  }
  return search(hand)
}

function deal(rng: number, count: number, start: number, number: number): { round: RoundState; rng: number } {
  const [stock, next] = shuffle(fullDeck(), rng)
  const indicator = stock.pop()!
  const hands = Array.from({ length: count }, () => stock.splice(-5))
  hands[start].push(stock.pop()!)
  return {
    rng: next,
    round: { number, start, turn: start, phase: 'discard', hands, stock, discard: [], indicator, drawn: null, turns: 0 },
  }
}

export function newMatch(config: Config & { seed: number }): MatchState {
  const seed = config.seed >>> 0
  const [start, rng] = nextInt(deriveSeed(seed, STREAM.deal), config.playerCount)
  const dealt = deal(rng, config.playerCount, start, 1)
  return {
    game: 'sum-ten', format: config.format, playerCount: config.playerCount, seed, rng: dealt.rng,
    aiRng: deriveSeed(seed, STREAM.ai), phase: 'playing', scores: Array(config.playerCount).fill(0),
    history: [], round: dealt.round,
  }
}

export const toAct = (state: MatchState): number | null => state.phase === 'playing' ? state.round.turn : null
export const topDiscard = (round: RoundState): Card | null => round.discard.at(-1) ?? null

export function legalActions(state: MatchState, seat: number): Action[] {
  if (state.phase === 'roundOver') return seat === 0 ? [{ type: 'nextRound' }] : []
  const round = state.round
  if (state.phase !== 'playing' || round.turn !== seat) return []
  const actions: Action[] = []
  if (round.phase === 'draw') {
    if (round.stock.length || round.discard.length > 1) actions.push({ type: 'draw', seat })
    if (round.discard.length) actions.push({ type: 'take', seat })
  } else {
    if (winningPairs(round.hands[seat], round.indicator)) actions.push({ type: 'knock', seat })
    for (const card of round.hands[seat]) actions.push({ type: 'discard', seat, card })
  }
  return actions
}

export function applyAction(previous: MatchState, action: Action): { state: MatchState; events: GameEvent[] } {
  const seat = 'seat' in action ? action.seat : 0
  if (!legalActions(previous, seat).some(legal => legal.type === action.type &&
    (legal.type !== 'discard' || (action.type === 'discard' && legal.card === action.card)))) {
    throw new Error(`Illegal Sum Ten action ${JSON.stringify(action)}`)
  }

  const state = { ...previous }
  const events: GameEvent[] = []
  if (action.type === 'nextRound') {
    const dealt = deal(state.rng, state.playerCount, state.history.at(-1)!.winner, state.round.number + 1)
    return { state: { ...state, ...dealt, phase: 'playing' }, events: [{ type: 'deal' }] }
  }

  // Only the current hand changes. The prior snapshot must remain usable by the save and UI.
  const round = state.round = { ...state.round }
  switch (action.type) {
    case 'draw':
    case 'take': {
      if (action.type === 'draw' && !round.stock.length) {
        const [stock, rng] = shuffle(round.discard.slice(0, -1), state.rng)
        round.stock = stock
        state.rng = rng
        round.discard = round.discard.slice(-1)
        events.push({ type: 'recycle' })
      }
      const card = action.type === 'take' ? topDiscard(round)! : round.stock.at(-1)!
      if (action.type === 'take') round.discard = round.discard.slice(0, -1)
      else round.stock = round.stock.slice(0, -1)
      round.hands = round.hands.map((hand, index) => index === seat ? [...hand, card] : hand)
      round.drawn = { source: action.type === 'take' ? 'take' : 'stock', card }
      round.phase = 'discard'
      break
    }
    case 'discard':
      round.hands = round.hands.map((hand, index) => index === seat ? hand.filter(card => card !== action.card) : hand)
      round.discard = [...round.discard, action.card]
      round.turn = (round.turn + 1) % state.playerCount
      round.phase = 'draw'
      round.drawn = null
      round.turns++
      break
    case 'knock': {
      const pairs = winningPairs(round.hands[seat], round.indicator)!
      state.history = [...state.history, { winner: seat, indicator: round.indicator, pairs }]
      state.scores = state.scores.map((score, index) => score + Number(index === seat))
      state.phase = round.number === ROUNDS[state.format] ? 'matchOver' : 'roundOver'
      round.turns++
      events.push({ type: 'roundEnd' })
      break
    }
  }
  return { state, events }
}

export function playerView(state: MatchState, seat: number): PlayerView {
  const round = state.round
  return {
    seat, hand: [...round.hands[seat]], handSizes: round.hands.map(hand => hand.length),
    indicator: round.indicator, stockSize: round.stock.length, discard: [...round.discard],
    drawn: round.turn === seat && round.drawn ? { ...round.drawn } : null,
    turn: round.turn, legal: legalActions(state, seat),
  }
}

export function matchResult(state: MatchState): MatchResult | null {
  if (state.phase !== 'matchOver') return null
  return { scores: [...state.scores], placements: placementsFrom(state.scores.map(score => [-score])) }
}
