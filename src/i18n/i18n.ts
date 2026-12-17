// Presentation-layer localisation. Engines and saves hold ids only; text is produced here at render time.
import { createContext } from 'react'
import type { Card, Rank, Suit } from '../core/cards'
import { rankOf, suitOf } from '../core/cards'
import { catalogOf } from './catalogs'
import { en, type MessageId } from './en'
import { interfaceDirection, LOCALES, type Language } from './languages'

export type { Language } from './languages'

let active: Language = 'en'
/** Called by App when the language changes, before rendering. Its catalog must be loaded; otherwise it stays English. */
export function setLanguage(language: Language) {
  active = catalogOf(language) ? language : 'en'
  if (typeof document === 'undefined') return
  document.documentElement.lang = LOCALES[active].lang
  document.documentElement.dir = interfaceDirection(active)
}
export const activeLanguage = () => active
/** Re-renders memoised subtrees on language change. */
export const LanguageContext = createContext<Language>('en')

/**
 * Cards, sums and signed or joined numbers: "Q♠", "A + 9", "−500", "3/6". Without isolation the Arabic text around them
 * would turn them around ("500−").
 */
const NOTATION = /[+\-−]?(?:\d+(?:[.,]\d+)*%?|\b[AJQK]\b)[♣♦♥♠]?(?:\s?[+/–…·\-−]?\s?(?:\d+(?:[.,]\d+)*%?|\b[AJQK]\b)[♣♦♥♠]?)*/g
const isolate = (text: string) => interfaceDirection(active) === 'rtl' ? text.replace(NOTATION, '⁦$&⁩') : text

export function t(id: MessageId, values?: Record<string, string | number>): string {
  const template = (catalogOf(active) ?? en)[id] ?? en[id]
  return isolate(values ? template.replace(/\{(\w+)\}/g, (match, key: string) => Object.hasOwn(values, key) ? String(values[key]) : match) : template)
}

export const suitName = (suit: Suit) => t(`suit.${suit}`)
export const rankName = (rank: Rank) => t(`rank.${rank}`)
export const cardName = (card: Card) => t('card.name', { rank: rankName(rankOf(card)), suit: suitName(suitOf(card)) })
export const number = (value: number) => value.toLocaleString(LOCALES[active].tag)
/** A signed score (Hearts Deluxe): "+100", "-30", "0". */
export const signed = (value: number) => isolate(value > 0 ? `+${number(value)}` : number(value))
