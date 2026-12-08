// Crazy Eights rules engine (docs/rules/crazy-eights.md). Pure functions over JSON-serialisable state.
import { fullDeck, rankOf, SUITS, suitOf, type Card, type Suit } from '../../core/cards'
import { deriveSeed, nextInt, shuffle, STREAM } from '../../core/rng'
import { nextSeat, placementsFrom, SEATS, type MatchResult, type Seat } from '../../match/result'
import { HAND_SIZE, ROUNDS, type Action, type Format, type GameEvent, type MatchState, type PlayerView, type RoundEnd, type RoundState } from './types'

/** CE-10 penalty values: 8 = 50; T, J, Q, K = 10; A = 1; others face value. */
export function penaltyOf(card: Card): number {
  const rank = rankOf(card)
  if (rank === '8') return 50
  if (rank === 'A') return 1
  if (rank === 'T' || rank === 'J' || rank === 'Q' || rank === 'K') return 10
  return Number(rank)
}

export const handPenalty = (hand: readonly Card[]) => hand.reduce((sum, card) => sum + penaltyOf(card), 0)

/** CE-4: an 8, or a match for the top card's rank or suit; after an 8, the chosen suit or another 8. */
export function isPlayable(card: Card, top: Card, chosenSuit: Suit | null): boolean {
  if (rankOf(card) === '8') return true
  if (rankOf(top) === '8') return suitOf(card) === chosenSuit
  return rankOf(card) === rankOf(top) || suitOf(card) === suitOf(top)
}

/**
 * EC-08 / A-33: the suit the player holds most of among their remaining non-8 cards. Ties go to the higher suit in
 * C < D < H < S. With no non-8 cards left, the played 8's own suit (`fallback`).
 */
export function suggestSuit(remaining: readonly Card[], fallback: Suit): Suit {
  const counts = new Map<Suit, number>(SUITS.map(suit => [suit, 0]))
  for (const card of remaining) if (rankOf(card) !== '8') counts.set(suitOf(card), counts.get(suitOf(card))! + 1)
  let best: Suit | null = null
  for (const suit of SUITS) if (counts.get(suit)! > 0 && (best === null || counts.get(suit)! >= counts.get(best)!)) best = suit
  return best ?? fallback
}

export const topCard = (round: RoundState): Card => round.discard[round.discard.length - 1]
/** A card can be drawn if the stock has one or the discard pile can be reshuffled into a new stock (CE-7, CE-8). */
export const canDraw = (round: RoundState) => round.stock.length > 0 || round.discard.length > 1

/** CE-1, CE-2, EC-01: shuffle, deal five each starting at the starting seat, turn the starter. */
function dealRound(rng: number, number: number, startSeat: Seat): { round: RoundState; rng: number; event: GameEvent } {
  let deck: Card[]
  ;[deck, rng] = shuffle(fullDeck(), rng)
  const hands: Card[][] = [[], [], [], []]
  for (let i = 0; i < HAND_SIZE * 4; i++) hands[(startSeat + i) % 4].push(deck.pop()!)
  let stock = deck
  let starter = stock.pop()!
  let startersReturned = 0
  // EC-01: an 8 goes back into the stock, which is reshuffled, and another card is revealed.
  while (rankOf(starter) === '8') {
    stock.push(starter)
    ;[stock, rng] = shuffle(stock, rng)
    starter = stock.pop()!
    startersReturned++
  }
  const round: RoundState = {
    number, startSeat, hands, stock, discard: [starter], chosenSuit: null, turn: startSeat,
    drawn: null, passes: 0, turns: 0, reshuffles: 0, end: null,
  }
  return { round, rng, event: { type: 'deal', round: number, startSeat, starter, startersReturned } }
}

/** CE-3 / A-31: round 1's starting seat comes from the seeded deal stream. */
export function newMatch(config: { format: Format; seed: number }): { state: MatchState; events: GameEvent[] } {
  let rng = deriveSeed(config.seed, STREAM.deal)
  let start: number
  ;[start, rng] = nextInt(rng, 4)
  const dealt = dealRound(rng, 1, start as Seat)
  const state: MatchState = {
    game: 'crazy-eights', format: config.format, seed: config.seed >>> 0, rng: dealt.rng,
    aiRng: deriveSeed(config.seed, STREAM.ai), phase: 'playing', scores: [0, 0, 0, 0], history: [], round: dealt.round,
  }
  return { state, events: [dealt.event] }
}

/** The seat that must act, or null between rounds and after the match. */
export const toAct = (state: MatchState): Seat | null => state.phase === 'playing' ? state.round.turn : null

const plays = (card: Card, seat: Seat, handSize: number): Action[] =>
  // CE-5: an 8 chooses a suit, except when it goes out (EC-06).
  rankOf(card) === '8' && handSize > 1
    ? SUITS.map(suit => ({ type: 'play', seat, card, suit }))
    : [{ type: 'play', seat, card }]

/** Legal actions for a seat. Between rounds only seat 0 (the human) may start the next round. */
export function legalActions(state: MatchState, seat: Seat): Action[] {
  if (state.phase === 'roundOver') return seat === 0 ? [{ type: 'nextRound' }] : []
  if (state.phase !== 'playing' || state.round.turn !== seat) return []
  const round = state.round
  const hand = round.hands[seat]
  // EC-02: after drawing a legal card, play it or keep it.
  if (round.drawn) return [...plays(round.drawn, seat, hand.length), { type: 'keep', seat }]
  const top = topCard(round)
  const legal = hand.filter(card => isPlayable(card, top, round.chosenSuit)).flatMap(card => plays(card, seat, hand.length))
  if (legal.length) return legal // EC-03: no drawing with a legal play.
  return canDraw(round) ? [{ type: 'draw', seat }] : [{ type: 'pass', seat }]
}

const sameAction = (a: Action, b: Action) =>
  a.type === b.type && ('seat' in a ? a.seat : -1) === ('seat' in b ? b.seat : -1) &&
  (a.type === 'play' && b.type === 'play' ? a.card === b.card && (a.suit ?? null) === (b.suit ?? null) : true)

export const isLegal = (state: MatchState, action: Action) =>
  legalActions(state, 'seat' in action ? action.seat : 0).some(legal => sameAction(legal, action))

function cloneState(state: MatchState): MatchState {
  const round = state.round
  return {
    ...state, scores: [...state.scores], history: state.history.map(row => [...row]),
    round: { ...round, hands: round.hands.map(hand => [...hand]), stock: [...round.stock], discard: [...round.discard] },
  }
}

/** CE-11: everyone scores the penalty of the cards left in hand; the match ends after the format's last round. */
function endRound(state: MatchState, reason: RoundEnd['reason'], winner: Seat | null, events: GameEvent[]) {
  const penalties = state.round.hands.map(handPenalty)
  const end: RoundEnd = { reason, winner, penalties }
  state.round.end = end
  state.round.drawn = null
  state.history.push(penalties)
  state.scores = state.scores.map((score, seat) => score + penalties[seat])
  state.phase = state.round.number >= ROUNDS[state.format] ? 'matchOver' : 'roundOver'
  events.push({ type: 'roundEnd', end })
  if (state.phase === 'matchOver') events.push({ type: 'matchEnd' })
}

function endTurn(round: RoundState) {
  round.turns++
  round.drawn = null
  round.turn = nextSeat(round.turn)
}

/** Applies a legal action. Throws on an illegal one: an illegal action reaching the engine is a bug. */
export function applyAction(previous: MatchState, action: Action): { state: MatchState; events: GameEvent[] } {
  if (!isLegal(previous, action)) throw new Error(`Illegal action ${JSON.stringify(action)}`)
  const state = cloneState(previous)
  const round = state.round
  const events: GameEvent[] = []

  switch (action.type) {
    case 'nextRound': {
      const dealt = dealRound(state.rng, round.number + 1, nextSeat(round.startSeat)) // EC-07
      state.rng = dealt.rng
      state.round = dealt.round
      state.phase = 'playing'
      events.push(dealt.event)
      break
    }
    case 'play': {
      const hand = round.hands[action.seat]
      hand.splice(hand.indexOf(action.card), 1)
      round.discard.push(action.card)
      round.chosenSuit = rankOf(action.card) === '8' ? action.suit ?? null : null
      round.passes = 0
      events.push({ type: 'play', seat: action.seat, card: action.card, suit: round.chosenSuit })
      if (hand.length === 0) {
        round.turns++
        endRound(state, 'out', action.seat, events) // CE-9
      } else {
        endTurn(round)
      }
      break
    }
    case 'draw': {
      if (round.stock.length === 0) {
        // EC-04: the discard pile except its top card becomes the new stock; the top card and chosen suit stay.
        const top = round.discard.pop()!
        const cards = round.discard.length
        ;[round.stock, state.rng] = shuffle(round.discard, state.rng)
        round.discard = [top]
        round.reshuffles++
        events.push({ type: 'reshuffle', cards })
      }
      const card = round.stock.pop()!
      round.hands[action.seat].push(card)
      round.passes = 0
      const playable = isPlayable(card, topCard(round), round.chosenSuit)
      events.push({ type: 'draw', seat: action.seat, card, playable })
      if (playable) round.drawn = card // EC-02: Play or Keep follows.
      else endTurn(round)
      break
    }
    case 'keep':
      events.push({ type: 'keep', seat: action.seat })
      endTurn(round)
      break
    case 'pass':
      events.push({ type: 'pass', seat: action.seat })
      round.passes++
      if (round.passes >= 4) {
        round.turns++
        endRound(state, 'blocked', null, events) // EC-05
      } else {
        endTurn(round)
      }
      break
  }
  return { state, events }
}

/** What one seat may know. Other hands and the stock order are never included. */
export function playerView(state: MatchState, seat: Seat): PlayerView {
  const round = state.round
  return {
    seat,
    hand: [...round.hands[seat]],
    drawn: round.turn === seat ? round.drawn : null,
    handSizes: round.hands.map(hand => hand.length),
    top: topCard(round),
    chosenSuit: round.chosenSuit,
    discard: [...round.discard],
    stockSize: round.stock.length,
    turn: round.turn,
    phase: state.phase,
    scores: [...state.scores],
    roundNumber: round.number,
    totalRounds: ROUNDS[state.format],
    legal: legalActions(state, seat),
  }
}

/** CE-14: lowest cumulative penalty; tie-break lower final-round penalty; still tied, shared. */
export function matchResult(state: MatchState): MatchResult | null {
  if (state.phase !== 'matchOver') return null
  const final = state.history[state.history.length - 1]
  return { placements: placementsFrom(SEATS.map(seat => [state.scores[seat], final[seat]])), scores: [...state.scores] }
}

/** Every card in the state, for conservation checks: must be the 52-card deck exactly once. */
export const allCards = (state: MatchState): Card[] =>
  [...state.round.hands.flat(), ...state.round.stock, ...state.round.discard]
