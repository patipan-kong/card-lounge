// Hearts Deluxe AI: heuristics over the seat's PlayerView only (docs/rules/hearts-deluxe.md, AI information
// boundary). Cards are weighed by their Deluxe values (HD-3): the expensive hearts and QS are avoided, JD is chased,
// small penalties are accepted when they buy safety, and the all-hearts bonuses are tried for or blocked (HD-4). The
// match threshold matters too: dumping points that would end the match is welcome only when this seat is leading.
import { suitOf, type Card } from '../../core/cards'
import { SEATS, type Seat } from '../../match/result'
import { highest, isMaster, lowest, matchLegal, minBy, moonHand, ofSuit, unseenCards } from './ai'
import { rankValue, trickWinner } from './rules'
import { deluxeValue } from './scoring'
import type { Action, PlayerView, TrickPlay } from './types'

type Choice = { action: Action; rng: number }

const value = deluxeValue
const trickSum = (plays: readonly TrickPlay[]) => plays.reduce((sum, play) => sum + value(play.card), 0)
const QUEEN = rankValue('QS')

/** Seat with the highest total (ties: lowest seat number). */
const leaderOf = (scores: readonly number[]) => SEATS.reduce((best, seat) => scores[seat] > scores[best] ? seat : best)

/**
 * Worth going for all 13 hearts (HD-4). The bonus is large (+194 at least), so a seat far behind on the scoreboard
 * tries with a slightly weaker hand.
 */
function wantsAllHearts(view: PlayerView): boolean {
  const hand = view.hand
  if (moonHand(hand)) return true
  const behind = Math.max(...view.scores) - view.scores[view.seat] >= 150
  const hearts = ofSuit(hand, 'H')
  const top = hand.filter(card => rankValue(card) >= rankValue('KC')).length
  return behind && hearts.length >= 6 && hearts.includes('AH') && hearts.includes('KH') && top >= 5
}

/** HE-2 with weighted risk: pass what is likely to collect expensive cards; keep JD and the diamonds that protect it. */
function choosePass(view: PlayerView): Card[] {
  const hand = view.hand
  if (wantsAllHearts(view)) {
    const keep = new Set<Card>(['QS', 'AS', 'JD', 'AD', 'KD'])
    const spare = hand.filter(card => suitOf(card) !== 'H' && !keep.has(card))
    if (spare.length >= 3) return [...spare].sort((a, b) => rankValue(a) - rankValue(b) || (a < b ? -1 : 1)).slice(0, 3)
  }
  const spades = ofSuit(hand, 'S')
  const guarded = spades.filter(card => rankValue(card) < QUEEN).length >= 3
  const jack = hand.includes('JD')
  const danger = (card: Card): number => {
    const suit = suitOf(card), rank = rankValue(card)
    if (card === 'QS') return guarded ? 10 : 100
    if (card === 'JD') return -100
    if (card === 'AS' || card === 'KS') return hand.includes('QS') || !guarded ? 60 + rank : 3
    if (suit === 'S') return rank * 0.3
    // A high heart both costs its value and wins heart tricks that collect more.
    if (suit === 'H') return -value(card) * 0.8 + (rank >= rankValue('9H') ? 10 : 0)
    // With JD in hand, higher diamonds make it a winner; without it, they may still capture it.
    if (suit === 'D' && rank > rankValue('JD')) return jack ? -20 : rank * 0.5
    return rank + (ofSuit(hand, suit).length <= 3 ? 4 : 0)
  }
  return [...hand].sort((a, b) => danger(b) - danger(a) || (a < b ? -1 : 1)).slice(0, 3)
}

interface Situation {
  view: PlayerView
  legal: Card[]
  plays: TrickPlay[]
  unseen: Card[]
  queenOut: boolean
  jackOut: boolean
  /** This seat is going for all 13 hearts. */
  shooting: boolean
  /** Another seat holds every heart taken so far, enough of them to be going for the bonus; it should be stopped. */
  threat: Seat | null
}

function situation(view: PlayerView): Situation {
  const legal = view.legal.flatMap(action => action.type === 'play' ? [action.card] : [])
  const unseen = unseenCards(view)
  const hearts = [0, 0, 0, 0]
  for (const trick of view.tricks) hearts[trick.winner] += trick.plays.filter(play => suitOf(play.card) === 'H').length
  const takers = SEATS.filter(seat => hearts[seat] > 0)
  const alone = takers.length === 1 ? takers[0] : null
  const shooting = takers.length === 0 ? wantsAllHearts(view) && view.tricks.length < 4
    : alone === view.seat && (hearts[view.seat] >= 7 || wantsAllHearts(view))
  const threat = alone !== null && alone !== view.seat && hearts[alone] >= 5 ? alone : null
  return {
    view, legal, plays: view.trick?.plays ?? [], unseen, queenOut: unseen.includes('QS'), jackOut: unseen.includes('JD'), shooting, threat,
  }
}

/** The highest unseen diamond is below this card: it wins a diamond trick. */
const masterDiamond = (s: Situation) => ofSuit(s.legal, 'D').find(card => isMaster(card, s.unseen))

function lead(s: Situation): Card {
  const { view, legal, unseen } = s
  if (s.shooting) {
    const masters = legal.filter(card => isMaster(card, unseen))
    return masters.length ? highest(masters) : highest(legal)
  }
  // Stop the bonus: win a heart trick with a heart nobody can beat.
  if (s.threat !== null) {
    const heart = ofSuit(legal, 'H').find(card => isMaster(card, unseen))
    if (heart) return heart
  }
  const unseenDiamonds = ofSuit(unseen, 'D').length
  // JD that cannot be beaten: lead it while others still hold diamonds to follow with.
  if (legal.includes('JD') && isMaster('JD', unseen) && unseenDiamonds >= 2) return 'JD'
  // Fish for JD with a winning diamond while QS cannot be dumped on it.
  const master = masterDiamond(s)
  if (s.jackOut && master && !s.queenOut && unseenDiamonds >= 3) return master
  const cost = (card: Card): number => {
    const suit = suitOf(card), rank = rankValue(card)
    const higherOut = unseen.filter(other => suitOf(other) === suit && rankValue(other) > rank).length
    const lowerOut = unseen.filter(other => suitOf(other) === suit && rankValue(other) < rank).length
    let cost = higherOut === 0 && unseen.some(other => suitOf(other) === suit) ? 20 : 0
    cost += lowerOut * 0.8 + rank * 0.2
    if (suit === 'S') {
      if (card === 'QS') cost += 60
      else if (view.hand.includes('QS')) cost += 8
      else if (s.queenOut && rank < QUEEN) cost -= 3
      else if (s.queenOut) cost += 25
    }
    if (suit === 'H') cost += 2 - value(card) * 0.3
    if (card === 'JD') cost += 30
    else if (suit === 'D' && view.hand.includes('JD') && rank < rankValue('JD')) cost -= 1
    cost += ofSuit(view.hand, suit).length * 0.4
    return cost
  }
  return minBy(legal, cost)
}

function follow(s: Situation): Card {
  const { legal, plays, unseen } = s
  const led = suitOf(plays[0].card)
  const winnerSeat = trickWinner(plays)
  const winning = plays.find(play => play.seat === winnerSeat)!.card
  const last = plays.length === 3
  const current = trickSum(plays)
  const over = legal.filter(card => rankValue(card) > rankValue(winning))
  const under = legal.filter(card => rankValue(card) < rankValue(winning))
  const safe = over.filter(card => card !== 'QS')

  if (s.shooting) return over.length ? highest(over) : lowest(legal)
  if (s.threat !== null && winnerSeat === s.threat && plays.some(play => suitOf(play.card) === 'H') && over.length) {
    return lowest(safe.length ? safe : over)
  }
  if (last) {
    // Last to play: the outcome is known. Take a cheap trick when it sheds a high card, never give JD away.
    const outcome = (card: Card) => {
      const wins = rankValue(card) > rankValue(winning)
      if (wins) return current + value(card) + (rankValue(card) >= QUEEN && current + value(card) > -15 ? 3 : 0)
      return (card === 'JD' ? -60 : 0) + rankValue(card) * 0.1
    }
    return legal.reduce((best, card) => outcome(card) > outcome(best) || (outcome(card) === outcome(best) && card < best) ? card : best)
  }
  // A trick holding JD is worth winning.
  if (current >= 50 && safe.length) return highest(safe)
  if (led === 'D') {
    if (legal.includes('JD') && isMaster('JD', unseen) && rankValue('JD') > rankValue(winning)) return 'JD'
    const master = masterDiamond(s)
    if (s.jackOut && master && !s.queenOut) return master
  }
  // The first trick cannot carry hearts or QS (HE-6): a free chance to shed a high club.
  if (s.view.tricks.length === 0) return highest(legal)
  const ducks = under.filter(card => card !== 'JD')
  if (ducks.length) return highest(ducks)
  if (under.length) return highest(under)
  if (!safe.length) return lowest(over)
  if (led === 'S' && s.queenOut) return lowest(safe)
  if (led === 'H') return lowest(safe)
  return highest(safe)
}

function discard(s: Situation): Card {
  const { view, legal, plays } = s
  if (s.shooting) {
    const plain = legal.filter(card => suitOf(card) !== 'H' && card !== 'QS')
    return lowest(plain.length ? plain : legal)
  }
  const winnerSeat = trickWinner(plays)
  const current = trickSum(plays)
  const target = view.target
  const leader = leaderOf(view.scores)
  const leading = leader === view.seat
  const feeding = s.threat !== null && winnerSeat === s.threat
  const length = (card: Card) => ofSuit(view.hand, suitOf(card)).length
  const score = (card: Card): number => {
    const gift = value(card)
    // Expensive cards are worth dumping, more so on the match leader; JD is never given away by choice.
    let result = -gift * (winnerSeat === leader ? 1.3 : 1)
    if (feeding && (suitOf(card) === 'H' || card === 'QS')) result -= 400
    if ((card === 'AS' || card === 'KS') && s.queenOut) result += 40
    result += rankValue(card) - length(card) * 0.5
    // HD-5: points that push the trick's winner to the threshold end the match, which is good only for the leader.
    if (gift < 0 && target !== null && view.scores[winnerSeat] + current + gift <= target) result += leading ? 200 : -200
    return result
  }
  return legal.reduce((best, card) => score(card) > score(best) || (score(card) === score(best) && card < best) ? card : best)
}

function choosePlay(view: PlayerView): Card {
  const s = situation(view)
  if (s.legal.length === 1) return s.legal[0]
  if (!s.plays.length) return lead(s)
  const led = suitOf(s.plays[0].card)
  return view.hand.some(card => suitOf(card) === led) ? follow(s) : discard(s)
}

export function chooseDeluxeAction(view: PlayerView, rng: number): Choice {
  if (view.legal.length === 0) throw new Error(`Seat ${view.seat} has no legal action`)
  if (view.phase === 'handOver') return { action: view.legal[0], rng }
  if (view.phase === 'passing') return { action: matchLegal(view, { type: 'passCards', seat: view.seat, cards: choosePass(view) }), rng }
  return { action: matchLegal(view, { type: 'play', seat: view.seat, card: choosePlay(view) }), rng }
}

/** The AI's pass, offered to the human by Suggest Cards. */
export const suggestDeluxePass = (view: PlayerView): Card[] => choosePass(view)
