// The characters each language's own font files must contain. Node 22: node --experimental-strip-types
// scripts/localization-glyphs.mjs prints them as JSON for the font export; src/i18n/fonts.test.ts checks the files.
import { LANGUAGES, LOCALES } from '../src/i18n/languages.ts'

/** What the Mitr files loaded for everyone already cover (styles.css), and the spaces and marks no font has to draw. */
const BASE = /[\u0000-\u00ff\u2000-\u206f\u2212\u0e01-\u0e5b]/u
/** Card and arrow symbols come from the device's own symbol font in every language, as before V0.8.2. */
const SYMBOLS = /[♣♦♥♠→✓✕★]/u
/** Every Vietnamese letter, so that small changes to the texts do not need a new file. */
const VIETNAMESE = [...'ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ'].flatMap(c => [c, c.toUpperCase()]).join('')

export const FONT_OF = { vi: 'mitr-ext', fr: 'mitr-ext', de: 'mitr-ext', es: 'mitr-ext', pt: 'mitr-ext', ru: 'rubik-ru', ar: 'rubik-ar', ja: 'mplus-ja', ko: 'notosanskr-ko', zh: 'notosanssc-zh' }
/** The language names of the selector, shown before any of those files is loaded. */
export const NAMES_OF = { vi: 'mitr-names', ru: 'rubik-names', ar: 'rubik-names', ja: 'mplus-names', ko: 'notosanskr-names', zh: 'notosanssc-names' }

export const needed = text => [...new Set(text.normalize('NFC'))].filter(c => !BASE.test(c) && !SYMBOLS.test(c)).sort().join('')

export async function inventory() {
  const fonts = {}
  const add = (file, text) => { fonts[file] = needed((fonts[file] ?? '') + text) }
  add('mitr-ext', VIETNAMESE)
  for (const [language, file] of Object.entries(FONT_OF)) {
    const catalog = (await import(`../src/i18n/locales/${language}.ts`))[language]
    add(file, Object.values(catalog).join('').replace(/\{\w+\}/g, ''))
  }
  for (const language of LANGUAGES) if (NAMES_OF[language]) add(NAMES_OF[language], LOCALES[language].name)
  return fonts
}

/** The Latin and Thai characters of every language, for the files loaded for everyone. Spaces are never drawn. */
export async function base() {
  let text = ''
  for (const language of LANGUAGES) {
    const catalog = language === 'en' ? import('../src/i18n/en.ts') : language === 'th' ? import('../src/i18n/th.ts') : import(`../src/i18n/locales/${language}.ts`)
    text += Object.values((await catalog)[language]).join('') + LOCALES[language].name
  }
  return [...new Set(text)].filter(c => BASE.test(c) && !/\s/u.test(c)).sort().join('')
}

if (process.argv[1]?.endsWith('localization-glyphs.mjs')) process.stdout.write(JSON.stringify(await inventory(), null, 1))
