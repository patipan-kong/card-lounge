import { expect, it } from 'vitest'
import { deriveSeed } from '../../core/rng'
import { chooseAction, chooseRandomAction } from './ai'
import { estimatedMinutes, simulate, type Failure, type Stats } from './sim'
import { PLAYER_COUNTS, type PlayerCount } from './types'

const percent = (value: number, total: number) => (100 * value / total).toFixed(2)

async function gate(playerCount: PlayerCount) {
  const stats: Stats = {
    rounds: 0, turns: 0, maxTurns: 0, recycledRounds: 0, recycles: 0, sameCardReturns: 0,
    humanActions: 0, aiActions: 0, wins: Array(playerCount).fill(0),
  }
  const failures: Failure[] = []
  for (let chunk = 0; chunk < 20; chunk++) {
    const part = simulate({ format: 'standard', playerCount, rounds: 5_000, baseSeed: deriveSeed(55110 + playerCount, chunk) })
    const row = part.stats
    stats.rounds += row.rounds
    stats.turns += row.turns
    stats.maxTurns = Math.max(stats.maxTurns, row.maxTurns)
    stats.recycledRounds += row.recycledRounds
    stats.recycles += row.recycles
    stats.sameCardReturns += row.sameCardReturns
    stats.humanActions += row.humanActions
    stats.aiActions += row.aiActions
    row.wins.forEach((wins, seat) => { stats.wins[seat] += wins })
    failures.push(...part.failures)
    if (failures.length) break
    // Let the test worker process progress messages between batches.
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  return { stats, failures }
}

it.each(PLAYER_COUNTS)('Sum Ten gate: 100,000 rounds for %s players', async playerCount => {
  const all = await gate(playerCount)
  const mixed = simulate({
    format: 'extended', playerCount, rounds: 5_000, baseSeed: 44119 + playerCount,
    players: Array.from({ length: playerCount }, (_, seat) => seat === 0 ? chooseAction : chooseRandomAction),
  })
  const stats = all.stats
  console.log(JSON.stringify({
    playerCount, rounds: stats.rounds, correctnessFailures: all.failures.filter(f => f.kind !== 'turnCap').length,
    capHits: all.failures.filter(f => f.kind === 'turnCap').length, failures: all.failures, mixedFailures: mixed.failures,
    recyclingPercent: percent(stats.recycledRounds, stats.rounds), recycles: stats.recycles,
    turnsAverage: +(stats.turns / stats.rounds).toFixed(2), turnsMax: stats.maxTurns,
    seatWinsPercent: stats.wins.map(wins => percent(wins, stats.rounds)), sameCardReturns: stats.sameCardReturns,
    versusRandom: { rounds: mixed.stats.rounds, winsPercent: mixed.stats.wins.map(wins => percent(wins, mixed.stats.rounds)),
      returnedPickups: mixed.stats.sameCardReturns },
    normalMinutes: [5, 8].map(rounds => +estimatedMinutes(stats, rounds).toFixed(2)),
  }))
  expect(all.failures).toEqual([])
  expect(mixed.failures).toEqual([])
  expect(stats.rounds).toBe(100_000)
})
