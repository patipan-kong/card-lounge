// The card table shared by all six games: its frame and header, the friends around it, the human's plate and hand, the
// in-game menu, round and match results, and card movement. Each game's table owns its centre, prompts and scores.
import { Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { Card } from '../core/cards'
import { t, type Language } from '../i18n/i18n'
import { LOCALES } from '../i18n/languages'
import type { CharacterId } from '../profile/characters'
import type { GameId, Speed } from '../profile/save'
import { gameIcon, type Mood, type PortraitId } from './art'
import { takeBreak } from './ad-flow'
import { Avatar, CardBack, CardFace, characterName, Portrait } from './CardView'
import { Icon } from './Icon'
import { LanguageGlobe } from './LanguageDialog'
import { placeMood } from './moods'
import { GAME_NAME, HowToPlay, Modal, Segmented } from './Overlays'
import { DoubleCoins, MatchReward, RoundReward, TableGame } from './Progress'
import { sfx, stopGameSounds, type Sound } from './sound'
import { ANIMATION_MS } from './useMatch'

export type Opponents = readonly CharacterId[]
export interface Bubble { text: string; key: number }

export const seatName = (opponents: Opponents, seat: number) => seat === 0 ? t('table.you') : characterName(opponents[seat - 1])
export const seatAvatar = (opponents: Opponents, seat: number): PortraitId => seat === 0 ? 'you' : opponents[seat - 1]

interface Settings {
  speed: Speed
  language: Language
  sfx: boolean
  music: boolean
  onSpeed: (speed: Speed) => void
  /** Opens the language dialog over the menu. */
  onLanguage: () => void
  onSfx: (on: boolean) => void
  onMusic: (on: boolean) => void
  onLeave: () => void
}
/** What App gives every table. `A`: the game's actions; `C`: what Play again repeats. */
export interface TableProps<M, A, C> extends Settings {
  initial: M
  externalPause: boolean
  /** `action` is the human's own action, or null for AI and automatic steps. */
  onChange: (match: M, meaningful: boolean, action: A | null) => void
  onPlayAgain: (config: C) => void
  onFinish: () => void
}
export type Overlay = 'menu' | 'help' | null

/** The table itself: header, cloth and whatever the game puts on it. Dialogs go beside it, not inside. */
export function TableFrame({ game, detail, myTurn, className = '', inert, onClick, settings, onOverlay, extra, children }: {
  game: GameId; detail: string; myTurn: boolean; className?: string; inert?: boolean; onClick?: () => void
  settings: Settings; onOverlay: (overlay: Overlay) => void
  /** Another header button (Hearts Deluxe scoring). */
  extra?: ReactNode; children: ReactNode
}) {
  const press = (action: () => void) => (event: MouseEvent) => { event.stopPropagation(); action() }
  return (
    <div className={`table ${className} ${myTurn ? 'my-turn' : ''}`} data-game={game} inert={inert} onClick={onClick}>
      <header className="table-header">
        <div className="game-badge">
          <img src={gameIcon(game)} alt="" draggable={false} />
          <span><b>{t(GAME_NAME[game])}</b><span className="round-label">{detail}</span></span>
        </div>
        <div className="header-actions">
          {extra}
          <button type="button" className="round-button" aria-label={t('howto.title')} onClick={press(() => onOverlay('help'))}><Icon name="help" /></button>
          <button type="button" className="round-button fast-button" aria-label={`${t('settings.speed')}: ${t('speed.fast')}`} aria-pressed={settings.speed === 'fast'}
            onClick={press(() => settings.onSpeed(settings.speed === 'fast' ? 'normal' : 'fast'))}><Icon name="fast" /></button>
          <button type="button" className="round-button menu-button" aria-label={t('table.menu')} onClick={press(() => onOverlay('menu'))}><Icon name="menu" /></button>
        </div>
      </header>
      <div className="felt" aria-hidden="true" />
      {children}
      <FlyerLayer />
    </div>
  )
}

/** Places around the table, clockwise from the human's left, by number of players. */
const PLACES = {
  3: ['left', 'right'],
  4: ['left', 'across', 'right'],
  5: ['left', 'far', 'far', 'right'],
  6: ['left', 'far', 'across', 'far', 'right'],
} as const

/** The friends. With five or six players, those across the table share one row. */
export function Friends({ count = 4, render }: { count?: keyof typeof PLACES; render: (seat: number, place: string) => ReactNode }) {
  const places = PLACES[count]
  const friend = (index: number) => render(index + 1, places[index])
  return (
    <>
      {count > 3 && <div className={`far-side ${count > 4 ? 'crowd' : ''}`}>{places.map((_, index) => index).slice(1, -1).map(friend)}</div>}
      {friend(0)}
      {friend(places.length - 1)}
    </>
  )
}

/** A friend at the table: the bust behind the table's edge, then the name plate and the face-down hand. */
export function Friend({ seat, place, id, mood = 'normal', handSize, active, score, status, bubble, anchor, className = '' }: {
  seat: number; place: string; id: CharacterId; mood?: Mood; handSize: number; active: boolean; score: string
  /** A short game-specific line (role, passed, safe), shown over the bust so that it never moves the layout. */
  status?: ReactNode
  bubble?: Bubble; anchor: (element: HTMLElement | null) => void; className?: string
}) {
  return (
    <div className={`seat seat-${place} friend ${active ? 'active' : ''} ${className}`} data-seat={seat}>
      <Portrait id={id} mood={mood} />
      <div className="who">
        {status && <span className="seat-status">{status}</span>}
        <span className="name">{characterName(id)}</span>
        <span className="points">{score}</span>
        {bubble && <span key={bubble.key} className="bubble">{bubble.text}</span>}
      </div>
      <div className="backs" ref={anchor} role="img" aria-label={t('table.cards', { count: handSize })}>
        {Array.from({ length: Math.min(handSize, 5) }, (_, index) => <CardBack key={index} className="mini" />)}
        {handSize > 0 && <span className="count">{handSize}</span>}
      </div>
    </div>
  )
}

/** The human's plate: their avatar, the score and the same short status as the friends have. */
export function MyInfo({ mood = 'normal', score, status, bubble, anchor, className = '' }: {
  mood?: Mood; score: string; status?: ReactNode; bubble?: Bubble; anchor: (element: HTMLElement | null) => void; className?: string
}) {
  return (
    <div className={`my-info ${className}`} ref={anchor}>
      <Avatar id="you" mood={mood} />
      <span className="name">{t('table.you')}</span>
      <span className="points">{score}</span>
      {status && <span className="status">{status}</span>}
      {bubble && <span key={bubble.key} className="bubble">{bubble.text}</span>}
    </div>
  )
}

/** The human's hand. Cards overlap just enough to fit the available width, in one row or, where the styles set `--rows: 2`, two. */
export function Hand({ cards, playable, selected, myTurn, blocked, onCard, handRef, classFor, className = '' }: {
  cards: readonly Card[]; playable: Set<Card>; selected?: ReadonlySet<Card>; myTurn: boolean; blocked: boolean
  onCard: (card: Card, event: MouseEvent<HTMLButtonElement>) => void
  handRef: RefObject<HTMLDivElement | null>
  /** Extra classes per card, e.g. the card just drawn or received. */
  classFor?: (card: Card) => string
  className?: string
}) {
  const [step, setStep] = useState<number | null>(null)
  const [perRow, setPerRow] = useState(cards.length)
  useLayoutEffect(() => {
    const element = handRef.current
    if (!element) return
    const measure = () => {
      const card = element.querySelector<HTMLElement>('.card')
      if (!card) return
      const width = card.offsetWidth
      // The padding, and room for the rounding of `offsetWidth`: a row that is too full by a fraction would wrap.
      const available = element.clientWidth - 10
      const n = getComputedStyle(element).getPropertyValue('--rows').trim() === '2' ? Math.ceil(cards.length / 2) : cards.length
      setPerRow(n)
      setStep(n <= 1 ? width : Math.min(width * 1.08, (available - width) / (n - 1)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [cards.length, className, handRef])
  return (
    <div className={`hand ${selected ? 'selectable' : ''} ${className}`} ref={handRef} aria-label={t('table.hand')}>
      {cards.map((card, index) => {
        const canPlay = playable.has(card)
        const isSelected = selected?.has(card) ?? false
        return (
          <Fragment key={card}>
            {index === perRow && <span className="row-break" />}
            <CardFace card={card} playable={canPlay}
              className={`${myTurn && !canPlay ? 'dimmed' : ''} ${isSelected ? 'selected' : ''} ${classFor?.(card) ?? ''}`}
              style={index % perRow === 0 || step === null ? undefined : { marginLeft: `calc(${step}px - var(--card-w))` }}
              pressed={selected ? isSelected : undefined}
              disabled={blocked || !canPlay} onClick={event => { event.stopPropagation(); onCard(card, event) }} />
          </Fragment>
        )
      })}
    </div>
  )
}

/** The in-game menu and How to play. */
export function TableOverlays({ game, overlay, onOverlay, settings }: {
  game: GameId; overlay: Overlay; onOverlay: (overlay: Overlay) => void; settings: Settings
}) {
  const close = () => onOverlay(null)
  useEffect(() => { if (overlay) stopGameSounds() }, [overlay])
  if (overlay === 'help') return <HowToPlay game={game} onClose={close} />
  return overlay === 'menu' && (
    <Modal title={t('menu.title')} onClose={close}>
      <div className="menu-list">
        <button type="button" className="primary" onClick={close}>{t('menu.resume')}</button>
        <button type="button" onClick={() => onOverlay('help')}>{t('howto.title')}</button>
        <Segmented label={t('settings.speed')} value={settings.speed} onChange={settings.onSpeed}
          options={[{ value: 'normal', label: t('speed.normal') }, { value: 'fast', label: t('speed.fast') }]} />
        <button type="button" className="language-row" onClick={settings.onLanguage}><LanguageGlobe />{t('settings.language')}: <bdi>{LOCALES[settings.language].name}</bdi></button>
        <SoundSettings {...settings} />
        <button type="button" onClick={settings.onLeave}>{t('menu.leave')}</button>
        <p className="note">{t('menu.leaveNote')}</p>
      </div>
    </Modal>
  )
}

/** Its own buttons make no tap sound: switching off must be silent, and switching on plays a sample. */
export function SoundSettings({ sfx, music, onSfx, onMusic }: Pick<Settings, 'sfx' | 'music' | 'onSfx' | 'onMusic'>) {
  const row = (label: string, on: boolean, change: (on: boolean) => void) => (
    <Segmented label={label} value={on ? 'on' : 'off'} onChange={value => change(value === 'on')}
      options={[{ value: 'on', label: t('settings.on') }, { value: 'off', label: t('settings.off') }]} />
  )
  return (
    <div className="sound-setting" data-silent>
      {row(t('settings.music'), music, onMusic)}
      {row(t('settings.sfx'), sfx, onSfx)}
    </div>
  )
}

/** The end of a round or hand: who it was about, the game's own score table and the way on. */
export function RoundSummary({ title, className = '', hero, mood = 'happy', headline, win, celebrate, sound, paused, next, onNext, extra, children }: {
  title: string; className?: string; hero: PortraitId | null; mood?: Mood; headline: ReactNode
  /** The human did well: a large headline. */
  win?: boolean
  /** Confetti, richer for a bonus. */
  celebrate?: 'win' | 'bonus' | false
  sound?: Sound | false
  paused: boolean; next: string; onNext: () => void; extra?: ReactNode; children: ReactNode
}) {
  useSound(sound)
  const game = useContext(TableGame)
  return (
    <Modal title={title} className={`summary ${className}`}>
      {celebrate && <Celebration bonus={celebrate === 'bonus'} />}
      <div className="winner">
        {hero && <Portrait id={hero} mood={mood} />}
        <div className="headline-block"><div className={`headline ${win ? 'win' : ''}`}>{headline}</div><RoundReward /></div>
      </div>
      {children}
      <div className="modal-actions">
        {extra}
        <button type="button" className="primary" disabled={paused} onClick={() => takeBreak(game, 'round_continue', onNext)}>{next}</button>
      </div>
    </Modal>
  )
}

/** One sound when a dialog opens. */
function useSound(sound: Sound | false | undefined) {
  useEffect(() => { if (sound) sfx(sound) }, [sound])
}

/** "You win!", "You share the win!" or "You placed 3rd", for any number of players. */
export function resultHeadline(placements: readonly number[]): string {
  const mine = placements[0]
  if (mine === 1) return t(placements.filter(place => place === 1).length > 1 ? 'results.youShareWin' : 'results.youWin')
  return t('results.youPlaced', { place: t(`results.place.${mine}` as 'results.place.1') })
}

/** Match results: placements (ties shared), totals and the game's winning rule, for three to six players. */
export function Results({ opponents, scores, placements, note, paused, onPlayAgain, onMenu }: {
  opponents: Opponents
  /** As shown, by seat. */
  scores: readonly string[]
  placements: readonly number[]; note: string; paused: boolean
  onPlayAgain: () => void; onMenu: () => void
}) {
  const won = placements[0] === 1
  useSound(won && 'win')
  const game = useContext(TableGame)
  const order = placements.map((_, seat) => seat).sort((a, b) => placements[a] - placements[b] || a - b)
  return (
    <Modal title={t('results.title')} className="results">
      {won && <Celebration />}
      <div className="winner">
        {order.filter(seat => placements[seat] === 1).map(seat => <Portrait key={seat} id={seatAvatar(opponents, seat)} mood="happy" />)}
        <div className="headline-block"><p className={`headline ${won ? 'win' : ''}`}>{resultHeadline(placements)}</p><MatchReward /></div>
      </div>
      <ol className="placements" data-players={placements.length}>
        {order.map(seat => {
          const tied = placements.filter(place => place === placements[seat]).length > 1
          return (
            <li key={seat} className={seat === 0 ? 'me-row' : ''} data-place={placements[seat]}>
              <span className="place">{t(`results.place.${placements[seat]}` as 'results.place.1')}</span>
              <Avatar id={seatAvatar(opponents, seat)} mood={placeMood(placements[seat], placements)} />
              <span className="name">{seatName(opponents, seat)}</span>
              {tied && <span className="tie">{t('results.tie')}</span>}
              <span className="num">{scores[seat]}</span>
            </li>
          )
        })}
      </ol>
      <p className="note">{note}</p>
      <div className="modal-actions">
        <DoubleCoins paused={paused} />
        <button type="button" disabled={paused} onClick={() => takeBreak(game, 'match_exit', onMenu)}>{t('results.menu')}</button>
        <button type="button" className="primary" disabled={paused} onClick={() => takeBreak(game, 'match_exit', onPlayAgain)}>{t('results.playAgain')}</button>
      </div>
    </Modal>
  )
}

/** A burst of confetti for the human's wins, with stars and hearts for a bonus. It takes no input and holds nothing back. */
const Celebration = ({ bonus }: { bonus?: boolean }) => (
  <div className={`confetti ${bonus ? 'bonus' : ''}`} aria-hidden="true">
    {Array.from({ length: bonus ? 30 : 18 }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}
  </div>
)

const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** How long card movement takes now: 0 when the player prefers reduced motion. */
export const motionMs = (speed: Speed) => reducedMotion() ? 0 : ANIMATION_MS[speed]
export const rectOf = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? null

/**
 * Where decorative cards fly. They are copies: the real cards stand at their final place from the start and can be
 * pressed throughout. The layer is part of the table, so leaving the table takes every flying card with it; `inert`
 * keeps the copies out of reach of pointers, the keyboard and screen readers.
 */
function FlyerLayer() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const layer = ref.current!
    flyers = layer
    return () => {
      for (const animation of layer.getAnimations({ subtree: true })) animation.cancel()
      if (flyers === layer) flyers = null
    }
  }, [])
  return <div className="flyers" ref={ref} inert aria-hidden="true" />
}
let flyers: HTMLElement | null = null
/** For tests. */
export const setFlyerLayer = (layer: HTMLElement | null) => { flyers = layer }

/** Sends `copy` from the middle of `from` to the middle of `to`, then removes it. */
function fly(copy: HTMLElement, from: DOMRect, to: DOMRect, first: Keyframe, last: Keyframe, options: KeyframeAnimationOptions) {
  copy.classList.add('flyer')
  copy.style.left = `${from.left + from.width / 2}px`
  copy.style.top = `${from.top + from.height / 2}px`
  flyers!.appendChild(copy)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const animation = copy.animate(
    [{ ...first, transform: `translate(-50%, -50%) ${first.transform ?? ''}` }, { ...last, transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) ${last.transform ?? ''}` }],
    { ...options, fill: 'both' },
  )
  animation.onfinish = animation.oncancel = () => copy.remove()
}

/** The card appears to travel from `from` to its place. Only a copy moves; the card itself is shown when it lands. */
export function animateFrom(element: HTMLElement, from: DOMRect, duration: number, delay = 0) {
  if (!flyers) return
  // A card that moves on before it has landed leaves its first flight.
  for (const old of flyers.querySelectorAll(`[data-card="${element.dataset.card}"]`)) old.remove()
  const copy = element.cloneNode(true) as HTMLElement
  copy.removeAttribute('style')
  copy.classList.remove('playable', 'selected', 'dimmed')
  copy.style.setProperty('--card-w', `${element.offsetWidth}px`)
  // Opacity, not position or visibility: the card keeps its place and takes presses while its copy is on the way.
  element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: delay + duration })
  fly(copy, from, element.getBoundingClientRect(), { transform: 'scale(0.9)', opacity: 0.85 }, { opacity: 1 }, { duration, delay, easing: 'cubic-bezier(.2,.7,.3,1)' })
}

/** A card flying between two places: face down (a draw or an exchange the human cannot see), or a copy of `face`. */
export function flyBack(from: DOMRect, to: DOMRect, duration: number, delay = 0, face: Node | null = null) {
  if (!flyers) return
  const card = face ? face.cloneNode(true) as HTMLElement : document.createElement('div')
  if (!face) card.className = 'card back'
  fly(card, from, to, { opacity: 1 }, { transform: 'scale(0.5)', opacity: 0.2 }, { duration, delay, easing: 'cubic-bezier(.3,.6,.4,1)' })
}

/** A new deal: the human's cards fan out from the middle and each friend gets theirs. */
export function dealCards(from: DOMRect | null, hand: HTMLElement | null, anchors: readonly (HTMLElement | null)[], speed: Speed) {
  sfx('deal')
  const duration = motionMs(speed)
  if (!from || !duration) return
  const cards = hand?.querySelectorAll<HTMLElement>('.card') ?? []
  const step = Math.min(55, 420 / Math.max(1, cards.length))
  cards.forEach((card, index) => animateFrom(card, from, duration, index * step))
  anchors.forEach((anchor, seat) => { if (seat > 0 && anchor) flyBack(from, anchor.getBoundingClientRect(), duration, seat * step) })
}

/**
 * Runs `deal` once when the table opens on a match nobody has played in yet. Later deals arrive as game events. It
 * waits for the frame in which the hand has its final spacing, before anything is painted.
 */
export function useOpeningDeal(fresh: boolean, deal: () => void) {
  useLayoutEffect(() => {
    if (!fresh) return
    const frame = requestAnimationFrame(deal)
    return () => cancelAnimationFrame(frame)
    // The first render only: what `deal` uses are refs.
  }, [])
}
