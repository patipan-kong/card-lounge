// Advertisements and the save together (A-66): where a break may come up, the first completed match, Double Coins exactly
// once, and what stays after a reload. The Bridge is pretended; real ads are checked in the Sandbox.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stepAI as stepCrazyEights } from '../match/controller'
import { heartsDriver, newHeartsMatch, stepAI as stepHearts } from '../match/hearts'
import { newOldMaidMatch, oldMaidDriver, stepAI as stepOldMaid } from '../match/old-maid'
import { newPresidentMatch, presidentDriver, stepAI as stepPresident } from '../match/president'
import { crazyEightsDriver, newSavedMatch, type Driver } from '../match/session'
import { newSumTenMatch, stepAI as stepSumTen, sumTenDriver } from '../match/sum-ten'
import { adActive, resetAds } from '../platform/ads'
import { initBridge, resetBridge, type BridgeLike } from '../platform/bridge'
import { initStorage, readKey, resetStorage } from '../platform/storage'
import { breakAt, doubleOffer, spendBreak, spendOffer, type Break } from '../profile/ad-breaks'
import { dismissResult, recordStep, startMatch } from '../profile/journey'
import { overall } from '../profile/records'
import { defaultSave, GAME_FORMATS, GAME_IDS, getSave, parseSave, resetSave, updateSave, type AnyMatch, type GameId, type MatchConfig, type SaveData } from '../profile/save'
import { doubleCoins, roundOver } from '../profile/settlement'
import { canDouble, leaveResults, offerShown, resetAdFlow, takeBreak, watchToDouble } from './ad-flow'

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
const GAMES = {
  'crazy-eights': [crazyEightsDriver, stepCrazyEights], president: [presidentDriver, stepPresident], hearts: [heartsDriver, stepHearts],
  'hearts-deluxe': [heartsDriver, stepHearts], 'sum-ten': [sumTenDriver, stepSumTen], 'old-maid': [oldMaidDriver, stepOldMaid],
} as unknown as Record<GameId, [Driver<AnyMatch, { type: string }, unknown>, (state: AnyMatch['state']) => { action: { type: string } }]>

/** Plays on with the table's own copy of the match, which never hears about ads. `at` sees the save at every summary. */
function play(save: SaveData, game: GameId, { at = (current: SaveData): SaveData => current, stop = (_: AnyMatch): boolean => false } = {}) {
  const [driver, choose] = GAMES[game]
  let table = save.matches[game]!
  while (table.state.phase !== 'matchOver' && !stop(table)) {
    const summary = roundOver(table)
    const ai = !summary && driver.aiToAct(table)
    const action = ai ? null : summary ? { type: table.state.phase === 'handOver' ? 'nextHand' : 'nextRound' } : choose(table.state).action
    table = (ai ? driver.aiStep(table) : driver.humanAction(table, action!)).match
    save = recordStep(save, game, table, action as never).save
    if (roundOver(table)) save = at(save)
  }
  return save
}
const QUICK: MatchConfig = { game: 'crazy-eights', format: 'quick' }, LONG: MatchConfig = { game: 'crazy-eights', format: 'extended' }
const start = (config: MatchConfig, save: SaveData, seed = 11) => startMatch(save, create(config, seed), 'setup').save
const finish = (config: MatchConfig, save = defaultSave(), seed = 11) => play(start(config, save, seed), config.game)
/** A player who has completed and left a first match. */
const VETERAN = dismissResult(finish({ game: 'sum-ten', format: 'standard' }), 'sum-ten')
const reloaded = (save: SaveData) => parseSave(JSON.stringify(save)).save
const without = ({ coins: _, ...profile }: SaveData['profile']) => profile

describe('where an interstitial may come up', () => {
  /** V0.9.3: one break after round or hand 6 in these formats, none in any other (Crazy Eights and Sum Ten among them). */
  const SIXTH = ['president extended', 'old-maid extended', 'hearts standard', 'hearts classic', 'hearts-deluxe standard', 'hearts-deluxe extended']
  /** The round numbers of the open breaks of one veteran match, and the number of its final round. */
  function breaks(config: MatchConfig, seed = 11) {
    const open: number[] = []
    const end = play(start(config, VETERAN, seed), config.game, { at: save => {
      if (breakAt(save, config.game, 'round_continue') === 'open') open.push(save.matches[config.game]!.state.round.number)
      return save
    } })
    return { open, last: end.matches[config.game]!.state.round.number }
  }
  const configs = GAME_IDS.flatMap(game => GAME_FORMATS[game].map((format): MatchConfig => ({ game, format })))
  it.each([...configs, { game: 'old-maid', format: 'extended', playerCount: 3 }, { game: 'old-maid', format: 'standard', playerCount: 6 }] as MatchConfig[])(
    '$game $format $playerCount: once at each approved boundary', config => {
      const { game } = config
      let rounds = 0, asked = 0
      const end = play(start(config, VETERAN), game, { at: save => {
        if (save.matches[game]!.state.phase === 'matchOver') {
          expect(breakAt(save, game, 'round_continue')).toBeNull()
          return save
        }
        rounds++
        expect(breakAt(save, game, 'match_exit')).toBeNull()
        if (breakAt(save, game, 'round_continue') !== 'open') return save
        asked++
        const spent = reloaded(spendBreak(save, game))
        expect(breakAt(spent, game, 'round_continue')).toBe('used')
        return spent
      } })
      expect(rounds).toBeGreaterThan(0)
      expect(asked).toBe(SIXTH.includes(`${game} ${config.format}`) && rounds >= 6 ? 1 : 0)
      expect(breakAt(end, game, 'match_exit')).toBe('open')
      expect(breakAt(reloaded(spendBreak(end, game)), game, 'match_exit')).toBe('used')
    })
  it.each([
    ...[3, 4, 5, 6].map(playerCount => ({ game: 'old-maid', format: 'extended', playerCount })),
    ...SIXTH.filter(name => !name.startsWith('old-maid')).map(name => ({ game: name.split(' ')[0], format: name.split(' ')[1] })),
  ] as MatchConfig[])('$game $format $playerCount: only after round or hand 6, never before or after it (V0.9.3)', config => {
    for (const seed of [11, 12, 13]) {
      const { open, last } = breaks(config, seed)
      expect(open).toEqual(last > 6 ? [6] : [])
    }
  })
  it.each(['crazy-eights extended', 'sum-ten extended'])('%s: no break during the match (V0.9.3)', name => {
    const [game, format] = name.split(' ') as [GameId, MatchConfig['format']]
    for (const seed of [11, 12, 13]) {
      const { open, last } = breaks({ game, format }, seed)
      expect([open, last]).toEqual([[], 8])
    }
  })
  it.each([['hearts-deluxe standard', true], ['hearts classic', false]] as const)('%s ending by hand 6 (exactly at hand 6: %s): no break, as its last hand is no boundary the match goes on from', (name, exactly) => {
    const [game, format] = name.split(' ') as [GameId, MatchConfig['format']]
    let short = 0
    for (let seed = 1; seed <= 80 && !short; seed++) {
      const { open, last } = breaks({ game, format }, seed)
      if (exactly ? last !== 6 : last > 6) continue
      short++
      expect(open).toEqual([])
    }
    expect(short).toBe(1)
  })
  it('nothing during play, and nothing to use up there', () => {
    const save = start(LONG, VETERAN)
    expect([breakAt(save, 'crazy-eights', 'round_continue'), breakAt(save, 'crazy-eights', 'match_exit'), breakAt(save, 'hearts', 'match_exit')]).toEqual([null, null, null])
    expect(spendBreak(save, 'crazy-eights')).toBe(save)
  })
})

describe('until the first completed match has been left', () => {
  const at = (save: SaveData, placement: 'round_continue' | 'match_exit' = 'match_exit') => breakAt(save, 'crazy-eights', placement)
  /** Crazy Eights has no break during a match (V0.9.3); President Extended has one after round 6. */
  const PRESIDENT: MatchConfig = { game: 'president', format: 'extended' }
  const sixth = (match: AnyMatch) => roundOver(match) && match.state.round.number === 6
  it('protects its rounds and its results, then no longer', () => {
    const seen: Break[] = []
    const first = play(start(PRESIDENT, defaultSave()), 'president', { at: save => {
      if (save.matches.president!.state.phase !== 'matchOver') seen.push(breakAt(save, 'president', 'round_continue'))
      return save
    } })
    expect(seen).toEqual([null, null, null, null, null, 'first_match', null])
    expect(breakAt(first, 'president', 'match_exit')).toBe('first_match')
    expect(at(finish(QUICK, first, 5))).toBe('open')
  })
  it('a match given up does not count: the next one is still protected', () => {
    const second = start(QUICK, start(QUICK, defaultSave()), 5)
    expect(overall(second)).toMatchObject({ played: 0, abandoned: 1 })
    expect(second.matches['crazy-eights']!.track!.first).toBe(false)
    expect(at(play(second, 'crazy-eights'))).toBe('first_match')
  })
  it('with two matches under way, the one completed first is the protected one', () => {
    let save = play(start(PRESIDENT, defaultSave()), 'president', { stop: sixth }) // started first, left at round 6
    expect(breakAt(save, 'president', 'round_continue')).toBe('first_match')
    save = finish({ game: 'sum-ten', format: 'standard' }, save)
    expect(breakAt(save, 'sum-ten', 'match_exit')).toBe('first_match')
    expect(breakAt(save, 'president', 'round_continue')).toBe('open')
  })
})

describe('doubleCoins', () => {
  const won = finish(QUICK), { id, earned } = won.matches['crazy-eights']!
  it('adds exactly the match Coins once and touches nothing else, also after a reload', () => {
    const paid = doubleCoins(won, 'crazy-eights', id)
    expect(paid.profile.coins).toBe(won.profile.coins + earned!.coins)
    expect(without(paid.profile)).toEqual(without(won.profile))
    expect(paid.records).toEqual(won.records)
    expect(paid.matches['crazy-eights']).toEqual({ ...won.matches['crazy-eights'], coinsDoubled: true })
    expect(doubleCoins(paid, 'crazy-eights', id)).toBe(paid)
    const again = reloaded(paid)
    expect(doubleCoins(again, 'crazy-eights', id)).toBe(again)
    expect(doubleOffer(again, 'crazy-eights')).toBe(0)
  })
  it('refuses another match, an unfinished one, an unpaid one and an empty slot', () => {
    const replaced = start(QUICK, won, 5), other = finish(QUICK, won, 5)
    for (const save of [replaced, other]) expect(doubleCoins(save, 'crazy-eights', id)).toBe(save)
    expect(doubleCoins(replaced, 'crazy-eights', replaced.matches['crazy-eights']!.id)).toBe(replaced)
    const unpaid = { ...won, matches: { 'crazy-eights': { ...won.matches['crazy-eights']!, matchRewarded: false } } }
    expect(doubleCoins(unpaid, 'crazy-eights', id)).toBe(unpaid)
    expect(doubleCoins(won, 'hearts', id)).toBe(won)
  })
  it('a late step from the table cannot take the markers back', () => {
    const marked = spendOffer(spendBreak(doubleCoins(won, 'crazy-eights', id), 'crazy-eights'), 'crazy-eights', id)
    expect(recordStep(marked, 'crazy-eights', won.matches['crazy-eights']!, null).save).toEqual(marked)
  })
})

it('a V0.6.0 save with all six games loads unchanged, and a broken new marker costs only itself', () => {
  const played = GAME_IDS.reduce((save, game, index) => {
    const config = { game, format: GAME_FORMATS[game].at(-1)! }
    return play(start(config, save, 20 + index), game, { stop: match => match.state.round.number >= 2 && !roundOver(match) })
  }, VETERAN)
  expect(Object.keys(played.matches)).toHaveLength(6)
  // The learned tips of a game come back in their own order, as before; nothing else moves.
  const { guides, ...profile } = played.profile, loaded = parseSave(JSON.stringify(played))
  expect(loaded).toMatchObject({ notice: 'none', writable: true, save: { profile } })
  expect([loaded.save.matches, loaded.save.records]).toEqual([played.matches, played.records])
  expect(Object.keys(loaded.save.profile.guides!).sort()).toEqual(Object.keys(guides!).sort())
  const broken = JSON.parse(JSON.stringify(played))
  broken.matches.hearts.doubleUsed = 'yes'
  expect(parseSave(JSON.stringify(broken)).save).toEqual(loaded.save)
})

describe('the flow with a host', () => {
  let sent: [string, Record<string, unknown>][], shows: string[]
  let emit: (kind: 'interstitial' | 'rewarded', ...next: string[]) => void
  let pause: (value: boolean) => void
  const settled = () => new Promise(resolve => setTimeout(resolve))
  const named = (name: string) => sent.filter(([event]) => event === name).map(([, data]) => data)
  async function host(set = () => Promise.resolve(), flush = () => Promise.resolve(), send = (_: string) => {}) {
    sent = []
    shows = []
    const states: Record<string, string | null> = { interstitial: null, rewarded: null }
    const handlers: Record<string, (value: never) => void> = {}
    const on = (event: string, handler: (value: never) => void) => { handlers[event] = handler }
    emit = (kind, ...next) => { for (const state of next) { states[kind] = state; handlers[kind](state as never) } }
    pause = value => handlers.p(value as never)
    const bridge = {
      initialize: () => Promise.resolve(),
      EVENT_NAME: { AUDIO_STATE_CHANGED: 'a', PAUSE_STATE_CHANGED: 'p', INTERSTITIAL_STATE_CHANGED: 'interstitial', REWARDED_STATE_CHANGED: 'rewarded' },
      platform: { id: 'playgama', language: 'en', isAudioEnabled: true, isPaused: false, sendMessage: () => Promise.resolve(), on },
      advertisement: {
        isInterstitialSupported: true, isRewardedSupported: true, on,
        get interstitialState() { return states.interstitial }, get rewardedState() { return states.rewarded },
        showInterstitial: (placement: string) => { shows.push(placement); emit('interstitial', 'loading') },
        showRewarded: (placement: string) => { shows.push(placement); emit('rewarded', 'loading') },
      },
      analytics: { send: (name: string, data: Record<string, unknown>) => { sent.push([name, data]); send(name) } },
      storage: { get: () => Promise.resolve([null]), set, flush }, device: { type: 'desktop' },
    } as unknown as BridgeLike
    await initBridge(bridge)
    await initStorage(bridge)
  }
  const stored = () => parseSave(readKey('card-lounge/save')).save
  const results = finish(QUICK, VETERAN), bonus = results.matches['crazy-eights']!.earned!.coins
  beforeEach(async () => { await host(); resetSave(results) })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); resetBridge(); resetAds(); resetAdFlow(); resetStorage(); resetSave() })

  it('leaving the results: marked in storage before the request, one ad, and the way on exactly once', async () => {
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    takeBreak('crazy-eights', 'match_exit', go) // a double press
    expect(shows).toEqual([])
    expect(breakAt(stored(), 'crazy-eights', 'match_exit')).toBe('used')
    await settled()
    expect(shows).toEqual(['match_exit'])
    emit('interstitial', 'opened')
    await settled()
    expect(go).not.toHaveBeenCalled()
    emit('interstitial', 'closed', 'failed', 'closed')
    await settled()
    expect(go).toHaveBeenCalledOnce()
    expect(sent).toEqual([['ad_opportunity', { placement: 'match_exit', game: 'crazy-eights', format: 'quick', result: 'requested' }]])
  })
  it('the menu from the results: no ad, no opportunity, the break stays for Play Again (V0.9.2)', async () => {
    const go = vi.fn()
    leaveResults(go)
    await settled()
    expect(go).toHaveBeenCalledOnce()
    expect([shows, sent]).toEqual([[], []])
    expect(breakAt(getSave(), 'crazy-eights', 'match_exit')).toBe('open')
  })
  it('an ad the Bridge holds back goes on at once and is no technical failure', async () => {
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    await settled()
    emit('interstitial', 'failed')
    await settled()
    expect(go).toHaveBeenCalledOnce()
    expect(named('ad_unavailable')).toEqual([])
  })
  it('a first match, an unapproved boundary and a newer stored save go on without a request', async () => {
    const go = vi.fn()
    resetSave(finish(QUICK))
    takeBreak('crazy-eights', 'match_exit', go)
    resetSave(play(start(QUICK, VETERAN), 'crazy-eights', { stop: roundOver }))
    takeBreak('crazy-eights', 'round_continue', go)
    resetSave(results, false)
    takeBreak('crazy-eights', 'match_exit', go)
    expect(go).toHaveBeenCalledTimes(3)
    expect(canDouble()).toBe(false)
    await settled()
    expect(shows).toEqual([])
    expect(named('ad_opportunity').map(data => data.result)).toEqual(['first_match', 'unavailable'])
    expect(named('ad_unavailable')).toEqual([{ placement: 'match_exit', game: 'crazy-eights', reason: 'unsaved' }])
  })
  it('failing storage stops the ad, not the player', async () => {
    await host(() => Promise.reject(Error('offline')))
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    await settled()
    expect([go.mock.calls.length, shows.length, canDouble()]).toEqual([1, 0, false])
    expect(named('ad_opportunity').map(data => data.result)).toEqual(['unavailable'])
    expect(named('ad_unavailable').map(data => data.reason)).toEqual(['unsaved'])
  })

  /** A platform that confirms the save only when the test says so. */
  async function slowHost() {
    let confirm = () => {}
    await host(undefined, () => new Promise<void>(resolve => { confirm = resolve }))
    resetSave(results)
    return async () => { confirm(); await settled() }
  }
  function stubPage() {
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    return (hidden: boolean) => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')) }
  }
  it('paused or hidden: no press does anything, and both ways are open again afterwards', async () => {
    const hide = stubPage(), go = vi.fn()
    for (const [off, on] of [[() => pause(true), () => pause(false)], [() => hide(true), () => hide(false)]]) {
      off()
      expect(watchToDouble('crazy-eights')).toBeNull()
      takeBreak('crazy-eights', 'match_exit', go)
      on()
    }
    await settled()
    expect([go.mock.calls.length, shows.length, sent.length, adActive()]).toEqual([0, 0, 0, false])
    expect(getSave()).toEqual(results)
    takeBreak('crazy-eights', 'match_exit', go)
    await settled()
    expect(shows).toEqual(['match_exit'])
  })
  it('a platform pause while the save before a rewarded ad is confirmed: no request, the offer and the way out stay as they were', async () => {
    const confirm = await slowHost()
    updateSave(save => save, false) // a change still waiting to be written
    const watching = watchToDouble('crazy-eights')!
    await settled()
    pause(true)
    await confirm()
    expect([shows.length, adActive()]).toEqual([0, true])
    pause(false)
    expect(await watching).toBe('paused')
    expect(adActive()).toBe(false)
    expect(doubleOffer(stored(), 'crazy-eights')).toBe(bonus)
    // No ad was requested, so leaving still has its interstitial.
    expect(breakAt(stored(), 'crazy-eights', 'match_exit')).toBe('open')
    expect(named('ad_unavailable')).toEqual([{ placement: 'double_coins', game: 'crazy-eights', reason: 'paused' }])
    const again = watchToDouble('crazy-eights')!
    await settled()
    await confirm()
    expect(shows).toEqual(['double_coins'])
    expect(breakAt(stored(), 'crazy-eights', 'match_exit')).toBe('used')
    emit('rewarded', 'opened', 'rewarded', 'closed')
    expect(await again).toBe('shown')
    expect(getSave().profile.coins).toBe(results.profile.coins + bonus)
  })
  it.each(['hidden', 'paused'])('%s while the save before an interstitial is confirmed: no request, and the way on exactly once afterwards', async how => {
    const confirm = await slowHost(), hide = stubPage(), go = vi.fn()
    const hold = how === 'hidden' ? hide : pause
    takeBreak('crazy-eights', 'match_exit', go)
    await settled()
    hold(true)
    await confirm()
    expect([go.mock.calls.length, shows.length]).toEqual([0, 0])
    hold(false)
    hold(false)
    await settled()
    expect([go.mock.calls.length, shows.length, adActive()]).toEqual([1, 0, false])
    expect(breakAt(stored(), 'crazy-eights', 'match_exit')).toBe('used')
    expect(named('ad_opportunity').map(data => data.result)).toEqual(['unavailable'])
    expect(named('ad_unavailable')).toEqual([{ placement: 'match_exit', game: 'crazy-eights', reason: 'paused' }])
  })
  it('a save that is not confirmed in time is no request', async () => {
    await slowHost()
    vi.useFakeTimers()
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    expect(named('ad_opportunity')).toEqual([])
    await vi.advanceTimersByTimeAsync(3000)
    expect([go.mock.calls.length, shows.length]).toEqual([1, 0])
    expect(named('ad_opportunity').map(data => data.result)).toEqual(['unavailable'])
    expect(named('ad_unavailable').map(data => data.reason)).toEqual(['unsaved'])
  })
  it('analytics that throws stops neither the ad, the way on nor the reward', async () => {
    await host(undefined, undefined, () => { throw Error('analytics') })
    resetSave(results)
    const watching = watchToDouble('crazy-eights')!
    await settled()
    emit('rewarded', 'opened', 'rewarded', 'closed')
    expect(await watching).toBe('shown')
    expect(getSave().profile.coins).toBe(results.profile.coins + bonus)
    resetSave(results)
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    await settled()
    emit('interstitial', 'opened', 'closed')
    await settled()
    expect([go.mock.calls.length, shows]).toEqual([1, ['double_coins', 'match_exit']])
  })
  it('a reward is paid on `rewarded`, stored, reported once, and replaces the interstitial', async () => {
    offerShown('crazy-eights')
    offerShown('crazy-eights')
    const watching = watchToDouble('crazy-eights')!
    expect(watchToDouble('crazy-eights')).toBeNull()
    await settled()
    emit('rewarded', 'opened')
    expect(getSave().profile.coins).toBe(results.profile.coins)
    emit('rewarded', 'rewarded')
    expect(stored().profile.coins).toBe(results.profile.coins + bonus)
    expect(adActive()).toBe(true)
    emit('rewarded', 'closed', 'rewarded')
    expect(await watching).toBe('shown')
    expect(getSave().profile.coins).toBe(results.profile.coins + bonus)
    expect(without(getSave().profile)).toEqual(without(results.profile))
    expect(getSave().records).toEqual(results.records)
    const go = vi.fn()
    takeBreak('crazy-eights', 'match_exit', go)
    expect(go).toHaveBeenCalledOnce()
    expect(shows).toEqual(['double_coins'])
    expect(sent.map(([name]) => name)).toEqual(['reward_offer_shown', 'reward_offer_clicked', 'reward_granted', 'ad_opportunity'])
    expect(named('reward_granted')[0]).toEqual({ game: 'crazy-eights', format: 'quick', coins: bonus, first_match: false })
  })
  it('failed before it opened: nothing paid, the offer stays, and still no interstitial', async () => {
    const watching = watchToDouble('crazy-eights')!
    await settled()
    emit('rewarded', 'failed')
    expect(await watching).toBe('failed')
    expect(getSave().profile.coins).toBe(results.profile.coins)
    expect(doubleOffer(stored(), 'crazy-eights')).toBe(bonus)
    expect(breakAt(stored(), 'crazy-eights', 'match_exit')).toBe('used')
    expect(named('ad_unavailable')).toEqual([{ placement: 'double_coins', game: 'crazy-eights', reason: 'failed' }])
    const again = watchToDouble('crazy-eights')!
    await settled()
    emit('rewarded', 'opened', 'rewarded', 'closed')
    await again
    expect(getSave().profile.coins).toBe(results.profile.coins + bonus)
  })
  it.each(['closed', 'failed'])('opened, then %s without a reward: nothing paid and the offer is used up, also after a reload', async ending => {
    const watching = watchToDouble('crazy-eights')!
    await settled()
    emit('rewarded', 'opened')
    expect(doubleOffer(stored(), 'crazy-eights')).toBe(0)
    emit('rewarded', ending)
    await watching
    expect(getSave().profile.coins).toBe(results.profile.coins)
    expect(getSave().matches['crazy-eights']!.coinsDoubled).toBe(false)
    expect(watchToDouble('crazy-eights')).toBeNull()
  })
  it('a reward for a match that has been replaced pays nothing', async () => {
    void watchToDouble('crazy-eights')
    await settled()
    emit('rewarded', 'opened')
    const replaced = start(QUICK, getSave(), 5)
    resetSave(replaced)
    emit('rewarded', 'rewarded', 'closed')
    expect(getSave()).toEqual(replaced)
    expect(named('reward_granted')).toEqual([])
  })
})
