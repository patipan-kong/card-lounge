// The artwork, by meaning. Sources, sizes and licences: docs/asset-manifest.md.
import { CHARACTER_IDS, CHARACTER_NAMES, type CharacterId } from '../profile/characters'
import type { CSSProperties } from 'react'
import type { AvatarId, CardBackId, PlaceId } from '../profile/collection'
import { ART_PENDING } from '../profile/pending-art'
import type { GameId } from '../profile/save'

const files = import.meta.glob<string>('../assets/{branding,characters,games}/**/*.webp', { eager: true, query: '?url', import: 'default' })
const art = (path: string) => files[`../assets/${path}.webp`]

export type Mood = 'normal' | 'happy' | 'surprised'
export const MOODS: readonly Mood[] = ['normal', 'happy', 'surprised']
/** 'you' is the human's seat: the lounge cat, or at a table the avatar the match was started with. */
export type PortraitId = CharacterId | 'you'
export const toPortrait = (id: AvatarId): PortraitId => id === 'cat' ? 'you' : id

const backs = import.meta.glob<string>('../assets/cards/back-*.svg', { eager: true, query: '?url', import: 'default' })
export const cardBack = (id: CardBackId) => backs[`../assets/cards/back-${id}.svg`]

export const LOGO = art('branding/logo')
export const FRIENDS = art('branding/friends')
export const gameIcon = (game: GameId) => art(`games/${game}`)
/** A character without art yet is shown as the lounge cat, in the character's own colour. */
export const portrait = (id: PortraitId, mood: Mood) =>
  (id !== 'you' && art(`characters/${CHARACTER_NAMES[id].toLowerCase()}/${mood}`)) || art(`characters/cat/${mood}`)

// Only the addresses: a room's large pictures load when it is the one in use.
const rooms = import.meta.glob<string>('../assets/lounges/*/*.webp', { eager: true, query: '?url', import: 'default' })
export const placeArt = (id: PlaceId, view: 'landscape' | 'portrait' | 'thumb') => rooms[`../assets/lounges/${id}/${view}.webp`]
export const placeThumb = (id: PlaceId) => placeArt(id, 'thumb') ?? placeArt('cozy-cafe', 'thumb') ?? placeArt('cozy-cafe', 'landscape')
/** The room for `.lounge` (lobby.css), which shows the Cozy Café unless both orientations are here. */
export function placeStyle(id: PlaceId): CSSProperties {
  const landscape = placeArt(id, 'landscape'), upright = placeArt(id, 'portrait')
  return id !== 'cozy-cafe' && landscape && upright ? { '--place-landscape': `url("${landscape}")`, '--place-portrait': `url("${upright}")` } as CSSProperties : {}
}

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
  for (const id of [...CHARACTER_IDS.filter(id => !ART_PENDING.has(id)), 'you'] as const) for (const mood of MOODS) void load(portrait(id, mood))
}
