import { useRef, useState } from 'react'
import type { Card } from '../core/cards'
import { canSwap, isPair, matchResult, playerView } from '../games/old-maid/rules'
import type { Action, Config } from '../games/old-maid/types'
import { ROUNDS } from '../match/dynamic-config'
import { number, t, type Language } from '../i18n/i18n'
import { oldMaidDriver } from '../match/old-maid'
import type { OldMaidMatch, Speed } from '../profile/save'
import { Avatar, CardFace, characterName } from './CardView'
import { DynamicSeats } from './DynamicSeats'
import { HowToPlay, Modal } from './Overlays'
import { Hand, resultHeadline, TableMenu } from './TableParts'
import { Prompt, type Tip } from './Tip'
import { useMatch } from './useMatch'
import './old-maid.css'

interface Props {
  initial: OldMaidMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: OldMaidMatch, meaningful: boolean, action: Action | null) => void
  onLeave: () => void
  onPlayAgain: (config: Config) => void
  onFinish: () => void
}

export function OldMaidTable(props: Props) {
  const [overlay, setOverlay] = useState<'menu' | 'help' | null>(null)
  const [showResults, setShowResults] = useState(false)
  const [rearrange, setRearrange] = useState(false)
  const [selection, setSelection] = useState<{ snapshot: OldMaidMatch; cards: Card[]; invalid?: boolean } | null>(null)
  const paused = props.externalPause || overlay !== null
  const { match, act } = useMatch(props.initial, oldMaidDriver, { paused, speed: props.speed, onChange: props.onChange })
  const submitted = useRef<OldMaidMatch | null>(null)
  const handRef = useRef<HTMLDivElement>(null)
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
  const name = (seat: number) => seat === 0 ? t('table.you') : characterName(match.opponents[seat - 1])
  const status = (seat: number) => round.hands[seat].length === 0 ? t('om.safe')
    : t('om.count', { count: number(round.hands[seat].length) })
  const result = !playing ? state.history.at(-1)! : null

  const submit = (action: Action) => {
    if (paused || submitted.current === match || !act(action)) return
    submitted.current = match
    setSelection(null)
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
    else submit({ type: 'discard', seat: 0, cards: [a, b] })
  }
  const prompt = !playing ? '' : swapping ? t('om.swapPrompt') : needPair ? t(invalid ? 'om.invalid' : 'om.pairPrompt')
    : myDraw ? t('om.drawFrom', { name: name(myDraw.target) })
    : round.hands[0].length === 0 ? t('om.youSafe') : t('prompt.waiting', { name: name(round.turn) })
  const tip: Tip | null = !playing || swapping || selected.length ? null
    : needPair ? { id: 'pair', text: t('tip.om.pair') }
      : myDraw ? { id: 'draw', text: t('tip.om.draw', { name: name(myDraw.target) }) } : null

  return (
    <div className="old-maid-table">
      <div className="om-board" inert={!!result || overlay !== null}>
        <header className="table-header">
          <span className="round-label">{t(`format.${format}`)} · {t('table.round', { round: round.number, total: ROUNDS[format] })}</span>
          <button className="menu-button" type="button" onClick={() => setOverlay('menu')}>☰ {t('table.menu')}</button>
        </header>
        <DynamicSeats count={playerCount} render={seat => (
          <div className={`om-seat ${playing && seat === round.turn ? 'om-turn' : ''} ${seat === round.target ? 'om-target' : ''}`}>
            <div className="om-name"><Avatar id={match.opponents[seat - 1]} /><span>{name(seat)}</span></div>
            <span>{status(seat)}</span>
            {playing && seat === round.turn && <span>{t('om.current')}</span>}
            {seat === round.target && <span>{t('om.target')}</span>}
          </div>
        )} />
        <div className="om-center">
          {myDraw && (
            <div className="om-draw" role="group" aria-label={t('om.drawFrom', { name: name(myDraw.target) })}>
              {Array.from({ length: myDraw.count }, (_, index) => (
                <button type="button" className="card back" key={index} disabled={paused || swapping}
                  aria-label={t('om.hidden', { position: number(index + 1) })}
                  onClick={() => submit({ type: 'draw', seat: 0, target: myDraw.target, index })} />
              ))}
            </div>
          )}
          <span>{t('om.pairs', { count: number(round.pairs.length) })}</span>
        </div>
        <div className={`om-human ${myTurn ? 'om-turn' : ''} ${round.target === 0 ? 'om-target' : ''}`}>
          <div className="om-human-head">
            <div className="om-name"><Avatar id="you" /><span>{name(0)} · {status(0)}{round.target === 0 ? ' · ' + t('om.target') : ''}</span></div>
            <span aria-live="polite"><Prompt game="old-maid" tip={tip}>{prompt}</Prompt></span>
          </div>
          <Hand cards={round.hands[0]} playable={new Set(needPair || swapping ? round.hands[0] : [])} selected={new Set(selected)}
            myTurn={needPair || swapping} blocked={paused} handRef={handRef} onCard={select} />
          <div className="om-actions">
            {needPair && !swapping && <button className="primary" type="button" disabled={paused || selected.length !== 2}
              onClick={discard}>{t('om.discard')}</button>}
            {sortable && <button type="button" disabled={paused} aria-pressed={swapping} onClick={() => {
              setSelection(null)
              setRearrange(!rearrange)
            }}>{t(swapping ? 'om.doneSwap' : 'om.swap')}</button>}
          </div>
        </div>
      </div>
      {result && !showResults && (
        <Modal title={t('summary.roundTitle', { round: round.number, total: ROUNDS[format] })}>
          <p>{result.loser === 0 ? t('om.youLost') : t('om.lost', { name: name(result.loser) })}</p>
          <div className="om-reveal"><CardFace card={result.queen} /></div>
          <ul className="om-scores">{scores.map((score, seat) => (
            <li key={seat}><span>{name(seat)}</span><span>{t('om.penalty', { count: number(score) })}</span></li>
          ))}</ul>
          <div className="modal-actions">
            <button className="primary" type="button" disabled={paused}
              onClick={() => state.phase === 'matchOver' ? setShowResults(true) : submit({ type: 'nextRound' })}>
              {t(state.phase === 'matchOver' ? 'summary.results' : 'summary.next')}
            </button>
          </div>
        </Modal>
      )}
      {showResults && (
        <Modal title={t('results.title')} className="results">
          <p className={`headline ${matchResult(state)[0] === 1 ? 'win' : ''}`}>{resultHeadline(matchResult(state))}</p>
          <p>{t('om.fewest')}</p>
          <ol className="om-scores">{matchResult(state).map((place, seat) => ({ place, seat }))
            .sort((a, b) => a.place - b.place).map(({ place, seat }) => (
              <li key={seat}>
                <span>{t('om.place', { place: number(place) })} · {name(seat)}
                  {scores.filter(score => score === scores[seat]).length > 1 && <> · {t('results.tie')}</>}</span>
                <span>{t('om.penalty', { count: number(scores[seat]) })}</span>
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
      {overlay === 'help' && <HowToPlay game="old-maid" onClose={() => setOverlay('menu')} />}
    </div>
  )
}
