// The Collection (A-64): card backs and player avatars. Cosmetic only. Level items belong to the player as soon as the
// level is reached, so nothing is claimed or stored for them; `profile.owned` holds purchases.
import { CHARACTER_IDS, type CharacterId } from './characters'
import { AVATAR_PRICE, levelOf, PRICES, UNLOCK_LEVELS } from './economy'
import type { SaveData } from './save'

export const CARD_BACKS = ['royal-lounge', 'cat-paw', 'cafe-latte', 'cherry-blossom', 'ocean-wave', 'starlight'] as const
export type CardBackId = typeof CARD_BACKS[number]
/** The lounge cat is the default. A character's avatar has the character's id. */
export type AvatarId = 'cat' | CharacterId
export const AVATARS: readonly AvatarId[] = ['cat', ...CHARACTER_IDS]
export type ItemId = CardBackId | AvatarId
export type Slot = 'cardBack' | 'avatar'

export const isAvatarId = (value: unknown): value is AvatarId => AVATARS.includes(value as AvatarId)
export const isCardBackId = (value: unknown): value is CardBackId => CARD_BACKS.includes(value as CardBackId)
const slotOf = (id: ItemId): Slot => isCardBackId(id) ? 'cardBack' : 'avatar'

export type Source = { type: 'free' } | { type: 'level'; level: number } | { type: 'coins'; price: number }
export function sourceOf(id: ItemId): Source {
  if (id === 'cat' || id === 'royal-lounge') return { type: 'free' }
  if (id === 'cat-paw' || id === 'starlight') return { type: 'level', level: UNLOCK_LEVELS[id] }
  return { type: 'coins', price: isCardBackId(id) ? PRICES[id] : AVATAR_PRICE }
}

type Profile = SaveData['profile']

export function owns(profile: Profile, id: ItemId): boolean {
  const source = sourceOf(id)
  return source.type === 'free' || (source.type === 'level' ? levelOf(profile.xp) >= source.level : profile.owned.includes(id))
}

/** What is in use. An id that is unknown or not owned counts as the default: saves from before 0.6.0 name Oliver there. */
export const equippedBack = (profile: Profile): CardBackId => {
  const id = profile.equipped.cardBack
  return isCardBackId(id) && owns(profile, id) ? id : 'royal-lounge'
}
export const equippedAvatar = (profile: Profile): AvatarId => {
  const id = profile.equipped.avatar
  return isAvatarId(id) && owns(profile, id) ? id : 'cat'
}
export const isEquipped = (profile: Profile, id: ItemId) => id === (slotOf(id) === 'cardBack' ? equippedBack(profile) : equippedAvatar(profile))

export const equipItem = (save: SaveData, id: ItemId): SaveData => owns(save.profile, id)
  ? { ...save, profile: { ...save.profile, equipped: { ...save.profile.equipped, [slotOf(id)]: id } } } : save

/** Buys and equips. Returns the same save when the item is already owned, not for sale or too expensive. */
export function buyItem(save: SaveData, id: ItemId): SaveData {
  const { profile } = save
  const source = sourceOf(id)
  if (source.type !== 'coins' || owns(profile, id) || profile.coins < source.price) return save
  return equipItem({ ...save, profile: { ...profile, coins: profile.coins - source.price, owned: [...profile.owned, id] } }, id)
}

/** Items unlocked by the levels after `from`, up to and including `to`. */
export const unlockedBetween = (from: number, to: number): CardBackId[] => CARD_BACKS.filter(id => {
  const source = sourceOf(id)
  return source.type === 'level' && source.level > from && source.level <= to
})
/** Level items the player has not yet seen in the Collection. */
export const newItems = (profile: Profile) => unlockedBetween(profile.collectionSeen ?? 1, levelOf(profile.xp))
export const markCollectionSeen = (save: SaveData): SaveData => ({ ...save, profile: { ...save.profile, collectionSeen: levelOf(save.profile.xp) } })
