// President AI: rule-based heuristics over the seat's PlayerView only (docs/rules/president.md, AI information
// boundary). One strength: competent and believable, not optimal. Must not import MatchState.
import { rankOf, type Card, type Rank } from '../../core/cards'
import { nextInt } from '../../core/rng'
import { cutSize, groupByRank, RANK_ORDER, rankValue } from './rules'
import type { Action, Play, PlayerView } from './types'

type Choice = { action: Action; rng: number }

const POWER: readonly Rank[] = ['A', '2']
const isPower = (group: Card[]) => POWER.includes(rankOf(group[0]))

/** Cards of each rank that other players may still hold: not in this hand and not played this round. */
function unseenByRank(view: PlayerView): Map<Rank, number> {
  const counts = new Map<Rank, number>(RANK_ORDER.map(rank => [rank, 4]))
  for (const card of [...view.hand, ...view.played.flatMap(play => play.cards)]) counts.set(rankOf(card), counts.get(rankOf(card))! - 1)
  return counts
}

/** Nobody else can hold a higher combination of this size, or a special cut against it (PR-18), so it wins the pile. */
function unbeatable(cards: Card[], unseen: Map<Rank, number>): boolean {
  if (!RANK_ORDER.slice(rankValue(cards[0]) + 1).every(rank => unseen.get(rank)! < cards.length)) return false
  const cut = cutSize({ cards })
  return cut === 0 || RANK_ORDER.every(rank => unseen.get(rank)! < cut)
}

/**
 * The play takes the pile: no other player can hold a higher combination of its size or a cut against it, or nobody
 * who may still answer it (in the round, not passed) has enough cards. Since V0.2.2 a cut can be answered by a
 * higher triple or four, so a cut wins control only when this holds.
 */
function takesPile(view: PlayerView, cards: Card[], unseen: Map<Rank, number>): boolean {
  return unbeatable(cards, unseen) ||
    view.handSizes.every((size, seat) => seat === view.seat || view.passed[seat] || size < cards.length)
}

/** The hand's groups after playing `count` cards of `group`. */
const groupsWithout = (groups: Card[][], group: Card[], count: number) =>
  groups.filter(other => other !== group).concat(group.length > count ? [group.slice(count)] : [])

const matchLegal = (view: PlayerView, type: Action['type'], cards: Card[]): Action => {
  const key = [...cards].sort().join()
  const found = view.legal.find(action => action.type === type && 'cards' in action && [...action.cards].sort().join() === key)
  if (!found) throw new Error(`AI chose an illegal ${type}: ${cards.join(' ')}`)
  return found
}

/** Exchange steps 2 and 4: return the cheapest cards, keeping pairs and sets together. */
function chooseGive(view: PlayerView, count: number): Card[] {
  const groups = groupByRank(view.hand)
  const size = new Map(groups.flatMap(group => group.map(card => [card, group.length] as const)))
  const cost = (card: Card) => rankValue(card) + (size.get(card)! > 1 ? 3 : 0)
  return [...view.hand].sort((a, b) => cost(a) - cost(b) || (a < b ? -1 : 1)).slice(0, count)
}

function lead(view: PlayerView, groups: Card[][], unseen: Map<Rank, number>): Card[] {
  if (groups.length === 1) return groups[0]
  // With two groups left, win a pile with one and go out with the other.
  if (groups.length === 2) {
    const safe = groups.find(group => takesPile(view, group, unseen))
    if (safe) return safe
  }
  // Triples and fours are kept back as special cuts (PR-18) while there is anything else to lead; Aces and 2s last.
  const plain = groups.filter(group => !isPower(group))
  return plain.find(group => group.length < 3) ?? plain[0] ?? groups[0]
}

function follow(view: PlayerView, groups: Card[][], target: Play, unseen: Map<Rank, number>): Card[] | null {
  const n = target.cards.length
  const options = groups.filter(group => group.length >= n && rankValue(group[0]) > rankValue(target.cards[0]))
  const cut = cutSize(target)
  // Lowest rank first, exact sets before breaking a four into a triple.
  const cuts = cut ? groups.filter(group => group.length >= cut).sort((a, b) => a.length - b.length) : []
  if (options.length === 0 && cuts.length === 0) return null
  // Going out, or taking the pile and then going out with the only group left.
  if (view.hand.length === n && options.some(group => group.length === n)) return options.find(group => group.length === n)!
  if (cut && view.hand.length === cut && cuts.length) return cuts[0]
  // Cut when the rest of the hand then goes out in one or two leads. Even if a higher triple or four answers the cut,
  // it has shed three or four cards; head-to-head simulations favoured cutting here over waiting for a safe cut.
  for (const group of cuts) {
    const set = group.slice(0, cut)
    const rest = groupsWithout(groups, group, cut)
    if (rest.length <= 1 || (rest.length === 2 && rest.some(other => unbeatable(other, unseen)))) return set
  }
  if (groups.length === 2) {
    const winner = options.find(group => group.length === n && takesPile(view, group, unseen))
    if (winner) return winner
  }
  const opponentsClose = view.handSizes.some((size, seat) => seat !== view.seat && size > 0 && size <= 2)
  const urgent = opponentsClose || view.hand.length <= 5
  const best = cheapestFollow(options, target, urgent)
  const set = cuts.find(group => group.length === cut)
  // With no normal follow, cut with a low triple (weak to lead anyway) or a four. Keep a high triple, which can also
  // answer other players' cuts (V0.2.2), unless someone is about to go out.
  if (set && !best && (urgent || cut === 4 || rankValue(set[0]) <= RANK_ORDER.indexOf('9'))) return set
  return best
}

/** The cheapest normal follow (PR-6), or null to pass. Aces, 2s and broken groups are spent only when it matters. */
function cheapestFollow(options: Card[][], target: Play, urgent: boolean): Card[] | null {
  const n = target.cards.length
  let best: { cards: Card[]; cost: number } | null = null
  for (const group of options) {
    const breaks = group.length > n
    if (isPower(group) && !urgent && rankValue(target.cards[0]) < RANK_ORDER.indexOf('Q')) continue
    if (breaks && !urgent && (group.length >= 3 || rankValue(group[0]) > RANK_ORDER.indexOf('8'))) continue
    const cost = rankValue(group[0]) + (breaks ? 5 : 0) + (isPower(group) ? 6 : 0)
    if (!best || cost < best.cost) best = { cards: group.slice(0, n), cost }
  }
  return best?.cards ?? null
}

export function chooseAction(view: PlayerView, rng: number): Choice {
  if (view.legal.length === 0) throw new Error(`Seat ${view.seat} has no legal action`)
  if (view.phase === 'roundOver') return { action: view.legal[0], rng }
  if (view.phase === 'exchange') {
    const count = (view.legal[0] as { cards: Card[] }).cards.length
    return { action: matchLegal(view, 'give', chooseGive(view, count)), rng }
  }
  const groups = groupByRank(view.hand)
  const unseen = unseenByRank(view)
  const target = view.pile.length ? view.pile[view.pile.length - 1] : null
  const cards = target ? follow(view, groups, target, unseen) : lead(view, groups, unseen)
  if (!cards) return { action: { type: 'pass', seat: view.seat }, rng }
  return { action: matchLegal(view, 'play', cards), rng }
}

/** Baseline opponent for simulations: a uniformly random legal action. */
export function chooseRandomAction(view: PlayerView, rng: number): Choice {
  const [index, next] = nextInt(rng, view.legal.length)
  return { action: view.legal[index], rng: next }
}
