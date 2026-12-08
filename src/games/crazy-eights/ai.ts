// Crazy Eights AI: one heuristic profile. It sees only a PlayerView (its own seat's information), never MatchState.
import { rankOf, suitOf, type Card } from '../../core/cards'
import { nextFloat, nextInt } from '../../core/rng'
import { penaltyOf, suggestSuit } from './rules'
import type { Action, PlayerView } from './types'

type Play = Extract<Action, { type: 'play' }>

/** For an 8, the play that names the suggested suit (EC-08 / A-33); otherwise the single play of that card. */
function playCard(view: PlayerView, card: Card): Play {
  const options = view.legal.filter((action): action is Play => action.type === 'play' && action.card === card)
  if (options.length === 1) return options[0]
  const remaining = view.hand.filter(other => other !== card)
  const suit = suggestSuit(remaining, suitOf(card))
  return options.find(option => option.suit === suit)!
}

/**
 * Heuristic, in order:
 * 1. Play a legal drawn card (keeping it only adds to the hand's penalty).
 * 2. Go out when possible.
 * 3. Prefer non-8 cards: shed high penalties, keep control of a suit the hand is long in, and shed harder when an
 *    opponent is close to going out. Keep 8s (worth 50) for when nothing else fits.
 * 4. Otherwise play an 8 and name the suggested suit.
 * Equal scores are broken with the seeded AI stream.
 */
export function chooseAction(view: PlayerView, rng: number): { action: Action; rng: number } {
  const legal = view.legal
  if (legal.length === 0) throw new Error('AI asked to act with no legal action')
  if (legal.length === 1) return { action: legal[0], rng }
  if (view.drawn) return { action: playCard(view, view.drawn), rng }

  const cards = [...new Set(legal.filter((a): a is Play => a.type === 'play').map(a => a.card))]
  if (view.hand.length === 1) return { action: playCard(view, cards[0]), rng }

  const nonEights = cards.filter(card => rankOf(card) !== '8')
  if (nonEights.length === 0) {
    // Only 8s fit. All 8s are equal; what matters is the suit named, which playCard suggests.
    return { action: playCard(view, cards[0]), rng }
  }
  const danger = view.handSizes.some((size, seat) => seat !== view.seat && size <= 2)
  const score = (card: Card) => {
    const rest = view.hand.filter(other => other !== card)
    const sameSuit = rest.filter(other => rankOf(other) !== '8' && suitOf(other) === suitOf(card)).length
    const sameRank = rest.some(other => rankOf(other) === rankOf(card))
    return penaltyOf(card) * (danger ? 2 : 1) + sameSuit * 3 + (sameRank ? 2 : 0)
  }
  const best = Math.max(...nonEights.map(score))
  const top = nonEights.filter(card => score(card) === best)
  const [index, next] = nextInt(rng, top.length)
  return { action: playCard(view, top[index]), rng: next }
}

/** Uniformly random legal action, for comparison in the simulator. */
export function chooseRandomAction(view: PlayerView, rng: number): { action: Action; rng: number } {
  const [value, next] = nextFloat(rng)
  return { action: view.legal[Math.floor(value * view.legal.length)], rng: next }
}
