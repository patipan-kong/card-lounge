// Seeded simulation: four computer seats play whole matches while every invariant is checked after every action.
// Correctness failures (illegal moves, lost cards, non-termination, wrong scores) are separated from balance stats.
import { isCompleteDeck, rankOf } from '../../core/cards'
import { deriveSeed } from '../../core/rng'
import { stepAI, type Chooser } from '../../match/controller'
import { SEATS } from '../../match/result'
import { chooseAction, chooseRandomAction } from './ai'
import { allCards, applyAction, legalActions, matchResult, newMatch, topCard } from './rules'
import { ROUNDS, type Format, type MatchState } from './types'

/** Diagnostic safeguard only (A-35): the live game has no cap. */
export const TURN_CAP = 1000

export interface Failure { seed: number; round: number; kind: 'exception' | 'invariant' | 'turnCap'; message: string }

export interface SimStats {
  matches: number
  rounds: number
  actions: number
  /** Actions taken by seat 0, to estimate how often a human acts. */
  seat0Actions: number
  turns: number
  maxTurns: number
  blocked: number
  reshuffles: number
  roundsWithReshuffle: number
  /** Rounds won by going out, per seat. */
  roundWins: number[]
  /** Penalty scored per seat, summed over rounds. */
  penalties: number[]
  /** Match placements of 1 (including shared), per seat. */
  matchWins: number[]
  placementSum: number[]
  /** Penalty scored by players who did not go out, summed, and how many such scores. */
  loserPenalty: number
  loserCount: number
}

export interface SimOptions {
  baseSeed: number
  format: Format
  /** Stop after at least this many rounds (whole matches are always completed). */
  rounds: number
  /** Chooser per seat; defaults to the AI for all four. */
  players?: Chooser[]
}

function check(state: MatchState, previous: MatchState): string | null {
  if (!isCompleteDeck(allCards(state))) return 'deck is not complete'
  const round = state.round
  if (state.phase === 'playing') {
    for (const seat of SEATS) {
      const count = legalActions(state, seat).length
      if (seat === round.turn ? count === 0 : count !== 0) return `seat ${seat} has ${count} legal actions on seat ${round.turn}'s turn`
    }
    if (round.hands.some(hand => hand.length === 0)) return 'an empty hand while the round is in play'
    if (round.drawn && !round.hands[round.turn].includes(round.drawn)) return 'drawn card not in hand'
  }
  const eightOnTop = rankOf(topCard(round)) === '8'
  if (round.chosenSuit !== null && !eightOnTop) return 'chosen suit without an 8 on top'
  if (eightOnTop && round.end === null && round.chosenSuit === null) return 'an 8 on top without a chosen suit'
  const totals = SEATS.map(seat => state.history.reduce((sum, row) => sum + row[seat], 0))
  if (totals.some((total, seat) => total !== state.scores[seat])) return 'scores differ from round history'
  if (round.end) {
    const expected = round.hands.map(hand => hand.reduce((sum, card) => sum + penaltyValue(card), 0))
    if (expected.some((value, seat) => value !== round.end!.penalties[seat])) return 'round penalties differ from hands'
    if (round.end.reason === 'out' && round.hands[round.end.winner!].length !== 0) return 'winner still holds cards'
  }
  if (state.history.length > ROUNDS[state.format]) return 'too many rounds'
  if (previous.phase === 'matchOver') return 'action after match over'
  return null
}

// Recomputed independently of rules.ts so a scoring bug in the engine cannot hide itself.
const penaltyValue = (card: string) => {
  const rank = card[0]
  return rank === '8' ? 50 : rank === 'A' ? 1 : 'TJQK'.includes(rank) ? 10 : Number(rank)
}

export function simulate(options: SimOptions): { failures: Failure[]; stats: SimStats } {
  const players = options.players ?? [chooseAction, chooseAction, chooseAction, chooseAction]
  const failures: Failure[] = []
  const stats: SimStats = {
    matches: 0, rounds: 0, actions: 0, seat0Actions: 0, turns: 0, maxTurns: 0, blocked: 0, reshuffles: 0,
    roundsWithReshuffle: 0, roundWins: [0, 0, 0, 0], penalties: [0, 0, 0, 0], matchWins: [0, 0, 0, 0],
    placementSum: [0, 0, 0, 0], loserPenalty: 0, loserCount: 0,
  }

  for (let index = 0; stats.rounds < options.rounds; index++) {
    const seed = deriveSeed(options.baseSeed, 1000 + index)
    let state = newMatch({ format: options.format, seed }).state
    const fail = (kind: Failure['kind'], message: string) => failures.push({ seed, round: state.round.number, kind, message })
    try {
      while (state.phase !== 'matchOver') {
        const previous = state
        if (state.phase === 'roundOver') {
          state = applyAction(state, { type: 'nextRound' }).state
        } else {
          const seat = state.round.turn
          state = stepAI(state, players[seat]).state
          stats.actions++
          if (seat === 0) stats.seat0Actions++
          if (state.round.turns > TURN_CAP) { fail('turnCap', `round exceeded ${TURN_CAP} turns`); break }
        }
        const problem = check(state, previous)
        if (problem) { fail('invariant', problem); break }
        if (state.round.end && previous.round.end === null) {
          const round = state.round
          const end = round.end!
          stats.rounds++
          stats.turns += round.turns
          stats.maxTurns = Math.max(stats.maxTurns, round.turns)
          stats.reshuffles += round.reshuffles
          if (round.reshuffles) stats.roundsWithReshuffle++
          if (end.reason === 'blocked') stats.blocked++
          else stats.roundWins[end.winner!]++
          end.penalties.forEach((penalty, seat) => {
            stats.penalties[seat] += penalty
            if (seat !== end.winner) { stats.loserPenalty += penalty; stats.loserCount++ }
          })
        }
      }
    } catch (error) {
      fail('exception', error instanceof Error ? error.message : String(error))
    }
    const result = matchResult(state)
    if (result) {
      stats.matches++
      result.placements.forEach((placement, seat) => {
        stats.placementSum[seat] += placement
        if (placement === 1) stats.matchWins[seat]++
      })
    }
  }
  return { failures, stats }
}

export { chooseAction, chooseRandomAction }

/** Plain-text balance report for the console. */
export function report(title: string, stats: SimStats): string {
  const pct = (value: number, total: number) => `${(100 * value / Math.max(1, total)).toFixed(1)}%`
  const per = (value: number, total: number) => (value / Math.max(1, total)).toFixed(2)
  return [
    `== ${title} ==`,
    `matches ${stats.matches}, rounds ${stats.rounds}, actions ${stats.actions}`,
    `round wins by seat (going out): ${stats.roundWins.map(w => pct(w, stats.rounds)).join(' / ')}`,
    `blocked rounds: ${stats.blocked} (${per(stats.blocked * 1000, stats.rounds)} per 1,000)`,
    `rounds with a reshuffle: ${pct(stats.roundsWithReshuffle, stats.rounds)}, reshuffles per 1,000 rounds: ${per(stats.reshuffles * 1000, stats.rounds)}`,
    `turns per round: avg ${per(stats.turns, stats.rounds)}, max ${stats.maxTurns}`,
    `average penalty per round by seat: ${stats.penalties.map(p => per(p, stats.rounds)).join(' / ')}`,
    `average penalty of players who did not go out: ${per(stats.loserPenalty, stats.loserCount)}`,
    `match wins by seat (incl. shared): ${stats.matchWins.map(w => pct(w, stats.matches)).join(' / ')}`,
    `average placement by seat: ${stats.placementSum.map(p => per(p, stats.matches)).join(' / ')}`,
  ].join('\n')
}

/** Estimated minutes per match at Normal speed: AI actions about 0.8 s, human actions about 2.5 s, 5 s between rounds. */
export function estimatedMinutes(stats: SimStats, format: Format): number {
  const perRound = ((stats.actions - stats.seat0Actions) * 0.8 + stats.seat0Actions * 2.5) / Math.max(1, stats.rounds) + 5
  return perRound * ROUNDS[format] / 60
}
