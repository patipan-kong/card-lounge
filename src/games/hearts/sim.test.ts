import { describe, expect, it, vi } from 'vitest'
import * as hearts from '../../match/hearts'
import { chooseAction, chooseDeluxeAction, chooseRandomAction, simulate } from './sim'
import type { Variant } from './types'

type Step = ReturnType<typeof hearts.stepAI>

function simulateWithStep(change: (step: Step) => void, game: Variant = 'hearts') {
  const stepAI = hearts.stepAI
  const spy = vi.spyOn(hearts, 'stepAI').mockImplementation((state, choose) => {
    const step = stepAI(state, choose)
    change(step)
    return step
  })
  try {
    return simulate({ game, baseSeed: 20261215, format: game === 'hearts' ? 'quick' : 'standard', rounds: 8 })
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
  }, 30_000)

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
  }, 30_000)
})

describe('Hearts Deluxe simulation (short)', () => {
  it('800 AI hands across both thresholds with no correctness failure', () => {
    for (const format of ['standard', 'extended'] as const) {
      const { failures, stats } = simulate({ game: 'hearts-deluxe', baseSeed: 2027, format, rounds: 400 })
      expect(failures).toEqual([])
      expect(stats.rounds).toBeGreaterThanOrEqual(400)
    }
  }, 30_000)

  it('random players also never break an invariant', () => {
    const random = [chooseRandomAction, chooseRandomAction, chooseRandomAction, chooseRandomAction]
    expect(simulate({ game: 'hearts-deluxe', baseSeed: 8, format: 'extended', rounds: 300, players: random }).failures).toEqual([])
  }, 30_000)

  it('the checker catches a wrong Deluxe hand score and a missing bonus label', () => {
    const score = simulateWithStep(({ state, events }) => {
      if (events.some(event => event.type === 'handEnd')) state.round.end!.points[0] += 1
    }, 'hearts-deluxe')
    expect(score.failures[0]).toMatchObject({ kind: 'invariant', message: 'Deluxe hand scored wrongly' })
    const label = simulateWithStep(({ state, events }) => {
      if (events.some(event => event.type === 'handEnd')) state.round.end!.bonus = 'grandSlam'
    }, 'hearts-deluxe')
    expect(label.failures[0]).toMatchObject({ kind: 'invariant', message: 'Deluxe bonus without all hearts' })
  })

  it('the Deluxe AI clearly beats random play, and beats the Standard Hearts AI playing Deluxe', () => {
    const random = simulate({ game: 'hearts-deluxe', baseSeed: 6, format: 'standard', rounds: 600,
      players: [chooseDeluxeAction, chooseRandomAction, chooseDeluxeAction, chooseRandomAction] }).stats
    // Higher is better in Hearts Deluxe.
    expect(random.points[0] + random.points[2]).toBeGreaterThan(random.points[1] + random.points[3] + 600 * 60)
    const standard = simulate({ game: 'hearts-deluxe', baseSeed: 6, format: 'standard', rounds: 1200,
      players: [chooseDeluxeAction, chooseAction, chooseDeluxeAction, chooseAction] }).stats
    expect(standard.points[0] + standard.points[2]).toBeGreaterThan(standard.points[1] + standard.points[3])
  }, 30_000)
})
