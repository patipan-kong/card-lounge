import { describe, expect, it } from 'vitest'
import { chooseAction, chooseRandomAction, simulate } from './sim'

// Short seeded runs for every npm test. The 100,000-round gate run is president.sim.test.ts (npm run sim).
describe('President simulation (short)', () => {
  it('1,500 AI rounds across formats with no correctness failure', () => {
    for (const format of ['quick', 'standard', 'extended'] as const) {
      const { failures, stats } = simulate({ baseSeed: 2026, format, rounds: 500 })
      expect(failures).toEqual([])
      expect(stats.rounds).toBeGreaterThanOrEqual(500)
    }
  })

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

  it('the AI clearly beats random play', () => {
    const players = [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction]
    const { stats } = simulate({ baseSeed: 5, format: 'standard', rounds: 1000, players })
    expect(stats.points[0] + stats.points[2]).toBeGreaterThan(1.3 * (stats.points[1] + stats.points[3]))
  })
})
