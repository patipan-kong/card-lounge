import { describe, expect, it } from 'vitest'
import { deriveSeed } from '../../core/rng'
import type { Chooser } from '../../match/controller'
import { chooseAction, chooseRandomAction, simulate } from './sim'

// Short seeded runs for every npm test. The 100,000-round gate run is crazy-eights.sim.test.ts (npm run sim).
describe('Crazy Eights simulation (short)', () => {
  it('2,000 AI rounds across formats with no correctness failure', () => {
    for (const format of ['quick', 'standard', 'extended'] as const) {
      const { failures, stats } = simulate({ baseSeed: 2026, format, rounds: 700 })
      expect(failures).toEqual([])
      expect(stats.rounds).toBeGreaterThanOrEqual(700)
    }
  })

  it('random players also never break an invariant', () => {
    const random = [chooseRandomAction, chooseRandomAction, chooseRandomAction, chooseRandomAction]
    const { failures } = simulate({ baseSeed: 7, format: 'quick', rounds: 600, players: random })
    expect(failures).toEqual([])
  })

  it('is reproducible from its seed', () => {
    const a = simulate({ baseSeed: 99, format: 'quick', rounds: 60 }).stats
    const b = simulate({ baseSeed: 99, format: 'quick', rounds: 60 }).stats
    expect(b).toEqual(a)
  })

  it('returns the seed and round immediately when a match cannot complete its first round', () => {
    let calls = 0
    const chooser: Chooser = (view, rng) => {
      if (calls++ === 0) throw new Error('first turn failed')
      return chooseAction(view, rng)
    }
    const { failures, stats } = simulate({ baseSeed: 1, format: 'quick', rounds: 3, players: Array(4).fill(chooser) })
    expect(failures).toEqual([{ seed: deriveSeed(1, 1000), round: 1, kind: 'exception', message: 'first turn failed' }])
    expect(calls).toBe(1)
    expect(stats.rounds).toBe(0)
  })

  it('the AI clearly beats random play', () => {
    const players = [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction]
    const { stats } = simulate({ baseSeed: 5, format: 'standard', rounds: 1000, players })
    expect(stats.penalties[0] + stats.penalties[2]).toBeLessThan(0.8 * (stats.penalties[1] + stats.penalties[3]))
  })
})
