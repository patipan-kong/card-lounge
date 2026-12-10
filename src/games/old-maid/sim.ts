import { rankOf, type Card } from '../../core/cards'
import { deriveSeed } from '../../core/rng'
import { stepAI } from '../../match/old-maid'
import { newMatch, oldMaidDeck } from './rules'
import type { Action, MatchState, PlayerCount } from './types'

const DECK = new Set<Card>(oldMaidDeck())

export interface Stats {
  rounds: number
  turns: number
  maxTurns: number
  losses: number[]
  humanActions: number
  aiActions: number
}
export interface Failure { seed: number; kind: 'correctness' | 'turnCap'; detail: string }

function sameCards(a: readonly Card[], b: readonly Card[]): boolean {
  return a.length === b.length && a.every((card, index) => b[index] === card)
}

export function checkStep(before: MatchState, action: Action, after: MatchState): void {
  const a = before.round, b = after.round
  if (!('seat' in action) || action.seat !== a.turn || !a.hands[a.turn].length) throw new Error('Invalid simulation actor')
  const seat = action.seat
  if (action.type === 'swap') throw new Error('Unexpected simulated swap')
  let removed: Card[] = []
  let added: Card[] = []
  let source = -1
  if (action.type === 'draw') {
    source = action.target
    let expected = (seat + 1) % a.hands.length
    while (expected !== seat && a.hands[expected].length === 0) expected = (expected + 1) % a.hands.length
    const card = a.hands[source]?.[action.index]
    if (!card || a.phase !== 'draw' || source !== expected || source === seat || b.turns !== a.turns + 1 ||
      b.pairs.length !== a.pairs.length) throw new Error('Invalid hidden draw')
    added = [card]
  } else {
    const [x, y] = action.cards
    if ((a.phase !== 'pair' && a.phase !== 'initial') || x === y || rankOf(x) !== rankOf(y) ||
      !a.hands[seat].includes(x) || !a.hands[seat].includes(y) || b.turns !== a.turns ||
      b.pairs.length !== a.pairs.length + 1 || !sameCards(b.pairs.at(-1)!, action.cards)) throw new Error('Invalid discard')
    removed = action.cards
  }
  // Each move changes only the named cards. With an intact initial deck this conserves all 51 cards.
  for (let id = 0; id < a.hands.length; id++) {
    const was = a.hands[id], now = b.hands[id]
    const expected = id === seat ? [...was.filter(card => !removed.includes(card)), ...added]
      : id === source && action.type === 'draw' ? was.filter((_, index) => index !== action.index) : null
    if (!expected) {
      if (now !== was && !sameCards(was, now)) throw new Error('Unrelated hand changed')
      continue
    }
    const same = id === 0 ? sameCards(now, expected)
      : now.length === expected.length && new Set(now).size === now.length && now.every(card => expected.includes(card))
    if (!same) throw new Error('Invalid transfer or discard')
  }
  if (a.pairs.some((pair, index) => pair !== b.pairs[index] && !sameCards(pair, b.pairs[index]))) throw new Error('Discard history changed')
  const count = b.hands.reduce((n, hand) => n + hand.length, 0)
  if (count === 1) {
    const loser = b.hands.findIndex(hand => hand.length)
    const queen = b.hands[loser][0]
    const result = after.history.at(-1)
    if (b.phase !== 'done' || b.target !== null || b.turn !== loser || rankOf(queen) !== 'Q' ||
      result?.loser !== loser || result.queen !== queen || after.phase !== 'roundOver' ||
      after.history.length !== before.history.length + 1 ||
      after.scores.some((score, id) => score !== before.scores[id] + Number(id === loser))) throw new Error('Invalid final Queen or penalty')
    return
  }
  if (after.phase !== 'playing' || after.history !== before.history || after.scores !== before.scores) throw new Error('Premature scoring')
  const hasPair = (hand: Card[]) => new Set(hand.map(rankOf)).size !== hand.length
  if (a.phase === 'initial') {
    for (let i = 0; i < b.hands.length; i++) {
      const id = (b.start + i) % b.hands.length
      if (!hasPair(b.hands[id])) continue
      if (b.phase !== 'initial' || b.turn !== id || b.target !== null) throw new Error('Initial pairs bypassed')
      return
    }
  } else if (action.type === 'draw' && hasPair(b.hands[seat])) {
    if (b.phase !== 'pair' || b.turn !== seat || b.target !== null) throw new Error('Required pair bypassed')
    return
  }
  const anchor = a.phase === 'initial' ? b.start : (seat + 1) % b.hands.length
  let next = anchor
  while (!b.hands[next].length) next = (next + 1) % b.hands.length
  let target = (next + 1) % b.hands.length
  while (target !== next && !b.hands[target].length) target = (target + 1) % b.hands.length
  if (target === next || b.phase !== 'draw' || b.turn !== next || b.target !== target || b.hands.some(hasPair)) {
    throw new Error('Invalid next turn or draw target')
  }
}

export function simulate(playerCount: PlayerCount, rounds: number, baseSeed: number, cap = 1_000) {
  const stats: Stats = { rounds: 0, turns: 0, maxTurns: 0, losses: Array(playerCount).fill(0), humanActions: 0, aiActions: 0 }
  const failures: Failure[] = []
  for (let i = 0; i < rounds; i++) {
    const seed = deriveSeed(baseSeed, i)
    try {
      let state = newMatch({ playerCount, format: 'standard', seed })
      const initial = state.round.hands.flat()
      if (initial.length !== 51 || new Set(initial).size !== 51 || initial.some(card => !DECK.has(card))) throw new Error('Invalid dealt deck')
      while (state.phase === 'playing') {
        if (state.round.phase === 'draw' && state.round.turns >= cap) break
        const before = state
        const { state: after, action } = stepAI(state)
        checkStep(before, action, after)
        const sameInitialSeat = before.round.phase === 'initial' && after.round.phase === 'initial' &&
          before.round.turn === after.round.turn
        if (before.round.turn === 0) stats.humanActions++
        else if (!sameInitialSeat) stats.aiActions++ // The UI groups an AI's initial discards.
        state = after
      }
      if (state.phase === 'playing') {
        failures.push({ seed, kind: 'turnCap', detail: `Exceeded ${cap} draws` })
        continue
      }
      stats.rounds++
      stats.turns += state.round.turns
      stats.maxTurns = Math.max(stats.maxTurns, state.round.turns)
      stats.losses[state.history[0].loser]++
    } catch (error) {
      failures.push({ seed, kind: 'correctness', detail: String(error) })
      break
    }
  }
  return { stats, failures }
}

export const estimateMinutes = (stats: Stats, rounds: number, aiSeconds: number) =>
  ((stats.humanActions * 2.5 + stats.aiActions * aiSeconds) / stats.rounds + 5) * rounds / 60
