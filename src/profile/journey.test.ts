// V0.5.0: the title screen's primary action, guidance progress, and analytics events derived from match steps.
import { describe, expect, it } from 'vitest'
import { heartsDriver, newHeartsMatch } from '../match/hearts'
import { newOldMaidMatch, oldMaidDriver, stepAI as stepOldMaid } from '../match/old-maid'
import { newPresidentMatch, presidentDriver, stepAI as stepPresident } from '../match/president'
import { crazyEightsDriver, newSavedMatch, type Driver } from '../match/session'
import { newSumTenMatch, stepAI as stepSumTen, sumTenDriver } from '../match/sum-ten'
import { stepAI as stepCrazyEights } from '../match/controller'
import { stepAI as stepHearts } from '../match/hearts'
import { aboutMinutes, LOBBY_MINUTES } from './duration'
import { guideDone, SKIPPED, tipActive, TIPS, withGuide } from './guidance'
import { addActiveTime, configOf, dismissResult, FIRST_MATCH, homeAction, inProgress, isNewPlayer, leaveEvents, recordStep, stageOf, startMatch, touched, withMatch, type JourneyEvent } from './journey'
import { defaultSave, GAME_FORMATS, GAME_IDS, parseSave, type AnyFormat, type AnyMatch, type GameId, type MatchConfig, type SaveData } from './save'

const PLAYERS = [3, 4, 5, 6] as const
const CONFIGS: MatchConfig[] = GAME_IDS.flatMap(game => GAME_FORMATS[game].flatMap((format): MatchConfig[] =>
  game === 'sum-ten' || game === 'old-maid' ? PLAYERS.map(playerCount => ({ game, format, playerCount })) : [{ game, format }]))

function create({ game, format, playerCount = 4 }: MatchConfig, seed: number): AnyMatch {
  switch (game) {
    case 'crazy-eights': return newSavedMatch(format as 'quick', seed).match
    case 'president': return newPresidentMatch(format as 'quick', seed).match
    case 'hearts':
    case 'hearts-deluxe': return newHeartsMatch(format as 'quick', seed, game).match
    case 'sum-ten': return newSumTenMatch({ format: format as 'standard', playerCount }, seed)
    case 'old-maid': return newOldMaidMatch({ format: format as 'standard', playerCount }, seed)
  }
}
// The drivers and AI steps differ only in their state types; the loop below treats them alike.
const GAMES = {
  'crazy-eights': [crazyEightsDriver, stepCrazyEights], president: [presidentDriver, stepPresident], hearts: [heartsDriver, stepHearts],
  'hearts-deluxe': [heartsDriver, stepHearts], 'sum-ten': [sumTenDriver, stepSumTen], 'old-maid': [oldMaidDriver, stepOldMaid],
} as unknown as Record<GameId, [Driver<AnyMatch, { type: string }, unknown>, (state: AnyMatch['state']) => { action: { type: string } }]>

/** Plays to the end through the same drivers the UI uses, with the game's AI choosing for the human. */
function playOut(save: SaveData, game: GameId, options: { reload?: boolean; stopAfter?: number } = {}) {
  const events: JourneyEvent[] = []
  const [driver, choose] = GAMES[game]
  for (let step = 0; step < (options.stopAfter ?? 100_000); step++) {
    const match = save.matches[game]!
    if (match.state.phase === 'matchOver') break
    const summary = match.state.phase === 'roundOver' || match.state.phase === 'handOver'
    const ai = !summary && driver.aiToAct(match)
    const action = ai ? null : summary ? { type: match.state.phase === 'handOver' ? 'nextHand' : 'nextRound' } : choose(match.state).action
    const next = ai ? driver.aiStep(match) : driver.humanAction(match, action!)
    const recorded = recordStep(save, game, next.match, action)
    events.push(...recorded.events)
    save = options.reload ? parseSave(JSON.stringify(recorded.save)).save : recorded.save
  }
  return { save, events }
}
const named = (events: JourneyEvent[], name: string) => events.filter(([event]) => event === name).map(([, data]) => data)

describe('primary action on the title screen', () => {
  it('offers Crazy Eights Quick to a clean profile', () => {
    expect(homeAction(defaultSave())).toEqual({ mode: 'new', config: { game: 'crazy-eights', format: 'quick' } })
    expect(isNewPlayer(defaultSave())).toBe(true)
  })

  it('continues the most recently started or resumed match and keeps every other slot', () => {
    let save = defaultSave()
    for (const config of [{ game: 'hearts', format: 'standard' }, { game: 'president', format: 'quick' }, { game: 'old-maid', format: 'extended', playerCount: 6 }] as const) {
      save = startMatch(save, create(config, 7), 'setup').save
      expect(homeAction(save)).toMatchObject({ mode: 'continue', config })
    }
    save = touched(save, 'hearts')
    expect(homeAction(save)).toMatchObject({ mode: 'continue', config: { game: 'hearts' } })
    save = withMatch(save, 'hearts', undefined)
    expect(homeAction(save)).toMatchObject({ mode: 'continue', config: { game: 'old-maid', playerCount: 6 } })
    expect(Object.keys(save.matches).sort()).toEqual(['old-maid', 'president'])
  })

  it('never starts a match while one is in progress, whatever the save says', () => {
    for (const game of GAME_IDS) {
      const match = create({ game, format: GAME_FORMATS[game][0] }, 3)
      const save = { ...withMatch(defaultSave(), game, match) }
      save.profile = { ...save.profile, lastCompleted: FIRST_MATCH }
      expect(homeAction(save), game).toMatchObject({ mode: 'continue', match })
    }
  })

  it('a V0.4.0 save without the new fields continues in picker order, and a finished match offers Play Again', () => {
    const save = withMatch(withMatch(defaultSave(), 'hearts', create({ game: 'hearts', format: 'classic' }, 5)), 'president', create({ game: 'president', format: 'quick' }, 5))
    expect(homeAction(parseSave(JSON.stringify(save)).save)).toMatchObject({ mode: 'continue', config: { game: 'president' } })
    const done = playOut(withMatch(defaultSave(), 'sum-ten', create({ game: 'sum-ten', format: 'standard', playerCount: 5 }, 5)), 'sum-ten').save
    const { lastCompleted: _, ...profile } = done.profile
    expect(homeAction({ ...done, profile })).toEqual({ mode: 'again', config: { game: 'sum-ten', format: 'standard', playerCount: 5 } })
  })
})

describe('closing results with several finished matches (P2-01)', () => {
  const finished = (save: SaveData, config: MatchConfig, seed: number) => playOut(startMatch(save, create(config, seed), 'setup').save, config.game).save
  const older = { game: 'hearts', format: 'quick' } as const, newer = { game: 'sum-ten', format: 'extended', playerCount: 5 } as const

  it('an older result does not replace the newer completion', () => {
    let save = finished(finished(defaultSave(), older, 3), newer, 4)
    save = dismissResult(parseSave(JSON.stringify(save)).save, 'hearts')
    expect(save.matches.hearts).toBeUndefined()
    expect(save.matches['sum-ten']).toBeDefined()
    expect(homeAction(save)).toEqual({ mode: 'again', config: newer })
    expect(homeAction(dismissResult(save, 'sum-ten'))).toEqual({ mode: 'again', config: newer })
  })

  it('a result from before 0.5.0 is used only while nothing newer is recorded', () => {
    const done = finished(finished(defaultSave(), older, 3), newer, 4)
    const { lastCompleted: _, ...profile } = done.profile
    const save = dismissResult({ ...done, profile }, 'hearts')
    expect(save.profile.lastCompleted).toEqual(older)
    expect(dismissResult(save, 'sum-ten').profile.lastCompleted).toEqual(older)
  })
})

describe('a whole match in every configuration', () => {
  it.each(CONFIGS.map((config, index) => [`${config.game} ${config.format} ${config.playerCount ?? 4}p`, config, index] as const))('%s', (_, config, index) => {
    const started = startMatch(defaultSave(), create(config, 900 + index), 'play_now')
    expect(started.events).toEqual([['match_started', { game: config.game, format: config.format, players: config.playerCount ?? 4, speed: 'normal', source: 'play_now', first_match: true,
      stage: [config.game, config.format, ...(config.playerCount ? [`${config.playerCount}p`] : []), 1].join('/') }]])
    const { save, events } = playOut(started.save, config.game)
    const rounds = save.matches[config.game]!.state.round.number
    expect(named(events, 'first_human_action')).toHaveLength(1)
    expect(named(events, 'round_completed').map(data => data.round)).toEqual(Array.from({ length: rounds }, (_, i) => i + 1))
    const [completed, ...extra] = named(events, 'match_completed')
    expect(extra).toEqual([])
    expect(completed).toMatchObject({ first_match: true, source: 'play_now', rounds })
    expect(completed.place).toBeGreaterThanOrEqual(1)
    expect(completed.place).toBeLessThanOrEqual(config.playerCount ?? 4)
    // Every value is flat and bounded, as the Bridge requires.
    for (const [name, data] of events) {
      expect(name).toMatch(/^[a-z_]+$/)
      for (const value of Object.values(data)) expect(['string', 'number', 'boolean']).toContain(typeof value)
    }
    // Play Again, from the results or the title screen, repeats the exact configuration.
    expect(save.profile.lastCompleted).toEqual(config)
    expect(configOf(save.matches[config.game]!)).toEqual(config)
    expect(homeAction(withMatch(save, config.game, undefined))).toEqual({ mode: 'again', config })
  }, 30_000)

  it('reloading after every step yields the same events once each', () => {
    const start = startMatch(defaultSave(), create({ game: 'crazy-eights', format: 'quick' }, 42), 'play_now').save
    expect(playOut(start, 'crazy-eights', { reload: true }).events).toEqual(playOut(start, 'crazy-eights').events)
  })

  it('re-recording a finished match, as after a reload on the results, reports nothing', () => {
    const { save } = playOut(startMatch(defaultSave(), create({ game: 'president', format: 'quick' }, 8), 'setup').save, 'president')
    expect(recordStep(save, 'president', save.matches.president!, null).events).toEqual([])
  })
})

describe('first human action', () => {
  it('is not sent for starting a match, AI turns, summaries or automatic steps', () => {
    const match = create({ game: 'president', format: 'quick' }, 11)
    const started = startMatch(defaultSave(), match, 'setup')
    expect(named(started.events, 'first_human_action')).toEqual([])
    const moved = { ...match, state: { ...match.state } } as AnyMatch
    expect(recordStep(started.save, 'president', moved, null).events).toEqual([])
    expect(recordStep(started.save, 'president', moved, { type: 'nextRound' }).events).toEqual([])
    expect(named(recordStep(started.save, 'president', moved, { type: 'play' }).events, 'first_human_action')).toHaveLength(1)
  })

  it('ignores rejected actions and Old Maid rearranging', () => {
    const match = create({ game: 'old-maid', format: 'standard', playerCount: 3 }, 4)
    const { save } = startMatch(defaultSave(), match, 'setup')
    expect(recordStep(save, 'old-maid', match, { type: 'discard' }).events).toEqual([])
    const moved = { ...match, state: { ...match.state } } as AnyMatch
    expect(recordStep(save, 'old-maid', moved, { type: 'swap' }).events).toEqual([])
  })

  it('is not sent for a match saved before 0.5.0, whose earlier plays are unknown', () => {
    const save = withMatch(defaultSave(), 'crazy-eights', create({ game: 'crazy-eights', format: 'quick' }, 4))
    expect(named(playOut(save, 'crazy-eights').events, 'first_human_action')).toEqual([])
  })
})

it('abandoning reports the old match once, then the new start; a finished match is not abandoned', () => {
  const config = { game: 'hearts', format: 'quick' } as const
  const first = startMatch(defaultSave(), create(config, 1), 'setup')
  const second = startMatch(first.save, create({ ...config, format: 'classic' }, 2), 'setup')
  expect(second.events.map(([name]) => name)).toEqual(['match_abandoned', 'match_started'])
  expect(second.events[0][1]).toMatchObject({ format: 'quick', round: 1 })
  expect(second.events[1][1]).toMatchObject({ format: 'classic', first_match: false })
  const done = playOut(first.save, 'hearts').save
  expect(startMatch(done, create(config, 3), 'results').events.map(([name]) => name)).toEqual(['match_started'])
})

describe('guidance', () => {
  it('teaches Crazy Eights in three tips, learned by doing, and completes once', () => {
    let save = startMatch(defaultSave(), create(FIRST_MATCH, 1), 'play_now').save
    const before = save.matches['crazy-eights']!
    const completed: JourneyEvent[] = []
    const act = (action: { type: string; card?: '8S' | '4H' }) => {
      const moved = { ...before, state: { ...before.state } } as AnyMatch
      const step = recordStep(save, 'crazy-eights', moved, action)
      completed.push(...step.events.filter(([name]) => name === 'onboarding_completed'))
      save = parseSave(JSON.stringify(step.save)).save
    }
    expect(tipActive(undefined, 'crazy-eights', 'goal')).toBe(true)
    act({ type: 'play', card: '4H' })
    expect(tipActive(save.profile.guides, 'crazy-eights', 'match')).toBe(false)
    expect(tipActive(save.profile.guides, 'crazy-eights', 'goal')).toBe(false)
    expect(tipActive(save.profile.guides, 'crazy-eights', 'wild')).toBe(true)
    act({ type: 'play', card: '8S' })
    expect(completed).toEqual([])
    act({ type: 'draw' })
    act({ type: 'draw' })
    expect(completed).toEqual([['onboarding_completed', { game: 'crazy-eights' }]])
    expect(guideDone('crazy-eights', save.profile.guides!['crazy-eights'])).toBe(true)
  })

  it('skipping hides that game’s tips only, survives a reload and never counts as completed', () => {
    let save = withGuide(defaultSave(), 'crazy-eights', ['match', SKIPPED])
    save = startMatch(parseSave(JSON.stringify(save)).save, create(FIRST_MATCH, 1), 'setup').save
    for (const tip of TIPS['crazy-eights']) expect(tipActive(save.profile.guides, 'crazy-eights', tip)).toBe(false)
    expect(tipActive(save.profile.guides, 'hearts', 'pass')).toBe(true)
    expect(named(playOut(save, 'crazy-eights').events, 'onboarding_completed')).toEqual([])
  })

  it('every tip of every game can be learned through its own actions', () => {
    for (const game of GAME_IDS) {
      let save = defaultSave()
      const completed: JourneyEvent[] = []
      for (let seed = 1; seed < 40 && !guideDone(game, save.profile.guides?.[game]); seed++) {
        const run = playOut(startMatch(save, create({ game, format: GAME_FORMATS[game][0], ...(game === 'sum-ten' || game === 'old-maid' ? { playerCount: 4 as const } : {}) }, seed), 'setup').save, game)
        completed.push(...run.events.filter(([name]) => name === 'onboarding_completed'))
        save = run.save
      }
      expect(guideDone(game, save.profile.guides?.[game]), game).toBe(true)
      expect(completed, game).toHaveLength(1)
    }
  }, 30_000)
})

describe('save compatibility of the V0.5.0 fields', () => {
  const load = (change: (raw: { profile: Record<string, unknown>; matches: Record<string, Record<string, unknown>> }) => void) => {
    const raw = JSON.parse(JSON.stringify(startMatch(defaultSave(), create(FIRST_MATCH, 1), 'play_now').save))
    raw.profile.lastCompleted = { game: 'sum-ten', format: 'extended', playerCount: 6 }
    raw.profile.coins = 77
    change(raw)
    return parseSave(JSON.stringify(raw))
  }

  it('round-trips', () => {
    const { save, notice } = load(() => {})
    expect(notice).toBe('none')
    expect(save.profile).toMatchObject({ recent: ['crazy-eights'], lastCompleted: { game: 'sum-ten', format: 'extended', playerCount: 6 } })
    expect(save.matches['crazy-eights']!.track).toEqual({ source: 'play_now', first: true, acted: false })
  })

  it.each([
    ['recent', 'x'], ['recent', ['nope', 3, null]], ['lastCompleted', { game: 'hearts', format: 'extended' }], ['lastCompleted', 5],
    ['lastCompleted', { game: 'old-maid', format: 'standard', playerCount: 9 }], ['lastCompleted', { game: '__proto__', format: 'quick' }], ['guides', 'x'], ['guides', { hearts: 4, nope: [] }],
  ])('drops only a broken %s (%j)', (key, value) => {
    const { save, notice } = load(raw => { raw.profile[key] = value })
    expect(notice).toBe('none')
    expect(save.profile.coins).toBe(77)
    expect(inProgress(save.matches['crazy-eights'])).toBe(true)
    if (key === 'lastCompleted') expect(save.profile.lastCompleted).toBeUndefined()
    expect(() => homeAction(save)).not.toThrow()
  })

  it('broken match bookkeeping never costs the match', () => {
    const { save, notice } = load(raw => { raw.matches['crazy-eights'].track = { source: 'hack', first: 1 } })
    expect(notice).toBe('none')
    expect(save.matches['crazy-eights']).toBeDefined()
    expect(save.matches['crazy-eights']!.track).toBeUndefined()
  })
})

describe('duration labels', () => {
  it('cover every configuration; Fast is never longer, longer formats and more Old Maid players never shorter', () => {
    for (const { game, format, playerCount } of CONFIGS) {
      const normal = aboutMinutes(game, format, 'normal', playerCount), fast = aboutMinutes(game, format, 'fast', playerCount)
      expect(Number.isInteger(normal) && normal >= 1).toBe(true)
      expect(fast).toBeLessThanOrEqual(normal)
    }
    const order = (game: GameId, formats: AnyFormat[]) => formats.map(format => aboutMinutes(game, format, 'normal'))
    for (const game of GAME_IDS) expect(order(game, [...GAME_FORMATS[game]])).toEqual(order(game, [...GAME_FORMATS[game]]).sort((a, b) => a - b))
    expect(PLAYERS.map(count => aboutMinutes('old-maid', 'standard', 'normal', count))).toEqual([5, 7, 9, 10])
  })

  it('the setup screen stays within the approved lobby range at the default player count (A-58)', () => {
    for (const game of GAME_IDS) {
      const all = GAME_FORMATS[game].map(format => aboutMinutes(game, format, 'normal')), [from, to] = LOBBY_MINUTES[game]
      expect(Math.max(...all), game).toBeLessThanOrEqual(to)
      expect(Math.min(...all), game).toBeGreaterThanOrEqual(from)
    }
  })
})

describe('active play time and stage (V0.9.1)', () => {
  const config = { game: 'old-maid', format: 'standard', playerCount: 6 } as const
  const begin = () => startMatch(defaultSave(), create(config, 5), 'setup').save
  const reload = (save: SaveData) => parseSave(JSON.stringify(save)).save

  it('counts a match from its start through leaving, reloading and resuming, up to its end', () => {
    let save = addActiveTime(begin(), 'old-maid', 61_400)
    expect(leaveEvents(save, 'old-maid')).toEqual([['match_left', { game: 'old-maid', format: 'standard', players: 6, speed: 'normal', round: 1,
      stage: 'old-maid/standard/6p/1', active_seconds: 61 }]])
    save = addActiveTime(reload(save), 'old-maid', 30_000)
    expect(leaveEvents(save, 'old-maid')[0][1].active_seconds).toBe(91)
    const done = playOut(save, 'old-maid', { reload: true })
    expect(named(done.events, 'match_completed')).toMatchObject([{ active_seconds: 91, stage: 'old-maid/standard/6p/5' }])
    // Finished: nothing is added or sent again.
    expect(addActiveTime(done.save, 'old-maid', 5000)).toBe(done.save)
    expect(leaveEvents(done.save, 'old-maid')).toEqual([])
  })

  it('a match ends once, completed or abandoned, so the sum over those two events counts no time twice', () => {
    const left = addActiveTime(begin(), 'old-maid', 20_000)
    const second = startMatch(reload(left), create(config, 6), 'setup')
    expect(second.events.map(([name, data]) => [name, data.active_seconds, data.stage])).toEqual([
      ['match_abandoned', 20, 'old-maid/standard/6p/1'], ['match_started', undefined, 'old-maid/standard/6p/1']])
    const { events } = playOut(addActiveTime(second.save, 'old-maid', 300_000), 'old-maid')
    const ends = [...second.events, ...events].filter(([name]) => name === 'match_completed' || name === 'match_abandoned')
    expect(ends.reduce((sum, [, data]) => sum + (data.active_seconds as number), 0)).toBe(320)
  })

  it('a match saved before 0.9.1 reports its stage but no time, and a broken total costs only itself', () => {
    const { activeMs: _, ...old } = begin().matches['old-maid']!
    const save = addActiveTime(reload(withMatch(begin(), 'old-maid', old as AnyMatch)), 'old-maid', 5000)
    expect(save.matches['old-maid']).toBeDefined()
    expect(leaveEvents(save, 'old-maid')[0][1]).toMatchObject({ stage: 'old-maid/standard/6p/1' })
    expect(leaveEvents(save, 'old-maid')[0][1]).not.toHaveProperty('active_seconds')
    for (const activeMs of [-1, 1.5, 'x', null]) {
      const read = parseSave(JSON.stringify(withMatch(begin(), 'old-maid', { ...old, activeMs } as AnyMatch)))
      expect(read.notice).toBe('none')
      expect(read.save.matches['old-maid']).not.toHaveProperty('activeMs')
    }
  })

  it('stages are a bounded list: games played to a score stop at 20', () => {
    const match = create({ game: 'hearts', format: 'classic' }, 1)
    const at = (number: number) => stageOf({ ...match, state: { ...match.state, round: { ...match.state.round, number } } } as AnyMatch)
    expect([at(1), at(20), at(31)]).toEqual(['hearts/classic/1', 'hearts/classic/20', 'hearts/classic/20'])
  })
})
