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
  const sample = async () => {
    const time = await readDailyTime(read)
    if (time === null) return null
    const elapsed = monotonic()
    if (anchor && Math.abs(time - anchor.time - (elapsed - anchor.elapsed)) > 120_000) return null
    anchor ??= { time, elapsed }
    return { day: Math.floor(time / DAY_MS), nextCheck: DAY_MS - time % DAY_MS + 250 }
  }
  return () => pending ??= sample().finally(() => { pending = undefined })
}
