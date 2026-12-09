// The Hearts table: one human (seat 0, bottom) against three AI characters. Everything shown for the human comes
// from their PlayerView, so other hands and passes the human took no part in cannot leak into the UI.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type RefObject, type SetStateAction } from 'react'
import { suitOf, type Card } from '../core/cards'
import { suggestPass } from '../games/hearts/ai'
import { matchResult, playerView, sortHand } from '../games/hearts/rules'
import { HANDS, type Action, type Format, type GameEvent, type PassView, type PlayerView, type Trick, type TrickPlay } from '../games/hearts/types'
import { number, suitName, t, type Language } from '../i18n/i18n'
import { heartsDriver } from '../match/hearts'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import type { HeartsMatch, Speed } from '../profile/save'
import { Avatar, CardBack, CardFace } from './CardView'
import { HowToPlay, Modal } from './Overlays'
import {
  animateFrom, flyBack, Hand, Opponent, reducedMotion, Results, seatAvatar, seatName, TableMenu, type Bubble, type Opponents,
} from './TableParts'
import { ANIMATION_MS, useMatch, type EventBatch } from './useMatch'

interface HeartsTableProps {
  initial: HeartsMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: HeartsMatch, meaningful: boolean) => void
  onLeave: () => void
  onPlayAgain: (format: Format) => void
  onFinish: () => void
}

const directionName = (direction: PlayerView['direction']) => direction === 'none' ? '' : t(`he.direction.${direction}`)

/** The short status under a seat's name: ready while passing, then the points taken this hand. */
function seatStatus(view: PlayerView, seat: Seat): string | undefined {
  if (view.phase === 'passing') return view.chosen[seat] ? t('he.status.chosen') : undefined
  return view.taken[seat] > 0 ? t('he.status.taken', { points: number(view.taken[seat]) }) : undefined
}

export function HeartsTable(props: HeartsTableProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [howTo, setHowTo] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [selected, setSelected] = useState<Card[]>([])
  const paused = props.externalPause || menuOpen || howTo
  const { match, batch, act, speedUp, hurrying } = useMatch(props.initial, heartsDriver, { speed: props.speed, paused, onChange: props.onChange })
  const state = match.state
  const view = useMemo(() => playerView(state, 0), [state])
  const opponents = match.opponents as Opponents
  const myTurn = (view.phase === 'passing' || view.phase === 'playing') && view.turn === 0
  const passing = myTurn && view.phase === 'passing'

  const anchors = useRef<(HTMLElement | null)[]>([null, null, null, null])
  const centerRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const lastClick = useRef<DOMRect | null>(null)
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  useAnimations(batch, { anchors, centerRef, handRef, lastClick, speed: props.speed, setBubbles })

  // HE-3 / EC-24: every turn and every hand starts with nothing selected; passing cards are never preselected.
  useEffect(() => { setSelected([]) }, [view.turn, view.phase, view.handNumber, view.tricks.length, view.trick?.plays.length])

  const legalCards = view.legal.flatMap((action: Action) => action.type === 'play' ? [action.card] : [])
  const playable = new Set<Card>(passing ? view.hand : myTurn ? legalCards : [])
  const passTarget = view.direction === 'none' ? null : ((view.seat + { left: 1, across: 2, right: 3 }[view.direction]) % 4) as Seat
  const received = new Set(view.passes.filter(move => move.to === 0).flatMap(move => move.cards ?? []))

  const onCard = (card: Card, event: MouseEvent<HTMLButtonElement>) => {
    if (!myTurn || paused || !playable.has(card)) return
    lastClick.current = event.currentTarget.getBoundingClientRect()
    if (passing) {
      // Any three cards; picking a fourth drops the oldest pick.
      setSelected(previous => previous.includes(card) ? previous.filter(c => c !== card) : [...previous, card].slice(-3))
      return
    }
    // A first tap raises the card; a second tap on it (or Play) plays it, so a mis-tap in a 13-card hand costs nothing.
    if (selected[0] === card) act({ type: 'play', seat: 0, card })
    else setSelected([card])
  }
  const playSelected = () => {
    if (!selected.length || paused) return
    const element = handRef.current?.querySelector(`[data-card="${selected[0]}"]`)
    lastClick.current = element?.getBoundingClientRect() ?? lastClick.current
    act({ type: 'play', seat: 0, card: selected[0] })
  }
  const confirmPass = () => {
    if (!passing || selected.length !== 3 || paused) return
    act({ type: 'passCards', seat: 0, cards: selected })
  }

  const plays = view.trick?.plays ?? []
  const lastTrick = view.tricks.length ? view.tricks[view.tricks.length - 1] : null
  let prompt = ''
  if (view.phase === 'passing') {
    if (passing) prompt = `${t('he.prompt.pass', { direction: directionName(view.direction), name: seatName(opponents, passTarget!) })} ${t('he.prompt.passCount', { count: selected.length })}`
    else prompt = view.myChoice ? t('he.prompt.passWaiting') : t('prompt.waiting', { name: seatName(opponents, view.turn) })
  } else if (view.phase === 'playing') {
    if (!myTurn) prompt = t('prompt.waiting', { name: seatName(opponents, view.turn) })
    else if (!plays.length) {
      prompt = view.tricks.length === 0 ? t('he.prompt.lead2C')
        : !view.heartsBroken && view.hand.some(card => suitOf(card) !== 'H') ? t('he.prompt.leadNoHearts') : t('he.prompt.lead')
    } else {
      const led = suitOf(plays[0].card)
      const suit = suitName(led)
      prompt = view.hand.some(card => suitOf(card) === led) ? t('he.prompt.follow', { suit })
        : view.tricks.length === 0 ? t('he.prompt.voidFirst', { suit }) : t('he.prompt.void', { suit })
    }
    if (myTurn && selected.length) prompt = `${prompt} ${t('he.prompt.confirm')}`
  }
  const aiActing = (view.phase === 'passing' || view.phase === 'playing') && !myTurn
  const result = matchResult(state)
  const hand = sortHand(view.hand)
  const shownSelection = new Set(view.myChoice ?? selected)
  const showPasses = view.phase === 'playing' && view.tricks.length === 0 && plays.length === 0

  return (
    <div className={`table hearts ${myTurn ? 'my-turn' : ''}`} onClick={() => { if (aiActing) speedUp() }}>
      <header className="table-header">
        <span className="round-label">{t(`format.${match.format}`)} · {view.totalHands === null
          ? t('he.table.handClassic', { hand: view.handNumber }) : t('he.table.hand', { hand: view.handNumber, total: view.totalHands })}</span>
        <button type="button" className="menu-button" onClick={event => { event.stopPropagation(); setMenuOpen(true) }}>☰ {t('table.menu')}</button>
      </header>

      {([2, 1, 3] as Seat[]).map(seat => (
        <Opponent key={seat} seat={seat} opponents={opponents} handSize={view.handSizes[seat]} score={view.scores[seat]}
          active={aiActing && view.turn === seat} bubble={bubbles[seat]} status={seatStatus(view, seat)}
          anchor={element => { anchors.current[seat] = element }} />
      ))}

      <div className="center hearts-center" ref={centerRef} aria-live="polite">
        {view.phase === 'passing' ? <PassingInfo view={view} opponents={opponents} />
          : showPasses ? <PassPanel passes={view.passes} direction={view.direction} opponents={opponents} />
            : <TrickView plays={plays.length ? plays : lastTrick?.plays ?? []} winner={plays.length ? null : lastTrick} opponents={opponents} />}
        {(view.phase === 'playing' || view.phase === 'handOver') && (
          <span className={`hearts-chip ${view.heartsBroken ? 'broken' : ''}`}>{view.heartsBroken ? t('he.hearts.broken') : t('he.hearts.unbroken')}</span>
        )}
      </div>

      <div className="me">
        <div className={`prompt ${myTurn ? 'mine' : ''}`}>
          <span className="prompt-text">{prompt}{aiActing && !hurrying ? <small> {touchInput() ? t('prompt.tapToSpeed') : t('prompt.clickToSpeed')}</small> : null}</span>
          {myTurn && (
            <span className="prompt-actions">
              {passing ? (
                <>
                  <button type="button" disabled={paused} onClick={event => { event.stopPropagation(); setSelected(suggestPass(view)) }}>{t('he.action.suggest')}</button>
                  <button type="button" className="primary" disabled={paused || selected.length !== 3} onClick={event => { event.stopPropagation(); confirmPass() }}>{t('he.action.pass')}</button>
                </>
              ) : (
                <button type="button" className="primary" disabled={paused || !selected.length} onClick={event => { event.stopPropagation(); playSelected() }}>{t('he.action.play')}</button>
              )}
            </span>
          )}
        </div>
        <div className="my-info" ref={element => { anchors.current[0] = element }}>
          <Avatar id="you" />
          <span className="name">{t('table.you')}</span>
          <span className="points">{t('table.points', { points: number(view.scores[0]) })}</span>
          {seatStatus(view, 0) && <span className="status">{seatStatus(view, 0)}</span>}
          {bubbles[0] && <span key={bubbles[0].key} className="bubble">{bubbles[0].text}</span>}
        </div>
        <Hand cards={hand} playable={playable} selected={shownSelection} myTurn={myTurn} blocked={paused}
          onCard={onCard} handRef={handRef} classFor={card => received.has(card) && view.tricks.length === 0 ? 'received' : ''} />
      </div>

      {(view.phase === 'handOver' || view.phase === 'matchOver') && !showResults && (
        <HandSummary match={match} paused={paused}
          onNext={() => view.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextHand' })} />
      )}
      {showResults && result && (
        <Results opponents={opponents} scores={state.scores} placements={result.placements} note={t('results.lowestWinsHearts')}
          paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      {menuOpen && (
        <TableMenu speed={props.speed} language={props.language} onSpeed={props.onSpeed} onLanguage={props.onLanguage}
          onHowTo={() => { setMenuOpen(false); setHowTo(true) }} onLeave={props.onLeave} onClose={() => setMenuOpen(false)} />
      )}
      {howTo && <HowToPlay game="hearts" onClose={() => setHowTo(false)} />}
    </div>
  )
}

/** The current trick, each card in front of the seat that played it; a completed trick marks its winner. */
function TrickView({ plays, winner, opponents }: { plays: TrickPlay[]; winner: Trick | null; opponents: Opponents }) {
  const points = winner ? winner.plays.reduce((sum, play) => sum + (play.card === 'QS' ? 13 : suitOf(play.card) === 'H' ? 1 : 0), 0) : 0
  return (
    <div className="trick-area">
      <div className="trick">
        {plays.map(play => (
          <div key={play.card} className={`slot slot-${play.seat} ${winner?.winner === play.seat ? 'winner' : ''}`}>
            <CardFace card={play.card} />
          </div>
        ))}
      </div>
      {winner && (
        <span className="trick-caption">
          {winner.winner === 0 ? t('he.trick.youTake') : t('he.trick.takes', { name: seatName(opponents, winner.winner) })}
          {points > 0 && <strong> {t('he.trick.points', { points })}</strong>}
        </span>
      )}
    </div>
  )
}

/** While passing: the direction, or that this hand has no passing. */
function PassingInfo({ view, opponents }: { view: PlayerView; opponents: Opponents }) {
  const target = ((view.seat + { left: 1, across: 2, right: 3, none: 0 }[view.direction]) % 4) as Seat
  return (
    <div className="exchange pass-info">
      <h3>{t('he.pass.title', { direction: directionName(view.direction) })}</h3>
      <p>{seatName(opponents, 0)} → {seatName(opponents, target)}</p>
    </div>
  )
}

/** After passing, before the first card: the passes the human took part in face up, the others face down. */
function PassPanel({ passes, direction, opponents }: { passes: PassView[]; direction: PlayerView['direction']; opponents: Opponents }) {
  if (!passes.length) return <p className="pile-lead">{t('he.pass.none')}</p>
  return (
    <div className="exchange">
      <h3>{t('he.pass.title', { direction: directionName(direction) })}</h3>
      <ul>
        {passes.map(move => (
          <li key={move.from}>
            <span className="who">{seatName(opponents, move.from)} → {seatName(opponents, move.to)}</span>
            <span className="cards">
              {move.cards ? move.cards.map(card => <CardFace key={card} card={card} className="tiny" />)
                : [0, 1, 2].map(index => <CardBack key={index} className="tiny" />)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HandSummary({ match, paused, onNext }: { match: HeartsMatch; paused: boolean; onNext: () => void }) {
  const state = match.state
  const end = state.round.end!
  const opponents = match.opponents as Opponents
  const total = HANDS[state.format]
  const queen = state.round.tricks.find(trick => trick.plays.some(play => play.card === 'QS'))!.winner
  const headline = end.moon !== null
    ? (end.moon === 0 ? t('he.summary.youMoon') : t('he.summary.moon', { name: seatName(opponents, end.moon) }))
    : end.taken[0] === 0 ? t('he.summary.youClean')
      : queen === 0 ? t('he.summary.youQueen') : t('he.summary.queen', { name: seatName(opponents, queen) })
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => state.scores[a] - state.scores[b] || a - b)
  return (
    <Modal title={total === null ? t('he.summary.titleClassic', { hand: state.round.number }) : t('he.summary.title', { hand: state.round.number, total })} className="summary">
      <p className="headline">{headline}</p>
      <table className="scores">
        <thead><tr><th /><th>{t('he.summary.taken')}</th><th>{t('he.summary.hand')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {order.map(seat => (
            <tr key={seat} className={seat === 0 ? 'me-row' : ''}>
              <td className="who-cell"><Avatar id={seatAvatar(opponents, seat)} /> {seatName(opponents, seat)}</td>
              <td className="num">{number(end.taken[seat])}</td>
              <td className="num">{number(end.points[seat])}</td>
              <td className="num total">{number(state.scores[seat])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="modal-actions">
        <button type="button" className="primary" disabled={paused} onClick={onNext}>{state.phase === 'matchOver' ? t('summary.results') : t('he.summary.next')}</button>
      </div>
    </Modal>
  )
}

/** Card movement with the Web Animations API, and the short action bubbles over each seat. */
function useAnimations(batch: EventBatch<GameEvent>, refs: {
  anchors: RefObject<(HTMLElement | null)[]>
  centerRef: RefObject<HTMLDivElement | null>
  handRef: RefObject<HTMLDivElement | null>
  lastClick: RefObject<DOMRect | null>
  speed: Speed
  setBubbles: Dispatch<SetStateAction<Bubble[]>>
}) {
  useLayoutEffect(() => {
    if (batch.events.length === 0) return
    const duration = reducedMotion() ? 0 : ANIMATION_MS[refs.speed]
    const rect = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? null
    if (batch.events.some(event => event.type === 'deal')) refs.setBubbles([])
    const bubble = (seat: Seat, text: string) => refs.setBubbles(previous => {
      const next = [...previous]
      next[seat] = { text, key: batch.id }
      return next
    })
    batch.events.forEach((event, index) => {
      if (event.type === 'play') {
        const from = event.seat === 0 ? refs.lastClick.current ?? rect(refs.handRef.current) : rect(refs.anchors.current[event.seat])
        const card = refs.centerRef.current?.querySelector<HTMLElement>(`.trick [data-card="${event.card}"]`)
        if (from && card && duration) animateFrom(card, from, duration)
      } else if (event.type === 'passChosen' && event.seat !== 0) {
        bubble(event.seat, t('bubble.he.passed'))
      } else if (event.type === 'heartsBroken') {
        bubble(event.seat, t('bubble.he.broken'))
      } else if (event.type === 'trick' && event.points > 0) {
        bubble(event.trick.winner, t('bubble.he.takes', { points: event.points }))
      } else if (event.type === 'passed') {
        const { from, to, cards } = event.move
        const fromRect = from === 0 ? rect(refs.handRef.current) : rect(refs.anchors.current[from])
        const delay = index * 120
        if (to === 0 && fromRect && duration) {
          cards.forEach(card => {
            const element = refs.handRef.current?.querySelector<HTMLElement>(`[data-card="${card}"]`)
            if (element) animateFrom(element, fromRect, duration * 1.6, delay)
          })
        } else {
          const toRect = rect(refs.anchors.current[to])
          if (fromRect && toRect && duration) cards.forEach((_, i) => flyBack(fromRect, toRect, duration * 1.6, delay + i * 80))
        }
      } else if (event.type === 'deal' && duration) {
        const center = rect(refs.centerRef.current)
        refs.handRef.current?.querySelectorAll<HTMLElement>('.card').forEach((card, i) => {
          if (center) animateFrom(card, center, duration, i * 40)
        })
      }
    })
    refs.lastClick.current = null
    // Runs once per event batch; the refs and setters are stable.
  }, [batch])
}
