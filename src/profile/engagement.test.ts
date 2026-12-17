import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyAction } from '../games/crazy-eights/rules'
import { stepAI } from '../match/controller'
import { newHeartsMatch } from '../match/hearts'
import { newOldMaidMatch } from '../match/old-maid'
import { newPresidentMatch } from '../match/president'
import { newSumTenMatch } from '../match/sum-ten'
import { newSavedMatch } from '../match/session'
import { levelStart, PRICES } from './economy'
import { missionProgress, missions, settleDaily, settleMissions } from './engagement'
import { recordStep, settleOnLoad, startMatch } from './journey'
import { nextGoal } from './next-goal'
import { recordAbandoned, recordCompleted } from './records'
import { defaultSave, GAME_FORMATS, GAME_IDS, parseSave, type SaveData } from './save'
import { doubleCoins } from './settlement'

const day = 20_804
const reload = (save: SaveData) => parseSave(JSON.stringify(save)).save
afterEach(() => vi.unstubAllEnvs())

describe('daily reward', () => {
  it('pays the latest eligible UTC day once and never backfills earlier days', () => {
    const first = settleDaily(defaultSave(), day)
    expect(first.coins).toBe(50)
    const saved = reload(first.save)
    expect(settleDaily(saved, day).save).toBe(saved)
    expect(settleDaily(saved, day - 1).save).toBe(saved)
    const later = settleDaily(saved, day + 3)
    expect(later.save.profile).toMatchObject({ xp: 0, coins: 100, engagement: { lastDailyUtcDay: day + 3, paidMissions: [] } })
  })
  it('recovers a damaged day without paying an uncertain reward', () => {
    const raw = defaultSave()
    raw.profile.coins = 234
    const value = { ...raw, profile: { ...raw.profile, engagement: { lastDailyUtcDay: 'today', paidMissions: ['play:hearts', 'play:hearts'] } } }
    const save = parseSave(JSON.stringify(value)).save
    expect(save.profile.engagement).toEqual({ paidMissions: ['play:hearts'], lastDailyUtcDay: null })
    const recovered = settleDaily(save, day)
    expect(recovered.coins).toBe(0)
    expect(recovered.save.profile.coins).toBe(234)
    expect(settleDaily(recovered.save, day + 1).coins).toBe(50)
  })
})

it('loads engagement fields independently of six V1 match slots and existing ad markers', () => {
  let save = defaultSave()
  for (const match of [
    newSavedMatch('quick', 1).match, newPresidentMatch('standard', 2).match,
    newHeartsMatch('quick', 3, 'hearts').match, newHeartsMatch('standard', 4, 'hearts-deluxe').match,
    newSumTenMatch({ format: 'extended', playerCount: 5 }, 5),
    newOldMaidMatch({ format: 'standard', playerCount: 6 }, 6),
  ]) save = startMatch(save, match, 'setup').save
  const hearts = save.matches.hearts!
  Object.assign(hearts, { doubleUsed: true, coinsDoubled: true, adBreaksUsed: 1 })
  const v1 = { ...save, version: 1 }
  const v2 = parseSave(JSON.stringify(v1)).save
  expect(v2.matches).toEqual(save.matches)
  const damaged = { ...v2, profile: { ...v2.profile, engagement: 'bad data' },
    matches: { ...v2.matches, hearts: { ...hearts, missionCoins: -900 } } }
  const repaired = parseSave(JSON.stringify(damaged)).save
  expect(repaired.matches).toEqual(v2.matches)
  expect(repaired.profile.engagement).toEqual({ lastDailyUtcDay: null, paidMissions: [] })
  expect(reload(repaired)).toEqual(repaired)
  expect(parseSave(JSON.stringify({ ...repaired, version: 3 }))).toMatchObject({ writable: false, notice: 'newerVersion' })
})

describe('lifetime missions', () => {
  it('settles the 15 approved missions for 2,000 Coins using Records across all games and formats', () => {
    const entries = missions()
    expect(new Set(entries.map(m => m.id)).size).toBe(15)
    expect(entries.map(m => m.coins)).toEqual([25, 25, 25, 25, 25, 25, 50, 75, 100, 100, 50, 75, 200, 400, 800])
    let save = defaultSave()
    for (let n = 0; n < 50; n++) {
      const game = GAME_IDS[n % GAME_IDS.length]
      const formats = GAME_FORMATS[game]
      save = recordCompleted(save, game, formats[n % formats.length], n < 6 ? 1 : 3, 0)
    }
    const result = settleOnLoad(save, true)
    expect(result.missionCoins).toBe(2000)
    expect(result.save.profile).toMatchObject({ coins: 2000, xp: 0 })
    expect(result.save.records).toBe(save.records)
    expect(result.events).toHaveLength(15)
    expect(result.events.every(([name, data]) => name === 'mission_completed' && data.source === 'historical')).toBe(true)
    expect(missionProgress(result.save).every(m => m.paid)).toBe(true)
    expect(settleOnLoad(reload(result.save), true).events).toEqual([])
    expect(settleOnLoad(save, false).save).toBe(save)
  })
  it('does not count abandonment or reissue uncertain historical payments from a corrupt ledger', () => {
    let save = recordAbandoned(defaultSave(), 'hearts', 'quick')
    expect(settleMissions(save).save).toBe(save)
    save = recordCompleted(save, 'old-maid', 'extended', 1, 0)
    const malformed = { ...save, profile: { ...save.profile, engagement: { paidMissions: ['win:hearts', 42], lastDailyUtcDay: day } } }
    const parsed = parseSave(JSON.stringify(malformed))
    expect(parsed.save.records).toEqual(save.records)
    expect(parsed.save.profile.engagement).toMatchObject({ paidMissions: ['win:hearts', 'play:old-maid', 'win:old-maid'], lastDailyUtcDay: day })
    expect(settleMissions(parsed.save).coins).toBe(0)
  })
  it('settles a first win and the tenth match atomically and doubles only the base amount', () => {
    let save = defaultSave()
    for (let n = 0; n < 9; n++) save = recordCompleted(save, 'president', 'quick', 4, 0)
    save = settleOnLoad(save, true).save
    let match = newSavedMatch('quick', 6).match
    save = startMatch(save, match, 'setup').save
    for (let step = 0; step < 82; step++) {
      const state = match.state.phase === 'roundOver'
        ? applyAction(match.state, { type: 'nextRound' }).state : stepAI(match.state).state
      match = { ...match, state }
      save = recordStep(save, 'crazy-eights', match, null, true).save
    }
    const finish = { ...match, state: stepAI(match.state).state }
    const result = recordStep(save, 'crazy-eights', finish, { type: 'play' }, true)
    const settled = result.save.matches['crazy-eights']!
    expect(settled.missionCoins).toBe(275)
    expect(settled.earned!.coins).toBe(45)
    expect(result.save.profile.coins - save.profile.coins).toBe(320)
    expect(result.save.profile.xp - save.profile.xp).toBe(50)
    expect(result.events.filter(([name]) => name === 'mission_completed').map(([, data]) => data.mission_id))
      .toEqual(['play:crazy-eights', 'win:crazy-eights', 'matches:10'])
    const again = recordStep(reload(result.save), 'crazy-eights', finish, null, true)
    expect(again.events).toEqual([])
    expect(again.save.profile.coins).toBe(result.save.profile.coins)
    expect(again.save.matches['crazy-eights']!.missionCoins).toBe(275)
    const doubled = doubleCoins(again.save, 'crazy-eights', match.id)
    expect(doubled.profile.coins - again.save.profile.coins).toBe(45)
    expect(doubleCoins(reload(doubled), 'crazy-eights', match.id).profile.coins).toBe(doubled.profile.coins)
    // A completed old match with no settlement should receive base rewards and historical missions at load.
    const legacy = reload({ ...save, matches: { 'crazy-eights': { ...save.matches['crazy-eights']!, state: finish.state } } })
    const upgraded = settleOnLoad(legacy, true)
    expect(upgraded.missionCoins).toBe(275)
    expect(upgraded.save.matches['crazy-eights']!.missionCoins).toBeUndefined()
    expect(settleOnLoad(reload(upgraded.save), true).missionCoins).toBe(0)
  })
})

describe('Next Goal', () => {
  it('finds the new card backs and tables in the catalog (A-76)', () => {
    vi.stubEnv('DEV', false)
    const save = recordCompleted(defaultSave(), 'crazy-eights', 'quick', 3, 0)
    save.profile.xp = levelStart(7)
    expect(nextGoal(save)).toMatchObject({ kind: 'level', id: 'moonlit-marble', level: 8 })
    save.profile.xp = levelStart(24)
    expect(nextGoal(save)).toMatchObject({ kind: 'level', id: 'aurora', level: 25 })
  })
  it('orders the first match, close milestone, close purchase and available level goal', () => {
    vi.stubEnv('DEV', false)
    expect(nextGoal(defaultSave())).toMatchObject({ kind: 'mission', mission: { id: 'play:crazy-eights' } })
    let save = recordCompleted(defaultSave(), 'crazy-eights', 'quick', 3, 0)
    save.profile.coins = 49
    expect(nextGoal(save)).toMatchObject({ kind: 'coins', id: 'cafe-latte', remaining: 11 })
    save.profile.coins = 47
    expect(nextGoal(save)).toMatchObject({ kind: 'level', id: 'cat-paw', level: 2 })
    save.profile.xp = levelStart(9)
    save.profile.coins = 350
    expect(nextGoal(save)).toMatchObject({ kind: 'coins', id: 'snowflake', remaining: 10 })
    save.profile.coins = 365
    expect(nextGoal(save)).toMatchObject({ kind: 'coins', id: 'c7', remaining: 35 })
    save.profile.coins = 270
    expect(nextGoal(save)).toMatchObject({ kind: 'coins', id: 'picnic-gingham', remaining: 50 })
    save.profile.coins = 250
    expect(nextGoal(save)).toMatchObject({ kind: 'level', id: 'c11', level: 10 })
    save.profile.xp = levelStart(10)
    expect(nextGoal(save)).toMatchObject({ kind: 'mission', mission: { id: 'play:president' } })
    for (let n = 0; n < 7; n++) save = recordCompleted(save, 'crazy-eights', 'standard', 3, 0)
    expect(nextGoal(save)).toMatchObject({ kind: 'mission', mission: { id: 'matches:10' } })
  })
  it('uses a newly affordable item after game missions and hides when nothing remains', () => {
    vi.stubEnv('DEV', false)
    let save = defaultSave()
    for (const game of GAME_IDS) save = recordCompleted(save, game, GAME_FORMATS[game][0], 1, 0)
    save.profile.xp = levelStart(30)
    save.profile.coins = 61
    expect(nextGoal(save, 59)).toMatchObject({ kind: 'coins', id: 'cafe-latte' })
    expect(nextGoal(save)).toMatchObject({ kind: 'mission', mission: { id: 'matches:10' } })
    for (let n = 0; n < 44; n++) save = recordCompleted(save, 'hearts', 'quick', 1, 0)
    save.profile.owned = Object.keys(PRICES)
    expect(nextGoal(settleMissions(save).save)).toBeUndefined()
  })
})
