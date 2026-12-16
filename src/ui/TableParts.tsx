// Table pieces shared by the Crazy Eights and President tables: seats, the human's hand, the in-game menu, match
// results and card movement helpers. Game-specific tables own their centre, prompts and summaries.
import { useLayoutEffect, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { Card } from '../core/cards'
import { number, t, type Language } from '../i18n/i18n'
import type { Seat } from '../match/result'
import type { CharacterId } from '../profile/characters'
import type { Speed } from '../profile/save'
import { Avatar, CardBack, CardFace, characterName, Portrait } from './CardView'
import { placeMood } from './moods'
import { Modal, Segmented } from './Overlays'

export type Opponents = readonly [CharacterId, CharacterId, CharacterId]
export interface Bubble { text: string; key: number }

export function seatName(opponents: Opponents, seat: Seat) {
  return seat === 0 ? t('table.you') : characterName(opponents[seat - 1])
}
export const seatAvatar = (opponents: Opponents, seat: Seat) => seat === 0 ? 'you' as const : opponents[seat - 1]

/** An AI seat: name, avatar, score, face-down hand. `status` is a short game-specific line (role, passed, out). */
export function Opponent({ seat, opponents, handSize, active, score, bubble, anchor, status, className = '', formatScore = number }: {
  seat: Seat; opponents: Opponents; handSize: number; active: boolean; score: number
  bubble?: Bubble; anchor: (element: HTMLElement | null) => void; status?: ReactNode; className?: string
  /** Hearts Deluxe shows signed scores. */
  formatScore?: (score: number) => string
}) {
  const id = opponents[seat - 1]
  const shown = Math.min(handSize, 8)
  return (
    <div className={`seat seat-${seat} ${active ? 'active' : ''} ${className}`} data-seat={seat}>
      <div className="who">
        <Avatar id={id} />
        <span className="name">{characterName(id)}</span>
        <span className="points">{t('table.points', { points: formatScore(score) })}</span>
        {bubble && <span key={bubble.key} className="bubble">{bubble.text}</span>}
      </div>
      {status && <span className="seat-status">{status}</span>}
      <div className="backs" ref={anchor} aria-label={`${handSize}`}>
        {shown > 0 ? Array.from({ length: shown }, (_, index) => <CardBack key={index} className="mini" />) : <span className="card mini empty" />}
        <span className="count">{handSize}</span>
      </div>
    </div>
  )
}

/** The human's hand. Cards overlap just enough to fit the available width. */
export function Hand({ cards, playable, selected, myTurn, blocked, onCard, handRef, classFor }: {
  cards: Card[]; playable: Set<Card>; selected?: ReadonlySet<Card>; myTurn: boolean; blocked: boolean
  onCard: (card: Card, event: MouseEvent<HTMLButtonElement>) => void
  handRef: RefObject<HTMLDivElement | null>
  /** Extra classes per card, e.g. the card just drawn or received. */
  classFor?: (card: Card) => string
}) {
  const [step, setStep] = useState<number | null>(null)
  useLayoutEffect(() => {
    const element = handRef.current
    if (!element) return
    const measure = () => {
      const card = element.querySelector<HTMLElement>('.card')
      if (!card) return
      const width = card.offsetWidth
      const available = element.clientWidth - 8
      const n = cards.length
      setStep(n <= 1 ? width : Math.min(width * 1.08, (available - width) / (n - 1)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [cards.length, handRef])
  return (
    <div className={`hand ${selected ? 'selectable' : ''}`} ref={handRef} aria-label={t('table.hand')}>
      {cards.map((card, index) => {
        const canPlay = playable.has(card)
        const isSelected = selected?.has(card) ?? false
        return (
          <CardFace key={card} card={card} playable={canPlay}
            className={`${myTurn && !canPlay ? 'dimmed' : ''} ${isSelected ? 'selected' : ''} ${classFor?.(card) ?? ''}`}
            style={index === 0 || step === null ? undefined : { marginLeft: `calc(${step}px - var(--card-w))` }}
            pressed={selected ? isSelected : undefined}
            disabled={blocked || !canPlay} onClick={event => { event.stopPropagation(); onCard(card, event) }} />
        )
      })}
    </div>
  )
}

export function TableMenu({ speed, language, onSpeed, onLanguage, onHowTo, onLeave, onClose }: {
  speed: Speed; language: Language; onSpeed: (speed: Speed) => void; onLanguage: (language: Language) => void
  onHowTo: () => void; onLeave: () => void; onClose: () => void
}) {
  return (
    <Modal title={t('menu.title')} onClose={onClose}>
      <div className="menu-list">
        <button type="button" className="primary" onClick={onClose}>{t('menu.resume')}</button>
        <button type="button" onClick={onHowTo}>{t('howto.title')}</button>
        <Segmented label={t('settings.speed')} value={speed} onChange={onSpeed}
          options={[{ value: 'normal', label: t('speed.normal') }, { value: 'fast', label: t('speed.fast') }]} />
        <Segmented label={t('settings.language')} value={language} onChange={onLanguage}
          options={[{ value: 'en', label: 'English' }, { value: 'th', label: 'ไทย' }]} />
        <button type="button" onClick={onLeave}>{t('menu.leave')}</button>
        <p className="note">{t('menu.leaveNote')}</p>
      </div>
    </Modal>
  )
}

/** "You win!", "You share the win!" or "You placed 3rd", for any number of players. */
export function resultHeadline(placements: readonly number[]): string {
  const mine = placements[0]
  if (mine === 1) return t(placements.filter(place => place === 1).length > 1 ? 'results.youShareWin' : 'results.youWin')
  return t('results.youPlaced', { place: t(`results.place.${mine}` as 'results.place.1') })
}

/** Match results: placements (ties shared), totals and the game's winning rule. */
export function Results({ opponents, scores, placements, note, paused, onPlayAgain, onMenu, formatScore = number }: {
  opponents: Opponents; scores: number[]; placements: number[]; note: string; paused: boolean
  onPlayAgain: () => void; onMenu: () => void; formatScore?: (score: number) => string
}) {
  const mine = placements[0]
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => placements[a] - placements[b] || a - b)
  return (
    <Modal title={t('results.title')} className="results">
      {mine === 1 && <Celebration />}
      <div className="winner">
        {order.filter(seat => placements[seat] === 1).map(seat => <Portrait key={seat} id={seatAvatar(opponents, seat)} mood="happy" />)}
        <p className={`headline ${mine === 1 ? 'win' : ''}`}>{resultHeadline(placements)}</p>
      </div>
      <ol className="placements">
        {order.map(seat => {
          const tied = placements.filter(place => place === placements[seat]).length > 1
          return (
            <li key={seat} className={seat === 0 ? 'me-row' : ''} data-place={placements[seat]}>
              <span className="place">{t(`results.place.${placements[seat]}` as 'results.place.1')}</span>
              <Avatar id={seatAvatar(opponents, seat)} mood={placeMood(placements[seat], placements)} />
              <span className="name">{seatName(opponents, seat)}</span>
              {tied && <span className="tie">{t('results.tie')}</span>}
              <span className="num">{t('table.points', { points: formatScore(scores[seat]) })}</span>
            </li>
          )
        })}
      </ol>
      <p className="note">{note}</p>
      <div className="modal-actions">
        <button type="button" onClick={onMenu}>{t('results.menu')}</button>
        <button type="button" className="primary" disabled={paused} onClick={onPlayAgain}>{t('results.playAgain')}</button>
      </div>
    </Modal>
  )
}

/** A burst of confetti for the human's wins. Decoration only: it takes no input and holds nothing back. */
export const Celebration = () => (
  <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}</div>
)

export const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** FLIP: the element appears to travel from `from` to where it now is. */
export function animateFrom(element: HTMLElement, from: DOMRect, duration: number, delay = 0) {
  const to = element.getBoundingClientRect()
  const dx = from.left + from.width / 2 - (to.left + to.width / 2)
  const dy = from.top + from.height / 2 - (to.top + to.height / 2)
  element.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 0.85 }, { transform: 'none', opacity: 1 }],
    { duration, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' },
  )
}

/** A face-down card flying between two places (a draw or an exchange the human cannot see). */
export function flyBack(from: DOMRect, to: DOMRect, duration: number, delay = 0) {
  const card = document.createElement('div')
  card.className = 'card back flyer'
  card.style.left = `${from.left}px`
  card.style.top = `${from.top}px`
  document.body.appendChild(card)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const animation = card.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.2 }],
    { duration, delay, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'backwards' },
  )
  animation.onfinish = () => card.remove()
  animation.oncancel = () => card.remove()
}
