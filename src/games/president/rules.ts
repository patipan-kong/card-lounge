// President rules engine (docs/rules/president.md). Pure functions over JSON-serialisable state: no DOM, timers,
// Math.random, Date or storage. Every action is validated against legalActions; an illegal action throws.
import { fullDeck, rankOf, SUITS, suitOf, type Card, type Rank } from '../../core/cards'
import { deriveSeed, shuffle, STREAM } from '../../core/rng'
import { nextSeat, placementsFrom, SEATS, type MatchResult, type Seat } from '../../match/result'
import {
  HAND_SIZE, ROUND_POINTS, ROUNDS,
  type Action, type Format, type GameEvent, type MatchState, type Play, type PlayerView, type RoundState, type Transfer,
} from './types'

/** PR-2: 3 lowest … A, 2 highest. */
export const RANK_ORDER: readonly Rank[] = ['3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A', '2']
export const rankValue = (card: Card) => RANK_ORDER.indexOf(rankOf(card))
const suitValue = (card: Card) => SUITS.indexOf(suitOf(card))

/**
 * PR-2 (V0.2.3): the canonical President card strength, 0 (3C) to 51 (2S). Rank first, then suit C < D < H < S.
 * Every President comparison (plays, exchange, AI, sorting, save checks) goes through this.
 */
export const cardStrength = (card: Card) => rankValue(card) * SUITS.length + suitValue(card)

/** PR-2, PR-6: a combination's strength is that of its highest card (same rank, so its highest suit). */
export const comboStrength = (cards: readonly Card[]) => Math.max(...cards.map(cardStrength))

/** Ascending by President card strength. Used for canonical action cards and display. */
export const byRank = (a: Card, b: Card) => cardStrength(a) - cardStrength(b)
export const sortCards = (cards: readonly Card[]) => [...cards].sort(byRank)

/** All k-card subsets of `items`, preserving order. */
function subsets<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]]
  const result: T[][] = []
  for (let i = 0; i <= items.length - k; i++) {
    for (const rest of subsets(items.slice(i + 1), k - 1)) result.push([items[i], ...rest])
  }
  return result
}

/** Cards in hand grouped by rank, lowest rank first, each group sorted by suit. */
export function groupByRank(hand: readonly Card[]): Card[][] {
  const groups = new Map<Rank, Card[]>()
  for (const card of sortCards(hand)) {
    const group = groups.get(rankOf(card))
    if (group) group.push(card)
    else groups.set(rankOf(card), [card])
  }
  return [...groups.values()]
}

/**
 * PR-14 / EC-15: the giver's `count` highest cards by card strength (rank, then suit), so 2S is always given first.
 */
export function highestCards(hand: readonly Card[], count: number): Card[] {
  return [...hand].sort((a, b) => byRank(b, a)).slice(0, count)
}

/** The combination to beat, or null when the next play leads a new pile. */
export const currentPlay = (round: RoundState): Play | null => round.pile.length ? round.pile[round.pile.length - 1] : null

const sameRank = (cards: readonly Card[]) =>
  cards.length > 0 && cards.length <= 4 && cards.every(card => rankOf(card) === rankOf(cards[0]))

/** PR-6 / EC-11: same number of cards and a strictly stronger combination (rank, then highest suit). */
export function beats(cards: readonly Card[], target: Play | null): boolean {
  if (!sameRank(cards)) return false
  if (!target) return true
  return cards.length === target.cards.length && comboStrength(cards) > comboStrength(target.cards)
}

/** PR-18: cards needed to cut a combination of this size, regardless of rank; 0 when it cannot be cut. */
export const cutSize = (target: Pick<Play, 'cards'> | null) => target?.cards.length === 1 ? 3 : target?.cards.length === 2 ? 4 : 0

/** PR-18: three of a kind on a single, or four of a kind on a pair, of any rank. */
export function isCut(cards: readonly Card[], target: Play | null): boolean {
  return sameRank(cards) && cutSize(target) > 0 && cards.length === cutSize(target)
}

/** PR-6, PR-18: a play may follow the one before by beating it or by cutting it. */
export const follows = (cards: readonly Card[], target: Play | null) => beats(cards, target) || isCut(cards, target)

function emptyRound(number: number, hands: Card[][], roles: Seat[] | null, turn: Seat): RoundState {
  return {
    number, hands, roles, transfers: [], pile: [], passed: [false, false, false, false], turn,
    played: [], finished: [], actions: 0, end: null,
  }
}

function transfer(round: RoundState, step: Transfer['step'], from: Seat, to: Seat, cards: Card[], events: GameEvent[]) {
  round.hands[from] = round.hands[from].filter(card => !cards.includes(card))
  round.hands[to].push(...cards)
  const move: Transfer = { step, from, to, cards: sortCards(cards) }
  round.transfers.push(move)
  events.push({ type: 'exchange', transfer: move })
}

/**
 * PR-1, PR-3, PR-13: shuffle and deal 13 each. Round 1 is led by the 3C holder (EC-09). From round 2 the exchange
 * starts: step 1 (4th gives its two highest to 1st) is automatic, then the President chooses two cards to return.
 */
export function dealRound(rng: number, number: number, roles: Seat[] | null): { rng: number; round: RoundState; phase: MatchState['phase']; events: GameEvent[] } {
  const [deck, next] = shuffle(fullDeck(), rng)
  const hands = SEATS.map(seat => deck.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE))
  const events: GameEvent[] = [{ type: 'deal', round: number }]
  if (!roles) {
    const leader = SEATS.find(seat => hands[seat].includes('3C'))!
    return { rng: next, round: emptyRound(number, hands, null, leader), phase: 'playing', events }
  }
  const [first, , , fourth] = roles
  const round = emptyRound(number, hands, [...roles], first)
  transfer(round, 1, fourth, first, highestCards(hands[fourth], 2), events)
  return { rng: next, round, phase: 'exchange', events }
}

export function newMatch(config: { format: Format; seed: number }): { state: MatchState; events: GameEvent[] } {
  const dealt = dealRound(deriveSeed(config.seed, STREAM.deal), 1, null)
  return {
    state: {
      game: 'president', format: config.format, seed: config.seed, rng: dealt.rng, aiRng: deriveSeed(config.seed, STREAM.ai),
      phase: dealt.phase, scores: [0, 0, 0, 0], history: [], round: dealt.round,
    },
    events: dealt.events,
  }
}

/** The seat that must act now, or null between rounds and after the match. */
export function toAct(state: MatchState): Seat | null {
  return state.phase === 'exchange' || state.phase === 'playing' ? state.round.turn : null
}

/** Cards the giver returns at the pending exchange step: 2 for the President (step 2), 1 for the Vice President. */
export const giveCount = (round: RoundState) => round.transfers.length === 1 ? 2 : 1

/** Every combination a seat could lay from its hand on the given pile, special cuts (PR-18) included. */
export function playsFor(hand: readonly Card[], target: Play | null, seat: Seat): Action[] {
  const actions: Action[] = []
  const cut = cutSize(target)
  for (const group of groupByRank(hand)) {
    const sizes = target ? [target.cards.length] : [1, 2, 3, 4]
    for (const size of sizes) {
      if (size > group.length) continue
      for (const cards of subsets(group, size)) if (beats(cards, target)) actions.push({ type: 'play', seat, cards })
    }
    if (cut && group.length >= cut) for (const cards of subsets(group, cut)) actions.push({ type: 'play', seat, cards })
  }
  return actions
}

/** Legal actions for a seat. Between rounds only seat 0 (the human) may start the next round. */
export function legalActions(state: MatchState, seat: Seat): Action[] {
  if (state.phase === 'roundOver') return seat === 0 ? [{ type: 'nextRound' }] : []
  const round = state.round
  if (round.turn !== seat) return []
  if (state.phase === 'exchange') {
    return subsets(sortCards(round.hands[seat]), giveCount(round)).map(cards => ({ type: 'give', seat, cards }))
  }
  if (state.phase !== 'playing') return []
  const target = currentPlay(round)
  const plays = playsFor(round.hands[seat], target, seat)
  // PR-5: the leader cannot pass. PR-6: a follower may always pass.
  return target ? [...plays, { type: 'pass', seat }] : plays
}

const sameCards = (a: readonly Card[], b: readonly Card[]) => {
  if (a.length !== b.length) return false
  const sa = sortCards(a), sb = sortCards(b)
  return sa.every((card, i) => card === sb[i])
}

export function isLegal(state: MatchState, action: Action): boolean {
  const seat = 'seat' in action ? action.seat : 0
  return legalActions(state, seat).some(legal => legal.type === action.type &&
    ('cards' in legal && 'cards' in action ? sameCards(legal.cards, action.cards) : true))
}

function cloneState(state: MatchState): MatchState {
  const round = state.round
  return {
    ...state, scores: [...state.scores], history: state.history.map(row => [...row]),
    round: {
      ...round, hands: round.hands.map(hand => [...hand]), roles: round.roles ? [...round.roles] : null,
      transfers: round.transfers.map(move => ({ ...move, cards: [...move.cards] })),
      pile: round.pile.map(play => ({ ...play, cards: [...play.cards] })), passed: [...round.passed],
      played: round.played.map(play => ({ ...play, cards: [...play.cards] })), finished: [...round.finished],
    },
  }
}

const hasCards = (round: RoundState, seat: Seat) => round.hands[seat].length > 0

/** The next seat clockwise after `from` that satisfies `ok`. */
function nextWhere(from: Seat, ok: (seat: Seat) => boolean): Seat {
  let seat = nextSeat(from)
  while (!ok(seat)) seat = nextSeat(seat)
  return seat
}

/**
 * PR-8: the pile clears and every player may play again. The last player leads if they still have cards; otherwise
 * the next player clockwise who still has cards (EC-12).
 */
function clearPile(round: RoundState, last: Seat, events: GameEvent[]) {
  const leader = hasCards(round, last) ? last : nextWhere(last, seat => hasCards(round, seat))
  round.pile = []
  round.passed = [false, false, false, false]
  round.turn = leader
  events.push({ type: 'clear', leader })
}

/**
 * After a play or pass: clear the pile when every other player still in the round has passed (PR-8), otherwise
 * move to the next player clockwise who is still in the round and has not passed.
 */
function advance(round: RoundState, actor: Seat, events: GameEvent[]) {
  const last = currentPlay(round)!
  const waiting = SEATS.filter(seat => seat !== last.seat && hasCards(round, seat) && !round.passed[seat])
  if (waiting.length === 0) clearPile(round, last.seat, events)
  else round.turn = nextWhere(actor, seat => waiting.includes(seat))
}

/** PR-11, PR-12: the round ends when three players are out; the match ends after the format's last round. */
function endRound(state: MatchState, events: GameEvent[]) {
  const round = state.round
  const order = [...round.finished, SEATS.find(seat => !round.finished.includes(seat))!]
  const points = [0, 0, 0, 0]
  order.forEach((seat, place) => { points[seat] = ROUND_POINTS[place] })
  round.end = { order, points }
  round.pile = []
  round.passed = [false, false, false, false]
  state.history.push(points)
  state.scores = state.scores.map((score, seat) => score + points[seat])
  state.phase = round.number >= ROUNDS[state.format] ? 'matchOver' : 'roundOver'
  events.push({ type: 'roundEnd', end: round.end })
  if (state.phase === 'matchOver') events.push({ type: 'matchEnd' })
}

/** Applies a legal action. Throws on an illegal one: an illegal action reaching the engine is a bug. */
export function applyAction(previous: MatchState, action: Action): { state: MatchState; events: GameEvent[] } {
  if (!isLegal(previous, action)) throw new Error(`Illegal action ${JSON.stringify(action)}`)
  const state = cloneState(previous)
  const round = state.round
  const events: GameEvent[] = []

  switch (action.type) {
    case 'nextRound': {
      const dealt = dealRound(state.rng, round.number + 1, round.end!.order)
      state.rng = dealt.rng
      state.round = dealt.round
      state.phase = dealt.phase
      events.push(...dealt.events)
      break
    }
    case 'give': {
      const roles = round.roles!
      if (round.transfers.length === 1) {
        // Step 2, then the automatic step 3: the Citizen gives its highest card to the Vice President.
        transfer(round, 2, roles[0], roles[3], action.cards, events)
        transfer(round, 3, roles[2], roles[1], highestCards(round.hands[roles[2]], 1), events)
        round.turn = roles[1]
      } else {
        // Step 4. PR-3: the previous round's 4th place leads after the exchange.
        transfer(round, 4, roles[1], roles[2], action.cards, events)
        round.turn = roles[3]
        state.phase = 'playing'
      }
      break
    }
    case 'play': {
      const cards = sortCards(action.cards)
      const cut = isCut(cards, currentPlay(round))
      round.hands[action.seat] = round.hands[action.seat].filter(card => !cards.includes(card))
      const play: Play = { seat: action.seat, cards }
      round.pile.push(play)
      round.played.push(play)
      round.actions++
      events.push(cut ? { type: 'play', seat: action.seat, cards, cut } : { type: 'play', seat: action.seat, cards })
      if (!hasCards(round, action.seat)) {
        round.finished.push(action.seat) // PR-10, EC-13: finishing on a 2 is allowed.
        events.push({ type: 'finish', seat: action.seat, place: round.finished.length })
        if (round.finished.length === 3) {
          endRound(state, events)
          break
        }
      }
      // PR-18 (V0.2.2): a cut does not clear the pile. It becomes the combination to beat, and play goes on (PR-8).
      advance(round, action.seat, events)
      break
    }
    case 'pass': {
      round.passed[action.seat] = true // PR-7, EC-10
      round.actions++
      events.push({ type: 'pass', seat: action.seat })
      advance(round, action.seat, events)
      break
    }
  }
  return { state, events }
}

/** What one seat may know. Other hands and AI-to-AI exchange cards are never included. */
export function playerView(state: MatchState, seat: Seat): PlayerView {
  const round = state.round
  return {
    seat,
    hand: [...round.hands[seat]],
    handSizes: round.hands.map(hand => hand.length),
    pile: round.pile.map(play => ({ seat: play.seat, cards: [...play.cards] })),
    passed: [...round.passed],
    turn: round.turn,
    phase: state.phase,
    played: round.played.map(play => ({ seat: play.seat, cards: [...play.cards] })),
    finished: [...round.finished],
    roles: round.roles ? [...round.roles] : null,
    transfers: round.transfers.map(move => ({
      step: move.step, from: move.from, to: move.to, count: move.cards.length,
      cards: move.from === seat || move.to === seat ? [...move.cards] : null,
    })),
    scores: [...state.scores],
    roundNumber: round.number,
    totalRounds: ROUNDS[state.format],
    legal: legalActions(state, seat),
  }
}

/** PR-17: highest cumulative score; tie-break the better final-round finish (always unique). */
export function matchResult(state: MatchState): MatchResult | null {
  if (state.phase !== 'matchOver') return null
  const order = state.round.end!.order
  return { placements: placementsFrom(SEATS.map(seat => [-state.scores[seat], order.indexOf(seat)])), scores: [...state.scores] }
}

/** Every card in the round (hands plus everything played), for conservation checks. */
export const allCards = (state: MatchState): Card[] =>
  [...state.round.hands.flat(), ...state.round.played.flatMap(play => play.cards)]
