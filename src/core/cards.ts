// Standard 52-card deck. Cards are plain string ids ('QS', 'TH', '8C') so states stay JSON-serialisable.

export const SUITS = ['C', 'D', 'H', 'S'] as const
export type Suit = typeof SUITS[number]

export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'] as const
export type Rank = typeof RANKS[number]

export type Card = `${Rank}${Suit}`

export const rankOf = (card: Card) => card[0] as Rank
export const suitOf = (card: Card) => card[1] as Suit

/** All 52 cards in a fixed order: by suit (C, D, H, S), then by rank. */
export const fullDeck = (): Card[] => SUITS.flatMap(suit => RANKS.map(rank => `${rank}${suit}` as Card))

const allCards = new Set<string>(fullDeck())
export const isCard = (value: unknown): value is Card => typeof value === 'string' && allCards.has(value)

/** True when the cards are exactly the 52-card deck, each card once. */
export function isCompleteDeck(cards: readonly string[]): boolean {
  if (cards.length !== 52) return false
  const seen = new Set(cards)
  return seen.size === 52 && cards.every(card => allCards.has(card))
}
