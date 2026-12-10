// Hearts rules engine (docs/rules/hearts.md). Pure functions over JSON-serialisable state: no DOM, timers,
// Math.random, Date or storage. Every action is validated against legalActions; an illegal action throws.
import { fullDeck, RANKS, suitOf, type Card, type Suit } from '../../core/cards'
import { deriveSeed, shuffle, STREAM } from '../../core/rng'
import { nextSeat, SEATS, type MatchResult, type Seat } from '../../match/result'
import { cardPoints, placements, RULES, scoreStandardTaken, takenValues, trickValue } from './scoring'
import {
  HAND_SIZE, PASS_CYCLE, PASS_SIZE,
  type Action, type Format, type GameEvent, type MatchState, type PassDirection, type PlayerView,
  type RoundState, type Trick, type TrickPlay, type Variant,
} from './types'

export { cardPoints }

/** HE-1: 2 lowest … A highest. No trumps. */
export const rankValue = (card: Card) => RANKS.indexOf(card[0] as typeof RANKS[number])

/** Hand display order: suits alternate colour (♣ ♦ ♠ ♥), each suit low to high. */
const DISPLAY_SUITS: readonly Suit[] = ['C', 'D', 'S', 'H']
export const sortHand = (cards: readonly Card[]) =>
  [...cards].sort((a, b) => DISPLAY_SUITS.indexOf(suitOf(a)) - DISPLAY_SUITS.indexOf(suitOf(b)) || rankValue(a) - rankValue(b))

/** HE-6: hearts and QS are the penalty cards restricted on the first trick, in both games (HD-7: JD is not). */
export const isPenalty = (card: Card) => cardPoints(card) > 0
export const trickPoints = (plays: readonly TrickPlay[]) => plays.reduce((sum, play) => sum + cardPoints(play.card), 0)

/** HE-2: the pass direction for a 1-based hand number. */
export const passDirection = (hand: number): PassDirection => PASS_CYCLE[(hand - 1) % PASS_CYCLE.length]
const OFFSET: Record<PassDirection, number> = { left: 1, across: 2, right: 3, none: 0 }
/** The seat that receives `seat`'s pass. "Left" is the next seat clockwise (docs/rules/common.md). */
export const passTarget = (seat: Seat, direction: PassDirection) => ((seat + OFFSET[direction]) % 4) as Seat

/** HE-8: the highest card of the led suit wins. */
export function trickWinner(plays: readonly TrickPlay[]): Seat {
  const led = suitOf(plays[0].card)
  return plays.reduce((best, play) => suitOf(play.card) === led && rankValue(play.card) > rankValue(best.card) ? play : best).seat
}

/** All k-card subsets of `items`, preserving order. */
function subsets<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]]
  const result: T[][] = []
  for (let i = 0; i <= items.length - k; i++) {
    for (const rest of subsets(items.slice(i + 1), k - 1)) result.push([items[i], ...rest])
  }
  return result
}

/**
 * The cards a seat may play now (HE-4 to HE-7). `first` is the first trick of the hand; `plays` the current trick.
 */
export function legalCards(hand: readonly Card[], plays: readonly TrickPlay[], first: boolean, heartsBroken: boolean): Card[] {
  if (plays.length === 0) {
    // HE-4 / EC-17: the 2C leads the first trick.
    if (first) return hand.includes('2C') ? ['2C'] : []
    // HE-7 / EC-19: hearts are not led until broken, unless the leader holds only hearts. QS may be led any time.
    if (!heartsBroken) {
      const other = hand.filter(card => suitOf(card) !== 'H')
      if (other.length) return other
    }
    return [...hand]
  }
  // HE-5: follow suit when able.
  const led = suitOf(plays[0].card)
  const follow = hand.filter(card => suitOf(card) === led)
  if (follow.length) return follow
  // HE-6 / EC-18: no hearts or QS on the first trick unless there is no other card.
  if (first) {
    const safe = hand.filter(card => !isPenalty(card))
    if (safe.length) return safe
  }
  return [...hand]
}

function deal(rng: number, number: number): { rng: number; round: RoundState; phase: MatchState['phase']; events: GameEvent[] } {
  const [deck, next] = shuffle(fullDeck(), rng)
  const hands = SEATS.map(seat => deck.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE))
  const direction = passDirection(number)
  const round: RoundState = {
    number, hands, choices: [null, null, null, null], passes: [], tricks: [], trick: null, heartsBroken: false,
    // HE-2: the human chooses first, then the AI seats clockwise; nothing is received until all four have chosen.
    turn: 0, end: null,
  }
  const events: GameEvent[] = [{ type: 'deal', hand: number, direction }]
  if (direction === 'none') {
    // Derived case: a no-pass hand starts directly with HE-4.
    round.turn = holderOf(round, '2C')
    return { rng: next, round, phase: 'playing', events }
  }
  return { rng: next, round, phase: 'passing', events }
}

/**
 * The hands dealt for hand `number` of a match, and the deal RNG state after that deal. Every deal is reproducible
 * from the match seed, so the save validator can check pass records and the RNG against it.
 */
export function dealFor(seed: number, number: number): { hands: Card[][]; rng: number } {
  let rng = deriveSeed(seed, STREAM.deal)
  let hands: Card[][] = []
  for (let n = 1; n <= number; n++) ({ rng, round: { hands } } = deal(rng, n))
  return { hands, rng }
}

const holderOf = (round: RoundState, card: Card) => SEATS.find(seat => round.hands[seat].includes(card))!

export function newMatch(config: { game?: Variant; format: Format; seed: number }): { state: MatchState; events: GameEvent[] } {
  const dealt = deal(deriveSeed(config.seed, STREAM.deal), 1)
  return {
    state: {
      game: config.game ?? 'hearts', format: config.format, seed: config.seed, rng: dealt.rng, aiRng: deriveSeed(config.seed, STREAM.ai),
      phase: dealt.phase, scores: [0, 0, 0, 0], history: [], round: dealt.round,
    },
    events: dealt.events,
  }
}

/** The seat that must act now, or null between hands and after the match. */
export function toAct(state: MatchState): Seat | null {
  return state.phase === 'passing' || state.phase === 'playing' ? state.round.turn : null
}

/** Legal actions for a seat. Between hands only seat 0 (the human) may start the next hand. */
export function legalActions(state: MatchState, seat: Seat): Action[] {
  if (state.phase === 'handOver') return seat === 0 ? [{ type: 'nextHand' }] : []
  const round = state.round
  if (round.turn !== seat) return []
  if (state.phase === 'passing') {
    return subsets(sortHand(round.hands[seat]), PASS_SIZE).map(cards => ({ type: 'passCards', seat, cards }))
  }
  if (state.phase !== 'playing') return []
  return legalCards(round.hands[seat], round.trick?.plays ?? [], round.tricks.length === 0, round.heartsBroken)
    .map(card => ({ type: 'play', seat, card }))
}

const sameCards = (a: readonly Card[], b: readonly Card[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join()

export function isLegal(state: MatchState, action: Action): boolean {
  const seat = 'seat' in action ? action.seat : 0
  return legalActions(state, seat).some(legal => {
    if (legal.type !== action.type) return false
    if (legal.type === 'play' && action.type === 'play') return legal.card === action.card
    if (legal.type === 'passCards' && action.type === 'passCards') return sameCards(legal.cards, action.cards)
    return true
  })
}

function cloneState(state: MatchState): MatchState {
  const round = state.round
  const plays = (list: TrickPlay[]) => list.map(play => ({ ...play }))
  return {
    ...state, scores: [...state.scores], history: state.history.map(row => [...row]),
    round: {
      ...round, hands: round.hands.map(hand => [...hand]), choices: round.choices.map(choice => choice ? [...choice] : null),
      passes: round.passes.map(move => ({ ...move, cards: [...move.cards] })),
      tricks: round.tricks.map(trick => ({ ...trick, plays: plays(trick.plays) })),
      trick: round.trick ? { leader: round.trick.leader, plays: plays(round.trick.plays) } : null,
      end: round.end ? { ...round.end, taken: [...round.end.taken], points: [...round.end.points] } : null,
    },
  }
}

/** Card value each seat has taken in completed tricks this hand (Hearts: penalty points). */
export const takenPoints = (tricks: readonly Trick[], game: Variant = 'hearts') => takenValues(game, tricks)

/** HE-9, HE-10: score a Standard Hearts hand from the points taken. */
export const scoreHand = scoreStandardTaken

/** HE-11 / EC-22, HD-5: whether the match ends after this many completed hands with these totals. */
export const matchEnds = (format: Format, handsPlayed: number, scores: readonly number[], game: Variant = 'hearts') =>
  RULES[game].matchEnds(format, handsPlayed, scores)

function endHand(state: MatchState, events: GameEvent[]) {
  const round = state.round
  const end = RULES[state.game].scoreHand(round.tricks)
  round.end = end
  state.history.push([...end.points])
  state.scores = state.scores.map((score, seat) => score + end.points[seat])
  state.phase = matchEnds(state.format, round.number, state.scores, state.game) ? 'matchOver' : 'handOver'
  events.push({ type: 'handEnd', end })
  if (state.phase === 'matchOver') events.push({ type: 'matchEnd' })
}

/** Applies a legal action. Throws on an illegal one: an illegal action reaching the engine is a bug. */
export function applyAction(previous: MatchState, action: Action): { state: MatchState; events: GameEvent[] } {
  if (!isLegal(previous, action)) throw new Error(`Illegal action ${JSON.stringify(action)}`)
  const state = cloneState(previous)
  const round = state.round
  const events: GameEvent[] = []

  switch (action.type) {
    case 'nextHand': {
      const dealt = deal(state.rng, round.number + 1)
      state.rng = dealt.rng
      state.round = dealt.round
      state.phase = dealt.phase
      events.push(...dealt.events)
      break
    }
    case 'passCards': {
      round.choices[action.seat] = sortHand(action.cards)
      events.push({ type: 'passChosen', seat: action.seat })
      const waiting = SEATS.find(seat => !round.choices[seat])
      if (waiting !== undefined) {
        round.turn = waiting
        break
      }
      // HE-2: everyone has chosen, so all passes are applied together.
      const direction = passDirection(round.number)
      const moves = SEATS.map(from => ({ from, to: passTarget(from, direction), cards: round.choices[from]! }))
      for (const move of moves) round.hands[move.from] = round.hands[move.from].filter(card => !move.cards.includes(card))
      for (const move of moves) {
        round.hands[move.to].push(...move.cards)
        events.push({ type: 'passed', move })
      }
      round.passes = moves
      round.choices = [null, null, null, null]
      round.turn = holderOf(round, '2C') // HE-4: after passing, the 2C holder leads.
      state.phase = 'playing'
      break
    }
    case 'play': {
      round.hands[action.seat] = round.hands[action.seat].filter(card => card !== action.card)
      const trick = round.trick ?? { leader: action.seat, plays: [] }
      trick.plays.push({ seat: action.seat, card: action.card })
      round.trick = trick
      events.push({ type: 'play', seat: action.seat, card: action.card })
      // HE-7 / EC-20: a heart breaks hearts; QS does not.
      if (suitOf(action.card) === 'H' && !round.heartsBroken) {
        round.heartsBroken = true
        events.push({ type: 'heartsBroken', seat: action.seat })
      }
      if (trick.plays.length < 4) {
        round.turn = nextSeat(action.seat)
        break
      }
      // HE-8: the trick is complete; its winner leads the next one.
      const done: Trick = { leader: trick.leader, plays: trick.plays, winner: trickWinner(trick.plays) }
      round.tricks.push(done)
      round.trick = null
      round.turn = done.winner
      events.push({ type: 'trick', trick: done, points: trickValue(state.game, done.plays) })
      if (round.tricks.length === HAND_SIZE) endHand(state, events)
      break
    }
  }
  return { state, events }
}

/** What one seat may know. Other hands, other seats' pass choices and passes it took no part in are never included. */
export function playerView(state: MatchState, seat: Seat): PlayerView {
  const round = state.round
  const plays = (list: TrickPlay[]) => list.map(play => ({ ...play }))
  return {
    game: state.game,
    seat,
    hand: [...round.hands[seat]],
    handSizes: round.hands.map(hand => hand.length),
    phase: state.phase,
    handNumber: round.number,
    totalHands: RULES[state.game].totalHands(state.format),
    target: RULES[state.game].target(state.format),
    direction: passDirection(round.number),
    myChoice: state.phase === 'passing' && round.choices[seat] ? [...round.choices[seat]!] : null,
    chosen: round.choices.map(choice => !!choice),
    passes: round.passes.map(move => ({
      from: move.from, to: move.to, cards: move.from === seat || move.to === seat ? [...move.cards] : null,
    })),
    tricks: round.tricks.map(trick => ({ ...trick, plays: plays(trick.plays) })),
    trick: round.trick ? { leader: round.trick.leader, plays: plays(round.trick.plays) } : null,
    heartsBroken: round.heartsBroken,
    taken: takenPoints(round.tricks, state.game),
    turn: round.turn,
    scores: [...state.scores],
    history: state.history.map(row => [...row]),
    legal: legalActions(state, seat),
  }
}

/** HE-12: lowest total first, HD-6: highest first; tie: the better final hand; still tied: shared. */
export function matchResult(state: MatchState): MatchResult | null {
  if (state.phase !== 'matchOver') return null
  const last = state.history[state.history.length - 1]
  return { placements: placements(state.game, state.scores, last), scores: [...state.scores] }
}

/** Every card in the hand being played (hands, the current trick and completed tricks), for conservation checks. */
export const allCards = (state: MatchState): Card[] => [
  ...state.round.hands.flat(),
  ...(state.round.trick?.plays.map(play => play.card) ?? []),
  ...state.round.tricks.flatMap(trick => trick.plays.map(play => play.card)),
]
