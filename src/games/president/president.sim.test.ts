import { describe, expect, it } from 'vitest'
import { deriveSeed } from '../../core/rng'
import type { Chooser } from '../../match/president'
import { chooseAction, chooseRandomAction, estimatedMinutes, mergeStats, report, simulate, type Failure, type SimStats } from './sim'
import { FORMATS, type Format } from './types'

// President completion gate (A-44): 100,000 AI rounds with zero correctness failures. Balance is reported only.
const ROUNDS = 100_000
const CHUNK = 5_000

const describeFailures = (failures: Failure[]) =>
  failures.slice(0, 20).map(f => `seed ${f.seed} round ${f.round}: ${f.kind}: ${f.message}`).join('\n')

/** Runs in chunks and yields between them, so the test worker stays responsive during a long run. */
async function run(format: Format, rounds: number, baseSeed: number, players?: Chooser[]) {
  let stats: SimStats | null = null
  const failures: Failure[] = []
  for (let chunk = 0; (stats?.rounds ?? 0) < rounds; chunk++) {
    const remaining = rounds - (stats?.rounds ?? 0)
    const part = simulate({ baseSeed: deriveSeed(baseSeed, chunk), format, rounds: Math.min(CHUNK, remaining), players })
    failures.push(...part.failures)
    stats = stats ? mergeStats(stats, part.stats) : part.stats
    if (part.failures.length) break
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  return { stats: stats!, failures }
}

describe('President 100,000-round gate', () => {
  it('has no correctness failures and prints the balance report', async () => {
    const lines: string[] = []
    let total = 0
    const failures: Failure[] = []
    // Split across formats so every match length is exercised; Extended carries the remainder.
    const share = { quick: 30_000, standard: 30_000, extended: ROUNDS - 60_000 }
    for (const format of FORMATS) {
      const result = await run(format, share[format], 20261216)
      total += result.stats.rounds
      failures.push(...result.failures)
      lines.push(report(`AI x4, ${format}`, result.stats), `estimated match length at Normal speed: ${estimatedMinutes(result.stats, format).toFixed(1)} min`, '')
    }
    const versus = await run('standard', 10_000, 314, [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction])
    failures.push(...versus.failures)
    lines.push(report('AI (seats 0, 2) vs random (seats 1, 3), standard', versus.stats))
    console.log(`\n${lines.join('\n')}\n\nTotal AI rounds: ${total}. Correctness failures: ${failures.length}`)
    if (failures.length) console.log(describeFailures(failures))
    expect(total).toBeGreaterThanOrEqual(ROUNDS)
    expect(failures).toEqual([])
  })
})
