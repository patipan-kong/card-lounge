// DOM cards: clean and readable. The card back and the portraits are artwork (art.ts).
import { createContext, useContext, type CSSProperties, type MouseEvent } from 'react'
import { rankOf, suitOf, type Card, type Suit } from '../core/cards'
import { cardName } from '../i18n/i18n'
import { AVATAR_COLORS, CHARACTER_NAMES, type CharacterId } from '../profile/characters'
import { portrait, type Mood, type PortraitId } from './art'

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
  /** Selection state in hands where several cards are chosen (President). */
  pressed?: boolean
}

export function CardFace({ card, className = '', style, onClick, disabled, playable, pressed }: CardProps) {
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
    <button type="button" className={classes} style={style} data-card={card} onClick={onClick} disabled={disabled} aria-pressed={pressed} aria-label={cardName(card)}>
      {content}
    </button>
  )
}

export function CardBack({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`card back ${className}`} style={style} aria-hidden="true" />
}

/** Who 'you' is at this table: the avatar saved with the match. The lounge cat elsewhere. */
export const HumanPortrait = createContext<PortraitId>('you')
function usePortraitId(id: PortraitId) {
  const human = useContext(HumanPortrait)
  return id === 'you' ? human : id
}

/** A character bust without a frame. Decorative: the name always stands beside it. */
export function Portrait({ id, mood = 'normal' }: { id: PortraitId; mood?: Mood }) {
  return <img className="portrait" src={portrait(usePortraitId(id), mood)} alt="" draggable={false} data-mood={mood} />
}

/** The same bust in a round frame of the character's colour. */
export function Avatar({ id, mood }: { id: PortraitId; mood?: Mood }) {
  const shown = usePortraitId(id)
  return <span className="avatar" style={{ background: shown === 'you' ? '#fde7b0' : AVATAR_COLORS[shown] }} aria-hidden="true"><Portrait id={id} mood={mood} /></span>
}

export const characterName = (id: CharacterId) => CHARACTER_NAMES[id]
