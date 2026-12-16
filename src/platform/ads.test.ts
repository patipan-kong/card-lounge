// The advertisement request (A-66) against a pretend Bridge whose states the test sets by hand.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { adActive, adSupported, requestAd, resetAds, type AdKind } from './ads'
import { initBridge, resetBridge, type BridgeLike } from './bridge'

function fakeHost({ id = 'playgama', rewarded = true, onShow = (_: AdKind) => {} } = {}) {
  const handlers: Record<string, (value: never) => void> = {}
  const states: Record<AdKind, string | null> = { interstitial: null, rewarded: null }
  const shows: [AdKind, string | undefined][] = []
  const show = (kind: AdKind) => (placement?: string) => { shows.push([kind, placement]); onShow(kind) }
  const on = (event: string, handler: never) => { handlers[event] = handler }
  const bridge = {
    initialize: () => Promise.resolve(),
    EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause', INTERSTITIAL_STATE_CHANGED: 'interstitial', REWARDED_STATE_CHANGED: 'rewarded' },
    platform: { id, language: 'en', isAudioEnabled: true, isPaused: false, sendMessage: () => Promise.resolve(), on },
    advertisement: {
      isInterstitialSupported: true, isRewardedSupported: rewarded,
      get interstitialState() { return states.interstitial }, get rewardedState() { return states.rewarded },
      showInterstitial: show('interstitial'), showRewarded: show('rewarded'), on,
    },
    storage: { get: () => Promise.resolve([]), set: () => Promise.resolve() }, device: { type: 'desktop' },
  } as unknown as BridgeLike
  const emit = (kind: AdKind, ...next: string[]) => { for (const state of next) { states[kind] = state; handlers[kind](state as never) } }
  return { bridge, states, shows, emit, pause: (value: boolean) => handlers.pause(value as never) }
}
const saved = () => Promise.resolve(true)
const settled = () => new Promise(resolve => setTimeout(resolve))
/** Requests an ad and waits until the Bridge has been called. */
async function ask(kind: AdKind = 'interstitial', hooks = {}) {
  const done = vi.fn()
  void requestAd(kind, kind === 'rewarded' ? 'double_coins' : 'match_exit', saved, hooks)!.then(done)
  await settled()
  return done
}

let host: ReturnType<typeof fakeHost>
const use = async (options: Parameters<typeof fakeHost>[0] = {}) => { host = fakeHost(options); await initBridge(host.bridge) }
beforeEach(() => use())
afterEach(() => { resetBridge(); resetAds(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

it('support follows the Bridge, and is off without a host', async () => {
  expect([adSupported('interstitial'), adSupported('rewarded')]).toEqual([true, true])
  await use({ rewarded: false })
  expect(adSupported('rewarded')).toBe(false)
  await use({ id: 'mock' })
  expect(adSupported('interstitial')).toBe(false)
  resetBridge()
  expect(adSupported('interstitial')).toBe(false)
})

describe('one request at a time', () => {
  it('locks at once, refuses a second one and saves first', async () => {
    const order: string[] = []
    requestAd('interstitial', 'round_continue', async () => { order.push(`save ${adActive()} ${host.shows.length}`); return false })
    expect(adActive()).toBe(true)
    expect(requestAd('interstitial', 'round_continue', saved)).toBeNull()
    expect(requestAd('rewarded', 'double_coins', saved)).toBeNull()
    await settled()
    expect(order).toEqual(['save true 0'])
    expect(host.shows).toEqual([])
  })
  it('an ad from start to end', async () => {
    await use({ onShow: kind => host.emit(kind, 'loading') })
    const promise = requestAd('interstitial', 'round_continue', saved)!
    await settled()
    expect(host.shows).toEqual([['interstitial', 'round_continue']])
    host.emit('interstitial', 'opened')
    await settled()
    expect(adActive()).toBe(true)
    host.emit('interstitial', 'closed')
    expect(await promise).toBe('shown')
    expect(adActive()).toBe(false)
  })
  it.each([[() => Promise.resolve(false)], [() => Promise.reject(Error('disk'))]])('shows nothing without a confirmed save', async save => {
    expect(await requestAd('interstitial', 'match_exit', save)).toBe('unsaved')
    expect(host.shows).toEqual([])
    expect(adActive()).toBe(false)
  })
})

describe('paused or hidden before the Bridge is called', () => {
  it('a press then is refused, without a save or a lock', () => {
    const save = vi.fn(saved)
    host.pause(true)
    expect(requestAd('rewarded', 'double_coins', save)).toBeNull()
    host.pause(false)
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: true }))
    expect(requestAd('interstitial', 'match_exit', save)).toBeNull()
    expect(save).not.toHaveBeenCalled()
    expect(adActive()).toBe(false)
  })
  it('during the save: no call, and the lock ends once, when the game is both resumed and visible', async () => {
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    const done = vi.fn(), onRequested = vi.fn()
    void requestAd('interstitial', 'match_exit', async () => { host.pause(true); page.hidden = true; return true }, { onRequested })!.then(done)
    await settled()
    host.pause(false)
    await settled()
    expect([done.mock.calls.length, adActive()]).toEqual([0, true])
    page.hidden = false
    page.dispatchEvent(new Event('visibilitychange'))
    page.dispatchEvent(new Event('visibilitychange'))
    await settled()
    expect(done).toHaveBeenCalledExactlyOnceWith('paused')
    expect(onRequested).not.toHaveBeenCalled()
    expect(host.shows).toEqual([])
    expect(adActive()).toBe(false)
    void requestAd('interstitial', 'match_exit', saved, { onRequested })
    await settled()
    expect([host.shows.length, onRequested.mock.calls.length]).toEqual([1, 1])
  })
})

describe('endings', () => {
  it('a failure during the call, as when the Bridge holds an ad back', async () => {
    await use({ onShow: kind => host.emit(kind, 'loading', 'failed') })
    expect(await requestAd('interstitial', 'match_exit', saved)).toBe('failed')
  })
  it('a call the Bridge ignores without an event', async () => {
    host.states.interstitial = 'closed' // left over from an earlier ad
    expect(await requestAd('interstitial', 'match_exit', saved)).toBe('ignored')
  })
  it('a call that throws', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await use({ onShow: () => { throw Error('sdk') } })
    expect(await requestAd('rewarded', 'double_coins', saved)).toBe('error')
    expect(adActive()).toBe(false)
  })
  it('a call that throws after an ad has started still waits for its end', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await use({ onShow: kind => { host.emit(kind, 'loading'); throw Error('sdk') } })
    const done = await ask()
    expect(done).not.toHaveBeenCalled()
    host.emit('interstitial', 'opened', 'closed')
    await settled()
    expect(done).toHaveBeenCalledExactlyOnceWith('shown')
  })
  it('never ends by itself while loading, however long it takes', async () => {
    await use({ onShow: kind => host.emit(kind, 'loading') })
    vi.useFakeTimers()
    const done = vi.fn()
    void requestAd('interstitial', 'match_exit', saved)!.then(done)
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(host.shows).toHaveLength(1)
    expect(done).not.toHaveBeenCalled()
    expect(adActive()).toBe(true)
    host.emit('interstitial', 'opened', 'closed')
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toHaveBeenCalledExactlyOnceWith('shown')
  })
  it('an ad already running is waited for, and is not taken for this request', async () => {
    host.states.interstitial = 'opened'
    const onRewarded = vi.fn(), onOpened = vi.fn()
    const done = await ask('rewarded', { onRewarded, onOpened })
    expect(host.shows).toEqual([])
    expect(done).not.toHaveBeenCalled()
    host.emit('interstitial', 'closed')
    await settled()
    expect(done).toHaveBeenCalledExactlyOnceWith('ignored')
    expect(onRewarded).not.toHaveBeenCalled()
    expect(onOpened).not.toHaveBeenCalled()
  })
})

describe('with an ad on its way', () => {
  beforeEach(() => use({ onShow: kind => host.emit(kind, 'loading') }))

  it('an ending whose event was missed is read from the SDK at the next pause change', async () => {
    const done = await ask()
    host.emit('interstitial', 'opened')
    host.states.interstitial = 'closed'
    host.pause(false)
    await settled()
    expect(done).toHaveBeenCalledExactlyOnceWith('shown')
  })
  it('a missed `rewarded` is never made up from the SDK state', async () => {
    const onRewarded = vi.fn()
    const done = await ask('rewarded', { onRewarded })
    host.emit('rewarded', 'opened')
    host.states.rewarded = 'rewarded'
    host.pause(false)
    await settled()
    expect(onRewarded).not.toHaveBeenCalled()
    expect(done).not.toHaveBeenCalled()
  })
  it('the game goes on only after the platform has resumed it', async () => {
    const done = await ask()
    host.emit('interstitial', 'opened')
    host.pause(true)
    host.emit('interstitial', 'closed')
    await settled()
    expect(done).not.toHaveBeenCalled()
    expect(adActive()).toBe(true)
    host.pause(false)
    await settled()
    expect(done).toHaveBeenCalledOnce()
    expect(adActive()).toBe(false)
  })
  it('and only on a visible page', async () => {
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    const done = await ask()
    page.hidden = true
    host.emit('interstitial', 'opened', 'closed')
    await settled()
    expect(done).not.toHaveBeenCalled()
    page.hidden = false
    page.dispatchEvent(new Event('visibilitychange'))
    await settled()
    expect(done).toHaveBeenCalledOnce()
  })
  it('`rewarded` is not an ending, and counts once', async () => {
    const onOpened = vi.fn(), onRewarded = vi.fn()
    const done = await ask('rewarded', { onOpened, onRewarded })
    host.emit('rewarded', 'opened', 'opened', 'rewarded', 'rewarded')
    await settled()
    expect(done).not.toHaveBeenCalled()
    expect(adActive()).toBe(true)
    host.emit('rewarded', 'closed', 'closed', 'failed', 'rewarded')
    await settled()
    expect([onOpened, onRewarded, done].map(fn => fn.mock.calls.length)).toEqual([1, 1, 1])
  })
  it('a reward before this ad opened, or events of the other kind, change nothing', async () => {
    host.emit('rewarded', 'rewarded', 'closed') // no request at all
    const onRewarded = vi.fn()
    const done = await ask('rewarded', { onRewarded })
    host.emit('rewarded', 'rewarded') // an earlier ad's late reward
    host.emit('interstitial', 'loading', 'opened', 'closed')
    await settled()
    expect(onRewarded).not.toHaveBeenCalled()
    expect(done).not.toHaveBeenCalled()
  })
})
