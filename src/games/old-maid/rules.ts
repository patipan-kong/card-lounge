import { fullDeck, rankOf, type Card } from '../../core/cards'
import { deriveSeed, nextInt, shuffle, STREAM } from '../../core/rng'
import { placementsFrom } from '../../match/result'
import { ROUNDS } from '../../match/dynamic-config'
import type { Action, Config, GameEvent, MatchState, Pair, PlayerView, RoundState } from './types'

const HAND_ORDER_STREAM = 4
const DECK = fullDeck().filter(card => card !== 'QC')
export const oldMaidDeck = () => [...DECK]
export const isPair = (a: Card, b: Card) => a !== b && rankOf(a) === rankOf(b)

export function findPair(hand: readonly Card[]): Pair | null {
  const seen = new Map<string, Card>()
  for (const card of hand) {
    const rank = rankOf(card)
    const first = seen.get(rank)
    if (first !== undefined) return [first, card]
    seen.set(rank, card)
  }
  return null
}

export function nextActive(hands: readonly Card[][], seat: number): number | null {
  for (let distance = 1; distance < hands.length; distance++) {
    const next = (seat + distance) % hands.length
    if (hands[next].length) return next
  }
  return null
}

function beginDraw(round: RoundState, seat: number): RoundState {
  const target = nextActive(round.hands, seat)
  if (target === null) throw new Error('Old Maid draw requires a second active seat')
  return { ...round, phase: 'draw', turn: seat, target }
}

function advanceInitial(round: RoundState, from: number): RoundState {
  // Seats finish initial pairs clockwise. The first eligible normal turn still belongs to the starter.
  for (let distance = from; distance < round.hands.length; distance++) {
    const seat = (round.start + distance) % round.hands.length
    if (findPair(round.hands[seat])) return { ...round, turn: seat }
  }
  if (round.pairs.length === 25) return { ...round, phase: 'done', turn: round.hands.findIndex(hand => hand.length) }
  const first = round.hands[round.start].length ? round.start : nextActive(round.hands, round.start)!
  return beginDraw(round, first)
}

export function dealtHands(count: number, start: number, seed: number) {
  const [deck, rng] = shuffle(DECK, seed)
  const hands: Card[][] = Array.from({ length: count }, () => [])
  deck.forEach((card, index) => hands[(start + index) % count].push(card))
  return { hands, rng }
}

function deal(state: Omit<MatchState, 'round'>, start: number): Step {
  const { hands, rng } = dealtHands(state.playerCount, start, state.rng)
  const round = advanceInitial({
    number: state.history.length + 1, start, turn: start, target: null, phase: 'initial', hands, pairs: [], turns: 0,
  }, 0)
  return { state: { ...state, rng, phase: 'playing', round }, events: [{ type: 'deal' }] }
}

export function newMatch(config: Config & { seed: number }): MatchState {
  const [start, rng] = nextInt(deriveSeed(config.seed, STREAM.deal), config.playerCount)
  return deal({
    ...config, game: 'old-maid', rng, aiRng: deriveSeed(config.seed, STREAM.ai), phase: 'playing',
    scores: Array<number>(config.playerCount).fill(0), history: [],
  }, start).state
}

export function toAct(state: MatchState): number | null {
  return state.phase === 'playing' ? state.round.turn : null
}

export function canSwap(state: MatchState, seat: number): boolean {
  return state.phase === 'playing' && seat === 0 && state.round.turn === 0
}

export function playerView(state: MatchState, seat: number): PlayerView {
  const { phase, target, turn, hands } = state.round
  return {
    seat, hand: hands[seat], phase,
    draw: state.phase === 'playing' && seat === turn && phase === 'draw' && target !== null
      ? { target, count: hands[target].length } : null,
  }
}

type Step = { state: MatchState; events: GameEvent[] }

function updateRound(state: MatchState, round: RoundState): Step {
  if (round.phase !== 'done') return { state: { ...state, round }, events: [] }
  const loser = round.hands.findIndex(hand => hand.length)
  const queen = round.hands[loser][0]
  if (rankOf(queen) !== 'Q') throw new Error('Old Maid final card must be a Queen')
  const history = [...state.history, { loser, queen }]
  const scores = state.scores.map((score, seat) => score + Number(seat === loser))
  const phase = history.length === ROUNDS[state.format] ? 'matchOver' : 'roundOver'
  return { state: { ...state, phase, round: { ...round, turn: loser, target: null }, history, scores }, events: [{ type: 'roundEnd' }] }
}

function shuffleAiHands(state: MatchState, hands: Card[][], affected: readonly number[]): MatchState {
  // Keep the deal stream unchanged so existing saves retain their future seeded deals.
  let handRng = state.handRng ?? deriveSeed(state.seed, HAND_ORDER_STREAM)
  for (const seat of affected) {
    if (seat === 0 || hands[seat].length < 2) continue
    ;[hands[seat], handRng] = shuffle(hands[seat], handRng)
  }
  return handRng === state.handRng ? state : { ...state, handRng }
}

function afterDraw(round: RoundState, seat: number): RoundState {
  if (round.pairs.length === 25) return { ...round, phase: 'done' }
  return beginDraw(round, nextActive(round.hands, seat)!)
}

export function applyAction(state: MatchState, action: Action): Step {
  const unchanged = { state, events: [] }
  if (action.type === 'nextRound') {
    return state.phase === 'roundOver' ? deal(state, state.history.at(-1)!.loser) : unchanged
  }
  const { round } = state
  const { seat } = action
  if (state.phase !== 'playing' || seat !== round.turn) return unchanged
  const hands = [...round.hands]
  const hand = hands[seat]
  if (action.type === 'draw') {
    const { target, index } = action
    if (round.phase !== 'draw' || target !== round.target || !Number.isInteger(index) || index < 0 || index >= hands[target].length) return unchanged
    const source = hands[target]
    hands[seat] = [...hand, source[index]]
    hands[target] = source.filter((_, position) => position !== index)
    const shuffled = shuffleAiHands(state, hands, [seat, target])
    const drawn = { ...round, hands, target: null, turns: round.turns + 1 }
    return updateRound(shuffled, findPair(hands[seat]) ? { ...drawn, phase: 'pair' } : afterDraw(drawn, seat))
  }
  const [a, b] = action.cards
  const i = hand.indexOf(a), j = hand.indexOf(b)
  if (i < 0 || j < 0 || i === j) return unchanged
  if (action.type === 'swap') {
    if (!canSwap(state, seat)) return unchanged
    const ordered = [...hand]
    ordered[i] = b
    ordered[j] = a
    hands[seat] = ordered
    return updateRound(state, { ...round, hands })
  }
  if ((round.phase !== 'initial' && round.phase !== 'pair') || !isPair(a, b)) return unchanged
  hands[seat] = hand.filter(card => card !== a && card !== b)
  const shuffled = shuffleAiHands(state, hands, [seat])
  const discarded = { ...round, hands, pairs: [...round.pairs, action.cards] }
  if (round.phase === 'initial') {
    const offset = (seat - round.start + hands.length) % hands.length
    return updateRound(shuffled, advanceInitial(discarded, offset))
  }
  return updateRound(shuffled, afterDraw(discarded, seat))
}

export const matchResult = (state: MatchState) => placementsFrom(state.scores.map(score => [score]))
