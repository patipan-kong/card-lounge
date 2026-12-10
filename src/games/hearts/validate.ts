// Structural validation of a saved Hearts or Hearts Deluxe MatchState. A save that fails is discarded, never repaired.
import { isCard, isCompleteDeck, suitOf, type Card } from '../../core/cards'
import { isSeed } from '../../core/rng'
import { nextSeat, SEATS, type Seat } from '../../match/result'
import { allCards, dealFor, legalCards, matchEnds, passDirection, passTarget, trickWinner } from './rules'
import { RULES } from './scoring'
import { HAND_SIZE, PASS_SIZE, type MatchState, type TrickPlay, type Variant } from './types'

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const seat = (value: unknown): value is Seat => SEATS.includes(value as Seat)
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
const numbers4 = (value: unknown): value is number[] => Array.isArray(value) && value.length === 4 && value.every(natural)
/** Hearts Deluxe scores are signed (HD-3). */
const integers4 = (value: unknown): value is number[] => Array.isArray(value) && value.length === 4 && value.every(integer)
const cards = (value: unknown): value is Card[] => Array.isArray(value) && value.every(isCard)
const isPlay = (value: unknown): value is TrickPlay => object(value) && seat(value.seat) && isCard(value.card)
const sameCards = (a: readonly Card[], b: readonly Card[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join()

/** Plays in clockwise order from the leader, each by a different seat. */
const clockwise = (leader: Seat, plays: TrickPlay[]) => plays.every((play, i) => play.seat === (leader + i) % 4)

export function isValidHeartsState(value: unknown, game: Variant = 'hearts'): value is MatchState {
  const rules = RULES[game]
  const scores4 = game === 'hearts' ? numbers4 : integers4
  if (!object(value) || value.game !== game || !rules.formats.includes(value.format as never)) return false
  if (!isSeed(value.seed) || !isSeed(value.rng) || !isSeed(value.aiRng)) return false
  if (!['passing', 'playing', 'handOver', 'matchOver'].includes(value.phase as string)) return false
  if (!scores4(value.scores) || !Array.isArray(value.history) || !value.history.every(scores4)) return false
  const round = value.round
  if (!object(round) || !natural(round.number) || round.number < 1 || typeof round.heartsBroken !== 'boolean') return false
  if (!Array.isArray(round.hands) || round.hands.length !== 4 || !round.hands.every(cards)) return false
  if (!Array.isArray(round.choices) || round.choices.length !== 4 || !round.choices.every(choice => choice === null || cards(choice))) return false
  if (!Array.isArray(round.passes) || !round.passes.every(move => object(move) && seat(move.from) && seat(move.to) && cards(move.cards))) return false
  if (!Array.isArray(round.tricks) || !round.tricks.every(trick => object(trick) && seat(trick.leader) && seat(trick.winner) &&
    Array.isArray(trick.plays) && trick.plays.length === 4 && trick.plays.every(isPlay))) return false
  if (!(round.trick === null || (object(round.trick) && seat(round.trick.leader) && Array.isArray(round.trick.plays) &&
    round.trick.plays.length >= 1 && round.trick.plays.length <= 3 && round.trick.plays.every(isPlay)))) return false
  if (!seat(round.turn)) return false

  const state = value as unknown as MatchState
  const r = state.round
  const fixed = rules.totalHands(state.format)
  if ((fixed !== null && r.number > fixed) || !isCompleteDeck(allCards(state))) return false

  // Every completed hand's scores are possible (26 shared out or a moon; Deluxe: -194 or a bonus); totals are the
  // sums; no earlier hand ended the match.
  if (!state.history.every(rules.isHandScore)) return false
  if (state.scores.some((score, s) => score !== state.history.reduce((sum, row) => sum + row[s], 0))) return false
  const running = [0, 0, 0, 0]
  for (let i = 0; i < state.history.length - (r.end ? 1 : 0); i++) {
    state.history[i].forEach((points, s) => { running[s] += points })
    if (matchEnds(state.format, i + 1, running, game)) return false
  }
  const over = state.phase === 'handOver' || state.phase === 'matchOver'
  if (state.history.length !== (over ? r.number : r.number - 1)) return false
  // Every deal is reproducible from the seed (review P2-01, P2-02). The deal RNG must be the state after this hand's
  // deal, or the next hand would deal differently. Safe to loop: the hand number is bounded by the history above.
  const dealt = dealFor(state.seed, r.number)
  if (state.rng !== dealt.rng) return false

  const direction = passDirection(r.number)
  if (state.phase === 'passing') {
    if (direction === 'none' || r.passes.length || r.tricks.length || r.trick || r.heartsBroken || r.end) return false
    if (r.hands.some(hand => hand.length !== HAND_SIZE)) return false
    // Seats choose in order 0 → 3; the seat to act is the first without a choice.
    if (SEATS.some(s => !!r.choices[s] !== s < r.turn)) return false
    // Nothing has moved yet: each seat still holds exactly what it was dealt.
    if (SEATS.some(s => !sameCards(r.hands[s], dealt.hands[s]))) return false
    return r.choices.every((choice, s) => choice === null ||
      (choice.length === PASS_SIZE && new Set(choice).size === PASS_SIZE && choice.every(card => r.hands[s].includes(card))))
  }
  if (r.choices.some(choice => choice !== null)) return false
  // HE-2: one pass per seat in this hand's direction, or none on a no-pass hand.
  if (direction === 'none' ? r.passes.length !== 0 : r.passes.length !== 4 ||
    r.passes.some((move, i) => move.from !== i || move.to !== passTarget(move.from, direction) || move.cards.length !== PASS_SIZE)) return false

  // Tricks: clockwise from the leader, the 2C leads the first, the winner is right and leads the next (HE-4, HE-8).
  // (Every play's legality is checked below by replaying the hand.)
  const tricks = r.tricks
  if (tricks.length > HAND_SIZE) return false
  for (let i = 0; i < tricks.length; i++) {
    const trick = tricks[i]
    if (!clockwise(trick.leader, trick.plays) || trick.winner !== trickWinner(trick.plays)) return false
    if (i === 0 ? trick.plays[0].card !== '2C' : trick.leader !== tricks[i - 1].winner) return false
  }
  const current = r.trick
  if (current) {
    if (!clockwise(current.leader, current.plays)) return false
    if (tricks.length === 0 ? current.plays[0].card !== '2C' : current.leader !== tricks[tricks.length - 1].winner) return false
  }
  const sequence = [...tricks, ...(current ? [current] : [])]
  const played = sequence.flatMap(trick => trick.plays)
  if (r.heartsBroken !== played.some(play => suitOf(play.card) === 'H')) return false
  // Hand sizes: 13 less one per completed trick, and one less again for seats already in the current trick.
  if (SEATS.some(s => r.hands[s].length !== HAND_SIZE - tricks.length - (current?.plays.some(play => play.seat === s) ? 1 : 0))) return false

  // Each seat's hand right after passing: what it holds now plus what it has played this hand.
  const afterPass = SEATS.map(s => [...r.hands[s], ...played.filter(play => play.seat === s).map(play => play.card)])
  // Passes (review P2-01): twelve distinct cards, each dealt to the seat that passed it. Each seat's hand after
  // passing is then exactly its deal, less what it passed, plus what it received.
  if (r.passes.length && (new Set(r.passes.flatMap(move => move.cards)).size !== 4 * PASS_SIZE ||
    r.passes.some(move => move.cards.some(card => !dealt.hands[move.from].includes(card))))) return false
  const expected = SEATS.map(s => [
    ...dealt.hands[s].filter(card => !r.passes.some(move => move.from === s && move.cards.includes(card))),
    ...r.passes.filter(move => move.to === s).flatMap(move => move.cards),
  ])
  if (SEATS.some(s => !sameCards(afterPass[s], expected[s]))) return false
  // Replay the hand in order with the engine's own rule (review P1-02): every play was legal when it was made
  // (HE-4 to HE-7: the 2C lead, following suit, the first trick, leading hearts).
  const holding = afterPass.map(hand => [...hand])
  let broken = false
  for (let i = 0; i < sequence.length; i++) {
    const plays = sequence[i].plays
    for (let j = 0; j < plays.length; j++) {
      const { seat: s, card } = plays[j]
      if (!legalCards(holding[s], plays.slice(0, j), i === 0, broken).includes(card)) return false
      holding[s] = holding[s].filter(other => other !== card)
      if (suitOf(card) === 'H') broken = true
    }
  }

  if (state.phase === 'playing') {
    if (r.end !== null || tricks.length === HAND_SIZE) return false
    if (current) return r.turn === nextSeat(current.plays[current.plays.length - 1].seat)
    return tricks.length === 0 ? r.hands[r.turn].includes('2C') : r.turn === tricks[tricks.length - 1].winner
  }
  if (tricks.length !== HAND_SIZE || current || !object(r.end)) return false
  const end = rules.scoreHand(tricks)
  if (!scores4(r.end.taken) || !scores4(r.end.points) || r.end.taken.join() !== end.taken.join() ||
    r.end.points.join() !== end.points.join() || r.end.moon !== end.moon || r.end.bonus !== end.bonus) return false
  if (state.history[r.number - 1].join() !== end.points.join()) return false
  return (state.phase === 'matchOver') === matchEnds(state.format, r.number, state.scores, game)
}
