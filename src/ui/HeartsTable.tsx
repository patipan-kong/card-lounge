// The Hearts and Hearts Deluxe table: one human (seat 0, bottom) against three AI characters. Everything shown for the
// human comes from their PlayerView, so other hands and passes the human took no part in cannot leak into the UI.
// Hearts Deluxe differs only in what the scores mean: signed values, bonuses, a threshold and highest-wins.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type RefObject, type SetStateAction } from 'react'
import { suitOf, type Card } from '../core/cards'
import { suggestPass } from '../games/hearts/ai'
import { suggestDeluxePass } from '../games/hearts/deluxe-ai'
import { matchResult, playerView, sortHand } from '../games/hearts/rules'
import { capturedCards, deluxeValue, RULES, trickValue } from '../games/hearts/scoring'
import type { Action, Format, GameEvent, PassView, PlayerView, Trick, TrickPlay, Variant } from '../games/hearts/types'
import { number, signed, suitName, t, type Language } from '../i18n/i18n'
import { heartsDriver } from '../match/hearts'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import type { HeartsMatch, Speed } from '../profile/save'
import { Avatar, CardBack, CardFace } from './CardView'
import { DeluxeScoring, HowToPlay, Modal } from './Overlays'
import {
  animateFrom, flyBack, Hand, Opponent, reducedMotion, Results, seatAvatar, seatName, TableMenu, type Bubble, type Opponents,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { ANIMATION_MS, useMatch, type EventBatch } from './useMatch'

interface HeartsTableProps {
  initial: HeartsMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: HeartsMatch, meaningful: boolean, action: Action | null) => void
  onLeave: () => void
  onPlayAgain: (format: Format) => void
  onFinish: () => void
}

const directionName = (direction: PlayerView['direction']) => direction === 'none' ? '' : t(`he.direction.${direction}`)

/** Scores as each game shows them: Hearts penalty points, Hearts Deluxe signed values. */
const scoreText = (game: Variant) => game === 'hearts-deluxe' ? signed : number

/** The short status under a seat's name: ready while passing, then the points taken this hand. */
function seatStatus(view: PlayerView, seat: Seat): string | undefined {
  if (view.phase === 'passing') return view.chosen[seat] ? t('he.status.chosen') : undefined
  return view.taken[seat] !== 0 ? t('he.status.taken', { points: scoreText(view.game)(view.taken[seat]) }) : undefined
}

/** HD-3: Hearts Deluxe marks each scoring card in the hand with its value (styles.css, .hd-v). */
const valueClass = (card: Card) => deluxeValue(card) !== 0 ? `hd-v hd-v-${card}` : ''

export function HeartsTable(props: HeartsTableProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [howTo, setHowTo] = useState(false)
  const [scoring, setScoring] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [selected, setSelected] = useState<Card[]>([])
  const paused = props.externalPause || menuOpen || howTo || scoring
  const { match, batch, act, speedUp, hurrying } = useMatch(props.initial, heartsDriver, { speed: props.speed, paused, onChange: props.onChange })
  const state = match.state
  const view = useMemo(() => playerView(state, 0), [state])
  const deluxe = state.game === 'hearts-deluxe'
  const formatScore = scoreText(state.game)
  const opponents = match.opponents as Opponents
  const myTurn = (view.phase === 'passing' || view.phase === 'playing') && view.turn === 0
  const passing = myTurn && view.phase === 'passing'

  const anchors = useRef<(HTMLElement | null)[]>([null, null, null, null])
  const centerRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const lastClick = useRef<DOMRect | null>(null)
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  useAnimations(batch, { anchors, centerRef, handRef, lastClick, speed: props.speed, setBubbles, formatScore })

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
  // Guidance gives way to the prompt once a card is selected.
  const tip: Tip | null = !myTurn || selected.length ? null
    : passing ? { id: 'pass', text: t(deluxe ? 'tip.hd.pass' : 'tip.he.pass') } : { id: 'trick', text: t(deluxe ? 'tip.hd.trick' : 'tip.he.trick') }
  const result = matchResult(state)
  const hand = sortHand(view.hand)
  const shownSelection = new Set(view.myChoice ?? selected)
  const showPasses = view.phase === 'playing' && view.tricks.length === 0 && plays.length === 0

  return (
    <div className={`table hearts ${myTurn ? 'my-turn' : ''}`} onClick={() => { if (aiActing) speedUp() }}>
      <header className="table-header">
        {/* Hearts Deluxe: the threshold names the format, and the shorter label fits short landscape screens. */}
        <span className="round-label">{deluxe ? t('hd.table.hand', { hand: view.handNumber, target: signed(view.target!) })
          : `${t(`format.${match.format}`)} · ${view.totalHands === null
            ? t('he.table.handClassic', { hand: view.handNumber }) : t('he.table.hand', { hand: view.handNumber, total: view.totalHands })}`}</span>
        <span className="header-actions">
          {deluxe && <button type="button" className="menu-button scoring-button" onClick={event => { event.stopPropagation(); setScoring(true) }}>{t('hd.table.scoring')}</button>}
          <button type="button" className="menu-button" onClick={event => { event.stopPropagation(); setMenuOpen(true) }}>☰ {t('table.menu')}</button>
        </span>
      </header>

      {([2, 1, 3] as Seat[]).map(seat => (
        <Opponent key={seat} seat={seat} opponents={opponents} handSize={view.handSizes[seat]} score={view.scores[seat]} formatScore={formatScore}
          active={aiActing && view.turn === seat} bubble={bubbles[seat]} status={seatStatus(view, seat)}
          anchor={element => { anchors.current[seat] = element }} />
      ))}

      <div className="center hearts-center" ref={centerRef} aria-live="polite">
        {view.phase === 'passing' ? <PassingInfo view={view} opponents={opponents} />
          : showPasses ? <PassPanel passes={view.passes} direction={view.direction} opponents={opponents} />
            : <TrickView game={state.game} plays={plays.length ? plays : lastTrick?.plays ?? []} winner={plays.length ? null : lastTrick} opponents={opponents} />}
        {(view.phase === 'playing' || view.phase === 'handOver') && (
          <span className={`hearts-chip ${view.heartsBroken ? 'broken' : ''}`}>{view.heartsBroken ? t('he.hearts.broken') : t('he.hearts.unbroken')}</span>
        )}
      </div>

      <div className="me">
        <div className={`prompt ${myTurn ? 'mine' : ''}`}>
          <span className="prompt-text"><Prompt game={state.game} tip={tip}>{prompt}{aiActing && !hurrying ? <small> {touchInput() ? t('prompt.tapToSpeed') : t('prompt.clickToSpeed')}</small> : null}</Prompt></span>
          {myTurn && (
            <span className="prompt-actions">
              {passing ? (
                <>
                  <button type="button" disabled={paused} onClick={event => { event.stopPropagation(); setSelected(deluxe ? suggestDeluxePass(view) : suggestPass(view)) }}>{t('he.action.suggest')}</button>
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
          <span className="points">{t('table.points', { points: formatScore(view.scores[0]) })}</span>
          {seatStatus(view, 0) && <span className="status">{seatStatus(view, 0)}</span>}
          {bubbles[0] && <span key={bubbles[0].key} className="bubble">{bubbles[0].text}</span>}
        </div>
        <Hand cards={hand} playable={playable} selected={shownSelection} myTurn={myTurn} blocked={paused}
          onCard={onCard} handRef={handRef}
          classFor={card => `${received.has(card) && view.tricks.length === 0 ? 'received' : ''} ${deluxe ? valueClass(card) : ''}`.trim()} />
      </div>

      {(view.phase === 'handOver' || view.phase === 'matchOver') && !showResults && (
        <HandSummary match={match} paused={paused} onScoring={() => setScoring(true)}
          onNext={() => view.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextHand' })} />
      )}
      {showResults && result && (
        <Results opponents={opponents} scores={state.scores} placements={result.placements} formatScore={formatScore}
          note={deluxe ? t('results.highestWinsDeluxe') : t('results.lowestWinsHearts')}
          paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      {menuOpen && (
        <TableMenu speed={props.speed} language={props.language} onSpeed={props.onSpeed} onLanguage={props.onLanguage}
          onHowTo={() => { setMenuOpen(false); setHowTo(true) }} onLeave={props.onLeave} onClose={() => setMenuOpen(false)} />
      )}
      {howTo && <HowToPlay game={state.game} onClose={() => setHowTo(false)} />}
      {scoring && (
        <Modal title={t('hd.table.scoringTitle')} onClose={() => setScoring(false)}>
          <DeluxeScoring />
          <div className="modal-actions"><button type="button" className="primary" onClick={() => setScoring(false)}>{t('common.ok')}</button></div>
        </Modal>
      )}
    </div>
  )
}

/** The current trick, each card in front of the seat that played it; a completed trick marks its winner. */
function TrickView({ game, plays, winner, opponents }: { game: Variant; plays: TrickPlay[]; winner: Trick | null; opponents: Opponents }) {
  const points = winner ? trickValue(game, winner.plays) : 0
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
          {points !== 0 && <strong className={points > 0 && game === 'hearts-deluxe' ? 'gain' : ''}> {game === 'hearts-deluxe' ? signed(points) : t('he.trick.points', { points })}</strong>}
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

function HandSummary({ match, paused, onNext, onScoring }: { match: HeartsMatch; paused: boolean; onNext: () => void; onScoring: () => void }) {
  if (match.state.game === 'hearts-deluxe') return <DeluxeSummary match={match} paused={paused} onNext={onNext} onScoring={onScoring} />
  const state = match.state
  const end = state.round.end!
  const opponents = match.opponents as Opponents
  const total = RULES.hearts.totalHands(state.format)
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

/**
 * The Hearts Deluxe hand summary explains the score: the hearts, QS and JD each seat took, and how a bonus
 * reverses the penalties (HD-4). Standings are highest first.
 */
function DeluxeSummary({ match, paused, onNext, onScoring }: { match: HeartsMatch; paused: boolean; onNext: () => void; onScoring: () => void }) {
  const state = match.state
  const end = state.round.end!
  const opponents = match.opponents as Opponents
  const captured = capturedCards(state.round.tricks)
  const holder = (card: Card) => SEATS_ORDER.find(seat => captured[seat].includes(card))!
  const heartsOf = (seat: Seat) => captured[seat].filter(card => suitOf(card) === 'H').reduce((sum, card) => sum + deluxeValue(card), 0)
  const specialOf = (seat: Seat) => captured[seat].filter(card => card === 'QS' || card === 'JD').reduce((sum, card) => sum + deluxeValue(card), 0)
  const bonusSeat = end.moon
  const name = (seat: Seat) => seat === 0 ? t('table.you') : seatName(opponents, seat)
  let headline: string
  let calc: string | null = null
  if (bonusSeat !== null && end.bonus) {
    const bonus = t(`hd.bonus.${end.bonus}`)
    headline = bonusSeat === 0 ? t('hd.summary.youBonus', { bonus }) : t('hd.summary.bonus', { name: name(bonusSeat), bonus })
    const parts = [t('hd.summary.calcHearts', { from: signed(-194), to: signed(194) })]
    if (captured[bonusSeat].includes('QS')) parts.push(t('hd.summary.calcQueen', { from: signed(-100), to: signed(100) }))
    if (captured[bonusSeat].includes('JD')) parts.push(t('hd.summary.calcJack', { value: signed(100) }))
    calc = `${name(bonusSeat)}: ${parts.join(' · ')} = ${signed(end.points[bonusSeat])}`
  } else {
    headline = t('hd.summary.cards', { jack: name(holder('JD')), queen: name(holder('QS')) })
  }
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => state.scores[b] - state.scores[a] || a - b)
  return (
    <Modal title={t('he.summary.titleClassic', { hand: state.round.number })} className="summary deluxe-summary">
      <p className="headline">{headline}</p>
      {calc && <p className="calc">{calc}</p>}
      <table className="scores">
        <thead><tr><th /><th>{t('hd.summary.hearts')}</th><th>{t('hd.summary.special')}</th><th>{t('he.summary.hand')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {order.map(seat => {
            const bonus = seat === bonusSeat
            const hearts = bonus ? 194 : heartsOf(seat)
            const special = bonus && captured[seat].includes('QS') ? specialOf(seat) + 200 : specialOf(seat)
            return (
              <tr key={seat} className={`${seat === 0 ? 'me-row' : ''} ${bonus ? 'bonus-row' : ''}`}>
                <td className="who-cell"><Avatar id={seatAvatar(opponents, seat)} /> {seatName(opponents, seat)}</td>
                <td className="num">{signed(hearts)}</td>
                <td className="num">{signed(special)}</td>
                <td className="num">{signed(end.points[seat])}</td>
                <td className="num total">{signed(state.scores[seat])}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="note">{t('hd.summary.threshold', { target: signed(RULES['hearts-deluxe'].target(state.format)!) })}</p>
      <div className="modal-actions">
        <button type="button" disabled={paused} onClick={onScoring}>{t('hd.table.scoring')}</button>
        <button type="button" className="primary" disabled={paused} onClick={onNext}>{state.phase === 'matchOver' ? t('summary.results') : t('he.summary.next')}</button>
      </div>
    </Modal>
  )
}

const SEATS_ORDER: readonly Seat[] = [0, 1, 2, 3]

/** Card movement with the Web Animations API, and the short action bubbles over each seat. */
function useAnimations(batch: EventBatch<GameEvent>, refs: {
  anchors: RefObject<(HTMLElement | null)[]>
  centerRef: RefObject<HTMLDivElement | null>
  handRef: RefObject<HTMLDivElement | null>
  lastClick: RefObject<DOMRect | null>
  speed: Speed
  setBubbles: Dispatch<SetStateAction<Bubble[]>>
  formatScore: (score: number) => string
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
      } else if (event.type === 'trick' && event.points !== 0) {
        bubble(event.trick.winner, t('bubble.he.takes', { points: refs.formatScore(event.points) }))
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
