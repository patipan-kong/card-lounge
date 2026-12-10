import { expect, it } from 'vitest'
import { deriveSeed } from '../../core/rng'
import { PLAYER_COUNTS } from '../../match/dynamic-config'
import { estimateMinutes, simulate, type Failure, type Stats } from './sim'

it.each(PLAYER_COUNTS)('Old Maid: 100,000 rounds with %i players', async playerCount => {
  const stats: Stats = { rounds: 0, turns: 0, maxTurns: 0, losses: Array(playerCount).fill(0), humanActions: 0, aiActions: 0 }
  const failures: Failure[] = []
  for (let batch = 0; batch < 20; batch++) {
    const row = simulate(playerCount, 5_000, deriveSeed(55110 + playerCount, batch))
    stats.rounds += row.stats.rounds
    stats.turns += row.stats.turns
    stats.maxTurns = Math.max(stats.maxTurns, row.stats.maxTurns)
    stats.humanActions += row.stats.humanActions
    stats.aiActions += row.stats.aiActions
    row.stats.losses.forEach((losses, seat) => { stats.losses[seat] += losses })
    failures.push(...row.failures)
    if (row.failures.some(failure => failure.kind === 'correctness')) break
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  console.log(JSON.stringify({
    playerCount, rounds: stats.rounds, failures, correctnessFailures: failures.filter(f => f.kind === 'correctness').length,
    capHits: failures.filter(f => f.kind === 'turnCap').length,
    averageTurns: +(stats.turns / stats.rounds).toFixed(2), maximumTurns: stats.maxTurns,
    seatLossPercent: stats.losses.map(losses => +(100 * losses / stats.rounds).toFixed(2)),
    normalMinutes: [5, 8].map(rounds => +estimateMinutes(stats, rounds, .85).toFixed(2)),
    fastMinutes: [5, 8].map(rounds => +estimateMinutes(stats, rounds, .32).toFixed(2)),
  }))
  expect(failures).toEqual([])
  expect(stats.rounds).toBe(100_000)
})
