import { afterEach, describe, expect, it, vi } from 'vitest'
import { automaticLanguage } from '../i18n/languages'
import { en } from '../i18n/en'
import { th } from '../i18n/th'
import { currentPlatformState, hosted, initBridge, platformLanguage, reportGameReady, resetBridge, type BridgeLike } from './bridge'
import { initStorage, persistNow, readKey, resetStorage, storageFailed, writeKey } from './storage'

function fakeBridge(overrides: Partial<{ initialize: () => Promise<void>; get: () => Promise<unknown>; id: string; paused: boolean }> = {}) {
  const handlers = new Map<string, (value: boolean) => void>()
  const sent: string[] = []
  const stored: [string[], unknown[]][] = []
  const bridge: BridgeLike = {
    initialize: overrides.initialize ?? (() => Promise.resolve()),
    EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause' },
    platform: {
      id: overrides.id ?? 'playgama', language: 'th', isAudioEnabled: false, isPaused: overrides.paused ?? false,
      sendMessage: message => { sent.push(message); return Promise.resolve() },
      on: (event, callback) => { handlers.set(event, callback) },
    },
    storage: {
      get: overrides.get ?? (() => Promise.resolve(['{"saved":1}'])),
      set: (keys, values) => { stored.push([keys, values]); return Promise.resolve() },
      flush: () => Promise.resolve(),
    },
    device: { type: 'mobile' },
  }
  return { bridge, handlers, sent, stored }
}

afterEach(() => { resetBridge(); resetStorage() })

describe('Bridge adapter', () => {
  it('runs standalone without the Bridge', async () => {
    expect(await initBridge(undefined)).toBeNull()
    expect(hosted()).toBe(false)
  })

  it('falls back to standalone when initialisation never finishes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { bridge } = fakeBridge({ initialize: () => new Promise(() => {}) })
    expect(await initBridge(bridge, 20)).toBeNull()
  })

  it('applies the start-up audio and pause states, then follows their events', async () => {
    const { bridge, handlers } = fakeBridge({ paused: true })
    expect(await initBridge(bridge)).toBe(bridge)
    expect(hosted()).toBe(true)
    expect(currentPlatformState()).toEqual({ audioEnabled: false, paused: true })
    handlers.get('pause')!(false)
    expect(currentPlatformState().paused).toBe(false)
    handlers.get('pause')!(true)
    expect(currentPlatformState().paused).toBe(true)
    handlers.get('audio')!(true)
    expect(currentPlatformState().audioEnabled).toBe(true)
  })

  it('sends game_ready once', async () => {
    const { bridge, sent } = fakeBridge()
    await initBridge(bridge)
    reportGameReady()
    reportGameReady()
    expect(sent).toEqual(['game_ready'])
  })
})

describe('storage', () => {
  it('reads all keys through the Bridge once and writes through it', async () => {
    const { bridge, stored } = fakeBridge()
    await initStorage(bridge)
    expect(readKey('card-lounge/save')).toBe('{"saved":1}')
    writeKey('card-lounge/save', '{"saved":2}')
    expect(await persistNow()).toBe(true)
    expect(stored).toEqual([[['card-lounge/save'], ['{"saved":2}']]])
  })

  it('writes nothing for the session when the platform cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { bridge, stored } = fakeBridge({ get: () => Promise.reject(Error('offline')) })
    await initStorage(bridge)
    expect(storageFailed()).toBe(true)
    writeKey('card-lounge/save', '{"fresh":true}')
    expect(stored).toEqual([])
  })
})

describe('language', () => {
  it('EC-12 explains who leads if the last player went out in both President help catalogs', () => {
    expect(en['howto.pr.4']).toContain('If they went out, the next active player clockwise leads.')
    expect(th['howto.pr.4']).toContain('หากลงหมดมือแล้ว ผู้เล่นคนถัดไปตามเข็มนาฬิกาที่ยังมีไพ่จะเป็นผู้เริ่ม')
  })

  it('Automatic follows a real host and ignores the mock platform, which repeats the browser', async () => {
    expect(automaticLanguage(platformLanguage())).toBe('en')
    await initBridge(fakeBridge({ id: 'mock' }).bridge)
    expect(automaticLanguage(platformLanguage())).toBe('en')
    await initBridge(fakeBridge().bridge)
    expect(automaticLanguage(platformLanguage())).toBe('th')
  })

  it('the Thai catalog has every English key and keeps the placeholders', () => {
    expect(Object.keys(th).sort()).toEqual(Object.keys(en).sort())
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
      expect(placeholders(th[key]), key).toEqual(placeholders(en[key]))
    }
  })
})
