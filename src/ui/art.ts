// The artwork, by meaning. Sources, sizes and licences: docs/asset-manifest.md.
import { CHARACTER_IDS, CHARACTER_NAMES, type CharacterId } from '../profile/characters'
import type { GameId } from '../profile/save'

const files = import.meta.glob<string>('../assets/{branding,characters,games}/**/*.webp', { eager: true, query: '?url', import: 'default' })
const art = (path: string) => files[`../assets/${path}.webp`]

export type Mood = 'normal' | 'happy' | 'surprised'
export const MOODS: readonly Mood[] = ['normal', 'happy', 'surprised']
/** The human is the lounge cat, so no character can sit at a table twice. */
export type PortraitId = CharacterId | 'you'

export const LOGO = art('branding/logo')
export const FRIENDS = art('branding/friends')
export const gameIcon = (game: GameId) => art(`games/${game}`)
export const portrait = (id: PortraitId, mood: Mood) => art(`characters/${id === 'you' ? 'cat' : CHARACTER_NAMES[id].toLowerCase()}/${mood}`)

const load = (url: string) => new Promise<void>(resolve => {
  const image = new Image()
  image.onload = image.onerror = () => resolve()
  image.src = url
})

/** The lobby's large pictures, so the first screen appears complete. A slow network never holds the game back for long. */
export const preloadLobby = (limit = 2500) =>
  Promise.race([Promise.all([LOGO, FRIENDS].map(load)), new Promise(resolve => setTimeout(resolve, limit))])

/** Every expression, so a changing face does not flicker at the table. */
export function preloadPortraits() {
  for (const id of [...CHARACTER_IDS, 'you'] as const) for (const mood of MOODS) void load(portrait(id, mood))
}
