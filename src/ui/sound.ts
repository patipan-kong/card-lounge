// Sound effects, made in code with Web Audio: no audio files, libraries or licences (docs/audio-manifest.md).
// They never wait, queue or throw: a sound that cannot play at once is dropped and the game carries on.
import { nextFloat } from '../core/rng'
import { currentPlatformState, onPlatformState } from '../platform/bridge'
import { getSave } from '../profile/save'

export const SOUNDS = ['tap', 'deal', 'draw', 'play', 'pair', 'round', 'win', 'bonus'] as const
export type Sound = typeof SOUNDS[number]

/** One short noise burst (paper) or, with `wave`, a note. Seconds and Hz; `to` slides the pitch. */
interface Voice { at?: number; length: number; gain: number; from: number; to?: number; wave?: OscillatorType }
const notes = (pitches: number[], step: number, length: number, gain: number): Voice[] =>
  pitches.map((from, index) => ({ at: index * step, length, gain, from, wave: 'triangle' }))
const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98

const VOICES: Record<Sound, Voice[]> = {
  tap: [{ length: 0.05, gain: 0.07, from: 640, to: 460, wave: 'sine' }],
  deal: [0, 1, 2, 3, 4].map(index => ({ at: index * 0.065, length: 0.045, gain: 0.16, from: 2600 + index * 180 })),
  draw: [{ length: 0.11, gain: 0.17, from: 1500, to: 3600 }],
  play: [{ length: 0.06, gain: 0.24, from: 2300, to: 1300 }, { length: 0.07, gain: 0.16, from: 190, to: 110, wave: 'sine' }],
  pair: [{ length: 0.05, gain: 0.16, from: 2200 }, ...notes([E5, A5], 0.07, 0.17, 0.09)],
  round: notes([C5, E5, G5], 0.09, 0.26, 0.1),
  win: [...notes([C5, E5, G5, C6], 0.11, 0.3, 0.11), ...notes([C5, E5, G5, C6], 0, 0.75, 0.05).map(voice => ({ ...voice, at: 0.5 }))],
  bonus: [...notes([G5, C6, D6, E6, G6], 0.065, 0.28, 0.08), ...notes([C6, G6], 0, 0.7, 0.04).map(voice => ({ ...voice, at: 0.36 }))],
}
/** Card sounds closer together than this merge into one, so Fast and sped-up turns stay calm. */
export const CARD_GAP_MS = 110
const CARD_SOUNDS: readonly Sound[] = ['deal', 'draw', 'play', 'pair']

let context: AudioContext | null = null
let output: GainNode | null = null
let noise: AudioBuffer | null = null
let lastCard = -Infinity

/** The player's setting, the platform's mute and pause, and page visibility must all allow it. */
const allowed = () => {
  const platform = currentPlatformState()
  return getSave().profile.settings.sfx && platform.audioEnabled && !platform.paused && !globalThis.document?.hidden
}

/** Cuts off whatever is sounding, so nothing is left to finish when the game comes back. */
function silence() {
  try {
    output?.disconnect()
    output = null
    void context?.suspend().catch(() => {})
  } catch { /* sound is optional */ }
}

function start(audio: AudioContext, sound: Sound) {
  if (!output) {
    output = audio.createGain()
    output.connect(audio.destination)
  }
  if (!noise) {
    noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.2), audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0, rng = 1; i < samples.length; i++) {
      const [value, next] = nextFloat(rng)
      samples[i] = value * 2 - 1
      rng = next
    }
  }
  for (const { at = 0, length, gain, from, to = from, wave } of VOICES[sound]) {
    const begin = audio.currentTime + at, end = begin + length
    const level = audio.createGain()
    level.gain.setValueAtTime(0.0001, begin)
    level.gain.linearRampToValueAtTime(gain, begin + Math.min(0.008, length / 4))
    level.gain.exponentialRampToValueAtTime(0.0001, end)
    level.connect(output)
    let source: AudioScheduledSourceNode
    let pitch: AudioParam
    if (wave) {
      const tone = audio.createOscillator()
      tone.type = wave
      tone.connect(level)
      source = tone
      pitch = tone.frequency
    } else {
      const paper = audio.createBufferSource(), filter = audio.createBiquadFilter()
      paper.buffer = noise
      filter.type = 'bandpass'
      paper.connect(filter)
      filter.connect(level)
      source = paper
      pitch = filter.frequency
    }
    pitch.setValueAtTime(from, begin)
    pitch.exponentialRampToValueAtTime(to, end)
    source.onended = () => level.disconnect()
    source.start(begin)
    source.stop(end)
  }
}

export function sfx(sound: Sound) {
  try {
    if (!context || !allowed()) return
    const audio = context, now = performance.now()
    if (CARD_SOUNDS.includes(sound)) {
      if (now - lastCard < CARD_GAP_MS) return
      lastCard = now
    }
    if (audio.state === 'running') start(audio, sound)
    // Just unlocked or back from a pause: play it only if the audio wakes while the sound still matches the action.
    else audio.resume().then(() => { if (performance.now() - now < 250 && allowed()) start(audio, sound) }).catch(() => {})
  } catch { /* sound is optional */ }
}

/** Browsers allow audio only after the player acts, so the context is created on the first press. */
export function unlockSound() {
  try {
    if (!allowed()) return
    context ??= new AudioContext()
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch { /* sound is optional */ }
}

export function initSound(page: Document = document) {
  for (const type of ['pointerdown', 'keydown', 'click']) page.addEventListener(type, unlockSound, true)
  // Cards, and the buttons that move them, have their own sound. Captured, as table buttons stop their clicks.
  page.addEventListener('click', event => {
    const button = (event.target as Element | null)?.closest?.('button')
    if (button && !button.matches('.card, .stock, .prompt-actions button')) sfx('tap')
  }, true)
  const hush = () => { if (!allowed()) silence() }
  page.addEventListener('visibilitychange', hush)
  onPlatformState(hush)
}

/** For tests. */
export function resetSound() {
  context = output = noise = null
  lastCard = -Infinity
}
