import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LanguageDialog } from '../ui/LanguageDialog'
import { formatDate, formatNumber, loadCatalog, translate, type Catalog } from './catalogs'
import { en, type MessageId } from './en'
import { interfaceDirection, LANGUAGES, LOCALES, preferredLanguage, savedLanguage, tableDirection } from './languages'

const messageIds = Object.keys(en) as MessageId[]
const deferred = /^(collection|item|place|records|mission|daily|goal)\./
const draftIds = messageIds.filter(id => !deferred.test(id))
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()

// Shared spellings in these catalogs are intentional, including symbols and product vocabulary.
const shared = new Set<MessageId>([
  'app.title', 'app.version', 'common.ok', 'speed.normal', 'format.standard', 'menu.title',
  'table.menu', 'table.points', 'time.range', 'summary.total', 'he.summary.hand',
  'game.president', 'game.hearts', 'game.heartsDeluxe',
  'he.trick.points', 'hd.bonus.allHearts', 'hd.bonus.moon', 'hd.bonus.grandSlam', 'hd.summary.bonus',
  'hd.summary.calcQueen', 'hd.summary.calcJack', 'hd.summary.hearts', 'hd.summary.special', 'reward.xp',
  'rank.2', 'rank.3', 'rank.4', 'rank.5', 'rank.6', 'rank.7', 'rank.8', 'rank.9', 'rank.T',
])

function verifyCatalog(messages: Catalog, ids: readonly MessageId[]) {
  expect(Object.keys(messages).sort()).toEqual([...ids].sort())
  for (const id of ids) {
    const value = messages[id]
    expect(value?.trim(), id).toBeTruthy()
    expect(placeholders(value!), id).toEqual(placeholders(en[id]))
    if (!shared.has(id)) expect(value?.trim(), id).not.toBe(en[id].trim())
  }
}

describe('language preferences', () => {
  it('honors saved choices and reads supported Bridge tags without a browser fallback', () => {
    for (const language of LANGUAGES) {
      expect(savedLanguage(language)).toBe(language)
      expect(preferredLanguage(language, 'de')).toBe(language)
      expect(preferredLanguage(null, LOCALES[language].tag)).toBe(language)
    }
    expect(preferredLanguage(null, 'ZH_cn')).toBe('zh')
    expect(preferredLanguage(null, 'zh-TW')).toBe('en')
    expect(preferredLanguage(null, 'zh-Hant-CN')).toBe('en')
    expect(preferredLanguage(null, 'zh-Latn')).toBe('en')
    expect(preferredLanguage('constructor', 'pt-PT')).toBe('pt')
    expect(preferredLanguage(null, 'uk-UA')).toBe('en')
    expect(preferredLanguage(null, null)).toBe('en')
    expect(preferredLanguage(null, 'thai')).toBe('en')
    expect(savedLanguage('de-DE')).toBeNull()
    expect(savedLanguage({ lang: 'th' })).toBeNull()
  })

  it('formats Arabic numbers and dates using Latin digits', () => {
    expect(interfaceDirection('ar')).toBe('rtl')
    expect(tableDirection).toBe('ltr')
    expect(interfaceDirection('th')).toBe('ltr')
    expect(formatNumber('ar', 1234)).toMatch(/1.234/)
    expect(formatDate('ar', new Date('2026-12-17T00:00:00Z'), { year: 'numeric', timeZone: 'UTC' })).toContain('2026')
    expect(formatNumber('de', 1234)).toBe('1.234')
  })
})

describe('catalog preparation', () => {
  it('keeps English available without fetching a chunk and falls back when loading fails', async () => {
    const failure = async () => { throw new Error('Chunk unavailable') }
    expect(await loadCatalog('en', { en: failure })).toEqual({ language: 'en', messages: en })
    expect(await loadCatalog('ar', { ar: failure })).toEqual({ language: 'en', messages: en })
    expect(await loadCatalog('ja', {})).toEqual({ language: 'en', messages: en })
  })

  it('falls back per key for missing or blank draft entries and uses only supplied values', () => {
    const catalog = { language: 'ar' as const, messages: { 'om.drawFrom': ' ', 'pr.prompt.exchange': '{name} {name}' } }
    expect(translate(catalog, 'om.drawFrom', { name: 'Kai' })).toBe('Choose a hidden card from Kai.')
    expect(translate(catalog, 'collection.title')).toBe('Collection')
    expect(translate(catalog, 'pr.prompt.exchange', { name: 'Kai' })).toBe('Kai Kai')
    expect(translate(catalog, 'pr.prompt.exchange', {})).toBe('{name} {name}')
  })

  it.each(LANGUAGES.filter(language => language !== 'en'))('validates %s keys, placeholders and translated values', async language => {
    const catalog = await loadCatalog(language)
    expect(catalog.language).toBe(language)
    verifyCatalog(catalog.messages, language === 'th' ? messageIds : draftIds)
  })

  it('renders the standalone selector with native names and exactly one current choice', () => {
    const html = renderToStaticMarkup(createElement(LanguageDialog, {
      active: 'ar', title: 'اللغة', onChoose: () => {}, onClose: () => {},
    }))
    expect(html).toContain('role="dialog"')
    expect(html).toContain('class="language-options" dir="rtl"')
    expect(html.match(/aria-pressed=/g)).toHaveLength(12)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    for (const { tag, name } of Object.values(LOCALES)) {
      expect(html).toContain(`lang="${tag}"`)
      expect(html).toContain(name)
    }
  })
})
