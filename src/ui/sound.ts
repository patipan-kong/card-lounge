// Sound effects and background music: audio files played with Web Audio (docs/audio-manifest.md). One controller decides
// about both: the player's two switches, an advertisement, the platform's mute and pause, and page visibility.
// They never hold the game up or throw: an effect that cannot play at once is dropped, and missing music is silence.
import bonus from '../assets/audio/bonus.mp3'
import deal from '../assets/audio/deal.mp3'
import draw from '../assets/audio/draw.mp3'
import gameplay from '../assets/audio/gameplay.mp3'
import lobby from '../assets/audio/lobby.mp3'
import pair from '../assets/audio/pair.mp3'
import play from '../assets/audio/play.mp3'
import round from '../assets/audio/round.mp3'
import tap from '../assets/audio/tap.mp3'
import win from '../assets/audio/win.mp3'
import { adActive, onAdActive } from '../platform/ads'
import { currentPlatformState, onPlatformState } from '../platform/bridge'
import { getSave } from '../profile/save'

export const SOUNDS = ['tap', 'deal', 'draw', 'play', 'pair', 'round', 'win', 'bonus'] as const
export type Sound = typeof SOUNDS[number]
export type Track = 'lobby' | 'gameplay'
const FILES: Record<Sound | Track, string> = { tap, deal, draw, play, pair, round, win, bonus, lobby, gameplay }

/** Card sounds closer together than this merge into one, so Fast and sped-up turns stay calm. */
export const CARD_GAP_MS = 110
const CARD_SOUNDS: readonly Sound[] = ['deal', 'draw', 'play', 'pair']
/** An effect that becomes playable later than this no longer matches what is on screen. */
const LATE_MS = 250
/** Seconds between the Lobby's music and the table's. */
const CROSSFADE = 0.8

let context: AudioContext | null = null
/** The files as downloaded; a failed download is forgotten, so that it can be tried again. */
const files = new Map<string, Promise<ArrayBuffer>>()
/** The effects, ready to play. Music is decoded when it starts: a minute takes some 25 MB, so only the playing track is kept. */
const effects = new Map<Sound, AudioBuffer>()
let lastCard = -Infinity
/** Every effect that is sounding. */
const active = new Set<{ sound: Sound; stop: () => void }>()
/** Changes when the effects are cut, so one still waiting for the audio to wake is dropped, not played late. */
let cuts = 0
let gameCuts = 0
/** Suspended by us. The context's own state follows a moment later, so it cannot be asked. */
let asleep = false
/** Changes when everything is silenced, so audio that was still waking does not count as awake. */
let silences = 0

let scene: Track = 'lobby'
interface Playing { track: Track; level: GainNode; source: AudioBufferSourceNode }
let music: Playing | null = null
/** Earlier tracks still sounding their way out of a crossfade. */
const fading = new Set<Playing>()
let loading: Track | null = null

const settings = () => getSave().profile.settings
/** Reasons for complete silence. All of them must be gone before anything is heard again. */
const blocked = () => {
  const platform = currentPlatformState()
  return adActive() || !platform.audioEnabled || platform.paused || !!globalThis.document?.hidden
}
const allowed = () => settings().sfx && !blocked()

function load(name: Sound | Track): Promise<ArrayBuffer> {
  let file = files.get(name)
  if (!file) {
    file = fetch(FILES[name]).then(response => { if (!response.ok) throw Error(`${name}: ${response.status}`); return response.arrayBuffer() })
    files.set(name, file)
    file.catch(() => files.delete(name))
  }
  return file
}
/** Decoding empties what it is given, so it gets a copy. */
const decode = async (audio: AudioContext, name: Sound | Track) => audio.decodeAudioData((await load(name)).slice(0))

function stopEffects(which: (sound: Sound) => boolean = () => true) {
  for (const voice of active) if (which(voice.sound)) voice.stop()
}

/** The game itself pauses for a menu: its sounds stop, only the press that opened the menu may finish. Music goes on. */
export function stopGameSounds() {
  gameCuts++
  stopEffects(sound => sound !== 'tap')
}

/** Silence at once. Effects are cut off for good; music keeps its place, as the whole audio clock stands still. */
export function stopSound() {
  cuts++
  silences++
  stopEffects()
  asleep = true
  try {
    void context?.suspend().catch(() => {})
  } catch { /* sound is optional */ }
}

function start(audio: AudioContext, sound: Sound, buffer: AudioBuffer) {
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.connect(audio.destination)
  const voice = { sound, stop: () => {
    active.delete(voice)
    try { source.disconnect(); source.stop() } catch { /* sound is optional */ }
  } }
  active.add(voice)
  source.onended = () => { active.delete(voice); source.disconnect() }
  source.start()
}

export function sfx(sound: Sound) {
  try {
    if (!context || !allowed()) return
    const audio = context, now = performance.now(), buffer = effects.get(sound)
    if (CARD_SOUNDS.includes(sound)) {
      if (now - lastCard < CARD_GAP_MS) return
      lastCard = now
    }
    if (buffer && audio.state === 'running' && !asleep) return start(audio, sound, buffer)
    // Just unlocked or back from a pause: play it only if the audio is ready while the sound still matches the action.
    const cut = cuts, game = gameCuts
    const wanted = () => cut === cuts && (sound === 'tap' || game === gameCuts) && performance.now() - now < LATE_MS && allowed()
    const late = async () => {
      const ready = buffer ?? await prepare(audio, sound)
      // Asked before waking too: an ad, mute or pause may have begun meanwhile, and waking would bring the music back.
      if (!wanted()) return
      await wake(audio)
      if (wanted()) start(audio, sound, ready)
    }
    late().catch(() => {})
  } catch { /* sound is optional */ }
}

async function prepare(audio: AudioContext, sound: Sound) {
  const buffer = await decode(audio, sound)
  effects.set(sound, buffer)
  return buffer
}

/** Resumes the audio, unless everything was silenced in the meantime. */
async function wake(audio: AudioContext) {
  if (audio.state === 'running' && !asleep) return
  const before = silences
  await audio.resume()
  if (before === silences) asleep = false
}

/** Brings the audio in line with the switches, the platform, the page, the ads and the screen. Runs when any of them changes. */
export function updateSound() {
  try {
    if (blocked() || !(settings().sfx || settings().music)) return stopSound()
    if (!settings().sfx) { cuts++; stopEffects() }
    if (!settings().music) stopMusic()
    if (!context) return
    // Also when the page comes back: phones can leave the audio suspended.
    wake(context).catch(() => {})
    void playMusic(context)
  } catch { /* sound is optional */ }
}

function stopMusic() {
  for (const old of music ? [music, ...fading] : fading) try { old.level.disconnect(); old.source.stop() } catch { /* sound is optional */ }
  music = null
  fading.clear()
}

async function playMusic(audio: AudioContext) {
  const track = scene
  if (!settings().music || music?.track === track || loading === track) return
  loading = track
  let buffer: AudioBuffer | null = null
  try { buffer = await decode(audio, track) } catch { /* silence; the next press or screen tries again */ }
  if (loading === track) loading = null
  // The player may have moved on or switched it off while it was loading. Leaving and coming back starts no second one.
  if (!buffer || audio !== context || track !== scene || !settings().music || music?.track === track) return
  try {
    const now = audio.currentTime, level = audio.createGain(), source = audio.createBufferSource()
    level.gain.setValueAtTime(0, now)
    level.gain.linearRampToValueAtTime(1, now + CROSSFADE)
    level.connect(audio.destination)
    source.buffer = buffer
    source.loop = true
    source.connect(level)
    source.start()
    const old = music
    music = { track, level, source }
    if (!old) return
    fading.add(old)
    old.level.gain.cancelScheduledValues(now)
    old.level.gain.setValueAtTime(old.level.gain.value, now)
    old.level.gain.linearRampToValueAtTime(0, now + CROSSFADE)
    old.source.onended = () => { fading.delete(old); old.level.disconnect() }
    old.source.stop(now + CROSSFADE)
  } catch { /* sound is optional */ }
}

/** The Lobby and the setup screen have one track, matches and their results the other. */
export function setMusic(track: Track) {
  scene = track
  updateSound()
}

/** Browsers allow audio only after the player acts, so the context is created on the first press. */
export function unlockSound() {
  try {
    if (blocked() || !(settings().sfx || settings().music)) return
    if (!context) {
      const audio = context = new AudioContext()
      for (const sound of SOUNDS) prepare(audio, sound).catch(() => {})
    }
    updateSound()
  } catch { /* sound is optional */ }
}

export function initSound(page: Document = document) {
  for (const type of ['pointerdown', 'keydown', 'click']) page.addEventListener(type, unlockSound, true)
  // Cards, and the buttons that move them, have their own sound. Captured, as table buttons stop their clicks.
  page.addEventListener('click', event => {
    const button = (event.target as Element | null)?.closest?.('button')
    if (button && !button.matches('.card, .stock, .prompt-actions button, [data-silent] button')) sfx('tap')
  }, true)
  page.addEventListener('visibilitychange', updateSound)
  onPlatformState(updateSound)
  onAdActive(updateSound)
}

/** Called after `game_ready`, so the files never delay the start. Downloads the effects and the Lobby's music ahead of the first press, if the player wants to hear them. */
export function preloadSound() {
  if (settings().sfx) for (const sound of SOUNDS) load(sound).catch(() => {})
  if (settings().music) load(scene).catch(() => {})
}

/** For tests. */
export function resetSound() {
  context = null
  music = loading = null
  fading.clear()
  scene = 'lobby'
  files.clear()
  effects.clear()
  lastCard = -Infinity
  asleep = false
  active.clear()
}
