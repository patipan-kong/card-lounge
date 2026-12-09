// Presentation-layer localisation. Engines and saves hold ids only; text is produced here at render time.
import { createContext } from 'react'
import type { Card, Rank, Suit } from '../core/cards'
import { rankOf, suitOf } from '../core/cards'
import { en, type MessageId } from './en'
import { th } from './th'

export type Language = 'en' | 'th'
export const LANGUAGES: readonly Language[] = ['en', 'th']
const catalogs: Record<Language, Record<MessageId, string>> = { en, th }

let active: Language = 'en'
/** Called by App when the language changes, before rendering. */
export function setLanguage(language: Language) {
  active = language
  if (typeof document !== 'undefined') document.documentElement.lang = language
}
export const activeLanguage = () => active
/** Re-renders memoised subtrees on language change. */
export const LanguageContext = createContext<Language>('en')

export function t(id: MessageId, values?: Record<string, string | number>): string {
  const template = catalogs[active][id] ?? en[id]
  return values ? template.replace(/\{(\w+)\}/g, (match, key: string) => key in values ? String(values[key]) : match) : template
}

export const suitName = (suit: Suit) => t(`suit.${suit}`)
export const rankName = (rank: Rank) => t(`rank.${rank}`)
export const cardName = (card: Card) => t('card.name', { rank: rankName(rankOf(card)), suit: suitName(suitOf(card)) })
export const number = (value: number) => value.toLocaleString(active === 'th' ? 'th-TH' : 'en-US')
/** A signed score (Hearts Deluxe): "+100", "-30", "0". */
export const signed = (value: number) => value > 0 ? `+${number(value)}` : number(value)

/**
 * First launch: the saved setting, else the platform language (SDK required step 3), else the browser's.
 * Thai for any `th` language tag, otherwise English.
 */
export function initialLanguage(saved: Language | null, ...candidates: (string | undefined | null)[]): Language {
  if (saved) return saved
  for (const candidate of candidates) {
    if (!candidate) continue
    return candidate.toLowerCase().startsWith('th') ? 'th' : 'en'
  }
  return 'en'
}
