import { describe, expect, it } from 'vitest'
import { chooseAction, chooseRandomAction, estimatedMinutes, report, simulate, type Failure } from './sim'
import { FORMATS } from './types'

// Crazy Eights completion gate (A-22): 100,000 AI rounds with zero correctness failures. Balance is reported only.
const ROUNDS = 100_000

const describeFailures = (failures: Failure[]) =>
  failures.slice(0, 20).map(f => `seed ${f.seed} round ${f.round}: ${f.kind}: ${f.message}`).join('\n')

describe('Crazy Eights 100,000-round gate', () => {
  it('has no correctness failures and prints the balance report', () => {
    const lines: string[] = []
    let total = 0
    const failures: Failure[] = []
    // Split across formats so every match length is exercised; Extended carries the remainder.
    const share = { quick: 30_000, standard: 30_000, extended: ROUNDS - 60_000 }
    for (const format of FORMATS) {
      const run = simulate({ baseSeed: 20261215, format, rounds: share[format] })
      total += run.stats.rounds
      failures.push(...run.failures)
      lines.push(report(`AI x4, ${format}`, run.stats), `estimated match length at Normal speed: ${estimatedMinutes(run.stats, format).toFixed(1)} min`, '')
    }
    const versus = simulate({
      baseSeed: 314, format: 'standard', rounds: 10_000,
      players: [chooseAction, chooseRandomAction, chooseAction, chooseRandomAction],
    })
    failures.push(...versus.failures)
    lines.push(report('AI (seats 0, 2) vs random (seats 1, 3), standard', versus.stats))
    console.log(`\n${lines.join('\n')}\n\nTotal AI rounds: ${total}. Correctness failures: ${failures.length}`)
    if (failures.length) console.log(describeFailures(failures))
    expect(total).toBeGreaterThanOrEqual(ROUNDS)
    expect(failures).toEqual([])
  })
})
