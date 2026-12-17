// Thin Playgama Bridge adapter (@playgama/bridge, pinned), trimmed from The Merchant's Journey. The SDK script is the
// first script in index.html; main.tsx initialises it before anything renders (SDK required step 2). Outside a host
// the SDK runs its `mock` platform; if the script is missing or initialisation fails, the game runs standalone.
import { useSyncExternalStore } from 'react'
import { watchAds } from './ads'

type Callback<T> = (value: T) => void

/** The parts of the Bridge API the game uses, typed structurally so tests can supply a fake. */
export interface BridgeLike {
  initialize(): Promise<void>
  /** Labels the Bridge's own error reports and events with the build. Set before `initialize`. */
  gameVersion?: string | null
  /** Custom game events. Absent in older SDKs. */
  analytics?: { send(name: string, data?: Record<string, string | number | boolean>): unknown }
  setGameLoadingProgress?(percent: number): void
  EVENT_NAME: {
    AUDIO_STATE_CHANGED: string; PAUSE_STATE_CHANGED: string
    INTERSTITIAL_STATE_CHANGED?: string; REWARDED_STATE_CHANGED?: string
  }
  /** Advertisements; used only by ads.ts. */
  advertisement?: {
    readonly isInterstitialSupported: boolean
    readonly isRewardedSupported: boolean
    /** The latest state: `loading`, `opened`, `rewarded` (rewarded ads), `closed` or `failed`; null before the first ad. */
    readonly interstitialState: string | null
    readonly rewardedState: string | null
    showInterstitial(placement?: string): void
    showRewarded(placement?: string): void
    on(event: string, callback: Callback<string>): void
  }
  platform: {
    getServerTime?(): Promise<unknown>
    readonly id: string
    readonly language: string
    readonly isAudioEnabled: boolean
    readonly isPaused: boolean
    sendMessage(message: string, options?: Record<string, string>): Promise<unknown>
    on(event: string, callback: Callback<boolean>): void
  }
  storage: {
    get(keys: string[], tryParseJson?: boolean): Promise<unknown>
    set(keys: string[], values: unknown[]): Promise<void>
    /** Sends queued writes to the platform now instead of on Bridge's five-second timer. */
    flush?(): Promise<unknown>
  }
  device: { readonly type: string }
}

/** Bridge's own platform outside a supported host. */
export const MOCK_PLATFORM = 'mock'
const initTimeoutMs = 15_000

declare const __APP_VERSION__: string

let bridge: BridgeLike | null = null
export const activeBridge = () => bridge
/** Reads the pinned SDK's server clock. Missing or failing hosts provide no daily time. */
export async function trustedTimeMs(): Promise<number | null> {
  try {
    const value = await bridge?.platform.getServerTime?.()
    return typeof value === 'number' && Number.isSafeInteger(value) &&
      value >= 1_577_836_800_000 && value < 253_402_214_400_000 ? value : null
  } catch { return null }
}

/** True on a real host (Playgama, its Sandbox, the QA Tool). */
export const hosted = () => !!bridge && bridge.platform.id !== MOCK_PLATFORM

/** The host's language. The mock platform only repeats the browser's, which must not decide (Playgama 3.4.2). */
export const platformLanguage = () => hosted() ? bridge!.platform.language : null

/** Initialises the Bridge. Resolves to null, so the game runs standalone, when it is absent, fails or never answers. */
export async function initBridge(candidate: BridgeLike | undefined = (globalThis as { bridge?: BridgeLike }).bridge,
  timeoutMs = initTimeoutMs): Promise<BridgeLike | null> {
  if (!candidate) return null
  let timer: ReturnType<typeof setTimeout> | undefined
  try { candidate.gameVersion = __APP_VERSION__ } catch { /* a label only */ }
  try {
    await Promise.race([candidate.initialize(), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')), timeoutMs) })])
  } catch (error) {
    console.warn('Playgama Bridge unavailable; continuing standalone.', error)
    // Bridge covers the page with its loading screen until initialisation settles; never leave it over the game.
    try { candidate.setGameLoadingProgress?.(100) } catch { /* best effort */ }
    if (typeof document !== 'undefined') setTimeout(() => document.getElementById('loading-overlay')?.remove(), 1200)
    return null
  } finally {
    clearTimeout(timer)
  }
  bridge = candidate
  watchPlatformState(candidate)
  watchAds(candidate)
  return candidate
}

/** Reports loading progress (0–100) to the Bridge loading screen. */
export function reportLoadingProgress(percent: number) {
  try { bridge?.setGameLoadingProgress?.(percent) } catch { /* optional */ }
}

/** Sends one custom event on a real host. Analytics must never interrupt the game, so every failure is ignored. */
export function sendAnalytics(name: string, data: Record<string, string | number | boolean>) {
  // 2.5.3 returns nothing; a version that returns a Promise must not surface its rejection.
  try { if (hosted()) Promise.resolve(bridge?.analytics?.send(name, data)).catch(() => {}) } catch { /* optional */ }
}

let gameReadySent = false
/** Called once the title screen is drawn and accepts input (SDK required step 6). */
export function reportGameReady() {
  if (gameReadySent) return
  gameReadySent = true
  try { void bridge?.platform.sendMessage('game_ready')?.catch(() => {}) } catch { /* optional where unsupported */ }
}

// Platform pause and audio state (SDK required step 5), as a store React subscribes to.
export interface PlatformState { audioEnabled: boolean; paused: boolean }
let platformState: PlatformState = { audioEnabled: true, paused: false }
const listeners = new Set<() => void>()
function report(change: Partial<PlatformState>) {
  platformState = { ...platformState, ...change }
  for (const listener of listeners) listener()
}

function watchPlatformState(source: BridgeLike) {
  report({ audioEnabled: source.platform.isAudioEnabled !== false, paused: source.platform.isPaused === true })
  source.platform.on(source.EVENT_NAME.AUDIO_STATE_CHANGED, enabled => report({ audioEnabled: enabled !== false }))
  source.platform.on(source.EVENT_NAME.PAUSE_STATE_CHANGED, paused => report({ paused: paused === true }))
}

export const currentPlatformState = () => platformState
export function onPlatformState(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const usePlatformState = () => useSyncExternalStore(onPlatformState, currentPlatformState)

/** Hidden pages pause the game everywhere, including without the Bridge. */
export const usePageHidden = () => useSyncExternalStore(listener => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}, () => document.hidden)

/**
 * Phones and tablets get touch wording and no keyboard hints (Playgama 1.4.7). The Bridge's device type decides;
 * without the Bridge, a coarse primary pointer does.
 */
export function touchInput(): boolean {
  const type = bridge?.device.type
  if (type === 'mobile' || type === 'tablet') return true
  if (type === 'desktop' || type === 'tv') return false
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none) and (pointer: coarse)').matches
}

/** For tests. */
export function resetBridge() {
  bridge = null
  gameReadySent = false
  platformState = { audioEnabled: true, paused: false }
  listeners.clear()
}
