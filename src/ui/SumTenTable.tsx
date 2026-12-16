import { useRef, useState } from 'react'
import { rankOf, type Card } from '../core/cards'
import { isWild, matchResult, playerView, topDiscard } from '../games/sum-ten/rules'
import { ROUNDS, type Action, type Config, type PlayerView } from '../games/sum-ten/types'
import { number, rankName, t, type Language } from '../i18n/i18n'
import { sumTenDriver } from '../match/sum-ten'
import type { Speed, SumTenMatch } from '../profile/save'
import { Avatar, CardBack, CardFace, characterName } from './CardView'
import { DynamicSeats } from './DynamicSeats'
import { HowToPlay, Modal } from './Overlays'
import { Hand, resultHeadline, TableMenu } from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch } from './useMatch'
import './sum-ten.css'

interface Props {
  initial: SumTenMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: SumTenMatch, meaningful: boolean, action: Action | null) => void
  onLeave: () => void
  onPlayAgain: (config: Config) => void
  onFinish: () => void
}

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

export function SumTenTable(props: Props) {
  const [overlay, setOverlay] = useState<'menu' | 'help' | null>(null)
  const [showResults, setShowResults] = useState(false)
  const [selection, setSelection] = useState<{ snapshot: SumTenMatch; card: Card } | null>(null)
  const paused = props.externalPause || overlay !== null
  const { match, act } = useMatch(props.initial, sumTenDriver, { paused, speed: props.speed, onChange: props.onChange })
  const submitted = useRef<SumTenMatch | null>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const state = match.state
  const { round, scores, phase, playerCount, format } = state
  const view = playerView(state, 0)
  const selected = selection?.snapshot === match ? selection.card : null
  const action = (type: Action['type']) => view.legal.find(item => item.type === type)
  const discard = view.legal.find(item => item.type === 'discard' && item.card === selected)
  const submit = (move: Action | undefined) => {
    if (move) submitSumTenAction(match, submitted, paused, move, act)
  }
  const myTurn = phase === 'playing' && round.turn === 0
  const canDiscard = myTurn && round.phase === 'discard'
  const top = topDiscard(round)
  const avatar = (seat: number) => seat === 0 ? 'you' as const : match.opponents[seat - 1]
  const name = (seat: number) => seat === 0 ? t('table.you') : characterName(match.opponents[seat - 1])
  const latest = phase !== 'playing' ? state.history.at(-1) : undefined
  const result = showResults ? matchResult(state) : null
  const playable = new Set(view.legal.flatMap(move => move.type === 'discard' ? [move.card] : []))
  const isMarkedWild = (card: Card) => isWild(card, round.indicator)
  const prompt = myTurn
    ? t(canDiscard ? action('knock') ? 'st.canKnock' : 'st.chooseDiscard' : 'st.chooseDraw')
    : phase === 'playing' ? t('prompt.waiting', { name: name(round.turn) }) : ''
  const tip = phase !== 'playing' || selected ? null : sumTenTip(view)

  return (
    <div className={`sum-ten-table ${myTurn ? 'my-turn' : ''}`}>
      <header className="table-header">
        <span className="round-label">{t(`format.${format}`)} · {t('table.round', { round: round.number, total: ROUNDS[format] })}</span>
        <button className="menu-button" type="button" onClick={() => setOverlay('menu')}>☰ {t('table.menu')}</button>
      </header>
      <DynamicSeats count={playerCount} render={seat => (
        <div className={`st-opponent ${phase === 'playing' && seat === round.turn ? 'st-active' : ''}`}>
          <div className="st-seat-name"><Avatar id={avatar(seat)} /><span>{name(seat)}</span></div>
          <span className="points">{t('table.points', { points: number(scores[seat]) })}</span>
          <div className="st-opponent-cards">
            {Array.from({ length: view.handSizes[seat] }, (_, index) => <CardBack key={index} />)}
          </div>
        </div>
      )} />
      <div className="st-piles">
        <button className="st-pile stock" type="button" disabled={paused || !action('draw')} onClick={() => submit(action('draw'))}>
          <CardBack className={view.stockSize ? '' : 'st-depleted'} />
          <span>{t('st.stock')}</span>
          <small>{t('st.stockCount', { count: number(view.stockSize) })}</small>
        </button>
        <button className="st-pile stock" type="button" disabled={paused || !action('take')} onClick={() => submit(action('take'))}>
          {top ? <CardFace card={top} className={isMarkedWild(top) ? 'st-wild' : ''} /> : <div className="card empty" />}
          <span>{t('st.take')}</span>
        </button>
        <div className="st-pile st-indicator">
          <CardFace card={round.indicator} />
          <span>{t('st.indicator')}</span>
          <small>{rankName(rankOf(round.indicator))}</small>
        </div>
      </div>

      <div className="st-human">
        <div className="st-human-head">
          <div className="st-seat-name"><Avatar id="you" /><span>{name(0)}</span>
            <span className="points">{t('table.points', { points: number(scores[0]) })}</span></div>
          <span aria-live="polite"><Prompt game="sum-ten" tip={tip}>{prompt}</Prompt></span>
        </div>
        <Hand cards={view.hand} playable={playable} selected={new Set(selected ? [selected] : [])}
          myTurn={canDiscard} blocked={paused} handRef={handRef}
          classFor={card => isMarkedWild(card) ? 'st-wild' : ''}
          onCard={card => setSelection(current => current?.snapshot === match && current.card === card ? null : { snapshot: match, card })} />
        <div className="st-actions">
          {canDiscard && <button className="primary" type="button" disabled={paused || !discard} onClick={() => submit(discard)}>{t('st.discard')}</button>}
          {action('knock') && <button className="primary" type="button" disabled={paused} onClick={() => submit(action('knock'))}>{t('st.knock')}</button>}
        </div>
      </div>

      {latest && !showResults && (
        <Modal title={t('summary.roundTitle', { round: round.number, total: ROUNDS[format] })} className="st-summary">
          <p>{latest.winner === 0 ? t('st.youWon') : t('st.won', { name: name(latest.winner) })}</p>
          <div className="st-reveal">
            {latest.pairs.map(([a, b]) => <div className="st-pair" key={a}>
              {[a, b].map(card => <CardFace key={card} card={card} className={isMarkedWild(card) ? 'st-wild' : ''} />)}
            </div>)}
          </div>
          <ul className="st-score-list">{scores.map((score, seat) => (
            <li key={seat}><span>{name(seat)}</span><span>{t('table.points', { points: number(score) })}</span></li>
          ))}</ul>
          <div className="modal-actions">
            <button className="primary" type="button" disabled={paused}
              onClick={() => phase === 'matchOver' ? setShowResults(true) : submit(action('nextRound'))}>
              {t(phase === 'matchOver' ? 'summary.results' : 'summary.next')}
            </button>
          </div>
        </Modal>
      )}
      {result && (
        <Modal title={t('results.title')} className="results">
          <p className={`headline ${result.placements[0] === 1 ? 'win' : ''}`}>{resultHeadline(result.placements)}</p>
          <p>{t('st.mostWins')}</p>
          <ol className="st-score-list">{scores.map((_, seat) => seat).sort((a, b) => result.placements[a] - result.placements[b]).map(seat => (
            <li key={seat}>
              <span>{t('st.place', { place: number(result.placements[seat]) })} · {name(seat)}
                {result.placements.filter(place => place === result.placements[seat]).length > 1 && <> · {t('results.tie')}</>}</span>
              <span>{t('table.points', { points: number(scores[seat]) })}</span>
            </li>
          ))}</ol>
          <div className="modal-actions">
            <button type="button" onClick={props.onFinish}>{t('results.menu')}</button>
            <button className="primary" type="button" disabled={paused}
              onClick={() => props.onPlayAgain({ playerCount, format })}>{t('results.playAgain')}</button>
          </div>
        </Modal>
      )}
      {overlay === 'menu' && <TableMenu speed={props.speed} language={props.language}
        onSpeed={props.onSpeed} onLanguage={props.onLanguage} onLeave={props.onLeave}
        onClose={() => setOverlay(null)} onHowTo={() => setOverlay('help')} />}
      {overlay === 'help' && <HowToPlay game="sum-ten" onClose={() => setOverlay('menu')} />}
    </div>
  )
}
