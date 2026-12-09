import { nextInt } from '../../core/rng'
import { findPair } from './rules'
import type { Action, PlayerView } from './types'

export function chooseAction(view: PlayerView, rng: number): { action: Action; rng: number } {
  if (view.draw) {
    const { target, count } = view.draw
    const [index, next] = nextInt(rng, count)
    return { action: { type: 'draw', seat: view.seat, target, index }, rng: next }
  }
  const cards = findPair(view.hand)
  if (!cards || (view.phase !== 'initial' && view.phase !== 'pair')) throw new Error('Old Maid AI has no legal action')
  return { action: { type: 'discard', seat: view.seat, cards }, rng }
}
