import { expect, it } from 'vitest'
import * as oldMaid from '../match/old-maid'
import * as sumTen from '../match/sum-ten'
import { applyAction as oldMaidAction, newMatch as newOldMaid } from '../games/old-maid/rules'
import { applyAction as sumTenAction, newMatch as newSumTen } from '../games/sum-ten/rules'
import { oldMaidMove, sumTenMove } from './moves'

const config = { playerCount: 5, format: 'standard' } as const

it('names every Sum Ten action from the two snapshots, and the next deal', () => {
  const seen = new Set<string>()
  for (let seed = 1; seed <= 20; seed++) {
    let state = newSumTen({ ...config, seed })
    while (state.phase === 'playing') {
      const { state: next, action } = sumTen.stepAI(state)
      expect(sumTenMove(state, next)).toEqual({ type: action.type, seat: state.round.turn })
      seen.add(action.type)
      state = next
    }
    expect(sumTenMove(state, sumTenAction(state, { type: 'nextRound' }).state)).toEqual({ type: 'deal' })
  }
  expect([...seen].sort()).toEqual(['discard', 'draw', 'knock', 'take'])
})

it('names every Old Maid draw and discarded pair, never the card, and ignores rearranging', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let state = newOldMaid({ ...config, seed })
    while (state.phase === 'playing') {
      const { state: next, action } = oldMaid.stepAI(state)
      const seat = state.round.turn
      expect(oldMaidMove(state, next)).toEqual(action.type === 'draw' ? { type: 'draw', seat, target: action.target } : { type: 'pairs', seat })
      state = next
    }
    expect(oldMaidMove(state, oldMaidAction(state, { type: 'nextRound' }).state)).toEqual({ type: 'deal' })
  }
  const state = newOldMaid({ ...config, seed: 1 }), { round } = state
  const swapped = { ...state, round: { ...round, hands: round.hands.map(hand => [...hand].reverse()) } }
  expect(oldMaidMove(state, swapped)).toBeNull()
})
