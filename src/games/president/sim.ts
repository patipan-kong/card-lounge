// Seeded President simulation: four computer seats play whole matches while every invariant is checked after every
// action. Correctness failures (illegal moves, lost cards, non-termination, wrong scores) are kept apart from
// balance statistics. Checks recompute rank order and scoring here so an engine bug cannot hide itself.
import { isCompleteDeck, type Card } from '../../core/cards'
import { deriveSeed } from '../../core/rng'
import { stepAI, type Chooser } from '../../match/president'
import { nextSeat, SEATS } from '../../match/result'
import { chooseAction, chooseRandomAction } from './ai'
import { allCards, applyAction, legalActions, matchResult, newMatch } from './rules'
import { ACTION_CAP, ROUNDS, type Action, type Format, type MatchState } from './types'

export interface Failure { seed: number; round: number; kind: 'exception' | 'invariant' | 'actionCap'; message: string }

export interface SimStats {
  matches: number
  rounds: number
  /** Plays and passes (exchange gives not included). */
  actions: number
  maxActions: number
  /** Actions taken by seat 0, to estimate how often a human acts. */
  seat0Actions: number
  plays: number
  piles: number
  /** Round points per seat, summed. */
  points: number[]
  /** Rounds finished 1st, per seat. */
  firsts: number[]
  matchWins: number[]
  placementSum: number[]
  /** From round 2: rounds where last round's President finished 1st again, and where last round's Underdog finished 4th again. */
  presidentKept: number
  underdogStayed: number
  laterRounds: number
  /** PR-18 special cuts made: three of a kind on a single, four of a kind on a pair. */
  tripleCuts: number
  quadCuts: number
  /** Turns where the player to act could have cut, and rounds with at least one cut. */
  cutChances: number
  roundsWithCut: number
  /** Cuts answered by a higher combination of the cut's size before the pile cleared (V0.2.2). */
  cutsCountered: number
  /** Normal plays that beat a combination of the same rank on suit alone (V0.2.3). */
  suitBeats: number
}

export interface SimOptions {
  baseSeed: number
  format: Format
  /** Stop after at least this many rounds (whole matches are always completed). */
  rounds: number
  /** Chooser per seat; defaults to the AI for all four. */
  players?: Chooser[]
}

const ORDER = '3456789TJQKA2'
const value = (card: Card) => ORDER.indexOf(card[0])
/** V0.2.3 (PR-2): rank first, then suit C < D < H < S; a combination counts as its highest card. */
const strength = (cards: Card[]) => Math.max(...cards.map(card => value(card) * 4 + 'CDHS'.indexOf(card[1])))
const highest = (hand: Card[], count: number) =>
  [...hand].sort((a, b) => value(b) - value(a) || 'CDHS'.indexOf(b[1]) - 'CDHS'.indexOf(a[1])).slice(0, count).sort().join()

const countRank = (hand: Card[], rank: string) => hand.filter(card => card[0] === rank).length

/**
 * A play either beats the pile with the same size and a stronger combination, rank then highest suit (PR-2, PR-6), or is a special cut (PR-18): three of a
 * kind on a single or four on a pair, any rank. Returns 'cut', 'beat', or a problem.
 */
function classifyPlay(cards: Card[], top: Card[] | null): 'cut' | 'beat' | string {
  if (cards.some(card => card[0] !== cards[0][0])) return 'mixed ranks in one play'
  if (!top) return 'beat'
  if ((cards.length === 3 && top.length === 1) || (cards.length === 4 && top.length === 2)) return 'cut'
  return cards.length === top.length && strength(cards) > strength(top) ? 'beat' : 'a play neither beats nor cuts the pile'
}

function checkPileTransition(state: MatchState, previous: MatchState, action: Extract<Action, { type: 'play' | 'pass' }>): string | null {
  if (state.phase !== 'playing') return null
  const round = state.round
  const before = previous.round
  const last = action.type === 'play' ? action.seat : before.pile[before.pile.length - 1].seat
  // A player who still holds cards and has not passed gets a turn even if they can only pass.
  const waiting = SEATS.some(seat => seat !== last && before.hands[seat].length > 0 &&
    !before.passed[seat] && !(action.type === 'pass' && seat === action.seat))
  if (waiting) return round.pile.length ? null : 'pile cleared while an eligible player could still respond'

  if (round.pile.length) return 'pile stayed open with no eligible players'
  if (round.passed.some(Boolean)) return 'a pile clear did not reset pass locks'
  let leader = last
  while (round.hands[leader].length === 0) leader = nextSeat(leader)
  return round.turn === leader ? null : `seat ${round.turn} leads after a clear; expected ${leader}`
}

function check(state: MatchState, previous: MatchState): string | null {
  if (previous.phase === 'matchOver') return 'action after match over'
  if (!isCompleteDeck(allCards(state))) return 'deck is not complete'
  const round = state.round
  if (state.phase === 'exchange' || state.phase === 'playing') {
    for (const seat of SEATS) {
      const count = legalActions(state, seat).length
      if (seat === round.turn ? count === 0 : count !== 0) return `seat ${seat} has ${count} legal actions on seat ${round.turn}'s turn`
    }
  }
  if (state.phase === 'playing' || round.end) {
    if (SEATS.some(seat => (round.hands[seat].length === 0) !== round.finished.includes(seat))) return 'finished seats and empty hands differ'
  }
  if (state.phase === 'playing') {
    if (round.hands[round.turn].length === 0 || round.passed[round.turn]) return 'turn on a finished or passed seat'
    for (let i = 1; i < round.pile.length; i++) {
      const kind = classifyPlay(round.pile[i].cards, round.pile[i - 1].cards)
      if (kind !== 'beat' && kind !== 'cut') return 'a play on the pile neither beats nor cuts the one before'
    }
    if (round.pile.some(play => play.cards.some(card => card[0] !== play.cards[0][0]))) return 'mixed ranks in one play'
  }
  // Automatic exchange steps give the highest cards (PR-13, PR-14).
  for (const move of round.transfers.slice(previous.round.number === round.number ? previous.round.transfers.length : 0)) {
    if (move.step !== 1 && move.step !== 3) continue
    const before = [...round.hands[move.from], ...move.cards]
    if (highest(before, move.cards.length) !== [...move.cards].sort().join()) return `exchange step ${move.step} did not give the highest cards`
  }
  // PR-3: after the exchange, the previous 4th place leads.
  if (previous.phase === 'exchange' && state.phase === 'playing' && round.turn !== round.roles![3]) return 'wrong leader after the exchange'
  if (round.end) {
    const points = [0, 0, 0, 0]
    round.end.order.forEach((seat, place) => { points[seat] = 3 - place })
    if (points.join() !== round.end.points.join()) return 'round points differ from the finishing order'
    if (round.end.order.slice(0, 3).join() !== round.finished.join()) return 'finishing order differs'
  }
  const totals = SEATS.map(seat => state.history.reduce((sum, row) => sum + row[seat], 0))
  if (totals.some((total, seat) => total !== state.scores[seat])) return 'scores differ from round history'
  if (state.history.length > ROUNDS[state.format]) return 'too many rounds'
  return null
}

export function simulate(options: SimOptions): { failures: Failure[]; stats: SimStats } {
  const players = options.players ?? [chooseAction, chooseAction, chooseAction, chooseAction]
  const stats: SimStats = {
    matches: 0, rounds: 0, actions: 0, maxActions: 0, seat0Actions: 0, plays: 0, piles: 0,
    points: [0, 0, 0, 0], firsts: [0, 0, 0, 0], matchWins: [0, 0, 0, 0], placementSum: [0, 0, 0, 0],
    presidentKept: 0, underdogStayed: 0, laterRounds: 0, tripleCuts: 0, quadCuts: 0, cutChances: 0, roundsWithCut: 0,
    cutsCountered: 0, suitBeats: 0,
  }

  for (let index = 0; stats.rounds < options.rounds; index++) {
    const seed = deriveSeed(options.baseSeed, 1000 + index)
    let state = newMatch({ format: options.format, seed }).state
    let cutThisRound = false
    /** A cut is on the pile and nobody has answered it yet. */
    let openCut = false
    const fail = (kind: Failure['kind'], message: string) => ({ failures: [{ seed, round: state.round.number, kind, message }], stats })
    try {
      while (state.phase !== 'matchOver') {
        const previous = state
        if (state.phase === 'roundOver') {
          state = applyAction(state, { type: 'nextRound' }).state
        } else {
          const seat = state.round.turn
          const top = state.phase === 'playing' && state.round.pile.length ? state.round.pile[state.round.pile.length - 1].cards : null
          const need = top?.length === 1 ? 3 : top?.length === 2 ? 4 : 0
          if (need && [...'3456789TJQKA2'].some(rank => countRank(state.round.hands[seat], rank) >= need)) stats.cutChances++
          const step = stepAI(state, players[seat])
          state = step.state
          if (step.action.type === 'play' || step.action.type === 'pass') {
            const problem = checkPileTransition(state, previous, step.action)
            if (problem) return fail('invariant', problem)
            stats.actions++
            if (seat === 0) stats.seat0Actions++
            if (step.action.type === 'play') {
              stats.plays++
              const kind = classifyPlay(step.action.cards, top)
              if (kind === 'cut') {
                if (step.action.cards.length === 3) stats.tripleCuts++
                else stats.quadCuts++
                cutThisRound = true
                // PR-18 (V0.2.2): the cut stays on the pile as the combination to beat; passes made before it still stand.
                const pile = state.round.pile
                if (pile.length && [...pile[pile.length - 1].cards].sort().join() !== [...step.action.cards].sort().join()) return fail('invariant', 'a special cut is not on top of the pile')
                if (pile.length && SEATS.some(s => previous.round.passed[s] && !state.round.passed[s])) return fail('invariant', 'a special cut released a passed player')
                if (!step.events.some(event => event.type === 'play' && event.cut)) return fail('invariant', 'a special cut was not marked')
                openCut = state.round.pile.length > 0
              } else if (kind !== 'beat') return fail('invariant', kind)
              else {
                if (step.events.some(event => event.type === 'play' && event.cut)) return fail('invariant', 'a normal play was marked as a cut')
                if (openCut) stats.cutsCountered++
                if (top && top[0][0] === step.action.cards[0][0]) stats.suitBeats++
                openCut = false
              }
            }
            if (state.round.actions >= ACTION_CAP) return fail('actionCap', `round reached ${ACTION_CAP} actions`)
          }
          if (step.events.some(event => event.type === 'clear' || event.type === 'roundEnd')) openCut = false
          if (step.events.some(event => event.type === 'clear')) stats.piles++
        }
        const problem = check(state, previous)
        if (problem) return fail('invariant', problem)
        if (state.round.end && previous.round.end === null) {
          const round = state.round
          const end = round.end!
          stats.rounds++
          if (cutThisRound) stats.roundsWithCut++
          cutThisRound = false
          stats.maxActions = Math.max(stats.maxActions, round.actions)
          end.points.forEach((points, seat) => { stats.points[seat] += points })
          stats.firsts[end.order[0]]++
          if (round.roles) {
            stats.laterRounds++
            if (end.order[0] === round.roles[0]) stats.presidentKept++
            if (end.order[3] === round.roles[3]) stats.underdogStayed++
          }
        }
      }
    } catch (error) {
      return fail('exception', error instanceof Error ? error.message : String(error))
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
  return { failures: [], stats }
}

/** Sums two runs' statistics, for simulations split into chunks. */
export function mergeStats(a: SimStats, b: SimStats): SimStats {
  const sum = (x: number[], y: number[]) => x.map((value, i) => value + y[i])
  return {
    matches: a.matches + b.matches, rounds: a.rounds + b.rounds, actions: a.actions + b.actions,
    maxActions: Math.max(a.maxActions, b.maxActions), seat0Actions: a.seat0Actions + b.seat0Actions,
    plays: a.plays + b.plays, piles: a.piles + b.piles, points: sum(a.points, b.points), firsts: sum(a.firsts, b.firsts),
    matchWins: sum(a.matchWins, b.matchWins), placementSum: sum(a.placementSum, b.placementSum),
    presidentKept: a.presidentKept + b.presidentKept, underdogStayed: a.underdogStayed + b.underdogStayed,
    laterRounds: a.laterRounds + b.laterRounds, tripleCuts: a.tripleCuts + b.tripleCuts, quadCuts: a.quadCuts + b.quadCuts,
    cutChances: a.cutChances + b.cutChances, roundsWithCut: a.roundsWithCut + b.roundsWithCut,
    cutsCountered: a.cutsCountered + b.cutsCountered, suitBeats: a.suitBeats + b.suitBeats,
  }
}

export { chooseAction, chooseRandomAction }

/** Plain-text balance report for the console. */
export function report(title: string, stats: SimStats): string {
  const pct = (value: number, total: number) => `${(100 * value / Math.max(1, total)).toFixed(1)}%`
  const per = (value: number, total: number) => (value / Math.max(1, total)).toFixed(2)
  return [
    `== ${title} ==`,
    `matches ${stats.matches}, rounds ${stats.rounds}, plays and passes ${stats.actions}`,
    `actions per round: avg ${per(stats.actions, stats.rounds)}, max ${stats.maxActions}; plays per pile ${per(stats.plays, stats.piles + stats.rounds)}`,
    `round 1st places by seat: ${stats.firsts.map(w => pct(w, stats.rounds)).join(' / ')}`,
    `average round points by seat: ${stats.points.map(p => per(p, stats.rounds)).join(' / ')}`,
    `rounds 2+: President finishes 1st again ${pct(stats.presidentKept, stats.laterRounds)}, Underdog finishes 4th again ${pct(stats.underdogStayed, stats.laterRounds)}`,
    `special cuts per round: triple on single ${per(stats.tripleCuts, stats.rounds)}, four on pair ${per(stats.quadCuts, stats.rounds)}; rounds with a cut ${pct(stats.roundsWithCut, stats.rounds)}; cuts made / chances ${pct(stats.tripleCuts + stats.quadCuts, stats.cutChances)}; cuts countered ${pct(stats.cutsCountered, stats.tripleCuts + stats.quadCuts)}`,
    `same-rank beats on suit: ${per(stats.suitBeats, stats.rounds)} per round, ${pct(stats.suitBeats, stats.plays)} of plays`,
    `match wins by seat: ${stats.matchWins.map(w => pct(w, stats.matches)).join(' / ')}`,
    `average placement by seat: ${stats.placementSum.map(p => per(p, stats.matches)).join(' / ')}`,
  ].join('\n')
}

/**
 * Estimated minutes per match at Normal speed: AI actions about 0.85 s, human actions about 2.5 s, about 6 s for the
 * exchange from round 2 and 5 s on each round summary.
 */
export function estimatedMinutes(stats: SimStats, format: Format): number {
  const rounds = ROUNDS[format]
  const perRound = ((stats.actions - stats.seat0Actions) * 0.85 + stats.seat0Actions * 2.5) / Math.max(1, stats.rounds) + 5
  return (perRound * rounds + 6 * (rounds - 1)) / 60
}
