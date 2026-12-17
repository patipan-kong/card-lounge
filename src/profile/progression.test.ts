// V0.6.0 (A-64): the approved economy tables, payments that happen exactly once, the Collection, avatars and Records.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { heartsDriver, newHeartsMatch, stepAI as stepHearts } from '../match/hearts'
import { newOldMaidMatch, oldMaidDriver, stepAI as stepOldMaid } from '../match/old-maid'
import { newPresidentMatch, presidentDriver, stepAI as stepPresident } from '../match/president'
import { crazyEightsDriver, newSavedMatch, type Driver } from '../match/session'
import { newSumTenMatch, stepAI as stepSumTen, sumTenDriver } from '../match/sum-ten'
import { stepAI as stepCrazyEights } from '../match/controller'
import { CHARACTER_IDS } from './characters'
import { buyItem, equipItem, equippedAvatar, equippedBack, markCollectionSeen, newItems, owns, unlockedBetween, type AvatarId } from './collection'
import { levelOf, levelStart, matchCoins, roundXp } from './economy'
import { dismissResult, payMatches, recordStep, startMatch, type JourneyEvent } from './journey'
import { averagePlace, overall, playedIn, recordAbandoned, recordCompleted, recordOf } from './records'
import { defaultSave, GAME_FORMATS, GAME_IDS, parseSave, resetSave, SAVE_VERSION, type AnyMatch, type GameId, type MatchConfig, type SaveData } from './save'
import { placements, settle } from './settlement'
import { MatchReward, TableGame } from '../ui/Progress'

// [config, round XP, third or lower, second, first], as approved on 16 December 2026.
const TABLE: [MatchConfig, number, number, number, number][] = [
  [{ game: 'crazy-eights', format: 'quick' }, 5, 30, 40, 45], [{ game: 'crazy-eights', format: 'standard' }, 5, 50, 65, 75], [{ game: 'crazy-eights', format: 'extended' }, 5, 90, 115, 135],
  [{ game: 'president', format: 'quick' }, 5, 40, 50, 60], [{ game: 'president', format: 'standard' }, 5, 65, 85, 100], [{ game: 'president', format: 'extended' }, 5, 115, 145, 175],
  [{ game: 'hearts', format: 'quick' }, 6, 60, 75, 90], [{ game: 'hearts', format: 'standard' }, 6, 120, 150, 180], [{ game: 'hearts', format: 'classic' }, 6, 160, 200, 240],
  [{ game: 'hearts-deluxe', format: 'standard' }, 6, 100, 125, 150], [{ game: 'hearts-deluxe', format: 'extended' }, 6, 225, 285, 340],
  ...([3, 4, 5, 6] as const).flatMap((playerCount): [MatchConfig, number, number, number, number][] => [
    [{ game: 'sum-ten', format: 'standard', playerCount }, 5, 20, 25, 30], [{ game: 'sum-ten', format: 'extended', playerCount }, 5, 50, 65, 75]]),
  [{ game: 'old-maid', format: 'standard', playerCount: 3 }, 4, 50, 65, 75], [{ game: 'old-maid', format: 'extended', playerCount: 3 }, 4, 80, 100, 120],
  [{ game: 'old-maid', format: 'standard', playerCount: 4 }, 5, 65, 85, 100], [{ game: 'old-maid', format: 'extended', playerCount: 4 }, 5, 100, 125, 150],
  [{ game: 'old-maid', format: 'standard', playerCount: 5 }, 7, 85, 110, 130], [{ game: 'old-maid', format: 'extended', playerCount: 5 }, 7, 140, 175, 210],
  [{ game: 'old-maid', format: 'standard', playerCount: 6 }, 8, 95, 120, 145], [{ game: 'old-maid', format: 'extended', playerCount: 6 }, 8, 155, 195, 235],
]
const label = ({ game, format, playerCount }: MatchConfig) => `${game} ${format}${playerCount ? ` ${playerCount}p` : ''}`
const expected = (config: MatchConfig) => TABLE.find(([row]) => label(row) === label(config))!

function create({ game, format, playerCount = 4 }: MatchConfig, seed: number, avatar?: AvatarId): AnyMatch {
  switch (game) {
    case 'crazy-eights': return newSavedMatch(format as 'quick', seed, avatar).match
    case 'president': return newPresidentMatch(format as 'quick', seed, avatar).match
    case 'hearts':
    case 'hearts-deluxe': return newHeartsMatch(format as 'quick', seed, game, avatar).match
    case 'sum-ten': return newSumTenMatch({ format: format as 'standard', playerCount }, seed, avatar)
    case 'old-maid': return newOldMaidMatch({ format: format as 'standard', playerCount }, seed, avatar)
  }
}
const GAMES = {
  'crazy-eights': [crazyEightsDriver, stepCrazyEights], president: [presidentDriver, stepPresident], hearts: [heartsDriver, stepHearts],
  'hearts-deluxe': [heartsDriver, stepHearts], 'sum-ten': [sumTenDriver, stepSumTen], 'old-maid': [oldMaidDriver, stepOldMaid],
} as unknown as Record<GameId, [Driver<AnyMatch, { type: string }, unknown>, (state: AnyMatch['state']) => { action: { type: string } }]>
const reloaded = (save: SaveData) => parseSave(JSON.stringify(save)).save

/** Plays on as the table does: it keeps its own copy of the match, which never hears about payments. */
function play(save: SaveData, game: GameId, options: { until?: (match: AnyMatch) => boolean; reload?: boolean } = {}) {
  const [driver, choose] = GAMES[game]
  const events: JourneyEvent[] = []
  let table = save.matches[game]!
  while (table.state.phase !== 'matchOver' && !options.until?.(table)) {
    const summary = table.state.phase === 'roundOver' || table.state.phase === 'handOver'
    const ai = !summary && driver.aiToAct(table)
    const action = ai ? null : summary ? { type: table.state.phase === 'handOver' ? 'nextHand' : 'nextRound' } : choose(table.state).action
    table = (ai ? driver.aiStep(table) : driver.humanAction(table, action!)).match
    const step = recordStep(save, game, table, action)
    events.push(...step.events)
    save = step.save
    if (options.reload) { save = reloaded(save); table = save.matches[game]! }
  }
  return { save, events }
}
const start = (config: MatchConfig, seed = 11, save = defaultSave()) => startMatch(save, create(config, seed, equippedAvatar(save.profile)), 'setup').save
const QUICK: MatchConfig = { game: 'crazy-eights', format: 'quick' }
const rich = (coins: number, xp = 0): SaveData => ({ ...defaultSave(), profile: { ...defaultSave().profile, coins, xp } })
/** A save as V0.5.1 wrote it: nothing paid, no fields from 0.6.0, Oliver named as the avatar although the cat was shown. */
function legacy(save: SaveData): unknown {
  const matches = Object.fromEntries(Object.entries(save.matches).map(([game, match]) => {
    const { earned: _, avatar: __, ...rest } = match as AnyMatch
    return [game, { ...rest, roundsRewarded: 0, matchRewarded: false }]
  })) as SaveData['matches']
  const { collectionSeen: _, ...profile } = save.profile
  return { ...save, version: 1, records: {}, matches, profile: { ...profile, xp: 0, level: 1, coins: 0, equipped: { cardBack: 'classic', table: 'green', avatar: 'c1' } } }
}

describe('approved reward tables', () => {
  it('covers all 27 configurations', () => {
    const all = GAME_IDS.flatMap(game => GAME_FORMATS[game].flatMap(format => game === 'sum-ten' || game === 'old-maid'
      ? [3, 4, 5, 6].map(playerCount => label({ game, format, playerCount: playerCount as 3 })) : [label({ game, format })]))
    expect(all).toHaveLength(27)
    expect(TABLE.map(([config]) => label(config)).sort()).toEqual(all.sort())
  })
  it.each(TABLE)('$game $format $playerCount', (config, xp, low, second, first) => {
    expect(roundXp(config)).toBe(xp)
    expect([1, 2, 3, 4, 5, 6].map(place => matchCoins(config, place))).toEqual([first, second, low, low, low, low])
  })
})

describe('levels', () => {
  it('level n to n + 1 takes 30 × n XP, exactly at each threshold', () => {
    expect([1, 2, 3, 4, 5, 6].map(levelStart)).toEqual([0, 30, 90, 180, 300, 450])
    for (let level = 2; level <= 400; level++) {
      expect(levelOf(levelStart(level))).toBe(level)
      expect(levelOf(levelStart(level) - 1)).toBe(level - 1)
    }
  })
  it('levels 2 and 5 unlock a card back and level 8 a table; nothing else does before level 10', () => {
    expect(unlockedBetween(1, 2)).toEqual(['cat-paw'])
    expect(unlockedBetween(2, 4)).toEqual([])
    expect(unlockedBetween(4, 5)).toEqual(['starlight'])
    expect(unlockedBetween(5, 7)).toEqual([])
    expect(unlockedBetween(5, 9)).toEqual(['moonlit-marble'])
    expect(owns(rich(0, 29).profile, 'cat-paw')).toBe(false)
    expect(owns(rich(0, 30).profile, 'cat-paw')).toBe(true)
    expect(owns(rich(0, 300).profile, 'starlight')).toBe(true)
  })
  it('the first completed match reaches level 2 in every configuration, even in last place (three rounds is the shortest match)', () => {
    for (const [config, xp, low] of TABLE) expect(3 * xp + low, label(config)).toBeGreaterThanOrEqual(30)
  })
})

describe('settlement', () => {
  it.each(TABLE.map(([config]) => config))('pays a whole match exactly once: $game $format $playerCount', config => {
    const { save, events } = play(start(config, 23), config.game)
    const match = save.matches[config.game]!
    const [, xp, low, second, first] = expected(config)
    const place = placements(config.game, match)[0]
    const coins = place === 1 ? first : place === 2 ? second : low
    const rounds = match.state.round.number
    expect(save.profile).toMatchObject({ coins, xp: rounds * xp + coins, level: levelOf(rounds * xp + coins) })
    expect(match).toMatchObject({ roundsRewarded: rounds, matchRewarded: true, coinsDoubled: false })
    expect(match.earned).toMatchObject({ roundXp: rounds * xp, matchXp: coins, coins, level: save.profile.level, levels: save.profile.level - 1, last: { xp } })
    const record = recordOf(save, config.game, config.format)
    expect(playedIn(record)).toBe(1)
    expect(record.places[place - 1]).toBe(1)
    expect(events.filter(([name]) => name === 'level_up').at(-1)![1]).toEqual({ level: save.profile.level, game: config.game })
    // Again, after a reload, and after closing the result.
    expect(settle(save, config.game)).toBe(save)
    expect(payMatches(reloaded(save))).toEqual({ save: reloaded(save), events: [] })
    expect(dismissResult(save, config.game).profile).toMatchObject({ coins, xp: save.profile.xp })
  })

  it('a reload after every single step pays the same as playing straight through', () => {
    for (const config of [QUICK, { game: 'old-maid', format: 'standard', playerCount: 3 } as const, { game: 'hearts', format: 'quick' } as const]) {
      const straight = play(start(config, 5), config.game).save, resumed = play(start(config, 5), config.game, { reload: true }).save
      expect(resumed.profile).toEqual(reloaded(straight).profile)
      expect(resumed.records).toEqual(straight.records)
    }
  })

  it('the table handing in its last step again changes nothing', () => {
    const { save } = play(start(QUICK), 'crazy-eights')
    const stale = { ...save.matches['crazy-eights']!, roundsRewarded: 0, matchRewarded: false, earned: undefined } as AnyMatch
    const again = recordStep(save, 'crazy-eights', stale, null)
    expect(again.save.profile).toEqual(save.profile)
    expect(again.save.records).toEqual(save.records)
    expect(again.save.matches['crazy-eights']).toMatchObject({ matchRewarded: true, earned: save.matches['crazy-eights']!.earned })
    expect(again.events).toEqual([])
  })

  it('round XP arrives with each round, and the last round is paid beside the match', () => {
    const seen: number[] = []
    let save = start(QUICK)
    for (const round of [1, 2]) {
      save = play(save, 'crazy-eights', { until: match => match.state.phase === 'roundOver' && match.state.round.number === round }).save
      seen.push(save.profile.xp)
      expect(save.matches['crazy-eights']!.earned).toMatchObject({ roundXp: 5 * round, coins: 0, last: { xp: 5, levels: 0 } })
    }
    expect(seen).toEqual([5, 10])
    expect(save.profile.coins).toBe(0)
    save = play(save, 'crazy-eights').save
    expect(save.profile.xp).toBe(15 + save.profile.coins)
  })

  it('a shared place pays in full', () => {
    // Old Maid ties often: find a match the human shares the win of.
    for (let seed = 1; seed < 80; seed++) {
      const { save } = play(start({ game: 'old-maid', format: 'standard', playerCount: 6 }, seed), 'old-maid')
      const places = placements('old-maid', save.matches['old-maid']!)
      if (places[0] !== 1 || places.filter(place => place === 1).length < 2) continue
      expect(save.profile.coins).toBe(145)
      expect(recordOf(save, 'old-maid', 'standard')).toMatchObject({ streak: 1, places: [1, 0, 0, 0, 0, 0] })
      return
    }
    throw Error('no shared win found')
  })

  it('normal and fast pay the same', () => {
    const fast = defaultSave()
    fast.profile.settings.speed = 'fast'
    expect(play(start(QUICK, 9, fast), 'crazy-eights').save.profile.coins).toBe(play(start(QUICK, 9), 'crazy-eights').save.profile.coins)
  })
})

describe('saves from V0.5.1', () => {
  const inRound = (number: number) => (match: AnyMatch) => match.state.round.number === number && match.state.phase !== 'roundOver'
  it('pays finished rounds of a match in progress and a finished result once, and keeps all six matches', () => {
    let save = defaultSave()
    for (const game of GAME_IDS) save = start({ game, format: GAME_FORMATS[game].at(-1)!, ...(game === 'sum-ten' || game === 'old-maid' ? { playerCount: 5 } : {}) } as MatchConfig, 31, save)
    save = play(save, 'president', { until: inRound(3) }).save
    save = play(save, 'sum-ten').save
    const old = legacy(save), loaded = parseSave(JSON.stringify(old))
    expect(loaded.notice).toBe('none')
    const paid = payMatches(loaded.save).save
    const coins = paid.matches['sum-ten']!.earned!.coins
    expect(coins).toBeGreaterThanOrEqual(50)
    expect(paid.profile).toMatchObject({ coins, xp: 2 * 5 + 8 * 5 + coins })
    expect(overall(paid)).toEqual({ played: 1, wins: placements('sum-ten', paid.matches['sum-ten']!)[0] === 1 ? 1 : 0, abandoned: 0 })
    for (const game of GAME_IDS) {
      expect(paid.matches[game]!.state, game).toEqual(save.matches[game]!.state)
      expect(paid.matches[game]!.opponents, game).toEqual(save.matches[game]!.opponents)
    }
    expect(payMatches(reloaded(paid)).save).toEqual(reloaded(paid))
    // Playing on adds only what is still unpaid.
    const done = play(reloaded(paid), 'president').save
    expect(done.profile.xp - paid.profile.xp).toBe(6 * 5 + done.profile.coins - paid.profile.coins)
  })
  it('shows the cat, not the Oliver that old saves name', () => {
    const { save } = parseSave(JSON.stringify(legacy(start(QUICK))))
    expect(equippedAvatar(save.profile)).toBe('cat')
    expect(equippedBack(save.profile)).toBe('royal-lounge')
    expect(save.matches['crazy-eights']!.avatar).toBeUndefined()
  })
  it('a broken reward summary, avatar or record costs only itself', () => {
    const { save } = play(start(QUICK), 'crazy-eights')
    const raw = JSON.parse(JSON.stringify(save))
    raw.matches['crazy-eights'].earned = { coins: 'many' }
    raw.matches['crazy-eights'].avatar = raw.matches['crazy-eights'].opponents[0]
    raw.records.president = 'broken'
    raw.records['crazy-eights'].standard = { places: [1] }
    raw.profile.collectionSeen = -4
    const loaded = parseSave(JSON.stringify(raw))
    expect(loaded.notice).toBe('none')
    expect(loaded.save.matches['crazy-eights']).toMatchObject({ matchRewarded: true })
    expect(loaded.save.matches['crazy-eights']!.earned).toBeUndefined()
    expect(loaded.save.matches['crazy-eights']!.avatar).toBeUndefined()
    expect(loaded.save.profile.collectionSeen).toBeUndefined()
    expect(payMatches(loaded.save).save).toBe(loaded.save)
    expect(overall(loaded.save).played).toBe(1)
  })
})

describe('abandoning and leaving', () => {
  it('abandoning keeps round XP, pays no Coins, and ends only the streak of that format', () => {
    let save = recordCompleted(recordCompleted(defaultSave(), 'crazy-eights', 'quick', 1, 10), 'crazy-eights', 'standard', 1, 20)
    save = play(start(QUICK, 3, save), 'crazy-eights', { until: match => match.state.round.number === 2 }).save
    const left = reloaded(save)
    expect(recordOf(left, 'crazy-eights', 'quick')).toMatchObject({ streak: 1, abandoned: 0 })
    save = start({ game: 'crazy-eights', format: 'extended' }, 4, left)
    expect(save.profile).toMatchObject({ xp: 5, coins: 0 })
    expect(recordOf(save, 'crazy-eights', 'quick')).toMatchObject({ streak: 0, bestStreak: 1, abandoned: 1, places: [1, 0, 0, 0, 0, 0] })
    expect(recordOf(save, 'crazy-eights', 'standard')).toMatchObject({ streak: 1, abandoned: 0 })
    expect(recordOf(save, 'crazy-eights', 'extended')).toMatchObject({ abandoned: 0 })
  })
  it('playing again over a finished result is not abandonment', () => {
    const done = play(start(QUICK), 'crazy-eights').save
    const next = start(QUICK, 12, done)
    expect(overall(next)).toEqual(overall(done))
    expect(next.profile.coins).toBe(done.profile.coins)
    expect(next.matches['crazy-eights']).toMatchObject({ roundsRewarded: 0, matchRewarded: false })
    expect(next.matches['crazy-eights']!.earned).toBeUndefined()
  })
})

describe('Records', () => {
  it('counts places, average, streaks and the best score of each game', () => {
    let save = defaultSave()
    for (const [place, score] of [[1, 30], [1, 12], [3, 50], [1, 20]]) save = recordCompleted(save, 'hearts', 'quick', place, score)
    const record = recordOf(save, 'hearts', 'quick')
    expect(record).toEqual({ places: [3, 0, 1, 0, 0, 0], streak: 1, bestStreak: 2, best: 12, abandoned: 0 })
    expect(averagePlace(record)).toBe(1.5)
    const best = (game: GameId, scores: number[]) => recordOf(scores.reduce((s, score) => recordCompleted(s, game, GAME_FORMATS[game][0], 2, score), defaultSave()), game, GAME_FORMATS[game][0]).best
    expect(best('crazy-eights', [40, 0, 9])).toBe(0)
    expect(best('president', [5, 9, 7])).toBe(9)
    expect(best('sum-ten', [1, 3, 2])).toBe(3)
    expect(best('hearts-deluxe', [-300, -120, -450])).toBe(-120)
    expect(best('old-maid', [2, 0])).toBeNull()
    expect(averagePlace(recordOf(recordAbandoned(defaultSave(), 'hearts', 'quick'), 'hearts', 'quick'))).toBeNull()
  })
})

describe('Collection', () => {
  it('buys once, equips at once, and never goes below zero', () => {
    const save = rich(130)
    const bought = buyItem(save, 'cafe-latte')
    expect(bought.profile).toMatchObject({ coins: 70, owned: ['cafe-latte'], equipped: { cardBack: 'cafe-latte', avatar: 'cat' } })
    expect(buyItem(bought, 'cafe-latte')).toBe(bought)
    expect(buyItem(bought, 'cherry-blossom')).toBe(bought)
    expect(buyItem(bought, 'c2')).toBe(bought)
    expect(equippedBack(reloaded(bought).profile)).toBe('cafe-latte')
    expect(buyItem(rich(200), 'c2').profile).toMatchObject({ coins: 0, owned: ['c2'], equipped: { avatar: 'c2' } })
    expect(buyItem(rich(240), 'ocean-wave').profile.coins).toBe(0)
  })
  it('level items cannot be bought and nothing unowned can be equipped', () => {
    for (const id of ['cat-paw', 'starlight', 'royal-lounge', 'cat'] as const) expect(buyItem(rich(9999), id).profile.coins).toBe(9999)
    const save = rich(0)
    for (const id of ['cat-paw', 'cafe-latte', 'c4'] as const) expect(equipItem(save, id)).toBe(save)
    expect(equippedBack(equipItem(rich(0, 30), 'cat-paw').profile)).toBe('cat-paw')
    expect(equippedBack({ ...save.profile, equipped: { cardBack: 'unknown', table: 'green', avatar: 'c3', place: 'cozy-cafe' } })).toBe('royal-lounge')
  })
  it('marks level items as new until the Collection is opened', () => {
    expect(newItems(rich(0, 29).profile)).toEqual([])
    const save = rich(0, 30)
    expect(newItems(save.profile)).toEqual(['cat-paw'])
    const seen = reloaded(markCollectionSeen(save))
    expect(newItems(seen.profile)).toEqual([])
    expect(newItems({ ...seen.profile, xp: 300 })).toEqual(['starlight'])
  })
})

describe('the avatar of a match', () => {
  const tables: MatchConfig[] = [QUICK, { game: 'president', format: 'quick' }, { game: 'hearts', format: 'quick' }, { game: 'hearts-deluxe', format: 'standard' },
    ...([3, 4, 5, 6] as const).flatMap((playerCount): MatchConfig[] => [{ game: 'sum-ten', format: 'standard', playerCount }, { game: 'old-maid', format: 'standard', playerCount }])]
  it('never sits opposite itself, at any table size', () => {
    for (const config of tables) for (const avatar of CHARACTER_IDS) for (let seed = 1; seed <= 25; seed++) {
      const match = create(config, seed, avatar), opponents = match.opponents as string[]
      expect(match.avatar).toBe(avatar)
      expect(opponents).toHaveLength((config.playerCount ?? 4) - 1)
      expect(new Set([avatar, ...opponents]).size).toBe(opponents.length + 1)
    }
  })
  it('changes neither the deal nor the AI streams', () => {
    for (const config of tables) expect(create(config, 77, 'c3').state).toEqual(create(config, 77).state)
  })
  it('stays with a saved match when another one is equipped, and applies to the next', () => {
    let save = buyItem(start(QUICK, 8, rich(400)), 'c5')
    const opponents = save.matches['crazy-eights']!.opponents
    expect(reloaded(save).matches['crazy-eights']).toMatchObject({ avatar: 'cat', opponents })
    save = play(save, 'crazy-eights').save
    expect(save.matches['crazy-eights']).toMatchObject({ avatar: 'cat', opponents })
    save = start(QUICK, 8, save)
    expect(save.matches['crazy-eights']!.avatar).toBe('c5')
    expect(save.matches['crazy-eights']!.opponents).not.toContain('c5')
  })
})

describe('a malformed progression field costs only itself (review P2-01)', () => {
  let full: SaveData = { ...defaultSave(), profile: { ...defaultSave().profile, xp: 320, level: 5, coins: 75, owned: ['cafe-latte', 'c2'],
    equipped: { cardBack: 'cafe-latte', table: 'green', avatar: 'c2', place: 'cozy-cafe' }, settings: { language: 'th', music: false, sfx: false, speed: 'fast' }, collectionSeen: 2 } }
  full = recordCompleted(full, 'hearts', 'quick', 1, 10)
  for (const game of GAME_IDS) full = start({ game, format: GAME_FORMATS[game][0], ...(game === 'sum-ten' || game === 'old-maid' ? { playerCount: 4 } : {}) } as MatchConfig, 31, full)
  const load = (change: Record<string, unknown>) => parseSave(JSON.stringify({ ...full, profile: { ...full.profile, ...change } }))
  const { equipped, settings, lastFormat } = full.profile

  it.each<[string, Record<string, unknown>, Partial<SaveData['profile']>]>([
    ['level null', { level: null }, { level: 5 }],
    ['level that disagrees with XP', { level: 2 }, { level: 5 }],
    ['level missing', { level: undefined }, { level: 5 }],
    ['XP, kept at the start of the saved level', { xp: 'many' }, { xp: 300, level: 5 }],
    ['XP and level', { xp: -1, level: 0 }, { xp: 0, level: 1 }],
    ['XP, with an impossible level', { xp: null, level: Number.MAX_SAFE_INTEGER }, { xp: 0, level: 1 }],
    ['Coins', { coins: 1.5 }, { coins: 0 }],
    ['owned', { owned: null }, { owned: [] }],
    ['one owned entry', { owned: ['cafe-latte', null, 7, 'c2'] }, {}],
    ['equipped', { equipped: 'cat' }, { equipped: defaultSave().profile.equipped }],
    ['one equipped slot', { equipped: { ...equipped, cardBack: 3 } }, { equipped: { ...equipped, cardBack: 'royal-lounge' } }],
    ['settings', { settings: { ...settings, sfx: 'loud' } }, { settings: { ...settings, sfx: true } }],
    ['last formats', { lastFormat: { ...lastFormat, president: 'classic' } }, { lastFormat: { ...lastFormat, president: undefined } }],
  ])('%s', (_, change, recovered) => {
    const { save, notice, writable } = load(change)
    expect(save.profile).toEqual({ ...full.profile, ...recovered })
    expect(Object.keys(save.matches)).toHaveLength(6)
    expect(save.matches).toEqual(reloaded(full).matches)
    expect(save.records).toEqual(full.records)
    expect([notice, writable]).toEqual(['none', true])
    expect(reloaded(save)).toEqual(save)
  })
  it('a profile that is missing altogether starts again, beside the matches and Records', () => {
    const { save, notice } = parseSave(JSON.stringify({ ...full, profile: null }))
    expect(notice).toBe('saveReset')
    expect(save).toEqual({ ...reloaded(full), profile: defaultSave().profile })
  })
  it('a newer save is still neither read nor overwritten', () => {
    expect(parseSave(JSON.stringify({ ...full, version: SAVE_VERSION + 1, profile: { ...full.profile, level: null } })))
      .toEqual({ save: defaultSave(), notice: 'newerVersion', writable: false })
  })
})

describe('an update from a match that is no longer in its slot (review P2-02)', () => {
  const finished = play(start(QUICK), 'crazy-eights').save
  const halfway = play(start(QUICK), 'crazy-eights', { until: match => match.state.phase === 'roundOver' }).save
  // The table's copy, which never hears of payments.
  const table = (save: SaveData) => ({ ...save.matches['crazy-eights']!, roundsRewarded: 0, matchRewarded: false, earned: undefined }) as AnyMatch
  it.each([
    ['Play Again', start(QUICK, 12, finished), table(finished)],
    ['abandonment', start(QUICK, 12, halfway), table(halfway)],
    ['abandonment, when the old match ends', start(QUICK, 12, halfway), table(finished)],
    ['closing the result', dismissResult(finished, 'crazy-eights'), table(finished)],
  ])('after %s changes and reports nothing', (_, save, stale) => {
    const before = JSON.stringify(save)
    for (const action of [null, { type: 'play' }]) {
      const step = recordStep(save, 'crazy-eights', stale, action)
      expect(payMatches(reloaded(step.save)).save).toEqual(reloaded(save))
      expect(step.save).toBe(save)
      expect(step.events).toEqual([])
    }
    expect(JSON.stringify(save)).toBe(before)
  })
})

describe('unlock announcements (review P3-01)', () => {
  it('a match announces only what its own payments unlocked, with other matches in between', () => {
    const DELUXE: MatchConfig = { game: 'hearts-deluxe', format: 'extended' }
    // Crazy Eights reaches level 2, Hearts Deluxe level 5, then Crazy Eights ends.
    let save = play(start(QUICK, 11, rich(0, 28)), 'crazy-eights', { until: match => match.state.phase === 'roundOver' }).save
    expect(save.matches['crazy-eights']!.earned!.last).toMatchObject({ levels: 1, unlocked: ['cat-paw'] })
    save = reloaded(play(start(DELUXE, 11, save), 'hearts-deluxe').save)
    save = reloaded(play(save, 'crazy-eights').save)
    const { earned } = save.matches['crazy-eights']!
    // The levels of the summary alone would name Starlight.
    expect(unlockedBetween(earned!.level - earned!.levels, earned!.level)).toContain('starlight')
    expect(earned!.unlocked).toEqual(['cat-paw'])
    expect(save.matches['hearts-deluxe']!.earned!.unlocked).toEqual(['starlight'])
    const shown = (game: GameId) => renderToStaticMarkup(createElement(TableGame.Provider, { value: game }, createElement(MatchReward)))
    resetSave(save)
    expect(shown('crazy-eights')).toContain('Cat Paw')
    expect(shown('crazy-eights')).not.toContain('Starlight')
    expect(shown('hearts-deluxe')).toContain('Starlight')
    // A summary without the list still loads and claims no unlock; a broken list costs only itself.
    for (const unlocked of [undefined, 'starlight']) {
      const raw = JSON.parse(JSON.stringify(save))
      raw.matches['crazy-eights'].earned.unlocked = unlocked
      const old = parseSave(JSON.stringify(raw)).save
      expect(old.matches['crazy-eights']!.earned).toEqual({ ...earned, unlocked: undefined })
      resetSave(old)
      expect(shown('crazy-eights')).not.toMatch(/Cat Paw|Starlight/)
    }
    resetSave()
  })
})
