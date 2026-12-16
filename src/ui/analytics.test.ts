import { afterEach, expect, it, vi } from 'vitest'
import { initBridge, resetBridge, type BridgeLike } from '../platform/bridge'
import { forgetStart, markReady, resetAnalytics, track } from './analytics'

const bridge = (id: string, send?: (name: string, data?: object) => void) => ({
  initialize: () => Promise.resolve(), EVENT_NAME: { AUDIO_STATE_CHANGED: 'a', PAUSE_STATE_CHANGED: 'p' },
  platform: { id, language: 'en', isAudioEnabled: true, isPaused: false, sendMessage: () => Promise.resolve(), on() {} },
  storage: { get: () => Promise.resolve([]), set: () => Promise.resolve() }, device: { type: 'desktop' },
  ...(send ? { analytics: { send } } : {}),
}) as BridgeLike

afterEach(() => { resetBridge(); resetAnalytics(); vi.useRealTimers() })
const started = ['match_started', { game: 'hearts' }] as [string, { game: string }]

it('sends events with session counts and times through the Bridge', async () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  const send = vi.fn()
  const host = bridge('playgama', send)
  await initBridge(host)
  expect(host.gameVersion).toMatch(/^\d+\.\d+\.\d+$/)
  markReady()
  vi.advanceTimersByTime(4000)
  track(started)
  vi.advanceTimersByTime(3000)
  track(['first_human_action', { game: 'hearts' }], ['match_started', { game: 'president' }])
  forgetStart() // left and resumed: no misleading time from the start
  track(['first_human_action', { game: 'president' }])
  expect(send.mock.calls).toEqual([
    ['match_started', { game: 'hearts', session_match: 1, session_games: 1, ready_seconds: 4 }],
    ['first_human_action', { game: 'hearts', start_seconds: 3, ready_seconds: 7 }],
    ['match_started', { game: 'president', session_match: 2, session_games: 2, ready_seconds: 7 }],
    ['first_human_action', { game: 'president', ready_seconds: 7 }],
  ])
})

it('a missing, failing or mock Bridge never interrupts the game', async () => {
  expect(() => track(started)).not.toThrow()
  await initBridge(bridge('playgama'))
  expect(() => track(started)).not.toThrow()
  const failing = vi.fn(() => { throw Error('analytics down') })
  await initBridge(bridge('playgama', failing))
  expect(() => track(started)).not.toThrow()
  expect(failing).toHaveBeenCalledOnce()
  const mock = vi.fn()
  await initBridge(bridge('mock', mock))
  track(started)
  expect(mock).not.toHaveBeenCalled()
})
