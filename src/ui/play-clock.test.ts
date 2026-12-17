import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('../platform/storage', () => ({ readKey: () => null, writeKey: vi.fn(), persistNow: async () => true }))
import { newSavedMatch } from '../match/session'
import { startMatch } from '../profile/journey'
import { defaultSave, getSave, resetSave } from '../profile/save'
import { writeKey } from '../platform/storage'
import { openPlayClock, runPlayClock, saveNow, withPlayTime } from './play-clock'

let clock = 0
const total = () => getSave().matches['crazy-eights']!.activeMs
beforeEach(() => {
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.mocked(writeKey).mockClear()
  resetSave(startMatch(defaultSave(), newSavedMatch('quick', 3).match, 'setup').save)
  openPlayClock('crazy-eights')
})

it('adds only the time the clock was running, each moment once', () => {
  runPlayClock(true); clock += 4000; saveNow(); saveNow()
  expect(total()).toBe(4000)
  clock += 1000; runPlayClock(false); clock += 60_000; saveNow()
  expect(total()).toBe(5000)
  runPlayClock(true); clock += 0.6; saveNow(); clock += 0.6; saveNow()
  expect(total()).toBe(5001)
})

it('writes at once what was played when the page is hidden, and nothing when nothing changed', () => {
  runPlayClock(true); clock += 2500; saveNow()
  expect(JSON.parse(vi.mocked(writeKey).mock.lastCall![1]).matches['crazy-eights'].activeMs).toBe(2500)
  runPlayClock(false); saveNow()
  expect(writeKey).toHaveBeenCalledTimes(1)
})

it('carries nothing over to another table, and time without a match is dropped', () => {
  runPlayClock(true); clock += 9000; runPlayClock(false)
  openPlayClock('hearts'); clock += 9000
  expect(withPlayTime(getSave())).toBe(getSave())
  runPlayClock(true); clock += 9000; saveNow()
  expect(total()).toBe(0)
})
