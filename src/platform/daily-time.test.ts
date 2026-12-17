import { afterEach, expect, it, vi } from 'vitest'
import { DAY_MS, settleDaily } from '../profile/engagement'
import { defaultSave } from '../profile/save'
import { dailyClock, readDailyTime } from './daily-time'

afterEach(() => vi.useRealTimers())

it('fails safely on rejection, a timeout and a late response', async () => {
  vi.useFakeTimers()
  expect(await readDailyTime(async () => { throw Error('offline') })).toBeNull()
  let resolve!: (time: number) => void
  const result = readDailyTime(() => new Promise(ok => { resolve = ok }), 5)
  await vi.advanceTimersByTimeAsync(5)
  expect(await result).toBeNull()
  resolve(20_000 * DAY_MS)
  expect(await result).toBeNull()
})

it('coalesces a request, recovers after unavailable time and detects a clock jump', async () => {
  let elapsed = 0
  const utc = 20_804 * DAY_MS
  const read = vi.fn<() => Promise<number | null>>().mockResolvedValueOnce(null)
    .mockResolvedValueOnce(utc - 500).mockResolvedValueOnce(utc + 250).mockResolvedValueOnce(utc + DAY_MS)
  const clock = dailyClock(read, () => elapsed)
  expect(await clock.check()).toBeNull()
  const a = clock.check(), b = clock.check()
  expect(a).toBe(b)
  expect(await a).toEqual({ day: 20_803, nextCheck: 750 })
  elapsed = 750
  expect(await clock.check()).toMatchObject({ day: 20_804 })
  expect(await clock.check()).toBeNull()
  expect(read).toHaveBeenCalledTimes(4)
})

it('re-anchors after sleep across UTC midnight and grants the next gift without a reload', async () => {
  const utc = 20_804 * DAY_MS
  let time: number | null = utc - 4 * 60 * 60 * 1000
  const clock = dailyClock(async () => time, () => 500)
  const before = settleDaily(defaultSave(), (await clock.check())!.day).save
  expect(before.profile.coins).toBe(50)

  clock.suspend()
  time = null
  expect(await clock.check()).toBeNull()
  time = utc + 4 * 60 * 60 * 1000
  const next = settleDaily(before, (await clock.check())!.day)
  expect(next.coins).toBe(50)
  expect(next.save.profile).toMatchObject({ coins: 100, engagement: { lastDailyUtcDay: 20_804 } })
  clock.suspend()
  expect(settleDaily(next.save, (await clock.check())!.day).save).toBe(next.save)

  clock.suspend()
  time = utc - DAY_MS
  expect(await clock.check()).toBeNull()
  time = utc + 4 * 60 * 60 * 1000
  expect(settleDaily(next.save, (await clock.check())!.day).save).toBe(next.save)
})

it('uses a fresh sample after suspension even if a pre-sleep request is still pending', async () => {
  const utc = 20_804 * DAY_MS
  let resolve!: (time: number) => void
  const read = vi.fn<() => Promise<number | null>>()
    .mockImplementationOnce(() => new Promise(ok => { resolve = ok }))
    .mockResolvedValueOnce(utc + 500)
  const clock = dailyClock(read)
  const stale = clock.check()
  clock.suspend()
  expect(await clock.check()).toMatchObject({ day: 20_804 })
  resolve(utc - 500)
  expect(await stale).toBeNull()
})
