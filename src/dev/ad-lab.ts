// Development only: a pretend host with pretend ads, so that advertisements can be played through without Playgama.
// `npm run dev`, then open /?ads. main.tsx imports this file only in development; scripts/package.mjs refuses a build that
// contains it. It follows the order of states in Bridge 2.5.3, not the look or the timing of real ads.
import type { BridgeLike } from '../platform/bridge'

type Kind = 'interstitial' | 'rewarded'
type Mode = 'play' | 'fail' | 'silent'

export function labBridge(force = false): BridgeLike | undefined {
  if (!force && !new URLSearchParams(location.search).has('ads')) return undefined
  const handlers = new Map<string, ((value: never) => void)[]>()
  const emit = (event: string, value: unknown) => { for (const handler of handlers.get(event) ?? []) handler(value as never) }
  const states: Record<Kind, string | null> = { interstitial: null, rewarded: null }
  const readyAt = performance.now()
  let mode: Mode = 'play', spaced = false, paused = false, interstitialClosedAt = -Infinity

  const panel = document.createElement('details')
  panel.id = 'ad-lab'
  panel.style.cssText = 'position:fixed;z-index:1000;left:4px;top:40%;max-width:230px;padding:4px 8px;border-radius:8px;background:#101820e6;color:#fff;font:12px/1.5 sans-serif'
  panel.innerHTML = `<summary style="cursor:pointer">AD LAB</summary>
    <label><input type="radio" name="lab" value="play" checked> โฆษณาเล่นได้ / plays</label><br>
    <label><input type="radio" name="lab" value="fail"> ไม่มีโฆษณา / no ad</label><br>
    <label><input type="radio" name="lab" value="silent"> ค้างตอนโหลด / stuck loading</label><br>
    <label><input type="checkbox" name="spaced"> เว้น 30 วิแรก และห่าง 60 วิ / Bridge spacing</label>
    <pre style="margin:4px 0 0;max-height:130px;overflow:auto;white-space:pre-wrap;font-size:10px"></pre>`
  panel.addEventListener('change', event => {
    const input = event.target as HTMLInputElement
    if (input.name === 'spaced') spaced = input.checked
    else mode = input.value as Mode
  })
  document.body.append(panel)
  const write = (line: string) => { panel.querySelector('pre')!.prepend(line + '\n') }

  const setPaused = (value: boolean) => {
    paused = value
    emit('audio', !value)
    emit('pause', value)
  }
  const set = (kind: Kind, state: string) => {
    if (states[kind] === state) return
    states[kind] = state
    write(`${kind}: ${state}`)
    emit(kind, state)
  }
  const show = (kind: Kind, placement?: string) => {
    if ([states.interstitial, states.rewarded].some(state => state === 'loading' || state === 'opened' || state === 'rewarded')) return
    write(`request ${kind} (${placement})`)
    set(kind, 'loading')
    const now = performance.now()
    const held = spaced && kind === 'interstitial' && (now - readyAt < 30_000 || now - interstitialClosedAt < 60_000)
    if (held) return set(kind, 'failed')
    if (mode === 'silent') return
    setTimeout(() => {
      if (mode === 'fail') return set(kind, 'failed')
      set(kind, 'opened')
      setPaused(true)
      const ad = document.createElement('div')
      ad.id = 'lab-ad'
      ad.style.cssText = 'position:fixed;inset:0;z-index:999;display:grid;place-content:center;gap:14px;background:#16213e;color:#fff;font:20px sans-serif;text-align:center'
      const close = (text: string, rewarded: boolean) => {
        const button = document.createElement('button')
        button.textContent = text
        button.style.cssText = 'padding:12px 22px;font-size:17px'
        button.onclick = () => {
          ad.remove()
          if (rewarded) set(kind, 'rewarded')
          set(kind, 'closed')
          if (kind === 'interstitial') interstitialClosedAt = performance.now()
          setPaused(false)
        }
        ad.append(button)
      }
      ad.append(`TEST AD: ${kind}`)
      if (kind === 'rewarded') close('ดูจบ ได้รางวัล / Watched to the end', true)
      close(kind === 'rewarded' ? 'ปิดก่อนจบ / Close early' : 'ปิดโฆษณา / Close', false)
      document.body.append(ad)
    }, 900)
  }

  return {
    initialize: () => Promise.resolve(),
    EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause', INTERSTITIAL_STATE_CHANGED: 'interstitial', REWARDED_STATE_CHANGED: 'rewarded' },
    analytics: { send: (name, data) => write(`• ${name} ${JSON.stringify(data)}`) },
    platform: {
      id: 'ad-lab', language: new URLSearchParams(location.search).get('lang') ?? 'en', isAudioEnabled: true, get isPaused() { return paused },
      sendMessage: () => Promise.resolve(),
      on: (event, handler) => { handlers.set(event, [...handlers.get(event) ?? [], handler]) },
    },
    advertisement: {
      isInterstitialSupported: true, isRewardedSupported: true,
      get interstitialState() { return states.interstitial }, get rewardedState() { return states.rewarded },
      showInterstitial: placement => show('interstitial', placement), showRewarded: placement => show('rewarded', placement),
      on: (event, handler) => { handlers.set(event, [...handlers.get(event) ?? [], handler]) },
    },
    storage: {
      get: keys => Promise.resolve(keys.map(key => localStorage.getItem(key))),
      set: (keys, values) => { keys.forEach((key, index) => localStorage.setItem(key, String(values[index]))); return Promise.resolve() },
    },
    device: { type: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop' },
  }
}
