import { en, type MessageId } from './en'
import { LOCALES, type LocaleLanguage } from './languages'

export type Catalog = Readonly<Partial<Record<MessageId, string>>>
export type LocalizedCatalog = { language: LocaleLanguage; messages: Catalog }
type CatalogLoader = () => Promise<Catalog>

const loaders = {
  th: () => import('./th').then(module => module.th),
  zh: () => import('./drafts/zh').then(module => module.zh),
  ja: () => import('./drafts/ja').then(module => module.ja),
  ko: () => import('./drafts/ko').then(module => module.ko),
  ar: () => import('./drafts/ar').then(module => module.ar),
  ru: () => import('./drafts/ru').then(module => module.ru),
  vi: () => import('./drafts/vi').then(module => module.vi),
  de: () => import('./drafts/de').then(module => module.de),
  fr: () => import('./drafts/fr').then(module => module.fr),
  es: () => import('./drafts/es').then(module => module.es),
  pt: () => import('./drafts/pt').then(module => module.pt),
} satisfies Record<Exclude<LocaleLanguage, 'en'>, CatalogLoader>

export async function loadCatalog(
  language: LocaleLanguage,
  load: Partial<Record<LocaleLanguage, CatalogLoader>> = loaders,
): Promise<LocalizedCatalog> {
  if (language === 'en') return { language, messages: en }
  try {
    const messages = await load[language]?.()
    if (messages) return { language, messages }
  } catch {
    // A failed chunk also falls back in the document language and direction.
  }
  return { language: 'en', messages: en }
}

export function translate(catalog: LocalizedCatalog, id: MessageId, values?: Record<string, string | number>): string {
  const localized = catalog.messages[id]
  const template = localized?.trim() ? localized : en[id]
  return values
    ? template.replace(/\{(\w+)\}/g, (match, key: string) => Object.hasOwn(values, key) ? String(values[key]) : match)
    : template
}

export const formatNumber = (language: LocaleLanguage, value: number) => value.toLocaleString(LOCALES[language].tag)
export const formatDate = (language: LocaleLanguage, value: Date, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALES[language].tag, options).format(value)
