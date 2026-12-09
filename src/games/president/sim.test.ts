import { describe, expect, it, vi } from 'vitest'
import * as president from '../../match/president'
import { SEATS } from '../../match/result'
import { chooseAction, chooseRandomAction, simulate } from './sim'

type Step = ReturnType<typeof president.stepAI>

function simulateWithStep(change: (step: Step) => void) {
  const stepAI = president.stepAI
  const spy = vi.spyOn(president, 'stepAI').mockImplementation((state, choose) => {
    const step = stepAI(state, choose)
    change(step)
    return step
  })
  try {
    return simulate({ baseSeed: 20261215, format: 'quick', rounds: 12 })
  } finally {
    spy.mockRestore()
  }
}

// Short seeded runs for every npm test. The 100,000-round gate run is president.sim.test.ts (npm run sim).
describe('President simulation (short)', () => {
  it('1,500 AI rounds across formats with no correctness failure', () => {
    for (const format of ['quick', 'standard', 'extended'] as const) {
      const { failures, stats } = simulate({ baseSeed: 2026, format, rounds: 500 })
      expect(failures).toEqual([])
      expect(stats.rounds).toBeGreaterThanOrEqual(500)
    }
  }, 30_000)

  it('random players also never break an invariant', () => {
    const random = [chooseRandomAction, chooseRandomAction, chooseRandomAction, chooseRandomAction]
    const { failures } = simulate({ baseSeed: 7, format: 'standard', rounds: 500, players: random })
    expect(failures).toEqual([])
  })

  it('is reproducible from its seed', () => {
    const a = simulate({ baseSeed: 99, format: 'quick', rounds: 60 }).stats
    const b = simulate({ baseSeed: 99, format: 'quick', rounds: 60 }).stats
    expect(b).toEqual(a)
  })

  it('PR-18 detects a cut that prematurely clears the pile with responders still eligible', () => {
    const result = simulateWithStep(({ state, events, action }) => {
      if (!events.some(event => event.type === 'play' && event.cut) || action.type !== 'play') return
      const round = state.round
      if (!round.pile.length || !round.hands[action.seat].length) return
      round.pile = []
      round.passed.fill(false)
      round.turn = action.seat
      events.push({ type: 'clear', leader: action.seat })
    })
    expect(result.failures).toEqual([{
      kind: 'invariant', message: 'pile cleared while an eligible player could still respond',
      seed: expect.any(Number), round: expect.any(Number),
    }])
  })

  it('EC-12 accepts legitimate clears and rejects a wrong leader after a player goes out', () => {
    let sawFinishedLeader = false
    const valid = simulateWithStep(({ state, events }) => {
      const clear = events.find(event => event.type === 'clear')
      const last = state.round.played.at(-1)
      if (clear && last && state.round.hands[last.seat].length === 0) sawFinishedLeader = true
    })
    expect(sawFinishedLeader).toBe(true)
    expect(valid.failures).toEqual([])

    const invalid = simulateWithStep(({ state, events }) => {
      const clear = events.find(event => event.type === 'clear')
      const last = state.round.played.at(-1)
      if (!clear || !last || state.round.hands[last.seat].length > 0) return
      const other = SEATS.find(seat => seat !== clear.leader && state.round.hands[seat].length > 0)
      if (other !== undefined) state.round.turn = other
    })
    expect(invalid.failures).toHaveLength(1)
    expect(invalid.failures[0]).toMatchObject({ kind: 'invariant', message: expect.stringContaining('leads after a clear') })
  })

  it('the AI clearly beats random play', () => {
    const players = [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction]
    const { stats } = simulate({ baseSeed: 5, format: 'standard', rounds: 1000, players })
    expect(stats.points[0] + stats.points[2]).toBeGreaterThan(1.3 * (stats.points[1] + stats.points[3]))
  })
})
