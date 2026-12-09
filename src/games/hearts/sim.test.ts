import { describe, expect, it, vi } from 'vitest'
import * as hearts from '../../match/hearts'
import { chooseAction, chooseRandomAction, simulate } from './sim'

type Step = ReturnType<typeof hearts.stepAI>

function simulateWithStep(change: (step: Step) => void) {
  const stepAI = hearts.stepAI
  const spy = vi.spyOn(hearts, 'stepAI').mockImplementation((state, choose) => {
    const step = stepAI(state, choose)
    change(step)
    return step
  })
  try {
    return simulate({ baseSeed: 20261215, format: 'quick', rounds: 8 })
  } finally {
    spy.mockRestore()
  }
}

// Short seeded runs for every npm test. The 100,000-hand gate run is hearts.sim.test.ts (npm run sim).
describe('Hearts simulation (short)', () => {
  it('600 AI hands across formats with no correctness failure', () => {
    for (const format of ['quick', 'standard', 'classic'] as const) {
      const { failures, stats } = simulate({ baseSeed: 2026, format, rounds: 200 })
      expect(failures).toEqual([])
      expect(stats.rounds).toBeGreaterThanOrEqual(200)
    }
  })

  it('random players also never break an invariant', () => {
    const random = [chooseRandomAction, chooseRandomAction, chooseRandomAction, chooseRandomAction]
    expect(simulate({ baseSeed: 7, format: 'classic', rounds: 200, players: random }).failures).toEqual([])
  })

  it('is reproducible from its seed', () => {
    expect(simulate({ baseSeed: 99, format: 'quick', rounds: 40 }).stats).toEqual(simulate({ baseSeed: 99, format: 'quick', rounds: 40 }).stats)
  })

  it('the checker catches a trick given to the wrong seat', () => {
    const result = simulateWithStep(({ state, events }) => {
      const trick = events.find(event => event.type === 'trick')
      if (!trick || trick.type !== 'trick' || state.phase !== 'playing') return
      const wrong = state.round.tricks.at(-1)!
      wrong.winner = ((wrong.winner + 1) % 4) as typeof wrong.winner
      state.round.turn = wrong.winner
    })
    expect(result.failures[0]).toMatchObject({ kind: 'invariant', message: 'trick given to the wrong seat' })
  })

  it('the checker catches a wrong hand score', () => {
    const result = simulateWithStep(({ state, events }) => {
      if (!events.some(event => event.type === 'handEnd')) return
      state.round.end!.points[0] += 1
    })
    expect(result.failures[0]).toMatchObject({ kind: 'invariant', message: 'hand scored wrongly' })
  })

  it('the AI clearly beats random play', () => {
    const players = [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction]
    const { stats } = simulate({ baseSeed: 5, format: 'standard', rounds: 800, players })
    // Lower is better in Hearts.
    expect(1.4 * (stats.points[0] + stats.points[2])).toBeLessThan(stats.points[1] + stats.points[3])
  })
})
