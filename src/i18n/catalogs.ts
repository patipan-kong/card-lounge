// One catalog per language. English is part of the entry bundle, so a failed download cannot break the game; the others
// are loaded when they are needed.
import { en, type MessageId } from './en'
import type { Language } from './languages'

export type Catalog = Readonly<Record<MessageId, string>>
type Loaders = Record<Exclude<Language, 'en'>, () => Promise<Catalog>>

const loaders: Loaders = {
  th: () => import('./th').then(module => module.th),
  zh: () => import('./locales/zh').then(module => module.zh),
  ja: () => import('./locales/ja').then(module => module.ja),
  ko: () => import('./locales/ko').then(module => module.ko),
  ar: () => import('./locales/ar').then(module => module.ar),
  ru: () => import('./locales/ru').then(module => module.ru),
  vi: () => import('./locales/vi').then(module => module.vi),
  de: () => import('./locales/de').then(module => module.de),
  fr: () => import('./locales/fr').then(module => module.fr),
  es: () => import('./locales/es').then(module => module.es),
  pt: () => import('./locales/pt').then(module => module.pt),
}

const loaded: Partial<Record<Language, Catalog>> = { en }
export const catalogOf = (language: Language) => loaded[language]

/** True when the catalog is ready to use. A failed download can be tried again. */
export async function loadCatalog(language: Language, from: Partial<Loaders> = loaders): Promise<boolean> {
  if (loaded[language]) return true
  try {
    const catalog = await from[language as Exclude<Language, 'en'>]?.()
    if (catalog) loaded[language] = catalog
  } catch { /* the caller keeps the language it has */ }
  return !!loaded[language]
}
