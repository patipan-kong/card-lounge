import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { SUITS, type Suit } from '../core/cards'
import type { MessageId } from '../i18n/en'
import { signed, t, suitName } from '../i18n/i18n'
import type { GameId } from '../profile/save'
import { isRed, SUIT_SYMBOL } from './CardView'

export function keepModalFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return
  const dialog = event.currentTarget
  const buttons = dialog.querySelectorAll<HTMLElement>('button:not(:disabled), .modal-body')
  const first = buttons[0]
  const last = buttons[buttons.length - 1]
  const focused = dialog.ownerDocument.activeElement
  const atEdge = event.shiftKey ? focused === first || focused === dialog : focused === last
  if (first && !atEdge) return
  event.preventDefault()
  const next = event.shiftKey ? last : first
  next?.focus()
}

/** After the last dialog: back to the control that opened it, if it is still there to use. */
export function returnFocus(opener: HTMLElement | null) {
  if (opener?.isConnected && !(opener as HTMLButtonElement).disabled) opener.focus()
}

/** A dialog over the current screen. Every dialog with an `onClose` shows a close button (Playgama 1.6.5). */
export function Modal({ title, children, onClose, className = '' }: {
  title: string; children: ReactNode; onClose?: () => void; className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = dialog.ownerDocument.activeElement as HTMLElement | null
    dialog.focus()
    return () => {
      // A dialog opened over another (Scoring from a Deluxe hand summary, review P2-03): give focus back to the
      // button that opened it, or else to the dialog still open, so Tab stays there instead of reaching the table.
      const open = [...dialog.ownerDocument.querySelectorAll<HTMLElement>('[role="dialog"]')].filter(other => other !== dialog)
      const below = opener?.closest<HTMLElement>('[role="dialog"]') ?? open[open.length - 1]
      if (!below) return returnFocus(opener)
      if (!below.isConnected) return
      const back = opener && opener.isConnected && below.contains(opener) && !(opener as HTMLButtonElement).disabled ? opener : below
      back.focus()
    }
  }, [])
  return (
    <div className="overlay" role="presentation">
      <div className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onKeyDown={keepModalFocus}>
        <div className="modal-head">
          <h2>{title}</h2>
          {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label={t('common.close')}>✕</button>}
        </div>
        {children}
      </div>
    </div>
  )
}

const HOW_TO: Record<GameId, readonly MessageId[]> = {
  'crazy-eights': ['howto.1', 'howto.2', 'howto.3', 'howto.4', 'howto.5'],
  president: ['howto.pr.1', 'howto.pr.2', 'howto.pr.3', 'howto.pr.cut', 'howto.pr.4', 'howto.pr.5', 'howto.pr.6'],
  hearts: ['howto.he.1', 'howto.he.2', 'howto.he.3', 'howto.he.4', 'howto.he.5', 'howto.he.6'],
  'hearts-deluxe': ['howto.hd.1', 'howto.hd.2', 'howto.hd.3', 'howto.hd.4', 'howto.hd.5'],
  'sum-ten': ['howto.st.1', 'howto.st.2', 'howto.st.3', 'howto.st.4'],
  'old-maid': ['howto.om.1', 'howto.om.2', 'howto.om.3', 'howto.om.4'],
}

export function HowToPlay({ game, onClose }: { game: GameId; onClose: () => void }) {
  return (
    <Modal title={`${t('howto.title')}: ${t(GAME_NAME[game])}`} onClose={onClose}>
      <ol className="howto">
        {HOW_TO[game].map(id => <li key={id}>{t(id)}</li>)}
      </ol>
      {game === 'hearts-deluxe' && <DeluxeScoring />}
      <div className="modal-actions"><button type="button" className="primary" onClick={onClose}>{t('common.ok')}</button></div>
    </Modal>
  )
}

export function Confirm({ title, body, ok, onOk, onCancel }: {
  title: string; body: string; ok: string; onOk: () => void; onCancel: () => void
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{body}</p>
      <div className="modal-actions">
        <button type="button" onClick={onCancel}>{t('common.cancel')}</button>
        <button type="button" className="primary danger" onClick={onOk}>{ok}</button>
      </div>
    </Modal>
  )
}

/** CE-5 / EC-08: choose the next suit; the suggested suit is marked and focused. */
export function SuitPicker({ suggested, hint, onPick, onCancel }: { suggested: Suit; hint?: boolean; onPick: (suit: Suit) => void; onCancel: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  return (
    <Modal title={t('suitPicker.title')} onClose={onCancel} className="suit-picker">
      {hint && <p className="suit-hint">{t('tip.ce.suit')}</p>}
      <div className="suits">
        {SUITS.map(suit => (
          <button key={suit} type="button" ref={suit === suggested ? ref : undefined} data-suit={suit}
            className={`suit-choice ${isRed(suit) ? 'red' : 'black'} ${suit === suggested ? 'suggested' : ''}`} onClick={() => onPick(suit)}>
            <span className="symbol">{SUIT_SYMBOL[suit]}</span>
            <span className="label">{suitName(suit)}</span>
            {suit === suggested && <span className="tag">{t('suitPicker.suggested')}</span>}
          </button>
        ))}
      </div>
    </Modal>
  )
}

export const GAME_NAME: Record<GameId, MessageId> = {
  'crazy-eights': 'game.crazyEights', president: 'game.president', hearts: 'game.hearts', 'hearts-deluxe': 'game.heartsDeluxe',
  'sum-ten': 'game.sumTen', 'old-maid': 'game.oldMaid',
}

/** HD-3, HD-4: the Hearts Deluxe card values and bonuses, for How to Play and the table's scoring reference. */
export function DeluxeScoring() {
  const rows: [string, string][] = [
    [t('hd.ref.lowHearts'), `${signed(-2)} … ${signed(-10)}`],
    ['J♥ · Q♥ · K♥ · A♥', [-20, -30, -40, -50].map(signed).join(' · ')],
    ['Q♠', signed(-100)],
    ['J♦', signed(100)],
    [`${t('hd.bonus.allHearts')}: ${t('hd.ref.allHearts')}`, signed(194)],
    [`${t('hd.bonus.moon')}: ${t('hd.ref.moon')}`, signed(294)],
    [`${t('hd.bonus.grandSlam')}: ${t('hd.ref.grandSlam')}`, signed(394)],
  ]
  return (
    <div className="deluxe-scoring">
      <table className="scores">
        <tbody>{rows.map(([label, value]) => <tr key={label}><td>{label}</td><td className="num">{value}</td></tr>)}</tbody>
      </table>
      <p className="note">{t('hd.ref.note')}</p>
    </div>
  )
}

/** Two-option segmented control used for language and AI speed. */
export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void
}) {
  return (
    <div className="setting">
      <span className="setting-label">{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map(option => (
          <button key={option.value} type="button" role="radio" aria-checked={option.value === value}
            className={option.value === value ? 'selected' : ''} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
