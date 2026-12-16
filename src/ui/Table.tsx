// The Crazy Eights table: one human (seat 0, bottom) against three AI characters. Everything shown for the human
// comes from their PlayerView, so hidden cards cannot leak into the UI.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type RefObject, type SetStateAction } from 'react'
import { RANKS, rankOf, suitOf, type Card, type Suit } from '../core/cards'
import { handPenalty, matchResult, playerView, suggestSuit } from '../games/crazy-eights/rules'
import { ROUNDS, type Action, type Format, type GameEvent, type PlayerView } from '../games/crazy-eights/types'
import { number, suitName, t } from '../i18n/i18n'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import { getSave, type SavedMatch, type Speed } from '../profile/save'
import { tipActive, type Guides } from '../profile/guidance'
import { crazyEightsDriver } from '../match/session'
import { Avatar, CardBack, CardFace, isRed, SUIT_SYMBOL } from './CardView'
import { seatMoods } from './moods'
import { SuitPicker } from './Overlays'
import { sfx } from './sound'
import {
  animateFrom, dealCards, flyBack, Friend, Friends, Hand, motionMs, MyInfo, rectOf, Results, RoundSummary, seatAvatar, seatName as sharedSeatName,
  TableFrame, TableOverlays, useOpeningDeal, type Bubble, type Overlay, type TableProps,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch, type EventBatch } from './useMatch'

/** Guidance: one tip at a time, for what the player can do now. */
export function crazyEightsTip(view: PlayerView, guides: Guides | undefined): Tip | null {
  if (view.phase !== 'playing') return null
  if (view.turn !== view.seat) return { id: 'goal', text: t('tip.ce.goal') }
  if (view.drawn) return null
  if (view.legal.some(action => action.type === 'draw')) return { id: 'draw', text: t('tip.ce.draw') }
  const ranks = view.legal.flatMap(action => action.type === 'play' ? [rankOf(action.card)] : [])
  if (ranks.some(rank => rank !== '8') && tipActive(guides, 'crazy-eights', 'match')) {
    return { id: 'match', text: view.chosenSuit ? t('tip.ce.matchSuit', { suit: suitName(view.chosenSuit) }) : t('tip.ce.match') }
  }
  // EC-06: an 8 played as the last card ends the round, with no suit to choose.
  return ranks.includes('8') ? { id: 'wild', text: t(view.hand.length === 1 ? 'tip.ce.wildLast' : 'tip.ce.wild') } : null
}

const formatName = (format: Format) => t(`format.${format}`)
// Human hand order: alternating colours (♠ ♥ ♣ ♦), then rank. Presentation only.
const SUIT_ORDER: Record<Suit, number> = { S: 0, H: 1, C: 2, D: 3 }
const sortHand = (hand: Card[]) => [...hand].sort((a, b) =>
  SUIT_ORDER[suitOf(a)] - SUIT_ORDER[suitOf(b)] || RANKS.indexOf(rankOf(a)) - RANKS.indexOf(rankOf(b)))

const seatName = (match: SavedMatch, seat: Seat) => sharedSeatName(match.opponents, seat)

export function Table(props: TableProps<SavedMatch, Action, Format>) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [pendingEight, setPendingEight] = useState<Card | null>(null)
  const [showResults, setShowResults] = useState(false)
  const paused = props.externalPause || overlay !== null
  const { match, batch, act, speedUp, hurrying } = useMatch(props.initial, crazyEightsDriver, { speed: props.speed, paused, onChange: props.onChange })
  const state = match.state
  const view = useMemo(() => playerView(state, 0), [state])
  const myTurn = state.phase === 'playing' && view.turn === 0

  const anchors = useRef<(HTMLElement | null)[]>([null, null, null, null])
  const stockRef = useRef<HTMLButtonElement>(null)
  const discardRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const lastClick = useRef<DOMRect | null>(null)
  const [bubbles, setBubbles] = useState<Bubble[]>([])

  useOpeningDeal(state.round.number === 1 && state.round.turns === 0 && state.phase === 'playing',
    () => dealCards(rectOf(stockRef.current), handRef.current, anchors.current, props.speed))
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

  const guides = getSave().profile.guides
  const tip = crazyEightsTip(view, guides)

  const hand = sortHand(view.hand)
  const result = matchResult(state)
  const moods = seatMoods(batch.events)
  const points = (seat: Seat) => t('table.points', { points: number(view.scores[seat]) })

  return (
    <>
      <TableFrame game="crazy-eights" className="ce" myTurn={myTurn} settings={props} onOverlay={setOverlay}
        detail={`${formatName(match.format)} · ${t('table.round', { round: view.roundNumber, total: view.totalRounds })}`}
        onClick={() => { if (!myTurn && state.phase === 'playing') speedUp() }}>
        <Friends render={(seat, place) => (
          <Friend key={seat} seat={seat} place={place} id={match.opponents[seat - 1]} mood={moods[seat]} handSize={view.handSizes[seat]} active={state.phase === 'playing' && view.turn === seat}
            score={points(seat as Seat)} bubble={bubbles[seat]} anchor={element => { anchors.current[seat] = element }} />
        )} />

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
            <span className="prompt-text"><Prompt game="crazy-eights" tip={tip}>{prompt}{!myTurn && state.phase === 'playing' && !hurrying ? <small> {touchInput() ? t('prompt.tapToSpeed') : t('prompt.clickToSpeed')}</small> : null}</Prompt></span>
            {myTurn && view.drawn && (
              <span className="prompt-actions">
                <button type="button" className="primary" disabled={paused || !!pendingEight} onClick={playDrawn}>{t('action.play')}</button>
                <button type="button" disabled={paused || !!pendingEight} onClick={() => act({ type: 'keep', seat: 0 })}>{t('action.keep')}</button>
              </span>
            )}
            {mustPass && <span className="prompt-actions"><button type="button" className="primary" disabled={paused} onClick={() => act({ type: 'pass', seat: 0 })}>{t('action.pass')}</button></span>}
          </div>
          <MyInfo mood={moods[0]} score={points(0)} bubble={bubbles[0]} anchor={element => { anchors.current[0] = element }} />
          <Hand cards={hand} playable={playable} myTurn={myTurn} blocked={paused || !!pendingEight} onCard={onCard} handRef={handRef}
            classFor={card => card === view.drawn ? 'drawn' : ''} />
        </div>
      </TableFrame>

      {pendingEight && (
        <SuitPicker hint={tipActive(guides, 'crazy-eights', 'wild')} suggested={suggestSuit(view.hand.filter(card => card !== pendingEight), suitOf(pendingEight))}
          onCancel={() => setPendingEight(null)}
          onPick={suit => { if (act({ type: 'play', seat: 0, card: pendingEight, suit })) setPendingEight(null) }} />
      )}

      {state.phase !== 'playing' && !showResults && (
        <CrazyEightsSummary match={match} paused={paused} onNext={() => state.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextRound' })} />
      )}
      {showResults && result && (
        <Results opponents={match.opponents} scores={match.state.scores.map((_, seat) => points(seat as Seat))} placements={result.placements} note={t('results.lowestWins')} paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      <TableOverlays game="crazy-eights" overlay={overlay} onOverlay={setOverlay} settings={props} />
    </>
  )
}

function CrazyEightsSummary({ match, paused, onNext }: { match: SavedMatch; paused: boolean; onNext: () => void }) {
  const state = match.state
  const end = state.round.end!
  const won = end.winner === 0
  const headline = end.reason === 'blocked' ? t('summary.blocked')
    : won ? t('summary.youWentOut') : t('summary.wentOut', { name: seatName(match, end.winner!) })
  return (
    <RoundSummary title={t('summary.roundTitle', { round: state.round.number, total: ROUNDS[match.format] })} hero={end.winner === null ? null : seatAvatar(match.opponents, end.winner)}
      headline={headline} win={won} celebrate={won && 'win'} sound={won && 'round'} paused={paused} onNext={onNext}
      next={state.phase === 'matchOver' ? t('summary.results') : t('summary.next')}>
      <table className="scores">
        <thead><tr><th /><th>{t('summary.left')}</th><th>{t('summary.round')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {([0, 1, 2, 3] as Seat[]).map(seat => (
            <tr key={seat} className={seat === 0 ? 'me-row' : ''}>
              <td className="who-cell"><Avatar id={seatAvatar(match.opponents, seat)} mood={seat === end.winner ? 'happy' : 'normal'} /> {seatName(match, seat)}</td>
              <td className="left-cards">{state.round.hands[seat].length ? sortHand(state.round.hands[seat]).map(card => <CardFace key={card} card={card} className="tiny" />) : '—'}</td>
              <td className="num">{number(handPenalty(state.round.hands[seat]))}</td>
              <td className="num total">{number(state.scores[seat])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </RoundSummary>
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
  setBubbles: Dispatch<SetStateAction<Bubble[]>>
}) {
  useLayoutEffect(() => {
    if (batch.events.length === 0) return
    const duration = motionMs(refs.speed)
    const bubble = (seat: Seat, text: string) => refs.setBubbles(previous => {
      const next = [...previous]
      next[seat] = { text, key: batch.id }
      return next
    })
    batch.events.forEach((event: GameEvent) => {
      if (event.type === 'play') {
        sfx('play')
        const from = event.seat === 0 ? refs.lastClick.current ?? rectOf(refs.handRef.current) : rectOf(refs.anchors.current[event.seat])
        const target = refs.discardRef.current?.querySelector<HTMLElement>('.card.top')
        if (from && target && duration) animateFrom(target, from, duration)
        if (event.suit) bubble(event.seat, t('bubble.chose', { suit: suitName(event.suit) }))
      } else if (event.type === 'draw') {
        sfx('draw')
        const stock = rectOf(refs.stockRef.current)
        if (!stock || !duration) {
          // nothing to animate
        } else if (event.seat === 0) {
          const target = refs.handRef.current?.querySelector(`[data-card="${event.card}"]`)
          if (target) animateFrom(target as HTMLElement, stock, duration)
        } else {
          const to = rectOf(refs.anchors.current[event.seat])
          if (to) flyBack(stock, to, duration)
        }
        if (event.seat !== 0) bubble(event.seat, t('bubble.drew'))
      } else if (event.type === 'pass') {
        bubble(event.seat, t('bubble.passed'))
      } else if (event.type === 'keep' && event.seat !== 0) {
        bubble(event.seat, t('bubble.kept'))
      } else if (event.type === 'deal') {
        dealCards(rectOf(refs.stockRef.current), refs.handRef.current, refs.anchors.current, refs.speed)
      }
    })
    refs.lastClick.current = null
    // Runs once per event batch; the refs and setters are stable.
  }, [batch])
}
