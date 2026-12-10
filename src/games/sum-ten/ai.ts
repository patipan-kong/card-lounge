import { RANKS, rankOf, type Card } from '../../core/cards'
import { nextInt } from '../../core/rng'
import { canPair, isWild, partnerRank, winningPairs } from './rules'
import type { Action, PlayerView } from './types'

const rankIndex = Object.fromEntries(RANKS.map((rank, index) => [rank, index])) as Record<typeof RANKS[number], number>
const partners = RANKS.map(rank => rankIndex[partnerRank(rank)])

/** Natural groups are independent. Match them first, then count how many remaining cards the wilds can cover. */
function value(hand: readonly Card[], indicator: Card, unseen: readonly number[]): number {
  const counts: number[] = Array(RANKS.length).fill(0)
  let wilds = 0
  for (const card of hand) {
    if (isWild(card, indicator)) wilds++
    else counts[rankIndex[rankOf(card)]]++
  }
  let natural = 0
  for (let rank = 0; rank < counts.length; rank++) {
    const other = partners[rank]
    if (rank > other) continue
    const pairs = rank === other ? Math.floor(counts[rank] / 2) : Math.min(counts[rank], counts[other])
    natural += pairs
    counts[rank] -= pairs
    counts[other] -= pairs
  }
  const singles = hand.length - wilds - natural * 2
  const flexiblePairs = Math.min(wilds, Math.floor((singles + wilds) / 2))
  let outs = 0
  for (let rank = 0; rank < counts.length; rank++) {
    if (!counts[rank]) continue
    const needed = partners[rank]
    outs += Math.max(0, unseen[needed] - hand.filter(card => rankIndex[rankOf(card)] === needed).length)
  }
  return (natural + flexiblePairs) * 100 + wilds * 16 + natural * 8 + Math.min(outs, 15)
}

export function chooseAction(view: PlayerView, rng: number): { action: Action; rng: number } {
  const { legal, hand, indicator, discard, drawn } = view
  if (!legal.length) throw new Error('Sum Ten AI has no legal action')
  if (legal.length === 1 || legal[0].type === 'knock') return { action: legal[0], rng }

  const draw = legal.find(action => action.type === 'draw')
  const take = legal.find(action => action.type === 'take')
  const unseen: number[] = Array(RANKS.length).fill(4)
  for (const card of discard) unseen[rankIndex[rankOf(card)]]--
  if (draw && take) {
    const card = discard.at(-1)!
    if (winningPairs([...hand, card], indicator)) return { action: take, rng }
    unseen[rankIndex[rankOf(card)]]++
    const current = value(hand, indicator, unseen)
    const improved = hand.some((_, index) => {
      const kept = hand.filter((_, candidate) => index !== candidate)
      return value([...kept, card], indicator, unseen) >= current + 8
    })
    return { action: improved ? take : draw, rng }
  }

  let best = -Infinity
  let choices: Action[] = []
  const recent = discard.at(-1)
  for (const action of legal) {
    if (action.type !== 'discard') continue
    const kept = hand.filter(card => card !== action.card)
    // Avoid handing back a pickup when another discard leaves an equally useful hand.
    const cost = Number(drawn?.source === 'take' && drawn.card === action.card) * 2
      + Number(recent !== undefined && canPair(recent, action.card, indicator))
    const score = value(kept, indicator, unseen) - cost
    if (score > best) { best = score; choices = [] }
    if (score === best) choices.push(action)
  }
  if (choices.length === 1) return { action: choices[0], rng }
  const [index, next] = nextInt(rng, choices.length)
  return { action: choices[index], rng: next }
}

export function chooseRandomAction(view: PlayerView, rng: number): { action: Action; rng: number } {
  const [index, next] = nextInt(rng, view.legal.length)
  return { action: view.legal[index], rng: next }
}
