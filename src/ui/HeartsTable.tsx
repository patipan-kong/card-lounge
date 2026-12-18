// The Hearts and Hearts Deluxe table: one human (seat 0, bottom) against three AI characters. Everything shown for the
// human comes from their PlayerView, so other hands and passes the human took no part in cannot leak into the UI.
// Hearts Deluxe differs only in what the scores mean: signed values, bonuses, a threshold and highest-wins.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type ReactNode, type RefObject, type SetStateAction } from 'react'
import { suitOf, type Card } from '../core/cards'
import { suggestPass } from '../games/hearts/ai'
import { suggestDeluxePass } from '../games/hearts/deluxe-ai'
import { matchResult, passTarget, playerView, sortHand, trickWinner } from '../games/hearts/rules'
import { capturedCards, DELUXE_HEARTS_TOTAL, deluxeValue, RULES, trickValue } from '../games/hearts/scoring'
import type { Action, Format, GameEvent, PassView, PlayerView, Trick, TrickPlay, Variant } from '../games/hearts/types'
import { number, signed, suitName, t } from '../i18n/i18n'
import { heartsDriver } from '../match/hearts'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import type { HeartsMatch, Speed } from '../profile/save'
import { Avatar, CardBack, CardFace } from './CardView'
import { Icon } from './Icon'
import { heartsMoods, placeMood } from './moods'
import { DeluxeScoring, Modal } from './Overlays'
import { sfx, stopGameSounds } from './sound'
import {
  animateFrom, dealCards, flyBack, Friend, Friends, Hand, motionMs, MyInfo, rectOf, Results, RoundSummary, seatAvatar, seatName,
  TableFrame, TableOverlays, useOpeningDeal, type Bubble, type Opponents, type Overlay, type TableProps,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch, type EventBatch } from './useMatch'
import './hearts.css'

const directionName = (direction: PlayerView['direction']) => direction === 'none' ? '' : t(`he.direction.${direction}`)

/** Scores as each game shows them: Hearts penalty points, Hearts Deluxe signed values. */
const scoreText = (game: Variant) => game === 'hearts-deluxe' ? signed : number

/** The short status of a seat: ready while passing, then, from the completed tricks, the hearts taken this hand (V0.9.2),
 * the hand's points before any bonus, and who holds the Q♠ (Deluxe: and the J♦). The match total stays on the name plate. */
function seatStatus(view: PlayerView, seat: Seat): ReactNode {
  if (view.phase === 'passing') return view.chosen[seat] ? t('he.status.chosen') : undefined
  const captured = capturedCards(view.tricks)[seat]
  const hearts = captured.filter(card => suitOf(card) === 'H').length
  const special = captured.filter(card => card === 'QS' || (view.game === 'hearts-deluxe' && card === 'JD'))
  if (view.taken[seat] === 0 && !hearts && !special.length) return undefined
  return <>{hearts > 0 && <b className="hearts-count" dir="ltr">{number(hearts)}♥</b>}
    <span className="taken-long">{t('he.status.taken', { points: scoreText(view.game)(view.taken[seat]) })}</span>
    <span className="taken-short">{scoreText(view.game)(view.taken[seat])}</span>{special.map(card => <b key={card} className={`captured ${card}`} dir="ltr">{card === 'QS' ? 'Q♠' : 'J♦'}</b>)}</>
}

/** HD-3: Hearts Deluxe marks each scoring card in the hand with its value (styles.css, .hd-v). */
const valueClass = (card: Card) => deluxeValue(card) !== 0 ? `hd-v hd-v-${card}` : ''

export function HeartsTable(props: TableProps<HeartsMatch, Action, Format>) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [scoring, setScoring] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [selected, setSelected] = useState<Card[]>([])
  const paused = props.externalPause || overlay !== null || scoring
  useEffect(() => { if (scoring) stopGameSounds() }, [scoring])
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
  useOpeningDeal(view.handNumber === 1 && view.phase === 'passing' && !view.chosen.includes(true),
    () => dealCards(rectOf(centerRef.current), handRef.current, anchors.current, props.speed))
  useAnimations(batch, { anchors, centerRef, handRef, lastClick, speed: props.speed, setBubbles, formatScore,
    sweep: view.trick?.plays.length === 1 ? view.tricks.at(-1) ?? null : null })

  // HE-3 / EC-24: every turn and every hand starts with nothing selected; passing cards are never preselected.
  useEffect(() => { setSelected([]) }, [view.turn, view.phase, view.handNumber, view.tricks.length, view.trick?.plays.length])

  const legalCards = view.legal.flatMap((action: Action) => action.type === 'play' ? [action.card] : [])
  const playable = new Set<Card>(passing ? view.hand : myTurn ? legalCards : [])
  const receiver = view.direction === 'none' ? null : passTarget(view.seat, view.direction)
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
    if (passing) prompt = `${t('he.prompt.pass', { direction: directionName(view.direction), name: seatName(opponents, receiver!) })} ${t('he.prompt.passCount', { count: selected.length })}`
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

  const points = (seat: number) => t('table.points', { points: formatScore(view.scores[seat]) })
  const moods = heartsMoods(batch.events, state.game)
  // Hearts Deluxe: the threshold names the format, and the shorter label fits short landscape screens.
  const detail = deluxe ? t('hd.table.hand', { hand: view.handNumber, target: signed(view.target!) })
    : `${t(`format.${match.format}`)} · ${view.totalHands === null ? t('he.table.handClassic', { hand: view.handNumber }) : t('he.table.hand', { hand: view.handNumber, total: view.totalHands })}`

  return (
    <>
      <TableFrame game={state.game} className="hearts" myTurn={myTurn} settings={props} onOverlay={setOverlay} detail={detail} onClick={() => { if (aiActing) speedUp() }}
        extra={deluxe && <button type="button" className="round-button scoring-button" aria-label={t('hd.table.scoringTitle')} onClick={event => { event.stopPropagation(); setScoring(true) }}><b aria-hidden="true">±</b></button>}>
        <Friends render={(seat, place) => (
          <Friend key={seat} seat={seat} place={place} id={opponents[seat - 1]} mood={moods[seat]} handSize={view.handSizes[seat]} score={points(seat)}
            active={aiActing && view.turn === seat} bubble={bubbles[seat]} status={seatStatus(view, seat as Seat)} className={view.phase === 'passing' && seat === receiver ? 'target' : ''}
            anchor={element => { anchors.current[seat] = element }} />
        )} />

        <div className="center hearts-center" ref={centerRef} aria-live="polite">
          {view.phase === 'passing' ? <PassingInfo direction={view.direction} receiver={receiver!} opponents={opponents} />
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
          <MyInfo mood={moods[0]} score={points(0)} status={seatStatus(view, 0)} bubble={bubbles[0]} anchor={element => { anchors.current[0] = element }} />
          <Hand cards={hand} playable={playable} selected={shownSelection} myTurn={myTurn} blocked={paused}
            onCard={onCard} handRef={handRef}
            classFor={card => `${received.has(card) && view.tricks.length === 0 ? 'received' : ''} ${deluxe ? valueClass(card) : ''}`.trim()} />
        </div>
      </TableFrame>

      {(view.phase === 'handOver' || view.phase === 'matchOver') && !showResults && (
        <HandSummary match={match} paused={paused} onScoring={() => setScoring(true)}
          onNext={() => view.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextHand' })} />
      )}
      {showResults && result && (
        <Results opponents={opponents} scores={state.scores.map((_, seat) => points(seat))} placements={result.placements}
          note={deluxe ? t('results.highestWinsDeluxe') : t('results.lowestWinsHearts')}
          paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      <TableOverlays game={state.game} overlay={overlay} onOverlay={setOverlay} settings={props} />
      {scoring && (
        <Modal title={t('hd.table.scoringTitle')} onClose={() => setScoring(false)}>
          <DeluxeScoring />
          <div className="modal-actions"><button type="button" className="primary" onClick={() => setScoring(false)}>{t('common.ok')}</button></div>
        </Modal>
      )}
    </>
  )
}

/** The current trick, each card in front of the seat that played it. The card that wins so far is ringed; a completed trick names its winner. */
function TrickView({ game, plays, winner, opponents }: { game: Variant; plays: TrickPlay[]; winner: Trick | null; opponents: Opponents }) {
  const points = winner ? trickValue(game, winner.plays) : 0
  const leading = plays.length ? trickWinner(plays) : null
  return (
    <div className="trick-area">
      <div className="trick">
        {plays.map(play => (
          <div key={play.card} className={`slot slot-${play.seat} ${leading === play.seat ? 'winner' : ''} ${play.card === 'QS' ? 'queen' : ''}`}>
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

/** While passing: who the cards go to, with an arrow that points at their place at the table. */
function PassingInfo({ direction, receiver, opponents }: { direction: PlayerView['direction']; receiver: Seat; opponents: Opponents }) {
  return (
    <div className="exchange pass-info">
      <span className={`pass-arrow ${direction}`} aria-hidden="true"><Icon name="back" /></span>
      <span><b>{t('he.pass.title', { direction: directionName(direction) })}</b><br />{seatName(opponents, 0)} → {seatName(opponents, receiver)}</span>
      <Avatar id={seatAvatar(opponents, receiver)} />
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
            <span className="move">{seatName(opponents, move.from)} → {seatName(opponents, move.to)}</span>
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
  const moon = end.moon === 0, clean = end.moon === null && end.taken[0] === 0
  // The heart cards each seat took (V0.9.2): with the Q♠ mark, the hand's points follow from them.
  const hearts = capturedCards(state.round.tricks).map(cards => cards.filter(card => suitOf(card) === 'H').length)
  return (
    <RoundSummary title={total === null ? t('he.summary.titleClassic', { hand: state.round.number }) : t('he.summary.title', { hand: state.round.number, total })}
      hero={seatAvatar(opponents, end.moon ?? (clean ? 0 : queen))} mood={end.moon !== null || clean ? 'happy' : 'surprised'} headline={headline} win={moon || clean}
      celebrate={moon && 'bonus'} sound={moon ? 'bonus' : clean && 'round'} paused={paused} onNext={onNext} next={state.phase === 'matchOver' ? t('summary.results') : t('he.summary.next')}>
      <table className="scores">
        <thead><tr><th /><th>{t('he.summary.cards')}</th><th>{t('he.summary.hand')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {order.map(seat => (
            <tr key={seat} className={seat === 0 ? 'me-row' : ''}>
              <td className="who-cell"><Avatar id={seatAvatar(opponents, seat)} mood={placeMood(end.points[seat] === 0 ? 1 : seat === queen ? 3 : 2, [1, 2, 3])} /> {seatName(opponents, seat)}</td>
              <td className="num">{number(hearts[seat])}{seat === queen && <b className="captured QS">Q♠</b>}</td>
              <td className="num">{number(end.points[seat])}</td>
              <td className="num total">{number(state.scores[seat])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </RoundSummary>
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
  const heartCards = (seat: Seat) => captured[seat].filter(card => suitOf(card) === 'H')
  const heartsOf = (seat: Seat) => heartCards(seat).reduce((sum, card) => sum + deluxeValue(card), 0)
  const bonusSeat = end.moon
  const name = (seat: Seat) => seat === 0 ? t('table.you') : seatName(opponents, seat)
  const gained = end.points[0] > 0
  // With a bonus, the player who made it; otherwise whoever took the J♦, the hand's one sure gain.
  const hero = bonusSeat ?? holder('JD')
  let headline: ReactNode
  let calc: string | null = null
  if (bonusSeat !== null && end.bonus) {
    const bonus = t(`hd.bonus.${end.bonus}`)
    headline = <><span className={`bonus-banner ${end.bonus}`}>{bonus}</span>{bonusSeat === 0 ? t('hd.summary.youBonus', { bonus }) : t('hd.summary.bonus', { name: name(bonusSeat), bonus })}</>
    const parts = [t('hd.summary.calcHearts', { from: signed(-194), to: signed(194) })]
    if (captured[bonusSeat].includes('QS')) parts.push(t('hd.summary.calcQueen', { from: signed(-100), to: signed(100) }))
    if (captured[bonusSeat].includes('JD')) parts.push(t('hd.summary.calcJack', { value: signed(100) }))
    calc = `${name(bonusSeat)}: ${parts.join(' · ')} = ${signed(end.points[bonusSeat])}`
  } else {
    headline = t('hd.summary.cards', { jack: name(holder('JD')), queen: name(holder('QS')) })
  }
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => state.scores[b] - state.scores[a] || a - b)
  return (
    <RoundSummary title={t('he.summary.titleClassic', { hand: state.round.number })} className="deluxe-summary" hero={seatAvatar(opponents, hero)} headline={headline} win={bonusSeat === 0}
      celebrate={bonusSeat === 0 && 'bonus'} sound={bonusSeat !== null ? 'bonus' : gained && 'round'} paused={paused} onNext={onNext} next={state.phase === 'matchOver' ? t('summary.results') : t('he.summary.next')}
      extra={<button type="button" disabled={paused} onClick={onScoring}>{t('hd.table.scoring')}</button>}>
      {calc && <p className="calc">{calc}</p>}
      <table className="scores">
        <thead><tr><th /><th>{t('hd.summary.hearts')}</th><th>{t('hd.summary.special')}</th><th>{t('he.summary.hand')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {order.map(seat => {
            const bonus = seat === bonusSeat
            // A bonus reverses the hearts and the Q♠ (HD-4), as the line above the table explains.
            const hearts = bonus ? -DELUXE_HEARTS_TOTAL : heartsOf(seat)
            const value = (card: 'QS' | 'JD') => bonus && card === 'QS' ? -deluxeValue(card) : deluxeValue(card)
            return (
              <tr key={seat} className={`${seat === 0 ? 'me-row' : ''} ${bonus ? 'bonus-row' : ''}`}>
                <td className="who-cell"><Avatar id={seatAvatar(opponents, seat)} mood={end.points[seat] > 0 ? 'happy' : end.points[seat] < -60 ? 'surprised' : 'normal'} /> {seatName(opponents, seat)}</td>
                <td className={`num hearts-cell ${hearts > 0 ? 'gain' : hearts < 0 ? 'loss' : ''}`}><b className="hearts-count" dir="ltr">{number(heartCards(seat).length)}♥</b>{signed(hearts)}</td>
                <td className="num specials">{(['QS', 'JD'] as const).filter(card => captured[seat].includes(card)).map(card =>
                  <b key={card} className={`captured ${card}`} dir="ltr">{card === 'QS' ? 'Q♠' : 'J♦'} {signed(value(card))}</b>)}</td>
                <Signed value={end.points[seat]} /><Signed value={state.scores[seat]} total />
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="note">{t('hd.summary.threshold', { target: signed(RULES['hearts-deluxe'].target(state.format)!) })}</p>
    </RoundSummary>
  )
}

/** A signed score: gains green, losses red, so that the sign is never read by itself. */
const Signed = ({ value, total }: { value: number; total?: boolean }) =>
  <td className={`num ${total ? 'total' : ''} ${value > 0 ? 'gain' : value < 0 ? 'loss' : ''}`}>{signed(value)}</td>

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
  /** The finished trick, when the card just played starts the next one. */
  sweep: Trick | null
}) {
  useLayoutEffect(() => {
    if (batch.events.length === 0) return
    const duration = motionMs(refs.speed)
    if (batch.events.some(event => event.type === 'deal')) refs.setBubbles([])
    const bubble = (seat: Seat, text: string) => refs.setBubbles(previous => {
      const next = [...previous]
      next[seat] = { text, key: batch.id }
      return next
    })
    batch.events.forEach((event, index) => {
      if (event.type === 'play') {
        sfx('play')
        // The first card of a trick sends the finished one, which stood on the table until now, to whoever took it.
        if (refs.sweep) {
          const center = rectOf(refs.centerRef.current), to = rectOf(refs.anchors.current[refs.sweep.winner])
          if (center && to && duration) for (let i = 0; i < 3; i++) flyBack(center, to, duration * 1.3, i * 45)
        }
        const from = event.seat === 0 ? refs.lastClick.current ?? rectOf(refs.handRef.current) : rectOf(refs.anchors.current[event.seat])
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
        sfx('draw')
        const fromRect = from === 0 ? rectOf(refs.handRef.current) : rectOf(refs.anchors.current[from])
        const delay = index * 120
        if (to === 0 && fromRect && duration) {
          cards.forEach(card => {
            const element = refs.handRef.current?.querySelector<HTMLElement>(`[data-card="${card}"]`)
            if (element) animateFrom(element, fromRect, duration * 1.6, delay)
          })
        } else {
          const toRect = rectOf(refs.anchors.current[to])
          if (fromRect && toRect && duration) cards.forEach((_, i) => flyBack(fromRect, toRect, duration * 1.6, delay + i * 80))
        }
      } else if (event.type === 'deal') {
        dealCards(rectOf(refs.centerRef.current), refs.handRef.current, refs.anchors.current, refs.speed)
      }
    })
    refs.lastClick.current = null
    // Runs once per event batch; the refs and setters are stable.
  }, [batch])
}
