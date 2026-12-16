import { afterEach, describe, expect, it, vi } from 'vitest'
import { legalActions as crazyEightsLegal } from '../games/crazy-eights/rules'
import { initBridge, resetBridge, type BridgeLike } from '../platform/bridge'
import { initStorage, readKey, resetStorage } from '../platform/storage'
import { newSavedMatch, crazyEightsDriver } from '../match/session'
import { recordStep, startMatch } from '../profile/journey'
import { defaultSave, getSave, parseSave, resetSave } from '../profile/save'
import { commit, forgetStart, markReady, resetAnalytics, track } from './analytics'

const bridge = (id: string, send?: (name: string, data?: object) => void) => ({
  initialize: () => Promise.resolve(), EVENT_NAME: { AUDIO_STATE_CHANGED: 'a', PAUSE_STATE_CHANGED: 'p' },
  platform: { id, language: 'en', isAudioEnabled: true, isPaused: false, sendMessage: () => Promise.resolve(), on() {} },
  storage: { get: () => Promise.resolve([]), set: () => Promise.resolve() }, device: { type: 'desktop' },
  ...(send ? { analytics: { send } } : {}),
}) as BridgeLike

afterEach(() => { resetBridge(); resetAnalytics(); resetStorage(); resetSave(); vi.useRealTimers() })
const settled = () => new Promise(resolve => setTimeout(resolve))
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
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(4))
  // The first action and its batch wait for storage; their times are still those of the action.
  expect([...send.mock.calls].sort((a, b) => a[1].ready_seconds - b[1].ready_seconds)).toEqual([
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

it('P3-01 an analytics call that rejects causes no unhandled rejection', async () => {
  const unhandled = vi.fn()
  process.on('unhandledRejection', unhandled)
  // Not vi.fn: a spy handles the rejection itself and would hide the defect.
  let sent = 0
  const send = () => { sent++; return Promise.reject(Error('analytics down')) }
  await initBridge({ ...bridge('playgama'), analytics: { send } })
  expect(() => track(started)).not.toThrow()
  await settled()
  await settled()
  process.off('unhandledRejection', unhandled)
  expect(sent).toBe(1)
  expect(unhandled).not.toHaveBeenCalled()
})

describe('P2-04 the first human action is saved before it is reported', () => {
  const KEY = 'card-lounge/save'
  const acted = (text: string | null | undefined) => text ? parseSave(text).save.matches['crazy-eights']?.track?.acted : undefined
  /** A Crazy Eights match on the human's turn, started through the same steps as the app. */
  function startOnHumanTurn() {
    commit(save => startMatch(save, newSavedMatch('quick', 3).match, 'play_now'), true)
    for (let match = getSave().matches['crazy-eights']!; crazyEightsDriver.aiToAct(match); match = getSave().matches['crazy-eights']!) {
      commit(save => recordStep(save, 'crazy-eights', crazyEightsDriver.aiStep(match).match, null), false)
    }
  }
  /** Plays the human's first legal action as the table does: an ordinary step, not a save point of its own. */
  function act() {
    const match = getSave().matches['crazy-eights']!
    const action = crazyEightsLegal(match.state, 0)[0]
    const step = crazyEightsDriver.humanAction(match, action)
    expect(step.meaningful).toBe(false)
    commit(save => recordStep(save, 'crazy-eights', step.match, action), step.meaningful)
  }
  const firstActions = (send: ReturnType<typeof vi.fn>) => send.mock.calls.filter(([name]) => name === 'first_human_action').length

  it('local storage holds the action at once, so a closed page cannot repeat the event', async () => {
    const stored = new Map<string, string>()
    resetStorage({ read: key => stored.get(key) ?? null, write: (key, value) => { stored.set(key, value) } })
    const whenSent: unknown[] = []
    const send = vi.fn((name: string) => { if (name === 'first_human_action') whenSent.push(acted(stored.get(KEY))) })
    await initBridge(bridge('playgama', send))
    startOnHumanTurn()
    act()
    const snapshot = stored.get(KEY)! // the page closes here: no throttle, no pagehide
    expect(acted(snapshot)).toBe(true)
    await settled()
    expect(whenSent).toEqual([true])
    resetSave(parseSave(snapshot).save)
    for (let i = 0; i < 12; i++) {
      const match = getSave().matches['crazy-eights']!
      if (match.state.phase !== 'playing') break
      if (crazyEightsDriver.aiToAct(match)) commit(save => recordStep(save, 'crazy-eights', crazyEightsDriver.aiStep(match).match, null), false)
      else { const action = crazyEightsLegal(match.state, 0)[0]; commit(save => recordStep(save, 'crazy-eights', crazyEightsDriver.humanAction(match, action).match, action), false) }
    }
    await settled()
    expect(firstActions(send)).toBe(1)
  })

  /** Like Bridge 2.5.1: `set` queues, `flush` hands the queue to the platform. */
  async function hosted(flushing: () => Promise<void>) {
    const platform: { value: string | null } = { value: null }
    let pending: string | null = null
    const send = vi.fn()
    const host = { ...bridge('playgama', send), storage: {
      get: () => Promise.resolve([platform.value]),
      set: (_: string[], values: unknown[]) => Promise.resolve().then(() => { pending = values[0] as string }),
      flush: async () => { await flushing(); platform.value = pending },
    } } as BridgeLike
    await initBridge(host)
    await initStorage(host)
    startOnHumanTurn()
    return { platform, send }
  }

  it('hosted storage receives the save before the event is sent', async () => {
    let release = () => {}
    const { platform, send } = await hosted(() => new Promise(resolve => { release = resolve }))
    act()
    expect(acted(readKey(KEY))).toBe(true)
    await settled()
    expect(firstActions(send)).toBe(0) // the platform has not confirmed; closing now loses the event, not the order
    release()
    await settled()
    expect(acted(platform.value)).toBe(true)
    expect(firstActions(send)).toBe(1)
  })

  it('a storage failure or a platform that never answers delays the event but does not lose it', async () => {
    const failing = await hosted(() => Promise.reject(Error('offline')))
    act()
    await settled()
    expect(firstActions(failing.send)).toBe(1)
    resetBridge(); resetStorage(); resetSave(defaultSave())
    const silent = await hosted(() => new Promise(() => {}))
    vi.useFakeTimers()
    act()
    await vi.advanceTimersByTimeAsync(2900)
    expect(firstActions(silent.send)).toBe(0)
    await vi.advanceTimersByTimeAsync(200)
    expect(firstActions(silent.send)).toBe(1)
  })
})
