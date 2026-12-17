import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { requestAd, resetAds } from '../platform/ads'
import { initBridge, resetBridge, type BridgeLike } from '../platform/bridge'
import { getSave, resetSave, updateSave } from '../profile/save'
import { CARD_GAP_MS, initSound, preloadSound, resetSound, setMusic, sfx, SOUNDS, stopGameSounds, updateSound } from './sound'

/** Effects started, contexts made, times the audio was suspended. */
let started = 0, contexts = 0, suspended = 0
/** Effects started and neither finished nor stopped early. */
let live = 0
let audio: FakeAudio | null = null
/** Looping sources: the music. `until`: when it was told to stop. */
interface Loop { name: string; until: number | null; gains: number[] }
let loops: Loop[] = []
let requests: string[] = []
/** File names that fail to download. */
let missing: string[] = []
/** When set, decoding and waking wait for it, so a test can act in between. */
let gate: Promise<void> | null = null

interface FakeBuffer { name: string }
class FakeAudio {
  state = 'running'; currentTime = 0; destination = {}
  constructor() { contexts++; audio = this }
  decodeAudioData = async (data: FakeBuffer) => { await gate; return data }
  createGain = () => {
    const gains: number[] = []
    return { gains, connect() {}, disconnect() {}, gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime: (to: number) => { gains.push(to) } } }
  }
  createBufferSource = () => {
    let loop: Loop | null = null, sounding = false, level: { gains?: number[] } = {}
    const source = {
      buffer: null as FakeBuffer | null, loop: false, connect(to: { gains?: number[] }) { level = to }, disconnect() {},
      start() {
        if (source.loop) loops.push(loop = { name: source.buffer!.name, until: null, gains: level.gains! })
        else { started++; live++; sounding = true }
      },
      stop(at = 0) { if (loop) loop.until = at; else if (sounding) { live--; sounding = false } },
    }
    return source
  }
  /** The last of resume and suspend wins, as in a browser, however long the resume takes. */
  orders = 0
  resume = () => {
    const order = ++this.orders, run = () => { if (order === this.orders) this.state = 'running' }
    return gate ? gate.then(run) : Promise.resolve(run())
  }
  suspend = () => { this.orders++; this.state = 'suspended'; suspended++; return Promise.resolve() }
}

type Listener = (event: { target: unknown }) => void
const listeners: Record<string, Listener[]> = {}
const page = { hidden: false, addEventListener: (type: string, listener: Listener) => (listeners[type] ??= []).push(listener), removeEventListener() {} }
const fire = (type: string, target: unknown = null) => listeners[type].forEach(listener => listener({ target }))
const platform: Record<string, (value: never) => void> = {}
const audioOn = (on: boolean) => platform.audio(on as never), pause = (on: boolean) => platform.pause(on as never)
const ad = (state: string) => platform.interstitial(state as never)
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
/** The first press, with everything downloaded and decoded. */
const unlock = async () => { fire('pointerdown'); await settle() }
const played = (...sounds: (typeof SOUNDS)[number][]) => { started = 0; sounds.forEach(sfx); return started > 0 }
const change = (settings: { sfx?: boolean; music?: boolean }) => {
  updateSave(save => ({ ...save, profile: { ...save.profile, settings: { ...save.profile.settings, ...settings } } }), true)
  updateSound()
}
const playing = () => loops.filter(loop => loop.until === null).map(loop => loop.name)
const audible = () => audio?.state === 'running' && playing().length > 0

const start = async (isAudioEnabled = true) => {
  await initBridge({
    initialize: () => Promise.resolve(),
    EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause', INTERSTITIAL_STATE_CHANGED: 'interstitial', REWARDED_STATE_CHANGED: 'rewarded' },
    platform: { id: 'playgama', language: 'en', isAudioEnabled, isPaused: false, sendMessage: () => Promise.resolve(),
      on: (event: string, callback: (value: boolean) => void) => { platform[event] = callback } },
    advertisement: { isInterstitialSupported: true, isRewardedSupported: true, interstitialState: null, rewardedState: null,
      showInterstitial: () => ad('loading'), showRewarded() {}, on: (event: string, callback: (value: string) => void) => { platform[event] = callback } },
    storage: { get: () => Promise.resolve([]), set: () => Promise.resolve() }, device: { type: 'desktop' },
  } as BridgeLike)
  initSound(page as unknown as Document)
}
const reset = () => {
  for (const type in listeners) delete listeners[type]
  resetSound(); resetAds(); resetBridge(); resetSave()
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  vi.stubGlobal('AudioContext', FakeAudio)
  vi.stubGlobal('document', page)
  vi.stubGlobal('fetch', (url: string) => {
    const name = url.split('/').pop()!.replace('.mp3', '')
    requests.push(name)
    const data = { name, slice: () => data }
    return Promise.resolve({ ok: !missing.includes(name), status: 404, arrayBuffer: () => Promise.resolve(data) })
  })
  started = contexts = suspended = live = 0
  loops = []; requests = []; missing = []; audio = null; gate = null
  page.hidden = false
  await start()
})
afterEach(() => { reset(); vi.unstubAllGlobals(); vi.useRealTimers() })

it('creates no audio and makes no sound before the player acts', async () => {
  expect(played(...SOUNDS)).toBe(false)
  expect(contexts).toBe(0)
  fire('pointerdown'); fire('keydown')
  await settle()
  expect(contexts).toBe(1)
  for (const sound of SOUNDS) { vi.advanceTimersByTime(CARD_GAP_MS); expect(played(sound), sound).toBe(true) }
})

it('is silent when switched off, hidden, muted or paused, and stops what was sounding', async () => {
  await unlock()
  const off: [string, () => void, () => void][] = [
    ['setting', () => change({ sfx: false }), () => change({ sfx: true })],
    ['hidden', () => { page.hidden = true; fire('visibilitychange') }, () => { page.hidden = false; fire('visibilitychange') }],
    ['mute', () => audioOn(false), () => audioOn(true)],
    ['pause', () => pause(true), () => pause(false)],
  ]
  for (const [name, stop, resume] of off) {
    suspended = 0
    stop()
    expect(played('win'), name).toBe(false)
    if (name !== 'setting') expect(suspended, name).toBe(1)
    resume()
    fire('pointerdown')
    await settle() // the audio wakes
    expect(played('win'), name).toBe(true)
  }
  expect(getSave().profile.settings.sfx).toBe(true)
})

it('merges card sounds that come too close together, but not a result', async () => {
  await unlock()
  expect(played('play')).toBe(true)
  expect(played('draw', 'play', 'pair')).toBe(false)
  expect(played('round')).toBe(true)
  vi.advanceTimersByTime(CARD_GAP_MS)
  expect(played('play')).toBe(true)
})

it('never interrupts the game when audio is missing or broken', async () => {
  vi.stubGlobal('AudioContext', undefined)
  expect(() => { fire('pointerdown'); sfx('play') }).not.toThrow()
  missing = [...SOUNDS, 'lobby']
  vi.stubGlobal('AudioContext', FakeAudio)
  expect(() => { fire('pointerdown'); sfx('win') }).not.toThrow()
  await settle()
  expect([started, loops.length]).toEqual([0, 0])
  missing = [] // the files can be tried again
  await unlock()
  sfx('win'); await settle()
  expect([started, playing()]).toEqual([1, ['lobby']])
})

it('P2-03: cuts every effect at once when switched off, and starts none late', async () => {
  await unlock()
  sfx('deal')
  expect(live).toBe(1)
  change({ sfx: false })
  expect(live).toBe(0)
  started = 0
  change({ sfx: true })
  fire('pointerdown')
  await settle()
  expect(started).toBe(0)
})

it('P2-03: a menu stops the game sounds but lets its own button finish, and the music goes on', async () => {
  await unlock()
  sfx('deal'); sfx('tap')
  stopGameSounds()
  expect(live).toBe(1)
  expect(audible()).toBe(true)
})

it('P2-03: the sound buttons make no tap of their own', async () => {
  await unlock()
  const button = (silent: boolean) => ({ closest: () => ({ matches: (query: string) => silent && query.includes('[data-silent]') }) })
  fire('click', button(true))
  expect(started).toBe(0)
  fire('click', button(false))
  expect(started).toBe(1)
})

it('P2-03: with mute and pause together, lifting one keeps silence and lifting both replays nothing', async () => {
  await unlock()
  sfx('win')
  pause(true); audioOn(false)
  expect(live).toBe(0)
  pause(false)
  started = 0
  sfx('play'); await settle()
  expect(started).toBe(0)
  audioOn(true); await settle()
  expect(started).toBe(0)
  sfx('play'); await settle()
  expect(started).toBeGreaterThan(0)
})

it('P2-03: a sound waiting for the audio to wake is dropped when sound is cut first', async () => {
  await unlock()
  pause(true); pause(false)
  started = 0
  sfx('win')
  pause(true); pause(false)
  await settle()
  expect(started).toBe(0)
})

// V0.9.0: background music
it('plays the Lobby music after the first press and crossfades to the table', async () => {
  preloadSound(); await settle()
  expect(requests.sort()).toEqual([...SOUNDS, 'lobby'].sort())
  expect(loops).toEqual([])
  await unlock()
  expect(playing()).toEqual(['lobby'])
  setMusic('gameplay'); await settle()
  expect(playing()).toEqual(['gameplay'])
  expect(loops[0]).toEqual({ name: 'lobby', until: 0.8, gains: [1, 0] })
  fire('click'); fire('click'); setMusic('gameplay'); await settle()
  expect(loops).toHaveLength(2)
  expect(requests.filter(name => name === 'lobby')).toHaveLength(1)
})

it('keeps one track when screens change faster than it loads', async () => {
  await unlock()
  setMusic('gameplay'); setMusic('lobby'); setMusic('gameplay'); await settle()
  expect(playing()).toEqual(['gameplay'])
  setMusic('lobby'); setMusic('gameplay'); await settle()
  expect(playing()).toEqual(['gameplay'])
})

it('switches music and effects on and off independently', async () => {
  await unlock()
  change({ music: false }); await settle()
  expect(playing()).toEqual([])
  expect(played('win')).toBe(true)
  change({ music: true, sfx: false }); await settle()
  expect(audible()).toBe(true)
  expect(played('win')).toBe(false)
  change({ music: false })
  expect(audio!.state).toBe('suspended')
  change({ music: true }); await settle()
  expect(audible()).toBe(true)
})

it('RC review P2: switching music off during a crossfade silences both tracks at once', async () => {
  await unlock()
  setMusic('gameplay'); await settle()
  expect(loops.map(loop => loop.until)).toEqual([0.8, null]) // the Lobby's is still fading out
  change({ music: false })
  expect(loops.map(loop => loop.until)).toEqual([0, 0])
  expect(audio!.state).toBe('running') // effects stay on
  change({ music: true }); await settle()
  expect(playing()).toEqual(['gameplay'])
  // Several quick changes leave several tracks fading.
  setMusic('lobby'); await settle(); setMusic('gameplay'); await settle()
  change({ music: false })
  expect(loops.every(loop => loop.until === 0)).toBe(true)
})

it('RC review: audio still waking or decoding never breaks a silence that began meanwhile', async () => {
  let request: Promise<unknown> | null = null
  const reasons: Record<string, [() => void, () => void]> = {
    mute: [() => audioOn(false), () => audioOn(true)],
    pause: [() => pause(true), () => pause(false)],
    hidden: [() => { page.hidden = true; fire('visibilitychange') }, () => { page.hidden = false; fire('visibilitychange') }],
    ad: [() => { request = requestAd('interstitial', 'match_exit', () => Promise.resolve(true)) }, () => ad('failed')],
  }
  const names = Object.keys(reasons)
  for (const first of names) for (const second of names.filter(name => name !== first)) {
    if (second === 'ad' && first !== 'mute') continue // no ad is requested while the game is paused or hidden
    const label = `${first} + ${second}`
    reset(); loops = []; await start()
    let open = () => {}
    const hold = () => { gate = new Promise(resolve => { open = resolve }) }
    // The first press: music and effects are still decoding when both reasons arrive.
    hold(); fire('pointerdown'); sfx('win'); await settle()
    reasons[first][0](); reasons[second][0]()
    started = 0
    open(); gate = null; await settle()
    expect([audio!.state, started], label).toEqual(['suspended', 0])
    // One ends, the other stays; then the audio is still waking when the first comes back.
    reasons[first][1](); await settle()
    expect(audio!.state, label).toBe('suspended')
    hold(); reasons[second][1](); await settle(); reasons[first][0]()
    open(); gate = null; await settle()
    expect([audio!.state, started], label).toEqual(['suspended', 0])
    reasons[first][1](); await settle(); await request; await settle()
    expect(audible(), label).toBe(true)
    expect(playing(), label).toEqual(['lobby'])
    expect(started, label).toBe(0)
  }
})

it('RC review: music switched off, or the screen changed, while it decodes starts nothing wrong', async () => {
  let open = () => {}
  gate = new Promise(resolve => { open = resolve })
  fire('pointerdown'); await settle()
  change({ music: false }); open(); gate = null; await settle()
  expect(loops).toEqual([])
  change({ music: true }); await settle()
  gate = new Promise(resolve => { open = resolve })
  setMusic('gameplay'); await settle(); pause(true); setMusic('lobby')
  open(); gate = null; await settle(); pause(false); await settle()
  expect(playing()).toEqual(['lobby'])
  expect(loops).toHaveLength(1)
})

it('holds the music for every reason to be silent, and resumes it only when the last one is gone', async () => {
  await unlock()
  audioOn(false); pause(true); page.hidden = true; fire('visibilitychange')
  expect(audible()).toBe(false)
  audioOn(true); await settle()
  expect(audible()).toBe(false)
  fire('pointerdown'); pause(false); await settle()
  expect(audible()).toBe(false)
  page.hidden = false; fire('visibilitychange'); await settle()
  expect(audible()).toBe(true)
  expect(loops).toHaveLength(1) // the same playback, from where it was
})

it('is silent from an ad request until the game may go on, whether the ad is shown or fails', async () => {
  await unlock()
  for (const ending of ['closed', 'failed']) {
    live = 0
    sfx('win')
    const request = requestAd('interstitial', 'match_exit', () => Promise.resolve(true))
    expect([live, audio!.state], ending).toEqual([0, 'suspended'])
    setMusic(ending === 'closed' ? 'gameplay' : 'lobby') // the screen may change behind the ad
    await settle()
    expect(audio!.state).toBe('suspended')
    if (ending === 'closed') ad('opened')
    ad(ending)
    await request; await settle()
    expect(audible(), ending).toBe(true)
    expect(playing()).toEqual([ending === 'closed' ? 'gameplay' : 'lobby'])
  }
})

it('stays silent when the platform starts muted, until it is unmuted', async () => {
  reset()
  await start(false)
  await unlock()
  sfx('win')
  expect([contexts, started]).toEqual([0, 0])
  audioOn(true)
  await unlock()
  expect(audible()).toBe(true)
})

it('O-15: makes no sound in code', () => {
  const code = readFileSync(new URL('./sound.ts', import.meta.url), 'utf8')
  expect(code).not.toMatch(/createOscillator|createBuffer\(|createPeriodicWave|ScriptProcessor|AudioWorklet/)
})
