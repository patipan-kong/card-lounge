import { afterEach, expect, it, vi } from 'vitest'
import { DAY_MS } from '../profile/engagement'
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
  expect(await clock()).toBeNull()
  const a = clock(), b = clock()
  expect(a).toBe(b)
  expect(await a).toEqual({ day: 20_803, nextCheck: 750 })
  elapsed = 750
  expect(await clock()).toMatchObject({ day: 20_804 })
  expect(await clock()).toBeNull()
  expect(read).toHaveBeenCalledTimes(4)
})
