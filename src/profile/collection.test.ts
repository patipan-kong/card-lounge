// V0.8.0-B (A-69, A-71) and V0.8.1.1 (A-76, A-81): the catalog, characters, places and tables, items without art, and
// save version 2.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { newHeartsMatch } from '../match/hearts'
import { newOldMaidMatch } from '../match/old-maid'
import { newPresidentMatch } from '../match/president'
import { newSavedMatch } from '../match/session'
import { newSumTenMatch } from '../match/sum-ten'
import { cardBack, MOODS, placeArt, placeStyle, placeThumb, portrait, tableArt, tableStyle } from '../ui/art'
import { CHARACTER_IDS, CHARACTER_NAMES, isCharacterId, seatCharacters } from './characters'
import {
  AVATARS, buyItem, CARD_BACKS, equipItem, equippedAvatar, equippedBack, equippedPlace, equippedTable, isPlaceId, ITEMS, newItems, owns,
  PLACES, sourceOf, TABLES, unlockedBetween, type ItemId,
} from './collection'
import { levelStart } from './economy'
import { payMatches, startMatch } from './journey'
import { ART_PENDING } from './pending-art'
import { recordCompleted } from './records'
import { defaultSave, GAME_IDS, parseSave, type AnyMatch, type SaveData } from './save'

const ALL: readonly ItemId[] = [...CARD_BACKS, ...AVATARS, ...PLACES, ...TABLES]
const named = (id: ItemId) => isCharacterId(id) ? CHARACTER_NAMES[id] : id
const rich = (coins: number, level = 1): SaveData => {
  const save = defaultSave()
  return { ...save, profile: { ...save.profile, coins, xp: levelStart(level), level } }
}
const reloaded = (save: SaveData) => parseSave(JSON.stringify(save)).save
const release = () => vi.stubEnv('DEV', false)
/** The gate is empty since V0.8.0-C; a test may list ids as if their art were missing. */
const pending = ART_PENDING as Set<string>
afterEach(() => { vi.unstubAllEnvs(); pending.clear() })

describe('the catalog (A-69, A-76)', () => {
  it('has 10 card backs, 13 characters, 7 places and 5 tables, all different, for 10,170 Coins', () => {
    expect([CARD_BACKS.length, AVATARS.length, PLACES.length, TABLES.length, new Set(ALL).size]).toEqual([10, 13, 7, 5, 35])
    expect(Object.keys(ITEMS)).toEqual(['cardBack', 'avatar', 'place', 'table'])
    expect(ALL.map(sourceOf).reduce((sum, source) => sum + (source.type === 'coins' ? source.price : 0), 0)).toBe(10170)
  })
  it('sells and unlocks each item as approved', () => {
    const list = (type: 'free' | 'coins' | 'level') => Object.fromEntries(ALL.flatMap(id => {
      const source = sourceOf(id)
      return source.type === type ? [[named(id), source.type === 'coins' ? source.price : source.type === 'level' ? source.level : 0]] : []
    }))
    expect(Object.keys(list('free'))).toEqual(['royal-lounge', 'cat', 'cozy-cafe', 'cafe-oak'])
    expect(list('level')).toEqual({ 'cat-paw': 2, starlight: 5, Ethan: 10, Luna: 20, 'magic-library': 15, 'aurora-lounge': 30, aurora: 25, 'moonlit-marble': 8 })
    expect(list('coins')).toEqual({ 'cafe-latte': 60, 'cherry-blossom': 120, 'ocean-wave': 240, Oliver: 200, Leo: 200, Noah: 200, Emma: 200, Sophie: 200, Mia: 200,
      Kai: 400, Ruby: 400, Hugo: 800, Chloe: 800, 'sakura-cafe': 400, 'beach-club': 800, 'mountain-lodge': 1200, 'starlight-rooftop': 2000,
      'matcha-garden': 90, 'palm-breeze': 180, snowflake: 360, walnut: 160, 'picnic-gingham': 320, 'blue-mosaic': 640 })
  })
})

describe('characters and places', () => {
  it('buys once, equips at once, each in its own slot', () => {
    let save = buyItem(rich(1200), 'c7')
    expect(buyItem(save, 'c7')).toBe(save)
    save = buyItem(save, 'beach-club')
    expect(save.profile).toMatchObject({ coins: 0, owned: ['c7', 'beach-club'], equipped: { cardBack: 'royal-lounge', avatar: 'c7', place: 'beach-club' } })
    expect(buyItem(save, 'sakura-cafe')).toBe(save)
    expect(reloaded(save)).toEqual(save)
    const back = equipItem(save, 'cozy-cafe')
    expect([equippedPlace(back.profile), equippedAvatar(back.profile)]).toEqual(['cozy-cafe', 'c7'])
    const short = rich(399)
    expect(buyItem(short, 'sakura-cafe')).toBe(short)
  })
  it('level items come with the level, several at once, and cannot be bought', () => {
    expect(unlockedBetween(4, 15)).toEqual(['starlight', 'c11', 'magic-library', 'moonlit-marble'])
    for (const [id, level] of [['moonlit-marble', 8], ['aurora', 25], ['c11', 10], ['magic-library', 15], ['c12', 20], ['aurora-lounge', 30]] as const) {
      expect([owns(rich(0, level - 1).profile, id), owns(rich(0, level).profile, id)]).toEqual([false, true])
      const below = rich(9999, level - 1)
      expect(buyItem(below, id)).toBe(below)
      expect(equipItem(below, id)).toBe(below)
    }
  })
  it('a place that is unknown or not owned is the Cozy Café', () => {
    const { profile } = rich(0)
    for (const place of ['beach-club', 'moon-base', '']) expect(equippedPlace({ ...profile, equipped: { ...profile.equipped, place } })).toBe('cozy-cafe')
  })
})

describe('V0.8.0-C: the art of all items', () => {
  it('is complete: a normal build offers, announces and shows every item', () => {
    release()
    expect(ART_PENDING.size).toBe(0)
    let save = rich(10170, 30)
    for (const id of ALL) save = owns(save.profile, id) ? save : buyItem(save, id)
    expect([save.profile.coins, ALL.filter(id => !owns(save.profile, id))]).toEqual([0, []])
    for (const id of PLACES) expect(equippedPlace(equipItem(save, id).profile)).toBe(id)
    for (const id of AVATARS) expect(equippedAvatar(equipItem(save, id).profile)).toBe(id)
    for (const id of TABLES) expect(equippedTable(equipItem(save, id).profile)).toBe(id)
    for (const id of CARD_BACKS) expect(equippedBack(equipItem(save, id).profile)).toBe(id)
    expect(unlockedBetween(1, 30)).toEqual(['cat-paw', 'starlight', 'aurora', 'c11', 'c12', 'magic-library', 'aurora-lounge', 'moonlit-marble'])
  })
  it('gives every place but the default its own two pictures and thumbnail', () => {
    const rooms = PLACES.filter(id => id !== 'cozy-cafe')
    for (const id of rooms) expect(Object.keys(placeStyle(id))).toEqual(['--place-landscape', '--place-portrait'])
    expect(new Set(rooms.flatMap(id => (['landscape', 'portrait', 'thumb'] as const).map(view => placeArt(id, view)))).size).toBe(18)
  })
  it('gives every table its own two pictures and thumbnail, and every card back its own file', () => {
    for (const id of TABLES) expect(Object.keys(tableStyle(id))).toEqual(['--table-landscape', '--table-portrait'])
    const pictures = [...TABLES.flatMap(id => (['landscape', 'portrait', 'thumb'] as const).map(view => tableArt(id, view))), ...CARD_BACKS.map(cardBack)]
    expect(pictures.every(Boolean)).toBe(true)
    expect(new Set(pictures).size).toBe(25)
  })
  it('D-13: an unlock kept in the save names only items that can be used', () => {
    release()
    const save = rich(0, 99)
    for (const id of unlockedBetween(1, 99)) expect(Object.values(equipItem(save, id).profile.equipped)).toContain(id)
  })
})

describe('card tables (A-76)', () => {
  it('a table is bought once, used at once, stays after a reload and changes nothing else', () => {
    const before = rich(700), save = buyItem(before, 'blue-mosaic')
    expect(save.profile).toEqual({ ...before.profile, coins: 60, owned: ['blue-mosaic'], equipped: { ...before.profile.equipped, table: 'blue-mosaic' } })
    expect(reloaded(save)).toEqual(save)
    expect([buyItem(save, 'blue-mosaic'), buyItem(save, 'walnut')]).toEqual([save, save])
    const back = equipItem(save, 'cafe-oak')
    expect([equippedTable(back.profile), equippedTable(equipItem(back, 'blue-mosaic').profile)]).toEqual(['cafe-oak', 'blue-mosaic'])
  })
  it('a save from before the tables shows Café Oak and keeps everything else, unpaid', () => {
    const old: SaveData = { ...rich(75, 12), profile: { ...rich(75, 12).profile, owned: ['cafe-latte', 'c2'], equipped: { cardBack: 'cafe-latte', table: 'green', avatar: 'c2', place: 'cozy-cafe' } } }
    const save = reloaded(old)
    expect(save).toEqual(old)
    expect([equippedTable(save.profile), equippedBack(save.profile), equippedAvatar(save.profile)]).toEqual(['cafe-oak', 'cafe-latte', 'c2'])
    // Level 12: Moonlit Marble is already there, and can be used.
    expect(equippedTable(equipItem(save, 'moonlit-marble').profile)).toBe('moonlit-marble')
    for (const table of ['walnut', 'aurora', '']) expect(equippedTable({ ...save.profile, equipped: { ...save.profile.equipped, table } })).toBe('cafe-oak')
  })
})

describe('items whose art is still to come', () => {
  const everything: SaveData = { ...rich(9999, 40), profile: { ...rich(9999, 40).profile, owned: ['c7', 'beach-club'],
    equipped: { cardBack: 'royal-lounge', table: 'green', avatar: 'c7', place: 'beach-club' } } }
  it('a normal build neither sells, equips, announces nor shows them, and keeps what the save says', () => {
    for (const id of [...CHARACTER_IDS.slice(6), ...PLACES.slice(1)]) pending.add(id)
    expect(equippedPlace(everything.profile)).toBe('beach-club')
    release()
    for (const id of ['c8', 'sakura-cafe'] as const) expect(buyItem(everything, id)).toBe(everything)
    for (const id of ['c11', 'aurora-lounge'] as const) expect(equipItem(everything, id)).toBe(everything)
    expect(unlockedBetween(1, 40)).toEqual(['cat-paw', 'starlight', 'aurora', 'moonlit-marble'])
    expect(newItems(everything.profile)).toEqual(['cat-paw', 'starlight', 'aurora', 'moonlit-marble'])
    expect([equippedAvatar(everything.profile), equippedPlace(everything.profile)]).toEqual(['cat', 'cozy-cafe'])
    expect(reloaded(everything)).toEqual(everything)
    expect(buyItem(everything, 'cafe-latte').profile.coins).toBe(9939)
  })
  it('is exactly the list in pending-art.ts', () => {
    const missing = ALL.filter(id => isPlaceId(id) ? !placeArt(id, 'landscape') || !placeArt(id, 'portrait')
      : isCharacterId(id) && MOODS.some(mood => portrait(id, mood) === portrait('you', mood)))
    expect(missing).toEqual([...ART_PENDING])
  })
  it('falls back to the cat and the café', () => {
    for (const id of CHARACTER_IDS) for (const mood of MOODS) expect(portrait(id, mood)).toBeTruthy()
    for (const id of PLACES) expect(placeThumb(id)).toBeTruthy()
    for (const id of PLACES.filter(id => ART_PENDING.has(id) || id === 'cozy-cafe')) expect(placeStyle(id)).toEqual({})
  })
})

describe('opponents', () => {
  it('are never the player nor each other, with six or twelve to choose from, and none without art', () => {
    const seen = new Set<string>()
    for (const avatar of AVATARS) for (let seed = 1; seed <= 40; seed++) {
      const now = seatCharacters(seed, 5, avatar), later = seatCharacters(seed, 5, avatar, CHARACTER_IDS)
      for (const seats of [now, later]) expect(new Set([avatar, ...seats]).size).toBe(6)
      expect(now.filter(id => ART_PENDING.has(id))).toEqual([])
      later.forEach(id => seen.add(id))
    }
    expect(seen.size).toBe(12)
  })
})

describe('save version 2 (O-17)', () => {
  /** All six slots, as versions 0.6.0 to 0.8.0-A store them. */
  const six = (): SaveData => {
    let save: SaveData = { ...rich(75, 12), records: recordCompleted(defaultSave(), 'hearts', 'quick', 1, 10).records }
    save = { ...save, profile: { ...save.profile, owned: ['cafe-latte', 'c2'], equipped: { ...save.profile.equipped, cardBack: 'cafe-latte', avatar: 'c2' },
      settings: { language: 'th', music: false, sfx: false, speed: 'fast' }, collectionSeen: 5 } }
    const matches = [newSavedMatch('quick', 5, 'c2').match, newPresidentMatch('quick', 5, 'c2').match, newHeartsMatch('quick', 5, 'hearts', 'c2').match,
      newHeartsMatch('standard', 5, 'hearts-deluxe', 'c2').match, newSumTenMatch({ format: 'standard', playerCount: 4 }, 5, 'c2'),
      newOldMaidMatch({ format: 'standard', playerCount: 6 }, 5, 'c2')] as AnyMatch[]
    for (const match of matches) save = startMatch(save, match, 'setup').save
    Object.assign(save.matches.hearts!, { adBreaksUsed: 1, doubleUsed: true, coinsDoubled: true })
    return save
  }
  const v1 = (save: SaveData) => {
    const raw = JSON.parse(JSON.stringify(save))
    delete raw.profile.equipped.place
    return { ...raw, version: 1 }
  }
  it('reads version 1 without losing anything: profile, Records, settings, six matches and their markers', () => {
    const save = six(), loaded = parseSave(JSON.stringify(v1(save)))
    expect(Object.keys(loaded.save.matches)).toHaveLength(6)
    expect(loaded).toEqual({ save, notice: 'none', writable: true })
    expect(loaded.save.version).toBe(2)
    // Again, from version 1 or from what was written, gives the same; nothing is paid for the change.
    expect(parseSave(JSON.stringify(v1(save))).save).toEqual(loaded.save)
    expect(reloaded(loaded.save)).toEqual(loaded.save)
    expect(payMatches(loaded.save).save).toBe(loaded.save)
    expect(owns(loaded.save.profile, 'c11')).toBe(true)
  })
  it('a malformed field costs only itself, also in version 1', () => {
    for (const equipped of ['broken', { cardBack: 'cafe-latte', table: 'green', avatar: 'c2', place: 7 }]) {
      const raw = v1(six())
      raw.profile.equipped = equipped
      const { save, notice } = parseSave(JSON.stringify(raw))
      expect([notice, save.profile.equipped.place, save.profile.coins, Object.keys(save.matches).length]).toEqual(['none', 'cozy-cafe', 75, 6])
    }
    expect(parseSave(JSON.stringify({ ...v1(six()), profile: null })).save.matches).toEqual(reloaded(six()).matches)
  })
  it('keeps new characters at a saved table, in every slot', () => {
    const save = six()
    for (const game of GAME_IDS) Object.assign(save.matches[game]!, { avatar: 'c12', opponents: save.matches[game]!.opponents.map((_, i) => CHARACTER_IDS[6 + i]) })
    const loaded = parseSave(JSON.stringify(save))
    expect(loaded).toEqual({ save, notice: 'none', writable: true })
    release()
    expect(parseSave(JSON.stringify(save)).save).toEqual(save)
    // Choosing another character leaves the saved tables alone.
    expect(equipItem(loaded.save, 'cat').matches).toBe(loaded.save.matches)
  })
})
