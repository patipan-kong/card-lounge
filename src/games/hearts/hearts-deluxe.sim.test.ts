import { describe, expect, it } from 'vitest'
import { deriveSeed } from '../../core/rng'
import type { Chooser } from '../../match/hearts'
import {
  chooseAction, chooseDeluxeAction, chooseRandomAction, estimatedMinutes, lengthPercentile, mergeStats, report, simulate,
  type Failure, type SimStats,
} from './sim'
import type { DeluxeFormat } from './types'

// Hearts Deluxe completion gate (HD-10, A-44): 100,000 AI hands with zero correctness failures. Balance is reported only.
const ROUNDS = 100_000
const CHUNK = 5_000

const describeFailures = (failures: Failure[]) =>
  failures.slice(0, 20).map(f => `seed ${f.seed} hand ${f.round}: ${f.kind}: ${f.message}`).join('\n')

/** Runs in chunks and yields between them, so the test worker stays responsive during a long run. */
async function run(format: DeluxeFormat, rounds: number, baseSeed: number, players?: Chooser[]) {
  let stats: SimStats | null = null
  const failures: Failure[] = []
  for (let chunk = 0; (stats?.rounds ?? 0) < rounds; chunk++) {
    const remaining = rounds - (stats?.rounds ?? 0)
    const part = simulate({ game: 'hearts-deluxe', baseSeed: deriveSeed(baseSeed, chunk), format, rounds: Math.min(CHUNK, remaining), players })
    failures.push(...part.failures)
    stats = stats ? mergeStats(stats, part.stats) : part.stats
    if (part.failures.length) break
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  return { stats: stats!, failures }
}

describe('Hearts Deluxe 100,000-hand gate', () => {
  it('has no correctness failures and prints the balance report', async () => {
    const lines: string[] = []
    let total = 0
    const failures: Failure[] = []
    for (const format of ['standard', 'extended'] as const) {
      const result = await run(format, ROUNDS / 2, 20261217)
      total += result.stats.rounds
      failures.push(...result.failures)
      const long = Object.entries(result.stats.lengths).filter(([hands]) => Number(hands) > 2 * lengthPercentile(result.stats, 0.5))
        .reduce((sum, [, count]) => sum + count, 0)
      lines.push(report(`AI x4, ${format}`, result.stats, 'hearts-deluxe'),
        `matches longer than twice the median: ${long} of ${result.stats.matches}`,
        `estimated match length at Normal speed: ${estimatedMinutes(result.stats).toFixed(1)} min`, '')
    }
    const versus = await run('standard', 10_000, 315, [chooseDeluxeAction, chooseRandomAction, chooseDeluxeAction, chooseRandomAction])
    failures.push(...versus.failures)
    lines.push(report('Deluxe AI (seats 0, 2) vs random (seats 1, 3), standard', versus.stats, 'hearts-deluxe'), '')
    const standardAI = await run('standard', 10_000, 316, [chooseDeluxeAction, chooseAction, chooseDeluxeAction, chooseAction])
    failures.push(...standardAI.failures)
    lines.push(report('Deluxe AI (seats 0, 2) vs Standard Hearts AI (seats 1, 3), standard', standardAI.stats, 'hearts-deluxe'))
    console.log(`\n${lines.join('\n')}\n\nTotal AI hands: ${total}. Correctness failures: ${failures.length}`)
    if (failures.length) console.log(describeFailures(failures))
    expect(total).toBeGreaterThanOrEqual(ROUNDS)
    expect(failures).toEqual([])
  })
})
