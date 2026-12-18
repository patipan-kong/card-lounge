import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultSave, parseSave } from '../profile/save'
import { LanguageDialog } from '../ui/LanguageDialog'
import { catalogOf, loadCatalog } from './catalogs'
import { en, type MessageId } from './en'
import { activeLanguage, number, setLanguage, signed, t } from './i18n'
import { automaticLanguage, interfaceDirection, LANGUAGES, LOCALES, savedLanguage, type Language } from './languages'

const messageIds = Object.keys(en) as MessageId[]
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()

// Spelled as in English on purpose somewhere: symbols, names and words the languages share.
const shared = new Set<MessageId>([
  'app.title', 'app.version', 'common.ok', 'speed.normal', 'format.standard', 'menu.title',
  'table.menu', 'table.points', 'time.range', 'summary.total', 'he.summary.hand', 'he.summary.cards',
  'game.president', 'game.hearts', 'game.heartsDeluxe',
  'he.trick.points', 'hd.bonus.allHearts', 'hd.bonus.moon', 'hd.bonus.grandSlam', 'hd.summary.bonus',
  'hd.summary.calcQueen', 'hd.summary.calcJack', 'hd.summary.hearts', 'hd.summary.special', 'reward.xp',
  'rank.2', 'rank.3', 'rank.4', 'rank.5', 'rank.6', 'rank.7', 'rank.8', 'rank.9', 'rank.T',
  'mission.title', 'mission.progress', 'records.percent', 'collection.title', 'collection.tables', 'item.royalLounge', 'item.aurora',
])

const isolated = (text: string) => text.replace(/[⁦⁩]/g, '|')
afterEach(() => setLanguage('en'))

describe('choice of language', () => {
  it('Automatic reads the platform language; everything unsupported is English', () => {
    for (const language of LANGUAGES) expect(automaticLanguage(LOCALES[language].tag)).toBe(language)
    const cases = { ZH_cn: 'zh', 'zh-TW': 'en', 'zh-Hant-CN': 'en', 'pt-PT': 'pt', 'uk-UA': 'en', thai: 'en', '': 'en', '!': 'en' }
    for (const [tag, language] of Object.entries(cases)) expect(automaticLanguage(tag), tag).toBe(language)
    expect(automaticLanguage(null)).toBe('en')
  })

  it('a save keeps each of the twelve languages; an unknown value becomes Automatic and costs nothing else', () => {
    const read = (language: unknown) => {
      const save = defaultSave()
      return parseSave(JSON.stringify({ ...save, profile: { ...save.profile, coins: 77, settings: { ...save.profile.settings, language } } }))
    }
    for (const language of LANGUAGES) expect(read(language).save.profile.settings.language).toBe(language)
    for (const value of [null, undefined, 'xx', 'de-DE', 'constructor', { lang: 'th' }]) {
      const { save, notice } = read(value)
      expect(save.profile.settings.language).toBeNull()
      expect([save.profile.coins, notice]).toEqual([77, 'none'])
    }
    expect(savedLanguage('toString')).toBeNull()
  })

  it('a catalog that cannot be loaded leaves English, and the next attempt works', async () => {
    vi.resetModules()
    const fresh = await import('./catalogs'), i18n = await import('./i18n')
    expect(await fresh.loadCatalog('ar', { ar: () => Promise.reject(Error('offline')) })).toBe(false)
    i18n.setLanguage('ar')
    expect([i18n.activeLanguage(), i18n.t('common.close')]).toEqual(['en', 'Close'])
    expect(await fresh.loadCatalog('ar')).toBe(true)
    i18n.setLanguage('ar')
    expect(i18n.activeLanguage()).toBe('ar')
  })

  it('the dialog shows Automatic and the twelve native names, with the player’s choice marked', () => {
    const html = (choice: Language | null) => renderToStaticMarkup(createElement(LanguageDialog, { active: 'en', choice, onChoose: () => {}, onClose: () => {} }))
    for (const choice of [null, 'ar'] as const) {
      expect(html(choice).match(/aria-pressed=/g)).toHaveLength(13)
      expect(html(choice).match(/aria-pressed="true"/g)).toHaveLength(1)
    }
    expect(html(null)).toContain('class="automatic" aria-pressed="true"')
    for (const { name } of Object.values(LOCALES)) expect(html(null)).toContain(name)
  })
})

describe('catalogs', () => {
  it.each(LANGUAGES.filter(language => language !== 'en'))('%s has exactly the English keys, with placeholders and a translation', async language => {
    expect(await loadCatalog(language)).toBe(true)
    const messages = catalogOf(language)!
    expect(Object.keys(messages).sort()).toEqual([...messageIds].sort())
    for (const id of messageIds) {
      const text: string = messages[id]
      expect(text.trim(), id).toBeTruthy()
      expect(text, id).toBe(text.normalize('NFC'))
      expect(placeholders(text), id).toEqual(placeholders(en[id]))
      if (!shared.has(id)) expect(text, id).not.toBe(en[id])
    }
  })

  it.each(LANGUAGES)('%s gives every item, mission and tab its own name', async language => {
    await loadCatalog(language)
    const messages = catalogOf(language)!
    for (const group of [/^(item|place|tabletop)\./, /^game\.[a-zA-Z]+$/, /^mission\.group\./, /^collection\.(backs|avatars|places|tables)$/, /^suit\./]) {
      const names = messageIds.filter(id => group.test(id)).map(id => messages[id])
      expect(new Set(names).size, `${group}`).toBe(names.length)
    }
  })
})

describe('Arabic', () => {
  it('uses Latin digits and keeps cards, sums and signed numbers in their own order', async () => {
    await loadCatalog('ar')
    setLanguage('ar')
    expect([activeLanguage(), interfaceDirection('ar'), interfaceDirection('th')]).toEqual(['ar', 'rtl', 'ltr'])
    expect(number(12345)).toMatch(/^12.345$/)
    expect(isolated(signed(100))).toBe('|+100|')
    expect(isolated(signed(-30))).toMatch(/\|.?-30\||.?\|-30\|/)
    expect(isolated(t('howto.hd.5'))).toContain('|−500|')
    expect(isolated(t('howto.pr.3'))).toContain('|2♠ 2♣|')
    expect(isolated(t('howto.st.1'))).toContain('|A + 9|')
    expect(isolated(t('mission.progress', { current: 3, target: 6 }))).toBe('|3/6|')
    setLanguage('en')
    expect(t('mission.progress', { current: 3, target: 6 })).toBe('3/6')
  })
})
