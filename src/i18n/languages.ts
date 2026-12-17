export const LANGUAGES = ['en', 'th', 'zh', 'ja', 'ko', 'ar', 'ru', 'vi', 'de', 'fr', 'es', 'pt'] as const
export type Language = typeof LANGUAGES[number]

/** `name`: as its readers write it. `lang`: for the page, which also chooses the fonts. `tag`: for numbers. */
export const LOCALES: Record<Language, { name: string; lang: string; tag: string }> = {
  en: { name: 'English', lang: 'en', tag: 'en-US' },
  th: { name: 'ไทย', lang: 'th', tag: 'th-TH' },
  zh: { name: '简体中文', lang: 'zh-Hans', tag: 'zh-Hans' },
  ja: { name: '日本語', lang: 'ja', tag: 'ja-JP' },
  ko: { name: '한국어', lang: 'ko', tag: 'ko-KR' },
  ar: { name: 'العربية', lang: 'ar', tag: 'ar-u-nu-latn' }, // Latin digits, as on the cards
  ru: { name: 'Русский', lang: 'ru', tag: 'ru-RU' },
  vi: { name: 'Tiếng Việt', lang: 'vi', tag: 'vi-VN' },
  de: { name: 'Deutsch', lang: 'de', tag: 'de-DE' },
  fr: { name: 'Français', lang: 'fr', tag: 'fr-FR' },
  es: { name: 'Español', lang: 'es', tag: 'es' },
  pt: { name: 'Português', lang: 'pt-BR', tag: 'pt-BR' },
}

/** The player's own choice from the save; null, or a value this version does not know, means Automatic. */
export const savedLanguage = (value: unknown): Language | null => LANGUAGES.find(language => language === value) ?? null

/** Automatic: the platform's language, else English. Never the browser's (Playgama 3.4.2). */
export function automaticLanguage(platform: string | null | undefined): Language {
  if (!platform?.trim()) return 'en'
  try {
    const locale = new Intl.Locale(platform.trim().replaceAll('_', '-'))
    // Traditional Chinese readers get English, not Simplified.
    if (locale.language === 'zh' && locale.maximize().script !== 'Hans') return 'en'
    return savedLanguage(locale.language) ?? 'en'
  } catch { return 'en' }
}

export const interfaceDirection = (language: Language) => language === 'ar' ? 'rtl' : 'ltr'
