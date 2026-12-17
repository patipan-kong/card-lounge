// The Collection (A-64, A-69): card backs, characters and places. Cosmetic only. Level items belong to the player as soon
// as the level is reached, so nothing is claimed or stored for them; `profile.owned` holds purchases.
import { CHARACTER_IDS, type CharacterId } from './characters'
import { levelOf, PRICES, UNLOCK_LEVELS } from './economy'
import { isAvailable } from './pending-art'
import type { SaveData } from './save'

export const CARD_BACKS = ['royal-lounge', 'cat-paw', 'cafe-latte', 'cherry-blossom', 'ocean-wave', 'starlight'] as const
export type CardBackId = typeof CARD_BACKS[number]
/** The lounge cat is the default. A character's avatar has the character's id. */
export type AvatarId = 'cat' | CharacterId
export const AVATARS: readonly AvatarId[] = ['cat', ...CHARACTER_IDS]
/** The room behind the lobby and the tables. */
export const PLACES = ['cozy-cafe', 'sakura-cafe', 'beach-club', 'mountain-lodge', 'starlight-rooftop', 'magic-library', 'aurora-lounge'] as const
export type PlaceId = typeof PLACES[number]

interface Items { cardBack: CardBackId; avatar: AvatarId; place: PlaceId }
export type Slot = keyof Items
export type ItemId = Items[Slot]
export const ITEMS: { [S in Slot]: readonly Items[S][] } = { cardBack: CARD_BACKS, avatar: AVATARS, place: PLACES }
const DEFAULTS: Items = { cardBack: 'royal-lounge', avatar: 'cat', place: 'cozy-cafe' }

const isIn = <S extends Slot>(slot: S, value: unknown): value is Items[S] => (ITEMS[slot] as readonly unknown[]).includes(value)
export const isAvatarId = (value: unknown): value is AvatarId => isIn('avatar', value)
export const isCardBackId = (value: unknown): value is CardBackId => isIn('cardBack', value)
export const isPlaceId = (value: unknown): value is PlaceId => isIn('place', value)
export const isItemId = (value: unknown): value is ItemId => isCardBackId(value) || isAvatarId(value) || isPlaceId(value)
export const slotOf = (id: ItemId): Slot => isCardBackId(id) ? 'cardBack' : isAvatarId(id) ? 'avatar' : 'place'

export type Source = { type: 'free' } | { type: 'level'; level: number } | { type: 'coins'; price: number }
export function sourceOf(id: ItemId): Source {
  if (id in UNLOCK_LEVELS) return { type: 'level', level: UNLOCK_LEVELS[id as keyof typeof UNLOCK_LEVELS] }
  if (id in PRICES) return { type: 'coins', price: PRICES[id as keyof typeof PRICES] }
  return { type: 'free' }
}

type Profile = SaveData['profile']

export function owns(profile: Profile, id: ItemId): boolean {
  const source = sourceOf(id)
  return source.type === 'free' || (source.type === 'level' ? levelOf(profile.xp) >= source.level : profile.owned.includes(id))
}

/** What is in use. An id that is unknown, not owned or without art counts as the default: saves from before 0.6.0 name Oliver. */
function equippedIn<S extends Slot>(profile: Profile, slot: S): Items[S] {
  const id: unknown = profile.equipped[slot]
  return isIn(slot, id) && owns(profile, id) && isAvailable(id) ? id : DEFAULTS[slot]
}
export const equippedBack = (profile: Profile) => equippedIn(profile, 'cardBack')
export const equippedAvatar = (profile: Profile) => equippedIn(profile, 'avatar')
export const equippedPlace = (profile: Profile) => equippedIn(profile, 'place')
export const isEquipped = (profile: Profile, id: ItemId) => id === equippedIn(profile, slotOf(id))

export const equipItem = (save: SaveData, id: ItemId): SaveData => owns(save.profile, id) && isAvailable(id)
  ? { ...save, profile: { ...save.profile, equipped: { ...save.profile.equipped, [slotOf(id)]: id } } } : save

/** Buys and equips. Returns the same save when the item is already owned, not for sale or too expensive. */
export function buyItem(save: SaveData, id: ItemId): SaveData {
  const { profile } = save
  const source = sourceOf(id)
  if (!isAvailable(id) || source.type !== 'coins' || owns(profile, id) || profile.coins < source.price) return save
  return equipItem({ ...save, profile: { ...profile, coins: profile.coins - source.price, owned: [...profile.owned, id] } }, id)
}

/** Items unlocked by the levels after `from`, up to and including `to`. */
export const unlockedBetween = (from: number, to: number): ItemId[] => [...CARD_BACKS, ...AVATARS, ...PLACES].filter(id => {
  const source = sourceOf(id)
  return source.type === 'level' && source.level > from && source.level <= to && isAvailable(id)
})
/** Level items the player has not yet seen in the Collection. */
export const newItems = (profile: Profile) => unlockedBetween(profile.collectionSeen ?? 1, levelOf(profile.xp))
export const markCollectionSeen = (save: SaveData): SaveData => ({ ...save, profile: { ...save.profile, collectionSeen: levelOf(save.profile.xp) } })
