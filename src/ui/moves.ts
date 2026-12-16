// What just happened at a Sum Ten or Old Maid table. Those engines report only deals and round ends, so the table
// compares two snapshots instead. A move names only what everyone at the table can see, never a hidden card.
import { useLayoutEffect, useRef, useState } from 'react'
import type { MatchState as OldMaidState } from '../games/old-maid/types'
import type { MatchState as SumTenState } from '../games/sum-ten/types'

export type SumTenMove = { type: 'deal' } | { type: 'draw' | 'take' | 'discard' | 'knock'; seat: number }
export type OldMaidMove = { type: 'deal' } | { type: 'draw'; seat: number; target: number } | { type: 'pairs'; seat: number }

export function sumTenMove({ round: before }: SumTenState, { round: after, phase }: SumTenState): SumTenMove | null {
  if (after.number !== before.number) return { type: 'deal' }
  const seat = before.turn
  if (before.phase === 'draw' && after.phase === 'discard') return { type: after.drawn?.source === 'take' ? 'take' : 'draw', seat }
  if (after.turn !== seat) return { type: 'discard', seat }
  return after.turns !== before.turns && phase !== 'playing' ? { type: 'knock', seat } : null
}

export function oldMaidMove({ round: before }: OldMaidState, { round: after }: OldMaidState): OldMaidMove | null {
  if (after.number !== before.number) return { type: 'deal' }
  if (after.pairs.length > before.pairs.length) return { type: 'pairs', seat: before.turn }
  return after.turns > before.turns && before.target !== null ? { type: 'draw', seat: before.turn, target: before.target } : null
}

/** The latest move, as a new object each time. Rearranging cards is not a move. */
export function useMove<S, V>(state: S, derive: (before: S, after: S) => V | null): { id: number; move: V | null } {
  const seen = useRef(state)
  const [latest, setLatest] = useState<{ id: number; move: V | null }>({ id: 0, move: null })
  useLayoutEffect(() => {
    const move = seen.current === state ? null : derive(seen.current, state)
    seen.current = state
    if (move) setLatest(previous => ({ id: previous.id + 1, move }))
  }, [state, derive])
  return latest
}
