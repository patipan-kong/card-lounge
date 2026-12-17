import { useEffect, useRef } from 'react'
import { adActive, canPlay } from '../platform/ads'
import { trustedTimeMs } from '../platform/bridge'
import { dailyClock } from '../platform/daily-time'
import { storageFailed } from '../platform/storage'
import { settleDaily } from '../profile/engagement'
import { getSave, saveWritable } from '../profile/save'
import { commit } from './analytics'

export function useDailyReward(active: boolean, announce: (coins: number) => void) {
  const clock = useRef<ReturnType<typeof dailyClock> | null>(null)
  clock.current ??= dailyClock(trustedTimeMs)
  const started = useRef(false)
  const callback = useRef(announce)
  callback.current = announce

  useEffect(() => {
    if (!active) { clock.current!.suspend(); return }
    if (!saveWritable() || storageFailed()) return
    let disposed = false, checking = false, failures = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = async (source: 'startup' | 'resume' | 'midnight' | 'retry') => {
      if (disposed || checking || !saveWritable() || storageFailed()) return
      clearTimeout(timer)
      checking = true
      const sample = await clock.current!.check()
      checking = false
      if (disposed || !canPlay() || adActive() || !saveWritable() || storageFailed()) return
      if (!sample) {
        if (failures++ < 2) timer = setTimeout(() => void check('retry'), failures * 15_000)
        return
      }
      failures = 0
      const before = getSave()
      const result = settleDaily(before, sample.day)
      if (result.save !== before) {
        commit(() => ({ save: result.save, events: result.coins ? [['daily_login_rewarded', { coins: result.coins, source }]] : [] }), true)
        if (result.coins) callback.current(result.coins)
      }
      timer = setTimeout(() => void check('midnight'), sample.nextCheck)
    }
    const retry = () => { failures = 0; void check('resume') }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clock.current!.suspend()
      retry()
    }
    void check(started.current ? 'resume' : 'startup')
    started.current = true
    window.addEventListener('online', retry)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      disposed = true
      clearTimeout(timer)
      window.removeEventListener('online', retry)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [active])
}
