// The Sum Ten table: one human (seat 0, bottom) against two to five AI characters. Other hands appear only as counts
// until a knock, when the winner's three pairs are open to everyone.
import { useLayoutEffect, useRef, useState } from 'react'
import { rankOf, type Card } from '../core/cards'
import { isWild, matchResult, playerView, topDiscard } from '../games/sum-ten/rules'
import { ROUNDS, type Action, type Config, type PlayerView } from '../games/sum-ten/types'
import { number, rankName, t } from '../i18n/i18n'
import { sumTenDriver } from '../match/sum-ten'
import type { SumTenMatch } from '../profile/save'
import { Avatar, CardBack, CardFace } from './CardView'
import { sumTenMoods } from './moods'
import { sumTenMove, useMove } from './moves'
import { sfx } from './sound'
import {
  animateFrom, dealCards, flyBack, Friend, Friends, Hand, motionMs, MyInfo, rectOf, Results, RoundSummary, seatAvatar, seatName,
  TableFrame, TableOverlays, useOpeningDeal, type Overlay, type TableProps,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch } from './useMatch'
import './sum-ten.css'

/** ST-06, ST-07: taking a card needs no pair, and sometimes only one source is available. */
export function sumTenTip(view: PlayerView): Tip | null {
  const can = (type: Action['type']) => view.legal.some(action => action.type === type)
  if (can('knock')) return null
  if (view.turn !== view.seat) return { id: 'goal', text: t('tip.st.goal') }
  if (can('discard')) return { id: 'discard', text: t('tip.st.discard') }
  const stock = can('draw'), take = can('take')
  return stock || take ? { id: 'draw', text: t(stock && take ? 'tip.st.draw' : stock ? 'tip.st.drawStock' : 'tip.st.drawDiscard') } : null
}

/** Ignore stale or duplicate UI submissions against the same rendered snapshot. */
export function submitSumTenAction(snapshot: SumTenMatch, submitted: { current: SumTenMatch | null },
  paused: boolean, action: Action, act: (action: Action) => boolean): boolean {
  if (paused || submitted.current === snapshot || !act(action)) return false
  submitted.current = snapshot
  return true
}

const BUBBLE = { draw: 'bubble.drew', take: 'bubble.st.took', knock: 'st.knock' } as const

export function SumTenTable(props: TableProps<SumTenMatch, Action, Config>) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [showResults, setShowResults] = useState(false)
  const [selection, setSelection] = useState<{ snapshot: SumTenMatch; card: Card } | null>(null)
  const paused = props.externalPause || overlay !== null
  const { match, act } = useMatch(props.initial, sumTenDriver, { paused, speed: props.speed, onChange: props.onChange })
  const submitted = useRef<SumTenMatch | null>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const stockRef = useRef<HTMLButtonElement>(null)
  const discardRef = useRef<HTMLButtonElement>(null)
  const anchors = useRef<(HTMLElement | null)[]>([])
  const state = match.state
  const { round, scores, phase, playerCount, format } = state
  const view = playerView(state, 0)
  const selected = selection?.snapshot === match ? selection.card : null
  const action = (type: Action['type']) => view.legal.find(item => item.type === type)
  const discard = view.legal.find(item => item.type === 'discard' && item.card === selected)
  const lastCard = useRef<DOMRect | null>(null)
  const submit = (move: Action | undefined) => {
    if (!move) return
    if (move.type === 'discard') lastCard.current = rectOf(handRef.current?.querySelector(`[data-card="${move.card}"]`))
    submitSumTenAction(match, submitted, paused, move, act)
  }
  const myTurn = phase === 'playing' && round.turn === 0
  const canDiscard = myTurn && round.phase === 'discard'
  const top = topDiscard(round)
  const name = (seat: number) => seatName(match.opponents, seat)
  const points = (seat: number) => t('table.points', { points: number(scores[seat]) })
  const latest = phase !== 'playing' ? state.history.at(-1) : undefined
  const result = showResults ? matchResult(state) : null
  const playable = new Set(view.legal.flatMap(move => move.type === 'discard' ? [move.card] : []))
  const isMarkedWild = (card: Card) => isWild(card, round.indicator)
  const prompt = myTurn
    ? t(canDiscard ? action('knock') ? 'st.canKnock' : 'st.chooseDiscard' : 'st.chooseDraw')
    : phase === 'playing' ? t('prompt.waiting', { name: name(round.turn) }) : ''
  const tip = phase !== 'playing' || selected ? null : sumTenTip(view)

  const { id, move } = useMove(state, sumTenMove)
  const moods = sumTenMoods(move)
  const bubble = (seat: number) => move && move.type !== 'deal' && move.type !== 'discard' && move.seat === seat && seat !== 0 ? { text: t(BUBBLE[move.type]), key: id } : undefined
  const takenCard = useRef<Node | null>(null)
  const deal = () => dealCards(rectOf(stockRef.current), handRef.current, anchors.current, props.speed)
  useOpeningDeal(round.number === 1 && round.turns === 0 && phase === 'playing' && !round.drawn, deal)
  useLayoutEffect(() => {
    const duration = motionMs(props.speed)
    const topCard = discardRef.current?.querySelector<HTMLElement>('.card.face') ?? null
    if (move?.type === 'deal') deal()
    else if (move?.type === 'draw' || move?.type === 'take') {
      sfx('draw')
      const from = rectOf((move.type === 'draw' ? stockRef : discardRef).current?.querySelector('.card'))
      const mine = move.seat === 0 && round.drawn ? handRef.current?.querySelector<HTMLElement>(`[data-card="${round.drawn.card}"]`) : null
      const to = rectOf(anchors.current[move.seat])
      if (!from || !duration) { /* nothing to animate */ }
      else if (mine) animateFrom(mine, from, duration)
      else if (to) flyBack(from, to, duration, 0, move.type === 'take' ? takenCard.current : null)
    } else if (move?.type === 'discard') {
      sfx('play')
      const from = move.seat === 0 ? lastCard.current ?? rectOf(handRef.current) : rectOf(anchors.current[move.seat])
      if (from && topCard && duration) animateFrom(topCard, from, duration)
    }
    // The next player may take this card; by then it is no longer on the pile to fly from.
    takenCard.current = topCard?.cloneNode(true) ?? null
    // Once per move; the rest is read as it is at that moment.
  }, [id])

  return (
    <>
      <TableFrame game="sum-ten" className="sum-ten-table" myTurn={myTurn} settings={props} onOverlay={setOverlay}
        detail={`${t(`format.${format}`)} · ${t('table.round', { round: round.number, total: ROUNDS[format] })}`}>
        <Friends count={playerCount} render={(seat, place) => (
          <Friend key={seat} seat={seat} place={place} id={match.opponents[seat - 1]} mood={moods[seat]} handSize={view.handSizes[seat]}
            active={phase === 'playing' && seat === round.turn} score={points(seat)} bubble={bubble(seat)} anchor={element => { anchors.current[seat] = element }} />
        )} />
        <div className="center">
          <div className="st-piles">
            <button ref={stockRef} className={`st-pile stock ${action('draw') ? 'can-draw' : ''}`} type="button" disabled={paused || !action('draw')} onClick={() => submit(action('draw'))}>
              <span className="st-card">
                {view.stockSize ? <CardBack /> : <div className="card empty" />}
                <span className="count" aria-label={t('st.stockCount', { count: number(view.stockSize) })}>{number(view.stockSize)}</span>
              </span>
              <span className="st-label">{t('st.stock')}</span>
            </button>
            <button ref={discardRef} className={`st-pile stock ${action('take') ? 'can-draw' : ''}`} type="button" disabled={paused || !action('take')} onClick={() => submit(action('take'))}>
              <span className="st-card">{top ? <CardFace key={top} card={top} className={isMarkedWild(top) ? 'st-wild' : ''} /> : <div className="card empty" />}</span>
              <span className="st-label">{t('st.take')}</span>
            </button>
            <div className="st-pile st-indicator">
              <span className="st-card"><CardFace card={round.indicator} /><b className="st-rank">★ {rankName(rankOf(round.indicator))}</b></span>
              <span className="st-label">{t('st.indicator')}</span>
            </div>
          </div>
        </div>

        <div className="me">
          <div className={`prompt ${myTurn ? 'mine' : ''}`} aria-live="polite">
            <span className="prompt-text"><Prompt game="sum-ten" tip={tip}>{prompt}</Prompt></span>
            {canDiscard && (
              <span className="prompt-actions st-actions">
                <button className={action('knock') ? '' : 'primary'} type="button" disabled={paused || !discard} onClick={() => submit(discard)}>{t('st.discard')}</button>
                {action('knock') && <button className="primary" type="button" disabled={paused} onClick={() => submit(action('knock'))}>{t('st.knock')}</button>}
              </span>
            )}
          </div>
          <MyInfo mood={moods[0]} score={points(0)} anchor={element => { anchors.current[0] = element }} />
          <Hand cards={view.hand} playable={playable} selected={new Set(selected ? [selected] : [])}
            myTurn={canDiscard} blocked={paused} handRef={handRef}
            classFor={card => `${isMarkedWild(card) ? 'st-wild' : ''} ${card === view.drawn?.card ? 'drawn' : ''}`.trim()}
            onCard={card => setSelection(current => current?.snapshot === match && current.card === card ? null : { snapshot: match, card })} />
        </div>
      </TableFrame>

      {latest && !showResults && (
        <RoundSummary title={t('summary.roundTitle', { round: round.number, total: ROUNDS[format] })} className="st-summary" hero={seatAvatar(match.opponents, latest.winner)}
          headline={latest.winner === 0 ? t('st.youWon') : t('st.won', { name: name(latest.winner) })} win={latest.winner === 0}
          celebrate={latest.winner === 0 && 'win'} sound={latest.winner === 0 && 'round'} paused={paused}
          next={t(phase === 'matchOver' ? 'summary.results' : 'summary.next')} onNext={() => phase === 'matchOver' ? setShowResults(true) : submit(action('nextRound'))}>
          <div className="st-reveal">
            {latest.pairs.map(([a, b]) => <div className="st-pair" key={a}>
              {[a, b].map(card => <CardFace key={card} card={card} className={isMarkedWild(card) ? 'st-wild' : ''} />)}
            </div>)}
          </div>
          <ul className="score-list">{scores.map((_, seat) => (
            <li key={seat} className={seat === 0 ? 'me-row' : ''}>
              <Avatar id={seatAvatar(match.opponents, seat)} mood={seat === latest.winner ? 'happy' : 'normal'} />
              <span className="name">{name(seat)}</span><span className="num">{points(seat)}</span>
            </li>
          ))}</ul>
        </RoundSummary>
      )}
      {result && (
        <Results opponents={match.opponents} scores={scores.map((_, seat) => points(seat))} placements={result.placements} note={t('st.mostWins')}
          paused={paused} onPlayAgain={() => props.onPlayAgain({ playerCount, format })} onMenu={props.onFinish} />
      )}
      <TableOverlays game="sum-ten" overlay={overlay} onOverlay={setOverlay} settings={props} />
    </>
  )
}
