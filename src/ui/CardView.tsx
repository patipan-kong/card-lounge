// Placeholder DOM cards: clean and readable. Final faces (openly licensed vector set) arrive on Day 9.
import type { CSSProperties, MouseEvent } from 'react'
import { rankOf, suitOf, type Card, type Suit } from '../core/cards'
import { cardName } from '../i18n/i18n'
import { AVATAR_COLORS, type CharacterId } from '../profile/characters'
import { t } from '../i18n/i18n'

// U+FE0E asks for the text (not emoji) presentation of the suit symbols.
export const SUIT_SYMBOL: Record<Suit, string> = { C: '♣︎', D: '♦︎', H: '♥︎', S: '♠︎' }
export const isRed = (suit: Suit) => suit === 'H' || suit === 'D'
const rankLabel = (card: Card) => rankOf(card) === 'T' ? '10' : rankOf(card)

interface CardProps {
  card: Card
  className?: string
  style?: CSSProperties
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  /** Marks a card the player can play now. */
  playable?: boolean
}

export function CardFace({ card, className = '', style, onClick, disabled, playable }: CardProps) {
  const suit = suitOf(card)
  const content = (
    <>
      <span className="corner top"><span className="rank">{rankLabel(card)}</span><span className="suit">{SUIT_SYMBOL[suit]}</span></span>
      <span className="pip">{SUIT_SYMBOL[suit]}</span>
      <span className="corner bottom"><span className="rank">{rankLabel(card)}</span><span className="suit">{SUIT_SYMBOL[suit]}</span></span>
    </>
  )
  const classes = `card face ${isRed(suit) ? 'red' : 'black'} ${playable ? 'playable' : ''} ${className}`
  if (!onClick) return <div className={classes} style={style} data-card={card} role="img" aria-label={cardName(card)}>{content}</div>
  return (
    <button type="button" className={classes} style={style} data-card={card} onClick={onClick} disabled={disabled} aria-label={cardName(card)}>
      {content}
    </button>
  )
}

export function CardBack({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`card back ${className}`} style={style} aria-hidden="true" />
}

// Placeholder avatars: a colour and a fixed letter per character (a Thai name's first character can be a
// leading vowel, so names are not used). Final avatar art is Day 9.
const AVATAR_LETTER: Record<CharacterId, string> = { c1: 'A', c2: 'B', c3: 'C', c4: 'D', c5: 'E', c6: 'F' }

export function Avatar({ id }: { id: CharacterId | 'you' }) {
  const color = id === 'you' ? '#1f6f5c' : AVATAR_COLORS[id]
  return <span className="avatar" style={{ background: color }} aria-hidden="true">{id === 'you' ? '★' : AVATAR_LETTER[id]}</span>
}

export const characterName = (id: CharacterId) => t(`character.${id}`)
