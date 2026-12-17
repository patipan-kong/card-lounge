// Advertisements through the Bridge: one request at a time, for both kinds (A-66). A request locks the game from the press
// until the ad has ended and the platform has resumed the game, so nothing can happen behind an ad.
//
// Bridge events carry no request id. A request therefore starts with `loading`, and anything that does not follow it in
// order is ignored: an event with no request waiting, a repeated ending, or a reward for an ad that never opened. Two
// requests of the same kind cannot be told apart beyond that (docs/architecture.md).
//
// There is no time limit on loading or watching: a slow ad may still open. An ad that the platform never ends keeps the
// game locked until the page is reloaded; everything earned is saved before the request.
import { useSyncExternalStore } from 'react'
import { activeBridge, currentPlatformState, hosted, onPlatformState, type BridgeLike } from './bridge'

export type AdKind = 'interstitial' | 'rewarded'
export type AdPlacement = 'round_continue' | 'match_exit' | 'double_coins'
/** `shown`: it opened. `failed`: the Bridge ended the request before that, also when it only held the ad back. The others
 * never became an ad: the save was not safe, the game was paused or hidden by the time it was, the Bridge ignored the call
 * (or another ad was running), or the call threw. */
export type AdOutcome = 'shown' | 'failed' | 'unsaved' | 'paused' | 'ignored' | 'error'

interface Request {
  kind: AdKind
  /** Another ad was already running: this request only waits for it to end. */
  foreign: boolean
  loading: boolean
  opened: boolean
  rewarded: boolean
  ended: boolean
  /** The Bridge is being called now: before any of its events, and never for a request that was skipped. */
  onRequested?: () => void
  onOpened?: () => void
  onRewarded?: () => void
  end: (outcome: AdOutcome) => void
}
type Hooks = Pick<Request, 'onRequested' | 'onOpened' | 'onRewarded'>

let locked = false
let request: Request | null = null
const listeners = new Set<() => void>()
function setLocked(value: boolean) {
  locked = value
  for (const listener of listeners) listener()
}

/** True from a request's start until the game may go on. */
export const adActive = () => locked
export function onAdActive(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const useAdActive = () => useSyncExternalStore(onAdActive, adActive)

const sdk = () => hosted() ? activeBridge()?.advertisement : undefined
export function adSupported(kind: AdKind): boolean {
  try {
    const ads = sdk()
    return (kind === 'rewarded' ? ads?.isRewardedSupported : ads?.isInterstitialSupported) === true
  } catch { return false }
}

const stateOf = (kind: AdKind) => {
  try { return (kind === 'rewarded' ? sdk()?.rewardedState : sdk()?.interstitialState) ?? null } catch { return null }
}
const running = (state: string | null) => state === 'loading' || state === 'opened' || state === 'rewarded'

function onState(kind: AdKind, state: string | null) {
  const current = request
  if (!current || current.ended || current.kind !== kind) return
  if (state === 'loading') current.loading = true
  else if (!current.loading && !current.foreign) return
  else if (state === 'opened' && !current.opened) {
    current.opened = true
    if (!current.foreign) current.onOpened?.()
  } else if (state === 'rewarded' && current.opened && !current.rewarded) {
    // Not the end: the ad is still on screen until `closed`.
    current.rewarded = true
    if (!current.foreign) current.onRewarded?.()
  } else if (state === 'closed' || state === 'failed') {
    current.ended = true
    current.end(current.foreign ? 'ignored' : current.opened ? 'shown' : 'failed')
  }
}

/** Catches an ending whose event was missed. Only an ending: a reward counts only as an event. */
function reconcile() {
  if (!request || request.ended || !(request.loading || request.foreign)) return
  const state = stateOf(request.kind)
  if (state === 'closed' || state === 'failed') onState(request.kind, state)
}

/** Called once the Bridge is ready, so the listeners are in place before any request. */
export function watchAds(bridge: BridgeLike) {
  const { INTERSTITIAL_STATE_CHANGED, REWARDED_STATE_CHANGED } = bridge.EVENT_NAME
  try {
    if (INTERSTITIAL_STATE_CHANGED) bridge.advertisement?.on(INTERSTITIAL_STATE_CHANGED, state => onState('interstitial', state))
    if (REWARDED_STATE_CHANGED) bridge.advertisement?.on(REWARDED_STATE_CHANGED, state => onState('rewarded', state))
  } catch (error) { console.warn('Advertisement events unavailable.', error) }
}

/** The platform is not holding the game, and the page is visible. Read live: what React last drew may be older. */
export const canPlay = () => !currentPlatformState().paused && !globalThis.document?.hidden

/** Waits until the game can be played. The Bridge reports the end of an ad just before it resumes,
 * and a window that lost the focus to an ad stays paused until it has it back. */
function playable(): Promise<void> {
  return new Promise(resolve => {
    queueMicrotask(() => {
      if (canPlay()) return resolve()
      const check = () => {
        if (!canPlay()) return
        stop()
        globalThis.document?.removeEventListener('visibilitychange', check)
        resolve()
      }
      const stop = onPlatformState(check)
      globalThis.document?.addEventListener('visibilitychange', check)
    })
  })
}

function show(kind: AdKind, placement: AdPlacement, hooks: Hooks): Promise<AdOutcome> {
  return new Promise(resolve => {
    // Saving takes time, and the platform may have paused the game since the press.
    if (!canPlay()) return resolve('paused')
    const ads = sdk()
    if (!ads) return resolve('ignored')
    const busy = (['interstitial', 'rewarded'] as const).find(other => running(stateOf(other)))
    const current: Request = { kind: busy ?? kind, foreign: !!busy, loading: false, opened: false, rewarded: false, ended: false, ...hooks, end: resolve }
    request = current
    if (busy) return
    hooks.onRequested?.()
    try {
      if (kind === 'rewarded') ads.showRewarded(placement)
      else ads.showInterstitial(placement)
    } catch (error) {
      console.warn('Advertisement request failed.', error)
      // It may have thrown after starting one; then its ending still decides.
      if (!current.ended && !(current.loading && running(stateOf(kind)))) { current.ended = true; resolve('error') }
      return
    }
    if (current.ended || current.loading) return
    // No event during the call. Either the call was ignored, or the state says what the events did not.
    if (running(stateOf(kind))) {
      current.loading = true
      onState(kind, stateOf(kind))
    } else { current.ended = true; resolve('ignored') }
  })
}

/**
 * Requests one ad. Returns null when a request is already active or the game is paused or hidden, otherwise a
 * promise of how it ended, resolved exactly once and only when the game may go on. `save` runs after the lock is taken; without a confirmed save no ad is shown.
 */
export function requestAd(kind: AdKind, placement: AdPlacement, save: () => Promise<boolean>,
  hooks: Hooks = {}): Promise<AdOutcome> | null {
  if (locked || !canPlay()) return null
  setLocked(true)
  return (async () => {
    const recheck = () => reconcile()
    const stop = onPlatformState(recheck)
    globalThis.document?.addEventListener('visibilitychange', recheck)
    let outcome: AdOutcome = 'error'
    try {
      outcome = await save().catch(() => false) ? await show(kind, placement, hooks) : 'unsaved'
    } finally {
      stop()
      globalThis.document?.removeEventListener('visibilitychange', recheck)
      request = null
      // An ad in a frame keeps the focus when it closes; the Bridge counts that as a pause.
      if (outcome === 'shown') try { globalThis.window?.focus() } catch { /* optional */ }
      await playable()
      setLocked(false)
    }
    return outcome
  })()
}

/** For tests. */
export function resetAds() {
  locked = false
  request = null
  listeners.clear()
}
