import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initBridge, resetBridge, type BridgeLike } from '../platform/bridge'
import { getSave, resetSave, updateSave } from '../profile/save'
import { CARD_GAP_MS, initSound, resetSound, sfx, SOUNDS } from './sound'

const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
const node = () => ({ connect() {}, disconnect() {}, gain: param(), frequency: param() })
let started = 0, contexts = 0, suspended = 0

class FakeAudio {
  state = 'running'; currentTime = 0; sampleRate = 100; destination = {}
  constructor() { contexts++ }
  createGain = node
  createBiquadFilter = node
  createBuffer = () => ({ getChannelData: () => new Float32Array(20) })
  createOscillator = () => ({ ...node(), start() { started++ }, stop() {} })
  createBufferSource = this.createOscillator
  resume = () => { this.state = 'running'; return Promise.resolve() }
  suspend = () => { this.state = 'suspended'; suspended++; return Promise.resolve() }
}

type Listener = (event: { target: unknown }) => void
const listeners: Record<string, Listener[]> = {}
const page = { hidden: false, addEventListener: (type: string, listener: Listener) => (listeners[type] ??= []).push(listener) }
const fire = (type: string) => listeners[type].forEach(listener => listener({ target: null }))
const platform: Record<string, (value: boolean) => void> = {}
const played = (...sounds: (typeof SOUNDS)[number][]) => { started = 0; sounds.forEach(sfx); return started > 0 }
const setSfx = (on: boolean) => updateSave(save => ({ ...save, profile: { ...save.profile, settings: { ...save.profile.settings, sfx: on } } }), true)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  vi.stubGlobal('AudioContext', FakeAudio)
  vi.stubGlobal('document', page)
  started = contexts = suspended = 0
  page.hidden = false
  await initBridge({
    initialize: () => Promise.resolve(), EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause' },
    platform: { id: 'playgama', language: 'en', isAudioEnabled: true, isPaused: false, sendMessage: () => Promise.resolve(),
      on: (event: string, callback: (value: boolean) => void) => { platform[event] = callback } },
    storage: { get: () => Promise.resolve([]), set: () => Promise.resolve() }, device: { type: 'desktop' },
  } as BridgeLike)
  initSound(page as unknown as Document)
})
afterEach(() => {
  for (const type in listeners) delete listeners[type]
  resetSound(); resetBridge(); resetSave(); vi.unstubAllGlobals(); vi.useRealTimers()
})

it('creates no audio and makes no sound before the player acts', () => {
  expect(played(...SOUNDS)).toBe(false)
  expect(contexts).toBe(0)
  fire('pointerdown'); fire('keydown')
  expect(contexts).toBe(1)
  for (const sound of SOUNDS) { vi.advanceTimersByTime(CARD_GAP_MS); expect(played(sound), sound).toBe(true) }
})

it('is silent when switched off, hidden, muted or paused, and stops what was sounding', () => {
  fire('pointerdown')
  const off: [string, () => void, () => void][] = [
    ['setting', () => setSfx(false), () => setSfx(true)],
    ['hidden', () => { page.hidden = true; fire('visibilitychange') }, () => { page.hidden = false; fire('visibilitychange') }],
    ['mute', () => platform.audio(false), () => platform.audio(true)],
    ['pause', () => platform.pause(true), () => platform.pause(false)],
  ]
  for (const [name, stop, resume] of off) {
    suspended = 0
    stop()
    expect(played('win'), name).toBe(false)
    if (name !== 'setting') expect(suspended, name).toBe(1)
    resume()
    fire('pointerdown')
    expect(played('win'), name).toBe(true)
  }
  expect(getSave().profile.settings.sfx).toBe(true)
})

it('merges card sounds that come too close together, but not a result', () => {
  fire('pointerdown')
  expect(played('play')).toBe(true)
  expect(played('draw', 'play', 'pair')).toBe(false)
  expect(played('round')).toBe(true)
  vi.advanceTimersByTime(CARD_GAP_MS)
  expect(played('play')).toBe(true)
})

it('never interrupts the game when audio is missing or broken', () => {
  vi.stubGlobal('AudioContext', undefined)
  expect(() => { fire('pointerdown'); sfx('play') }).not.toThrow()
  vi.stubGlobal('AudioContext', class extends FakeAudio { createGain = () => { throw Error('broken') } })
  expect(() => { fire('pointerdown'); sfx('win') }).not.toThrow()
})
