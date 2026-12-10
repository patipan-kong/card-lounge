import { expect, it, vi } from 'vitest'
import { newSumTenMatch } from '../match/sum-ten'
import { submitSumTenAction } from './SumTenTable'

it('ST-14 blocks paused and duplicate inputs and permits a new render after resuming', () => {
  const match = newSumTenMatch({ playerCount: 4, format: 'standard' }, 42)
  const gate = { current: null }
  const move = { type: 'discard', seat: 0, card: '2C' } as const
  const act = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
  expect(submitSumTenAction(match, gate, true, move, act)).toBe(false)
  expect(act).not.toHaveBeenCalled()
  expect(submitSumTenAction(match, gate, false, move, act)).toBe(false)
  expect(submitSumTenAction(match, gate, false, move, act)).toBe(true)
  expect(submitSumTenAction(match, gate, false, move, act)).toBe(false)
  expect(submitSumTenAction({ ...match }, gate, false, move, act)).toBe(true)
  expect(act).toHaveBeenCalledTimes(3)
})
