// Hearts AI: rule-based heuristics over the seat's PlayerView only (docs/rules/hearts.md, AI information boundary).
// One strength: competent and believable, not optimal. Must not import MatchState.
import { fullDeck, suitOf, type Card, type Suit } from '../../core/cards'
import { nextInt } from '../../core/rng'
import { SEATS } from '../../match/result'
import { isPenalty, rankValue, trickPoints, trickWinner } from './rules'
import type { Action, PlayerView, TrickPlay } from './types'

type Choice = { action: Action; rng: number }

export const ofSuit = (cards: readonly Card[], suit: Suit) => cards.filter(card => suitOf(card) === suit)
export const highest = (cards: readonly Card[]) => cards.reduce((best, card) => rankValue(card) > rankValue(best) ? card : best)
export const lowest = (cards: readonly Card[]) => cards.reduce((best, card) => rankValue(card) < rankValue(best) ? card : best)
export const minBy = (cards: readonly Card[], cost: (card: Card) => number) =>
  cards.reduce((best, card) => cost(card) < cost(best) || (cost(card) === cost(best) && card < best) ? card : best)

/** Cards other seats may still hold: not in this hand and not yet played. */
export function unseenCards(view: PlayerView): Card[] {
  const known = new Set<Card>([...view.hand, ...view.tricks.flatMap(trick => trick.plays.map(play => play.card)),
    ...(view.trick?.plays.map(play => play.card) ?? [])])
  return fullDeck().filter(card => !known.has(card))
}

/**
 * A hand worth trying to Shoot the Moon with (HE-10): many hearts including the top ones, and enough high cards to
 * keep winning tricks. Rare by design.
 */
export function moonHand(hand: readonly Card[]): boolean {
  const hearts = ofSuit(hand, 'H')
  const top = hand.filter(card => rankValue(card) >= rankValue('KC')).length
  return hearts.length >= 6 && hearts.includes('AH') && hearts.includes('KH') && hearts.includes('QH') && top >= 5 &&
    (hand.includes('QS') || hand.includes('AS'))
}

const byRank = (a: Card, b: Card) => rankValue(a) - rankValue(b) || (a < b ? -1 : 1)

/**
 * HE-2: pass the three most dangerous cards, or the lowest ones when keeping a moon hand. A moon hand may hold fewer
 * than three spare cards (review P1-01: 2♥–7♥ Q♥ K♥ A♥ Q♠ A♠ K♣ K♦ has two); its lowest hearts fill the pass, then the
 * spades it kept, so the pass is always three distinct cards from the hand.
 */
function choosePass(view: PlayerView): Card[] {
  const hand = view.hand
  if (moonHand(hand)) {
    const keep = (card: Card) => card === 'QS' || card === 'AS'
    const spare = hand.filter(card => suitOf(card) !== 'H' && !keep(card)).sort(byRank)
    const hearts = hand.filter(card => suitOf(card) === 'H').sort(byRank)
    return [...spare, ...hearts, ...hand.filter(keep).sort(byRank)].slice(0, 3)
  }
  const spades = ofSuit(hand, 'S')
  // Low spades guard the queen: with four or more spades, QS is safer kept than passed.
  const guarded = spades.filter(card => rankValue(card) < rankValue('QS')).length >= 3
  const danger = (card: Card): number => {
    const suit = suitOf(card), rank = rankValue(card)
    if (card === 'QS') return guarded ? 4 : 40
    if (card === 'AS' || card === 'KS') return hand.includes('QS') || !guarded ? 30 + rank : 3
    if (suit === 'S') return rank * 0.3
    if (suit === 'H') return rank >= rankValue('9H') ? 12 + rank : rank * 0.5
    // Clubs and diamonds: high cards win unwanted tricks; short suits are worth emptying to discard later.
    return rank + (ofSuit(hand, suit).length <= 3 ? 4 : 0)
  }
  return [...hand].sort((a, b) => danger(b) - danger(a) || (a < b ? -1 : 1)).slice(0, 3)
}

interface Situation {
  view: PlayerView
  legal: Card[]
  plays: TrickPlay[]
  unseen: Card[]
  /** QS is still held by another seat. */
  queenOut: boolean
  /** This seat is trying to take every penalty card. */
  shooting: boolean
  /** Another seat has taken every penalty point so far and enough to be shooting; it should be stopped. */
  threat: number | null
}

function situation(view: PlayerView): Situation {
  const legal = view.legal.flatMap(action => action.type === 'play' ? [action.card] : [])
  const unseen = unseenCards(view)
  const taken = view.taken
  const total = taken.reduce((sum, points) => sum + points, 0)
  const takers = SEATS.filter(seat => taken[seat] > 0)
  const alone = takers.length === 1 ? takers[0] : null
  // Shoot only while nobody else has taken a point, holding the means to keep winning (or already deep in).
  const shooting = total === 0 ? moonHand(view.hand) && view.tricks.length < 4
    : alone === view.seat && (total >= 14 || moonHand(view.hand))
  const threat = alone !== null && alone !== view.seat && total >= 10 ? alone : null
  return { view, legal, plays: view.trick?.plays ?? [], unseen, queenOut: unseen.includes('QS'), shooting, threat }
}

/** The card most likely to win its suit: nothing unseen ranks above it. */
export const isMaster = (card: Card, unseen: readonly Card[]) => !unseen.some(other => suitOf(other) === suitOf(card) && rankValue(other) > rankValue(card))

function lead(s: Situation): Card {
  const { view, legal, unseen } = s
  if (s.shooting) {
    const masters = legal.filter(card => isMaster(card, unseen))
    return masters.length ? highest(masters) : highest(legal)
  }
  const cost = (card: Card): number => {
    const suit = suitOf(card), rank = rankValue(card)
    const higherOut = unseen.filter(other => suitOf(other) === suit && rankValue(other) > rank).length
    const lowerOut = unseen.filter(other => suitOf(other) === suit && rankValue(other) < rank).length
    // A lead that cannot be beaten wins the trick and whatever is thrown on it.
    let value = higherOut === 0 && unseen.some(other => suitOf(other) === suit) ? 20 : 0
    value += lowerOut * 0.8 + rank * 0.2
    if (suit === 'S') {
      if (card === 'QS') value += 40
      else if (view.hand.includes('QS')) value += 8
      // Low spades flush out the queen while it is out and this seat cannot be caught with it.
      else if (s.queenOut && rank < rankValue('QS')) value -= 3
      else if (s.queenOut) value += 25
    }
    if (suit === 'H') value += 2
    // Short suits are worth emptying, so later tricks in them allow a discard.
    value += ofSuit(view.hand, suit).length * 0.4
    return value
  }
  return minBy(legal, cost)
}

function follow(s: Situation): Card {
  const { legal, plays } = s
  const led = suitOf(plays[0].card)
  const winning = plays.find(play => play.seat === trickWinner(plays))!.card
  const last = plays.length === 3
  const points = trickPoints(plays)
  const under = legal.filter(card => rankValue(card) < rankValue(winning))
  const over = legal.filter(card => rankValue(card) > rankValue(winning))
  const winner = trickWinner(plays)

  if (s.shooting) return over.length ? highest(over) : lowest(legal)
  // Stop a moon: take a trick with points from the seat that has all of them.
  if (s.threat !== null && winner === s.threat && points > 0 && over.length) return lowest(over.filter(card => card !== 'QS').length ? over.filter(card => card !== 'QS') : over)
  // The first trick cannot carry points (HE-6), so it is a free chance to shed a high club.
  if (s.view.tricks.length === 0) return highest(legal)
  // Duck under the winning card with the highest card that still loses (this drops QS under A or K of spades).
  if (under.length) return highest(under)
  const safe = over.filter(card => card !== 'QS')
  if (!safe.length) return lowest(over)
  // Forced to win: with players still to come in spades while the queen is out, win as low as possible.
  if (!last && led === 'S' && s.queenOut) return lowest(safe)
  if (!last && led === 'H') return lowest(safe)
  return highest(safe)
}

function discard(s: Situation): Card {
  const { view, legal, plays } = s
  if (s.shooting) {
    const plain = legal.filter(card => !isPenalty(card))
    return lowest(plain.length ? plain : legal)
  }
  const winner = trickWinner(plays)
  // Do not feed points to a seat that is shooting the moon.
  const feeding = s.threat !== null && winner === s.threat
  if (!feeding) {
    if (legal.includes('QS')) return 'QS'
    const bigSpades = legal.filter(card => (card === 'AS' || card === 'KS') && s.queenOut)
    if (bigSpades.length) return highest(bigSpades)
    const hearts = ofSuit(legal, 'H')
    if (hearts.length) return highest(hearts)
  }
  const plain = legal.filter(card => !isPenalty(card))
  const pool = plain.length ? plain : legal
  // The highest card of the shortest suit: sheds danger and works toward another void.
  const length = (card: Card) => ofSuit(view.hand, suitOf(card)).length
  return pool.reduce((best, card) => rankValue(card) - length(card) * 0.5 > rankValue(best) - length(best) * 0.5 ? card : best)
}

function choosePlay(view: PlayerView): Card {
  const s = situation(view)
  if (s.legal.length === 1) return s.legal[0]
  if (!s.plays.length) return lead(s)
  const led = suitOf(s.plays[0].card)
  return s.legal.every(card => suitOf(card) === led) && view.hand.some(card => suitOf(card) === led) ? follow(s) : discard(s)
}

export const matchLegal = (view: PlayerView, action: Action): Action => {
  const key = (a: Action) => a.type === 'play' ? `play:${a.card}` : a.type === 'passCards' ? `pass:${[...a.cards].sort().join()}` : a.type
  const found = view.legal.find(legal => key(legal) === key(action))
  if (!found) throw new Error(`AI chose an illegal action: ${JSON.stringify(action)}`)
  return found
}

export function chooseAction(view: PlayerView, rng: number): Choice {
  if (view.legal.length === 0) throw new Error(`Seat ${view.seat} has no legal action`)
  if (view.phase === 'handOver') return { action: view.legal[0], rng }
  if (view.phase === 'passing') return { action: matchLegal(view, { type: 'passCards', seat: view.seat, cards: choosePass(view) }), rng }
  return { action: matchLegal(view, { type: 'play', seat: view.seat, card: choosePlay(view) }), rng }
}

/** The AI's pass, offered to the human by Suggest Cards (HE-3, EC-24). */
export const suggestPass = (view: PlayerView): Card[] => choosePass(view)

/** Baseline opponent for simulations: a uniformly random legal action. */
export function chooseRandomAction(view: PlayerView, rng: number): Choice {
  const [index, next] = nextInt(rng, view.legal.length)
  return { action: view.legal[index], rng: next }
}
