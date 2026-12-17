// Node 22. Run with --experimental-strip-types; draft data can be inventoried before font export.
import { LANGUAGES, LOCALES } from '../src/i18n/languages.ts'
import { en } from '../src/i18n/en.ts'
import { th } from '../src/i18n/th.ts'

const language = process.argv[2]
if (!LANGUAGES.includes(language)) throw new Error(`Pass one language: ${LANGUAGES.join(' ')}`)

const messages = language === 'en' ? en : language === 'th' ? th
  : (await import(`../src/i18n/drafts/${language}.ts`))[language]
const nativeNames = LANGUAGES.map(code => LOCALES[code].name).join('')
// Include dynamic card notation, signed scores and the selection mark.
const chrome = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789♣♦♥♠+−–→…·✓✕±'
const text = Object.values(messages).join('').replace(/\{\w+\}/g, '') + nativeNames + chrome
const points = [...new Set([...text.normalize('NFC')].map(char => char.codePointAt(0)))].sort((a, b) => a - b)
process.stdout.write(points.map(point => 'U+' + point.toString(16).toUpperCase().padStart(4, '0')).join(',') + '\n')
