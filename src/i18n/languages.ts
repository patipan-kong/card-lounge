export const LANGUAGES = ['en', 'th', 'zh', 'ja', 'ko', 'ar', 'ru', 'vi', 'de', 'fr', 'es', 'pt'] as const
export type LocaleLanguage = typeof LANGUAGES[number]

export const LOCALES = {
  en: { name: 'English', tag: 'en-US' },
  th: { name: 'ไทย', tag: 'th-TH' },
  zh: { name: '简体中文', tag: 'zh-Hans' },
  ja: { name: '日本語', tag: 'ja-JP' },
  ko: { name: '한국어', tag: 'ko-KR' },
  ar: { name: 'العربية', tag: 'ar-u-nu-latn' },
  ru: { name: 'Русский', tag: 'ru-RU' },
  vi: { name: 'Tiếng Việt', tag: 'vi-VN' },
  de: { name: 'Deutsch', tag: 'de-DE' },
  fr: { name: 'Français', tag: 'fr-FR' },
  es: { name: 'Español', tag: 'es' },
  pt: { name: 'Português', tag: 'pt-BR' },
} satisfies Record<LocaleLanguage, { name: string; tag: string }>

export function savedLanguage(value: unknown): LocaleLanguage | null {
  return typeof value === 'string' ? LANGUAGES.find(language => language === value) ?? null : null
}

function platformLanguage(value: string | null | undefined): LocaleLanguage | null {
  if (!value?.trim()) return null
  try {
    const locale = new Intl.Locale(value.trim().replaceAll('_', '-'))
    if (locale.language === 'zh' && locale.maximize().script !== 'Hans') return null
    return savedLanguage(locale.language)
  } catch {
    return null
  }
}

export function preferredLanguage(saved: unknown, bridge: string | null | undefined): LocaleLanguage {
  return savedLanguage(saved) ?? platformLanguage(bridge) ?? 'en'
}

export const interfaceDirection = (language: LocaleLanguage) => language === 'ar' ? 'rtl' : 'ltr'
export const tableDirection = 'ltr'
