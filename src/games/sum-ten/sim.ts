import { isCompleteDeck } from '../../core/cards'
import { deriveSeed } from '../../core/rng'
import { stepAI, type Chooser } from '../../match/sum-ten'
import { applyAction, canPair, newMatch, topDiscard } from './rules'
import type { Action, Config, GameEvent, MatchState } from './types'

export const TURN_CAP = 1000

export interface Stats {
  rounds: number
  turns: number
  maxTurns: number
  recycledRounds: number
  recycles: number
  sameCardReturns: number
  humanActions: number
  aiActions: number
  wins: number[]
}

export interface Failure { seed: number; round: number; kind: 'invariant' | 'exception' | 'turnCap'; message: string }

function check(before: MatchState, next: MatchState, action: Action, events: GameEvent[]): string | null {
  const round = next.round
  const prior = before.round
  if (!isCompleteDeck([round.indicator, ...round.stock, ...round.discard, ...round.hands.flat()])) return 'card conservation'
  if (round.hands.some((hand, seat) => hand.length !== (round.phase === 'discard' && round.turn === seat ? 6 : 5))) return 'hand sizes'
  if (action.type === 'nextRound') {
    if (round.turn !== before.history.at(-1)?.winner || round.number !== prior.number + 1) return 'next-round leader'
  } else if (round.indicator !== prior.indicator) return 'indicator changed during a round'
  if (action.type === 'take' && (round.drawn?.card !== topDiscard(prior) ||
    round.discard.length !== prior.discard.length - 1 || round.stock.length !== prior.stock.length)) return 'wrong discard taken'
  if (action.type === 'draw' && (round.discard.at(-1) !== prior.discard.at(-1) || round.phase !== 'discard')) return 'draw changed the pickup'
  if (events.some(event => event.type === 'recycle')) {
    const recycled = new Set([...round.stock, round.drawn?.card])
    if (prior.stock.length || round.discard.length !== 1 || recycled.size !== prior.discard.length - 1 ||
      prior.discard.slice(0, -1).some(card => !recycled.has(card))) return 'recycle used the wrong cards'
  }
  if (action.type === 'discard' && (round.turn !== (prior.turn + 1) % next.playerCount ||
    round.phase !== 'draw' || topDiscard(round) !== action.card || round.drawn !== null)) return 'discard transition'
  if (action.type === 'knock') {
    const result = next.history.at(-1)!
    const revealed = result.pairs.flat()
    if (result.winner !== action.seat || result.indicator !== round.indicator || new Set(revealed).size !== 6 ||
      revealed.some(card => !round.hands[action.seat].includes(card)) ||
      result.pairs.some(([a, b]) => !canPair(a, b, round.indicator))) return 'invalid knock reveal'
  }
  if (next.scores.some((score, seat) => score !== before.scores[seat] +
    Number(action.type === 'knock' && action.seat === seat))) return 'wrong score'
  if (next.history.length !== before.history.length + Number(action.type === 'knock')) return 'wrong round history'
  if ((next.phase !== 'playing') !== (action.type === 'knock')) return 'wrong match phase'
  return null
}

export function simulate(config: Config & { baseSeed: number; rounds: number; players?: Chooser[] }): { stats: Stats; failures: Failure[] } {
  const stats: Stats = {
    rounds: 0, turns: 0, maxTurns: 0, recycledRounds: 0, recycles: 0, sameCardReturns: 0,
    humanActions: 0, aiActions: 0, wins: Array(config.playerCount).fill(0),
  }
  // A requested round count need not be a multiple of the format length. Finish the round at the boundary.
  for (let index = 0; stats.rounds < config.rounds; index++) {
    const seed = deriveSeed(config.baseSeed, 1000 + index)
    let state = newMatch({ ...config, seed })
    const fail = (kind: Failure['kind'], message: string) => ({
      stats, failures: [{ seed, round: state.round.number, kind, message }],
    })
    let recycled = false
    try {
      while (state.phase !== 'matchOver' && stats.rounds < config.rounds) {
        const before = state
        const step = state.phase === 'roundOver'
          ? { ...applyAction(state, { type: 'nextRound' }), action: { type: 'nextRound' } as const }
          : stepAI(state, config.players?.[state.round.turn])
        state = step.state
        const problem = check(before, state, step.action, step.events)
        if (problem) return fail('invariant', problem)
        if (state.round.turns >= TURN_CAP) return fail('turnCap', `round reached ${TURN_CAP} turns`)
        if ('seat' in step.action) {
          if (step.action.seat === 0) stats.humanActions++
          else stats.aiActions++
        }
        if (step.events.some(event => event.type === 'recycle')) {
          stats.recycles++
          recycled = true
        }
        if (step.action.type === 'discard' && before.round.drawn?.source === 'take' &&
          step.action.card === before.round.drawn.card) stats.sameCardReturns++
        if (step.action.type === 'knock') {
          stats.rounds++
          stats.turns += state.round.turns
          stats.maxTurns = Math.max(stats.maxTurns, state.round.turns)
          stats.wins[step.action.seat]++
          stats.recycledRounds += Number(recycled)
          recycled = false
        }
      }
    } catch (error) {
      return fail('exception', error instanceof Error ? error.message : String(error))
    }
  }
  return { stats, failures: [] }
}

export function estimatedMinutes(stats: Stats, rounds: number): number {
  return ((stats.humanActions * 2.5 + stats.aiActions * 0.85) / stats.rounds + 5) * rounds / 60
}
