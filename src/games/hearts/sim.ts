// Seeded Hearts simulation: four computer seats play whole matches while every invariant is checked after every
// action. Correctness failures (illegal moves, lost cards, wrong tricks or scores, non-termination) are kept apart
// from balance statistics. Checks recompute the rules here so an engine bug cannot hide itself.
import { isCompleteDeck, type Card } from '../../core/cards'
import { deriveSeed } from '../../core/rng'
import { stepAI, type Chooser } from '../../match/hearts'
import { nextSeat, SEATS, type Seat } from '../../match/result'
import { chooseAction, chooseRandomAction } from './ai'
import { chooseDeluxeAction } from './deluxe-ai'
import { allCards, applyAction, legalActions, matchResult, newMatch } from './rules'
import { RULES } from './scoring'
import type { Action, Bonus, Format, MatchState, Variant } from './types'

export interface Failure { seed: number; round: number; kind: 'exception' | 'invariant' | 'actionCap'; message: string }

export interface SimStats {
  matches: number
  /** Completed hands (the simulator's "rounds"). */
  rounds: number
  maxHands: number
  /** Card plays; every hand has 52. */
  plays: number
  /** Passing choices (3 cards each). */
  passChoices: number
  /** Points scored per seat, summed over hands (after Shooting the Moon). */
  points: number[]
  /** Hands in which each seat shot the moon. */
  moons: number[]
  /** Hands in which each seat took QS. */
  queens: number[]
  /** Match placements: wins (placement 1, shared included) and the placement sum, per seat. */
  matchWins: number[]
  placementSum: number[]
  /** Final match totals per seat, summed. */
  finalScores: number[]
  /** Hearts Deluxe: hands in which each seat took JD. */
  jacks: number[]
  /** Hearts Deluxe: hands per bonus combination (HD-4). */
  bonuses: Record<Bonus, number>
  /** Completed matches by their number of hands. */
  lengths: Record<number, number>
}

export interface SimOptions {
  game?: Variant
  baseSeed: number
  format: Format
  /** Stop after at least this many hands (whole matches are always completed). */
  rounds: number
  /** Chooser per seat; defaults to the AI for all four. */
  players?: Chooser[]
}

const ORDER = '23456789TJQKA'
const value = (card: Card) => ORDER.indexOf(card[0])
const points = (card: Card) => card === 'QS' ? 13 : card[1] === 'H' ? 1 : 0
// HD-3, written out again here so a scoring bug in the engine cannot hide itself.
const DELUXE: Record<string, number> = { '2H': -2, '3H': -3, '4H': -4, '5H': -5, '6H': -6, '7H': -7, '8H': -8, '9H': -9, TH: -10, JH: -20, QH: -30, KH: -40, AH: -50, QS: -100, JD: 100 }
const DELUXE_END = { standard: -500, extended: -1000 } as Record<string, number>
const DIRECTION_OFFSET = [1, 3, 2, 0] // left, right, across, none (HE-2)

/** Independent legality of one card play against the state before it (HE-4 to HE-7). */
function checkPlay(before: MatchState, seat: Seat, card: Card): string | null {
  const round = before.round
  const hand = round.hands[seat]
  if (!hand.includes(card)) return 'played a card not in hand'
  const plays = round.trick?.plays ?? []
  const first = round.tricks.length === 0
  if (plays.length === 0) {
    if (first && card !== '2C') return 'first trick not led with 2C'
    if (card[1] === 'H' && !round.heartsBroken && hand.some(other => other[1] !== 'H')) return 'hearts led before broken'
    return null
  }
  const led = plays[0].card[1]
  if (card[1] !== led && hand.some(other => other[1] === led)) return 'did not follow suit'
  if (first && card[1] !== led && points(card) > 0 && hand.some(other => points(other) === 0)) return 'penalty card on the first trick'
  return null
}

function check(state: MatchState, previous: MatchState, action: Action | null): string | null {
  if (previous.phase === 'matchOver') return 'action after match over'
  if (!isCompleteDeck(allCards(state))) return 'deck is not complete'
  const round = state.round
  if (state.phase === 'passing' || state.phase === 'playing') {
    for (const seat of SEATS) {
      const count = legalActions(state, seat).length
      if (seat === round.turn ? count === 0 : count !== 0) return `seat ${seat} has ${count} legal actions on seat ${round.turn}'s turn`
    }
  }
  // HE-2: when the passes are applied, every hand lost its own three and gained the passer's three.
  if (previous.phase === 'passing' && state.phase === 'playing') {
    const offset = DIRECTION_OFFSET[(round.number - 1) % 4]
    // The last seat's choice is the action that completed the passing.
    const choice = (seat: Seat) => previous.round.choices[seat] ?? (action?.type === 'passCards' && action.seat === seat ? action.cards : [])
    for (const seat of SEATS) {
      const from = ((seat + 4 - offset) % 4) as Seat
      const expected = [...previous.round.hands[seat].filter(card => !choice(seat).includes(card)), ...choice(from)]
      if (expected.sort().join() !== [...round.hands[seat]].sort().join()) return `seat ${seat} did not receive the right pass`
    }
    if (!round.hands[round.turn].includes('2C')) return 'the 2C holder does not lead after passing'
  }
  if (state.phase === 'passing' && (round.number - 1) % 4 === 3) return 'passing on a no-pass hand'
  if (previous.phase === 'handOver' && state.phase === 'playing' && !round.hands[round.turn].includes('2C')) return 'the 2C holder does not lead a no-pass hand'
  // HE-8: a completed trick goes to the highest card of the led suit, who leads next.
  const tricks = previous.round.number === round.number ? round.tricks.slice(previous.round.tricks.length) : []
  for (const trick of tricks) {
    const led = trick.plays[0].card[1]
    const best = trick.plays.filter(play => play.card[1] === led).reduce((a, b) => value(b.card) > value(a.card) ? b : a)
    if (trick.winner !== best.seat) return 'trick given to the wrong seat'
    if (state.phase === 'playing' && round.turn !== trick.winner) return 'the trick winner does not lead next'
  }
  if (state.phase === 'playing' && round.trick && round.turn !== nextSeat(round.trick.plays[round.trick.plays.length - 1].seat)) return 'turn is not clockwise'
  const played = [...round.tricks.flatMap(trick => trick.plays), ...(round.trick?.plays ?? [])]
  if (round.heartsBroken !== played.some(play => play.card[1] === 'H')) return 'hearts-broken flag is wrong'
  // HD-3, HD-4: Hearts Deluxe hand scores from the cards taken.
  if (state.game === 'hearts-deluxe' && round.end && previous.round.end === null) {
    const captured: Card[][] = [[], [], [], []]
    for (const trick of round.tricks) captured[trick.winner].push(...trick.plays.map(play => play.card))
    const raw = captured.map(cards => cards.reduce((sum, card) => sum + (DELUXE[card] ?? 0), 0))
    if (raw.reduce((a, b) => a + b, 0) !== -194) return 'a Deluxe hand does not hold -194'
    const shooter = captured.findIndex(cards => cards.filter(card => card[1] === 'H').length === 13)
    const scored = raw.map((value, seat) => seat !== shooter ? value
      : 194 + (captured[seat].includes('QS') ? 100 : 0) + (captured[seat].includes('JD') ? 100 : 0))
    if (scored.join() !== round.end.points.join() || raw.join() !== round.end.taken.join()) return 'Deluxe hand scored wrongly'
    if ((shooter >= 0 ? shooter : null) !== round.end.moon) return 'Deluxe bonus seat is wrong'
    if (shooter >= 0) {
      const kind = !captured[shooter].includes('QS') ? 'allHearts' : captured[shooter].includes('JD') ? 'grandSlam' : 'moon'
      if (round.end.bonus !== kind) return 'Deluxe bonus label is wrong'
    } else if (round.end.bonus !== undefined) return 'Deluxe bonus without all hearts'
    if (round.tricks.length !== 13) return 'a hand did not have 13 tricks'
  }
  // HE-9, HE-10: hand scores from the tricks taken.
  if (state.game === 'hearts' && round.end && previous.round.end === null) {
    const taken = [0, 0, 0, 0]
    for (const trick of round.tricks) taken[trick.winner] += trick.plays.reduce((sum, play) => sum + points(play.card), 0)
    if (taken.reduce((a, b) => a + b, 0) !== 26) return 'a hand does not hold 26 points'
    const moon = taken.indexOf(26)
    const scored = moon >= 0 ? taken.map((_, seat) => seat === moon ? 0 : 26) : taken
    if (scored.join() !== round.end.points.join() || (moon >= 0 ? moon : null) !== round.end.moon) return 'hand scored wrongly'
    if (round.tricks.length !== 13) return 'a hand did not have 13 tricks'
  }
  const totals = SEATS.map(seat => state.history.reduce((sum, row) => sum + row[seat], 0))
  if (totals.some((total, seat) => total !== state.scores[seat])) return 'scores differ from hand history'
  // HE-11 / EC-22 / EC-23: the match ends exactly when the format says.
  if (state.phase === 'handOver' || state.phase === 'matchOver') {
    const fixed = ({ quick: 4, standard: 8, classic: 0 } as Record<string, number>)[state.format]
    // HD-5: after the whole hand, bonuses included, any total at or below the threshold ends the match.
    const ends = state.game === 'hearts-deluxe' ? state.scores.some(score => score <= DELUXE_END[state.format])
      : fixed ? state.history.length === fixed : state.scores.some(score => score >= 100)
    if (ends !== (state.phase === 'matchOver')) return 'match end does not follow the format'
  }
  return null
}

export function simulate(options: SimOptions): { failures: Failure[]; stats: SimStats } {
  const game = options.game ?? 'hearts'
  const ai: Chooser = game === 'hearts-deluxe' ? chooseDeluxeAction : chooseAction
  const players = options.players ?? [ai, ai, ai, ai]
  const handCap = RULES[game].handCap
  const stats: SimStats = {
    matches: 0, rounds: 0, maxHands: 0, plays: 0, passChoices: 0,
    points: [0, 0, 0, 0], moons: [0, 0, 0, 0], queens: [0, 0, 0, 0], matchWins: [0, 0, 0, 0], placementSum: [0, 0, 0, 0],
    finalScores: [0, 0, 0, 0], jacks: [0, 0, 0, 0], bonuses: { allHearts: 0, moon: 0, grandSlam: 0 }, lengths: {},
  }

  for (let index = 0; stats.rounds < options.rounds; index++) {
    const seed = deriveSeed(options.baseSeed, 1000 + index)
    let state = newMatch({ game, format: options.format, seed }).state
    const fail = (kind: Failure['kind'], message: string) => ({ failures: [{ seed, round: state.round.number, kind, message }], stats })
    try {
      while (state.phase !== 'matchOver') {
        const previous = state
        let action: Action | null = null
        if (state.phase === 'handOver') {
          state = applyAction(state, { type: 'nextHand' }).state
        } else {
          const seat = state.round.turn
          const step = stepAI(state, players[seat])
          action = step.action
          if (step.action.type === 'play') {
            const problem = checkPlay(previous, seat, step.action.card)
            if (problem) return fail('invariant', problem)
            stats.plays++
          } else if (step.action.type === 'passCards') {
            if (step.action.cards.length !== 3 || new Set(step.action.cards).size !== 3) return fail('invariant', 'a pass is not three cards')
            stats.passChoices++
          }
          state = step.state
        }
        const problem = check(state, previous, action)
        if (problem) return fail('invariant', problem)
        if (state.round.end && previous.round.end === null) {
          const round = state.round
          stats.rounds++
          round.end!.points.forEach((p, seat) => { stats.points[seat] += p })
          if (round.end!.moon !== null) stats.moons[round.end!.moon]++
          const queen = round.tricks.find(trick => trick.plays.some(play => play.card === 'QS'))!
          stats.queens[queen.winner]++
          stats.jacks[round.tricks.find(trick => trick.plays.some(play => play.card === 'JD'))!.winner]++
          if (round.end!.bonus) stats.bonuses[round.end!.bonus]++
          if (round.number >= handCap && state.phase !== 'matchOver') return fail('actionCap', `match reached ${handCap} hands`)
        }
      }
    } catch (error) {
      return fail('exception', error instanceof Error ? error.message : String(error))
    }
    const result = matchResult(state)
    if (result) {
      stats.matches++
      stats.maxHands = Math.max(stats.maxHands, state.round.number)
      stats.lengths[state.round.number] = (stats.lengths[state.round.number] ?? 0) + 1
      result.placements.forEach((placement, seat) => {
        stats.placementSum[seat] += placement
        if (placement === 1) stats.matchWins[seat]++
      })
      state.scores.forEach((score, seat) => { stats.finalScores[seat] += score })
    }
  }
  return { failures: [], stats }
}

/** Sums two runs' statistics, for simulations split into chunks. */
export function mergeStats(a: SimStats, b: SimStats): SimStats {
  const sum = (x: number[], y: number[]) => x.map((v, i) => v + y[i])
  return {
    matches: a.matches + b.matches, rounds: a.rounds + b.rounds, maxHands: Math.max(a.maxHands, b.maxHands),
    plays: a.plays + b.plays, passChoices: a.passChoices + b.passChoices,
    points: sum(a.points, b.points), moons: sum(a.moons, b.moons), queens: sum(a.queens, b.queens),
    matchWins: sum(a.matchWins, b.matchWins), placementSum: sum(a.placementSum, b.placementSum), finalScores: sum(a.finalScores, b.finalScores),
    jacks: sum(a.jacks, b.jacks),
    bonuses: { allHearts: a.bonuses.allHearts + b.bonuses.allHearts, moon: a.bonuses.moon + b.bonuses.moon, grandSlam: a.bonuses.grandSlam + b.bonuses.grandSlam },
    lengths: Object.fromEntries([...new Set([...Object.keys(a.lengths), ...Object.keys(b.lengths)])]
      .map(key => [key, (a.lengths[Number(key)] ?? 0) + (b.lengths[Number(key)] ?? 0)])),
  }
}

export { chooseAction, chooseDeluxeAction, chooseRandomAction }

/** The number of hands at or below which the given share of matches ended. */
export function lengthPercentile(stats: SimStats, share: number): number {
  const sorted = Object.entries(stats.lengths).map(([hands, count]) => [Number(hands), count]).sort((a, b) => a[0] - b[0])
  let seen = 0
  for (const [hands, count] of sorted) { seen += count; if (seen >= share * stats.matches) return hands }
  return stats.maxHands
}

/** Plain-text balance report for the console. */
export function report(title: string, stats: SimStats, game: Variant = 'hearts'): string {
  const pct = (v: number, total: number) => `${(100 * v / Math.max(1, total)).toFixed(1)}%`
  const per = (v: number, total: number) => (v / Math.max(1, total)).toFixed(2)
  const moons = stats.moons.reduce((a, b) => a + b, 0)
  if (game === 'hearts-deluxe') return [
    `== ${title} ==`,
    `matches ${stats.matches}, hands ${stats.rounds}, hands per match avg ${per(stats.rounds, stats.matches)}, median ${lengthPercentile(stats, 0.5)}, p90 ${lengthPercentile(stats, 0.9)}, p99 ${lengthPercentile(stats, 0.99)}, max ${stats.maxHands}`,
    `average hand score by seat: ${stats.points.map(p => per(p, stats.rounds)).join(' / ')}`,
    `QS taken by seat: ${stats.queens.map(q => pct(q, stats.rounds)).join(' / ')}`,
    `JD taken by seat: ${stats.jacks.map(j => pct(j, stats.rounds)).join(' / ')}`,
    `bonuses: All Hearts ${pct(stats.bonuses.allHearts, stats.rounds)} (${stats.bonuses.allHearts}), Shoot the Moon ${pct(stats.bonuses.moon, stats.rounds)} (${stats.bonuses.moon}), Grand Slam ${pct(stats.bonuses.grandSlam, stats.rounds)} (${stats.bonuses.grandSlam}); by seat ${stats.moons.join(' / ')}`,
    `match wins by seat (incl. shared): ${stats.matchWins.map(w => pct(w, stats.matches)).join(' / ')}`,
    `average placement by seat: ${stats.placementSum.map(p => per(p, stats.matches)).join(' / ')}`,
    `average final score by seat: ${stats.finalScores.map(s => per(s, stats.matches)).join(' / ')}`,
  ].join('\n')
  return [
    `== ${title} ==`,
    `matches ${stats.matches}, hands ${stats.rounds}, hands per match avg ${per(stats.rounds, stats.matches)}, max ${stats.maxHands}`,
    `average hand points by seat: ${stats.points.map(p => per(p, stats.rounds)).join(' / ')}`,
    `QS taken by seat: ${stats.queens.map(q => pct(q, stats.rounds)).join(' / ')}`,
    `shooting the moon: ${pct(moons, stats.rounds)} of hands (${moons}); by seat ${stats.moons.join(' / ')}`,
    `match wins by seat (incl. shared): ${stats.matchWins.map(w => pct(w, stats.matches)).join(' / ')}`,
    `average placement by seat: ${stats.placementSum.map(p => per(p, stats.matches)).join(' / ')}`,
    `average final score by seat: ${stats.finalScores.map(s => per(s, stats.matches)).join(' / ')}`,
  ].join('\n')
}

/**
 * Estimated minutes per match at Normal speed: AI plays about 0.85 s, human plays about 2.5 s, a completed trick
 * stays in view one extra AI delay when an AI leads next (about 3 tricks in 4), the human's pass about 12 s and each
 * AI pass 0.85 s on passing hands, and 5 s on each hand summary.
 */
export function estimatedMinutes(stats: SimStats): number {
  const hands = stats.rounds / Math.max(1, stats.matches)
  const passingShare = stats.passChoices / 4 / Math.max(1, stats.rounds)
  const perHand = 39 * 0.85 + 13 * 2.5 + 13 * 0.75 * 0.85 + passingShare * (12 + 3 * 0.85) + 5
  return hands * perHand / 60
}
