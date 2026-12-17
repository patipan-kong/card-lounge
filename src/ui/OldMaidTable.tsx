// The Old Maid table: one human (seat 0, bottom) against two to five AI characters. Other hands are counts only; the
// pairs everyone has discarded are open.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Card } from '../core/cards'
import { canSwap, isPair, matchResult, playerView } from '../games/old-maid/rules'
import type { Action, Config } from '../games/old-maid/types'
import { ROUNDS } from '../match/dynamic-config'
import { number, t } from '../i18n/i18n'
import { oldMaidDriver, pairsIn, type TableAction } from '../match/old-maid'
import type { OldMaidMatch } from '../profile/save'
import { Avatar, CardFace } from './CardView'
import { oldMaidMoods } from './moods'
import { oldMaidMove, useMove } from './moves'
import { sfx } from './sound'
import {
  animateFrom, dealCards, flyBack, Friend, Friends, Hand, motionMs, MyInfo, rectOf, Results, RoundSummary, seatAvatar, seatName,
  TableFrame, TableOverlays, useOpeningDeal, type Overlay, type TableProps,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch } from './useMatch'
import './old-maid.css'

/** A copy of a card in the hand, at the same size, for a flight that starts after the card itself is gone. */
function flyingFace(card: HTMLElement): HTMLElement {
  const copy = card.cloneNode(true) as HTMLElement
  copy.removeAttribute('style')
  copy.classList.remove('playable', 'selected', 'dimmed')
  copy.style.setProperty('--card-w', `${card.offsetWidth}px`)
  return copy
}

export function OldMaidTable(props: TableProps<OldMaidMatch, Action, Config>) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [showResults, setShowResults] = useState(false)
  const [rearrange, setRearrange] = useState(false)
  const [selection, setSelection] = useState<{ snapshot: OldMaidMatch; cards: Card[]; invalid?: boolean } | null>(null)
  const paused = props.externalPause || overlay !== null
  const { match, act } = useMatch(props.initial, oldMaidDriver, {
    paused, speed: props.speed,
    // To the tips and the analytics, discarding every pair at once is the same play as discarding one.
    onChange: (next, meaningful, action) => props.onChange(next, meaningful,
      action?.type === 'discardAll' ? { type: 'discard', seat: 0, cards: next.state.round.pairs.at(-1)! } : action),
  })
  const submitted = useRef<OldMaidMatch | null>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const pairsRef = useRef<HTMLDivElement>(null)
  const anchors = useRef<(HTMLElement | null)[]>([])
  const lastCard = useRef<DOMRect | null>(null)
  /** The cards of a Discard All Pairs, pair by pair, as they stood in the hand. Only the animation below uses them. */
  const bulk = useRef<{ face: HTMLElement; from: DOMRect }[][]>([])
  const state = match.state
  const { round, playerCount, format, scores } = state
  const playing = state.phase === 'playing'
  const myTurn = playing && round.turn === 0
  const myDraw = playerView(state, 0).draw
  const needPair = myTurn && (round.phase === 'initial' || round.phase === 'pair')
  const sortable = canSwap(state, 0) && round.hands[0].length > 1
  const swapping = sortable && rearrange
  const selected = selection?.snapshot === match ? selection.cards : []
  const invalid = selection?.snapshot === match && selection.invalid
  const name = (seat: number) => seatName(match.opponents, seat)
  const lost = (seat: number) => t('om.lostCount', { count: number(scores[seat]) })
  const safe = (seat: number) => round.hands[seat].length === 0
  const status = (seat: number) => safe(seat) ? `✓ ${t('om.safe')}` : playing && seat === round.target ? t('om.target') : undefined
  const seatClass = (seat: number) => safe(seat) ? 'out' : playing && seat === round.target ? 'target' : ''
  const result = !playing ? state.history.at(-1)! : null

  const pairs = needPair ? pairsIn(round.hands[0]) : []

  const submit = (action: TableAction, from: Element | null | undefined = null) => {
    if (paused || submitted.current === match) return false
    lastCard.current = rectOf(from)
    if (!act(action)) return false
    submitted.current = match
    setSelection(null)
    return true
  }
  const select = (card: Card) => {
    if (paused || submitted.current === match) return
    if (swapping && selected.length === 1 && selected[0] !== card) {
      submit({ type: 'swap', seat: 0, cards: [selected[0], card] })
      return
    }
    setSelection({ snapshot: match, cards: selected.includes(card) ? selected.filter(item => item !== card)
      : selected.length === 2 ? [card] : [...selected, card] })
  }
  const discard = () => {
    if (paused || !needPair || swapping || selected.length !== 2) return
    const [a, b] = selected
    if (!isPair(a, b)) setSelection({ snapshot: match, cards: selected, invalid: true })
    else submit({ type: 'discard', seat: 0, cards: [a, b] }, handRef.current?.querySelector(`[data-card="${a}"]`))
  }
  const discardAll = () => {
    if (paused || submitted.current === match || !needPair || swapping) return
    const leaving = pairs.map(pair => pair.flatMap(card => {
      const face = handRef.current?.querySelector<HTMLElement>(`[data-card="${card}"]`)
      return face ? [{ face: flyingFace(face), from: face.getBoundingClientRect() }] : []
    }))
    // Only an accepted press has something to show.
    if (submit({ type: 'discardAll' })) bulk.current = leaving
  }
  const prompt = !playing ? '' : swapping ? t('om.swapPrompt') : needPair ? t(invalid ? 'om.invalid' : 'om.pairPrompt')
    : myDraw ? t('om.drawFrom', { name: name(myDraw.target) })
    : safe(0) ? t('om.youSafe') : t('prompt.waiting', { name: name(round.turn) })
  const tip: Tip | null = !playing || swapping || selected.length ? null
    : needPair ? { id: 'pair', text: t('tip.om.pair') }
      : myDraw ? { id: 'draw', text: t('tip.om.draw', { name: name(myDraw.target) }) } : null

  const { id, move } = useMove(state, oldMaidMove)
  const moods = oldMaidMoods(move)
  const bubble = (seat: number) => move && move.type !== 'deal' && move.seat === seat && seat !== 0
    ? { text: t(move.type === 'pairs' ? 'bubble.om.pair' : 'bubble.drew'), key: id } : undefined
  const deal = () => dealCards(rectOf(pairsRef.current), handRef.current, anchors.current, props.speed)
  useOpeningDeal(round.number === 1 && round.turns === 0 && round.pairs.length === 0, deal)
  useLayoutEffect(() => {
    const duration = motionMs(props.speed)
    if (move?.type === 'deal') deal()
    else if (move?.type === 'draw') {
      sfx('draw')
      const from = move.seat === 0 ? lastCard.current ?? rectOf(anchors.current[move.target]) : rectOf(move.target === 0 ? handRef.current : anchors.current[move.target])
      const mine = move.seat === 0 ? handRef.current?.querySelector<HTMLElement>('.card:last-child') : null
      const to = rectOf(anchors.current[move.seat])
      if (!from || !duration) { /* nothing to animate */ }
      else if (mine) animateFrom(mine, from, duration)
      else if (to) flyBack(from, to, duration)
    } else if (move?.type === 'pairs') {
      sfx('pair')
      const all = bulk.current, to = rectOf(pairsRef.current)
      bulk.current = []
      if (move.seat === 0 && all.length && to && duration) {
        // All pairs leave together, each a moment after the one before: done within 350 ms however many there are.
        const flight = Math.min(duration, 220)
        all.forEach((cards, index) => cards.forEach(({ face, from }) => flyBack(from, to, flight, index * 110 / all.length, face)))
        return
      }
      const from = move.seat === 0 ? lastCard.current : rectOf(anchors.current[move.seat])
      if (from && duration) pairsRef.current?.querySelectorAll<HTMLElement>('.card.face').forEach(card => animateFrom(card, from, duration))
    }
    // Once per move; the rest is read as it is at that moment.
  }, [id])

  const lastPair = round.pairs.at(-1)
  const results = matchResult(state)
  // Every card stays fully exposed, so a large opening hand uses two rows, or three on a narrow phone with three players.
  const cards = round.hands[0].length
  const rows = { '--one': Math.max(5, cards), '--two': Math.max(5, Math.ceil(cards / 2)), '--three': Math.max(5, Math.ceil(cards / 3)) } as CSSProperties

  return (
    <>
      <TableFrame game="old-maid" className="old-maid-table" myTurn={myTurn} inert={!!result || overlay !== null} settings={props} onOverlay={setOverlay}
        detail={`${t(`format.${format}`)} · ${t('table.round', { round: round.number, total: ROUNDS[format] })}`}>
        <Friends count={playerCount} render={(seat, place) => (
          <Friend key={seat} seat={seat} place={place} id={match.opponents[seat - 1]} mood={safe(seat) ? 'happy' : moods[seat]} handSize={round.hands[seat].length}
            active={playing && seat === round.turn} score={lost(seat)} status={status(seat)} className={seatClass(seat)}
            bubble={bubble(seat)} anchor={element => { anchors.current[seat] = element }} />
        )} />
        <div className="center om-center">
          {myDraw && (
            <div className="om-draw" role="group" aria-label={t('om.drawFrom', { name: name(myDraw.target) })}>
              <span className="om-owner"><Avatar id={seatAvatar(match.opponents, myDraw.target)} mood={moods[myDraw.target]} />{name(myDraw.target)}</span>
              {Array.from({ length: myDraw.count }, (_, index) => (
                <button type="button" className="card back" key={index} disabled={paused || swapping}
                  aria-label={t('om.hidden', { position: number(index + 1) })}
                  onClick={event => submit({ type: 'draw', seat: 0, target: myDraw.target, index }, event.currentTarget)} />
              ))}
            </div>
          )}
          <div className={`om-pairs ${myDraw ? 'small' : ''}`} ref={pairsRef}>
            {lastPair && <span className="om-pair" key={lastPair[0]} aria-hidden="true">{lastPair.map(card => <CardFace key={card} card={card} />)}</span>}
            <span className="om-count">{t('om.pairs', { count: number(round.pairs.length) })}</span>
          </div>
        </div>
        <div className="me">
          <div className={`prompt ${myTurn ? 'mine' : ''}`} aria-live="polite">
            <span className="prompt-text"><Prompt game="old-maid" tip={tip}>{prompt}</Prompt></span>
            {sortable && (
              <span className="prompt-actions om-actions">
                {pairs.length > 0 && !swapping && (
                  <button className={selected.length ? 'om-all' : 'om-all primary'} type="button" disabled={paused} onClick={discardAll}>
                    <span className="om-long">{t('om.discardAll', { count: number(pairs.length) })}</span>
                    <span className="om-short">{t('om.discardAllShort', { count: number(pairs.length) })}</span>
                  </button>
                )}
                {needPair && !swapping && <button className={selected.length ? 'primary' : ''} type="button" disabled={paused || selected.length !== 2} onClick={discard}>{t('om.discard')}</button>}
                <button type="button" disabled={paused} aria-pressed={swapping} onClick={() => {
                  setSelection(null)
                  setRearrange(!rearrange)
                }}>{t(swapping ? 'om.doneSwap' : 'om.swap')}</button>
              </span>
            )}
          </div>
          <MyInfo mood={safe(0) ? 'happy' : moods[0]} score={lost(0)} status={status(0)} className={seatClass(0)} anchor={element => { anchors.current[0] = element }} />
          <div className={`om-hand ${cards > 14 ? 'three' : ''} ${cards > 7 ? 'two' : ''}`} style={rows}>
            <Hand cards={round.hands[0]} playable={new Set(needPair || swapping ? round.hands[0] : [])} selected={new Set(selected)}
              myTurn={needPair || swapping} blocked={paused} handRef={handRef} onCard={select} />
          </div>
        </div>
      </TableFrame>
      {result && !showResults && (
        <RoundSummary title={t('summary.roundTitle', { round: round.number, total: ROUNDS[format] })} className="om-summary" hero={seatAvatar(match.opponents, result.loser)} mood="surprised"
          headline={result.loser === 0 ? t('om.youLost') : t('om.lost', { name: name(result.loser) })} sound={result.loser !== 0 && 'round'} paused={paused}
          next={t(state.phase === 'matchOver' ? 'summary.results' : 'summary.next')} onNext={() => state.phase === 'matchOver' ? setShowResults(true) : submit({ type: 'nextRound' })}>
          <div className="om-reveal"><CardFace card={result.queen} /></div>
          <ul className="score-list">{scores.map((_, seat) => (
            <li key={seat} className={seat === 0 ? 'me-row' : ''}>
              <Avatar id={seatAvatar(match.opponents, seat)} mood={seat === result.loser ? 'surprised' : 'happy'} />
              <span className="name">{name(seat)}</span><span className="num">{lost(seat)}</span>
            </li>
          ))}</ul>
        </RoundSummary>
      )}
      {showResults && (
        <Results opponents={match.opponents} scores={scores.map((_, seat) => lost(seat))} placements={results} note={t('om.fewest')}
          paused={paused} onPlayAgain={() => props.onPlayAgain({ playerCount, format })} onMenu={props.onFinish} />
      )}
      <TableOverlays game="old-maid" overlay={overlay} onOverlay={setOverlay} settings={props} />
    </>
  )
}
