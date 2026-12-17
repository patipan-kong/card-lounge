import { DAY_MS } from '../profile/engagement'

export async function readDailyTime(read: () => Promise<number | null>, timeoutMs = 3000) {
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(read),
      new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), timeoutMs) }),
    ])
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

/** Bridge 2.5.3 may return a cached server offset applied to the device clock. */
export function dailyClock(read: () => Promise<number | null>, monotonic = () => performance.now()) {
  let anchor: { time: number; elapsed: number } | undefined
  let pending: Promise<{ day: number; nextCheck: number } | null> | undefined
  let suspension = 0
  let allowForward = false

  const sample = async (started: number) => {
    const time = await readDailyTime(read)
    if (time === null || started !== suspension) return null
    const elapsed = monotonic()
    const drift = anchor ? time - anchor.time - (elapsed - anchor.elapsed) : 0
    if (drift < -120_000 || (drift > 120_000 && !allowForward)) return null
    if (!anchor || drift > 120_000) anchor = { time, elapsed }
    allowForward = false
    return { day: Math.floor(time / DAY_MS), nextCheck: DAY_MS - time % DAY_MS + 250 }
  }

  return {
    check() {
      if (pending) return pending
      const request = sample(suspension).finally(() => { if (pending === request) pending = undefined })
      return pending = request
    },
    suspend() {
      // Some browsers stop their monotonic clock during sleep. Use a fresh Bridge sample on return.
      suspension++
      pending = undefined
      allowForward = true
    },
  }
}
