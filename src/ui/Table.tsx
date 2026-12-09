// The Crazy Eights table: one human (seat 0, bottom) against three AI characters. Everything shown for the human
// comes from their PlayerView, so hidden cards cannot leak into the UI.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type RefObject, type SetStateAction } from 'react'
import { RANKS, rankOf, suitOf, type Card, type Suit } from '../core/cards'
import { handPenalty, matchResult, playerView, suggestSuit } from '../games/crazy-eights/rules'
import { ROUNDS, type Action, type Format, type GameEvent } from '../games/crazy-eights/types'
import { number, suitName, t, type Language } from '../i18n/i18n'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import type { SavedMatch, Speed } from '../profile/save'
import { Avatar, CardBack, CardFace, characterName, isRed, SUIT_SYMBOL } from './CardView'
import { HowToPlay, Modal, Segmented, SuitPicker } from './Overlays'
import { ANIMATION_MS, useMatch, type EventBatch } from './useMatch'

interface TableProps {
  initial: SavedMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: SavedMatch, meaningful: boolean) => void
  onLeave: () => void
  onPlayAgain: (format: Format) => void
  onFinish: () => void
}

const formatName = (format: Format) => t(`format.${format}`)
// Human hand order: alternating colours (♠ ♥ ♣ ♦), then rank. Presentation only.
const SUIT_ORDER: Record<Suit, number> = { S: 0, H: 1, C: 2, D: 3 }
const sortHand = (hand: Card[]) => [...hand].sort((a, b) =>
  SUIT_ORDER[suitOf(a)] - SUIT_ORDER[suitOf(b)] || RANKS.indexOf(rankOf(a)) - RANKS.indexOf(rankOf(b)))

export function seatName(match: SavedMatch, seat: Seat) {
  return seat === 0 ? t('table.you') : characterName(match.opponents[seat - 1])
}

export function Table(props: TableProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [howTo, setHowTo] = useState(false)
  const [pendingEight, setPendingEight] = useState<Card | null>(null)
  const [showResults, setShowResults] = useState(false)
  const paused = props.externalPause || menuOpen || howTo
  const { match, batch, act, speedUp, hurrying } = useMatch(props.initial, { speed: props.speed, paused, onChange: props.onChange })
  const state = match.state
  const view = useMemo(() => playerView(state, 0), [state])
  const myTurn = state.phase === 'playing' && view.turn === 0

  const anchors = useRef<(HTMLElement | null)[]>([null, null, null, null])
  const stockRef = useRef<HTMLButtonElement>(null)
  const discardRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const lastClick = useRef<DOMRect | null>(null)
  const [bubbles, setBubbles] = useState<{ text: string; key: number }[]>([])

  useAnimations(batch, { anchors, stockRef, discardRef, handRef, lastClick, speed: props.speed, setBubbles })

  const playAction = useCallback((card: Card): Action | null => {
    const options = view.legal.filter(action => action.type === 'play' && action.card === card)
    return options.length === 1 ? options[0] : null
  }, [view])

  const onCard = (card: Card, event: MouseEvent<HTMLButtonElement>) => {
    if (!myTurn || paused || pendingEight) return
    const options = view.legal.filter(action => action.type === 'play' && action.card === card)
    if (options.length === 0) return
    lastClick.current = event.currentTarget.getBoundingClientRect()
    if (options.length > 1) setPendingEight(card) // an 8 that does not go out: choose a suit
    else act(options[0])
  }

  const playDrawn = () => {
    if (!view.drawn || paused || pendingEight) return
    lastClick.current = handRef.current?.querySelector(`[data-card="${view.drawn}"]`)?.getBoundingClientRect() ?? null
    const single = playAction(view.drawn)
    if (single) act(single)
    else setPendingEight(view.drawn)
  }

  const canDraw = myTurn && view.legal.some(action => action.type === 'draw')
  const mustPass = myTurn && view.legal.some(action => action.type === 'pass')
  const playable = new Set(myTurn ? view.legal.flatMap(action => action.type === 'play' ? [action.card] : []) : [])

  let prompt: string
  if (state.phase !== 'playing') prompt = ''
  else if (!myTurn) prompt = t('prompt.waiting', { name: seatName(match, view.turn) })
  else if (view.drawn) prompt = t('prompt.drawn')
  else if (canDraw) prompt = t('prompt.draw')
  else if (mustPass) prompt = t('prompt.pass')
  else if (view.chosenSuit) prompt = t('prompt.yourTurnSuit', { suit: suitName(view.chosenSuit) })
  else prompt = t('prompt.yourTurn')

  const hand = sortHand(view.hand)
  const result = matchResult(state)

  return (
    <div className={`table ${myTurn ? 'my-turn' : ''}`} onClick={() => { if (!myTurn && state.phase === 'playing') speedUp() }}>
      <header className="table-header">
        <span className="round-label">{formatName(match.format)} · {t('table.round', { round: view.roundNumber, total: view.totalRounds })}</span>
        <button type="button" className="menu-button" onClick={event => { event.stopPropagation(); setMenuOpen(true) }}>☰ {t('table.menu')}</button>
      </header>

      {([2, 1, 3] as Seat[]).map(seat => (
        <Opponent key={seat} seat={seat} match={match} handSize={view.handSizes[seat]} active={state.phase === 'playing' && view.turn === seat}
          score={view.scores[seat]} bubble={bubbles[seat]} anchor={element => { anchors.current[seat] = element }} />
      ))}

      <div className="center">
        <button type="button" ref={stockRef} className={`stock ${canDraw ? 'can-draw' : ''}`} disabled={paused || !canDraw}
          aria-label={t('table.stock', { count: view.stockSize })}
          onClick={event => { event.stopPropagation(); if (canDraw) act({ type: 'draw', seat: 0 }) }}>
          {view.stockSize > 0 ? <CardBack /> : <div className="card empty" />}
          <span className="count">{view.stockSize}</span>
        </button>
        <div className="discard" ref={discardRef} aria-label={t('table.discard')}>
          {view.discard.length > 1 && <CardFace key={`under-${view.discard[view.discard.length - 2]}`} card={view.discard[view.discard.length - 2]} className="under" />}
          <CardFace key={view.top} card={view.top} className="top" />
          {view.chosenSuit && (
            <span className={`chosen-suit ${isRed(view.chosenSuit) ? 'red' : 'black'}`}>
              {t('table.chosenSuit', { suit: suitName(view.chosenSuit) })} <b>{SUIT_SYMBOL[view.chosenSuit]}</b>
            </span>
          )}
        </div>
      </div>

      <div className="me">
        <div className={`prompt ${myTurn ? 'mine' : ''}`} aria-live="polite">
          <span className="prompt-text">{prompt}{!myTurn && state.phase === 'playing' && !hurrying ? <small> {touchInput() ? t('prompt.tapToSpeed') : t('prompt.clickToSpeed')}</small> : null}</span>
          {myTurn && view.drawn && (
            <span className="prompt-actions">
              <button type="button" className="primary" disabled={paused || !!pendingEight} onClick={playDrawn}>{t('action.play')}</button>
              <button type="button" disabled={paused || !!pendingEight} onClick={() => act({ type: 'keep', seat: 0 })}>{t('action.keep')}</button>
            </span>
          )}
          {mustPass && <span className="prompt-actions"><button type="button" className="primary" disabled={paused} onClick={() => act({ type: 'pass', seat: 0 })}>{t('action.pass')}</button></span>}
        </div>
        <div className="my-info" ref={element => { anchors.current[0] = element }}>
          <Avatar id="you" />
          <span className="name">{t('table.you')}</span>
          <span className="points">{t('table.points', { points: number(view.scores[0]) })}</span>
          {bubbles[0] && <span key={bubbles[0].key} className="bubble">{bubbles[0].text}</span>}
        </div>
        <Hand cards={hand} playable={playable} drawn={view.drawn} myTurn={myTurn} blocked={paused || !!pendingEight} onCard={onCard} handRef={handRef} />
      </div>

      {pendingEight && (
        <SuitPicker suggested={suggestSuit(view.hand.filter(card => card !== pendingEight), suitOf(pendingEight))}
          onCancel={() => setPendingEight(null)}
          onPick={suit => { if (act({ type: 'play', seat: 0, card: pendingEight, suit })) setPendingEight(null) }} />
      )}

      {state.phase !== 'playing' && !showResults && (
        <RoundSummary match={match} paused={paused} onNext={() => state.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextRound' })} />
      )}
      {showResults && result && (
        <Results match={match} placements={result.placements} paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      {menuOpen && (
        <Modal title={t('menu.title')} onClose={() => setMenuOpen(false)}>
          <div className="menu-list">
            <button type="button" className="primary" onClick={() => setMenuOpen(false)}>{t('menu.resume')}</button>
            <button type="button" onClick={() => { setMenuOpen(false); setHowTo(true) }}>{t('howto.title')}</button>
            <Segmented label={t('settings.speed')} value={props.speed} onChange={props.onSpeed}
              options={[{ value: 'normal', label: t('speed.normal') }, { value: 'fast', label: t('speed.fast') }]} />
            <Segmented label={t('settings.language')} value={props.language} onChange={props.onLanguage}
              options={[{ value: 'en', label: 'English' }, { value: 'th', label: 'ไทย' }]} />
            <button type="button" onClick={props.onLeave}>{t('menu.leave')}</button>
            <p className="note">{t('menu.leaveNote')}</p>
          </div>
        </Modal>
      )}
      {howTo && <HowToPlay onClose={() => setHowTo(false)} />}
    </div>
  )
}

function Opponent({ seat, match, handSize, active, score, bubble, anchor }: {
  seat: Seat; match: SavedMatch; handSize: number; active: boolean; score: number
  bubble?: { text: string; key: number }; anchor: (element: HTMLElement | null) => void
}) {
  const id = match.opponents[seat - 1]
  const shown = Math.min(handSize, 8)
  return (
    <div className={`seat seat-${seat} ${active ? 'active' : ''}`} data-seat={seat}>
      <div className="who">
        <Avatar id={id} />
        <span className="name">{characterName(id)}</span>
        <span className="points">{t('table.points', { points: number(score) })}</span>
        {bubble && <span key={bubble.key} className="bubble">{bubble.text}</span>}
      </div>
      <div className="backs" ref={anchor} aria-label={`${handSize}`}>
        {Array.from({ length: shown }, (_, index) => <CardBack key={index} className="mini" />)}
        <span className="count">{handSize}</span>
      </div>
    </div>
  )
}

/** The human's hand. Cards overlap just enough to fit the available width. */
function Hand({ cards, playable, drawn, myTurn, blocked, onCard, handRef }: {
  cards: Card[]; playable: Set<Card>; drawn: Card | null; myTurn: boolean; blocked: boolean
  onCard: (card: Card, event: MouseEvent<HTMLButtonElement>) => void
  handRef: RefObject<HTMLDivElement | null>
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
    <div className="hand" ref={handRef} aria-label={t('table.hand')}>
      {cards.map((card, index) => {
        const canPlay = playable.has(card)
        return (
          <CardFace key={card} card={card} playable={canPlay}
            className={`${myTurn && !canPlay ? 'dimmed' : ''} ${card === drawn ? 'drawn' : ''}`}
            style={index === 0 || step === null ? undefined : { marginLeft: `calc(${step}px - var(--card-w))` }}
            disabled={blocked || !canPlay} onClick={event => { event.stopPropagation(); onCard(card, event) }} />
        )
      })}
    </div>
  )
}

function RoundSummary({ match, paused, onNext }: { match: SavedMatch; paused: boolean; onNext: () => void }) {
  const state = match.state
  const end = state.round.end!
  const headline = end.reason === 'blocked' ? t('summary.blocked')
    : end.winner === 0 ? t('summary.youWentOut') : t('summary.wentOut', { name: seatName(match, end.winner!) })
  return (
    <Modal title={t('summary.roundTitle', { round: state.round.number, total: ROUNDS[match.format] })} className="summary">
      <p className="headline">{headline}</p>
      <table className="scores">
        <thead><tr><th /><th>{t('summary.left')}</th><th>{t('summary.round')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {([0, 1, 2, 3] as Seat[]).map(seat => (
            <tr key={seat} className={seat === 0 ? 'me-row' : ''}>
              <td className="who-cell"><Avatar id={seat === 0 ? 'you' : match.opponents[seat - 1]} /> {seatName(match, seat)}</td>
              <td className="left-cards">{state.round.hands[seat].length ? sortHand(state.round.hands[seat]).map(card => <CardFace key={card} card={card} className="tiny" />) : '—'}</td>
              <td className="num">{number(handPenalty(state.round.hands[seat]))}</td>
              <td className="num total">{number(state.scores[seat])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="modal-actions">
        <button type="button" className="primary" disabled={paused} onClick={onNext}>{state.phase === 'matchOver' ? t('summary.results') : t('summary.next')}</button>
      </div>
    </Modal>
  )
}

function Results({ match, placements, paused, onPlayAgain, onMenu }: { match: SavedMatch; placements: number[]; paused: boolean; onPlayAgain: () => void; onMenu: () => void }) {
  const mine = placements[0]
  const sharedWin = mine === 1 && placements.filter(place => place === 1).length > 1
  const headline = mine === 1 ? (sharedWin ? t('results.youShareWin') : t('results.youWin'))
    : t('results.youPlaced', { place: t(`results.place.${mine}` as 'results.place.1') })
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => placements[a] - placements[b] || a - b)
  return (
    <Modal title={t('results.title')} className="results">
      <p className={`headline ${mine === 1 ? 'win' : ''}`}>{headline}</p>
      <ol className="placements">
        {order.map(seat => {
          const tied = placements.filter(place => place === placements[seat]).length > 1
          return (
            <li key={seat} className={seat === 0 ? 'me-row' : ''}>
              <span className="place">{t(`results.place.${placements[seat]}` as 'results.place.1')}</span>
              <Avatar id={seat === 0 ? 'you' : match.opponents[seat - 1]} />
              <span className="name">{seatName(match, seat)}</span>
              {tied && <span className="tie">{t('results.tie')}</span>}
              <span className="num">{t('table.points', { points: number(match.state.scores[seat]) })}</span>
            </li>
          )
        })}
      </ol>
      <p className="note">{t('results.lowestWins')}</p>
      <div className="modal-actions">
        <button type="button" onClick={onMenu}>{t('results.menu')}</button>
        <button type="button" className="primary" disabled={paused} onClick={onPlayAgain}>{t('results.playAgain')}</button>
      </div>
    </Modal>
  )
}

/** Card movement with the Web Animations API, and the short action bubbles over each seat. */
function useAnimations(batch: EventBatch, refs: {
  anchors: RefObject<(HTMLElement | null)[]>
  stockRef: RefObject<HTMLButtonElement | null>
  discardRef: RefObject<HTMLDivElement | null>
  handRef: RefObject<HTMLDivElement | null>
  lastClick: RefObject<DOMRect | null>
  speed: Speed
  setBubbles: Dispatch<SetStateAction<{ text: string; key: number }[]>>
}) {
  useLayoutEffect(() => {
    if (batch.events.length === 0) return
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduce ? 0 : ANIMATION_MS[refs.speed]
    const rect = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? null
    const bubble = (seat: Seat, text: string) => refs.setBubbles(previous => {
      const next = [...previous]
      next[seat] = { text, key: batch.id }
      return next
    })
    batch.events.forEach((event: GameEvent) => {
      if (event.type === 'play') {
        const from = event.seat === 0 ? refs.lastClick.current ?? rect(refs.handRef.current) : rect(refs.anchors.current[event.seat])
        const target = refs.discardRef.current?.querySelector<HTMLElement>('.card.top')
        if (from && target && duration) animateFrom(target, from, duration)
        if (event.suit) bubble(event.seat, t('bubble.chose', { suit: suitName(event.suit) }))
      } else if (event.type === 'draw') {
        const stock = rect(refs.stockRef.current)
        if (!stock || !duration) {
          // nothing to animate
        } else if (event.seat === 0) {
          const target = refs.handRef.current?.querySelector(`[data-card="${event.card}"]`)
          if (target) animateFrom(target as HTMLElement, stock, duration)
        } else {
          const to = rect(refs.anchors.current[event.seat])
          if (to) flyBack(stock, to, duration)
        }
        if (event.seat !== 0) bubble(event.seat, t('bubble.drew'))
      } else if (event.type === 'pass') {
        bubble(event.seat, t('bubble.passed'))
      } else if (event.type === 'keep' && event.seat !== 0) {
        bubble(event.seat, t('bubble.kept'))
      } else if (event.type === 'deal' && duration) {
        const stock = rect(refs.stockRef.current)
        refs.handRef.current?.querySelectorAll<HTMLElement>('.card').forEach((card, index) => {
          if (stock) animateFrom(card, stock, duration, index * 70)
        })
      }
    })
    refs.lastClick.current = null
    // Runs once per event batch; the refs and setters are stable.
  }, [batch])
}

function animateFrom(element: HTMLElement, from: DOMRect, duration: number, delay = 0) {
  const to = element.getBoundingClientRect()
  const dx = from.left + from.width / 2 - (to.left + to.width / 2)
  const dy = from.top + from.height / 2 - (to.top + to.height / 2)
  element.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 0.85 }, { transform: 'none', opacity: 1 }],
    { duration, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' },
  )
}

/** A face-down card flying from the stock to an opponent. */
function flyBack(from: DOMRect, to: DOMRect, duration: number) {
  const card = document.createElement('div')
  card.className = 'card back flyer'
  card.style.left = `${from.left}px`
  card.style.top = `${from.top}px`
  document.body.appendChild(card)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const animation = card.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.2 }],
    { duration, easing: 'cubic-bezier(.3,.6,.4,1)' },
  )
  animation.onfinish = () => card.remove()
  animation.oncancel = () => card.remove()
}
