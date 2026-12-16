// The President table: one human (seat 0, bottom) against three AI characters. Everything shown for the human comes
// from their PlayerView, so other hands and AI-to-AI exchange cards cannot leak into the UI (PR-15).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent, type RefObject, type SetStateAction } from 'react'
import { rankOf, type Card } from '../core/cards'
import { cutSize, isCut, matchResult, playerView, sortCards } from '../games/president/rules'
import { ROUNDS, type Action, type Format, type GameEvent, type PlayerView, type TransferView } from '../games/president/types'
import { number, t, type Language } from '../i18n/i18n'
import { presidentDriver } from '../match/president'
import type { Seat } from '../match/result'
import { touchInput } from '../platform/bridge'
import type { PresidentMatch, Speed } from '../profile/save'
import { Avatar, CardBack, CardFace } from './CardView'
import { HowToPlay, Modal } from './Overlays'
import {
  animateFrom, flyBack, Hand, Opponent, reducedMotion, Results, seatAvatar, seatName, TableMenu, type Bubble, type Opponents,
} from './TableParts'
import { Prompt, type Tip } from './Tip'
import { ANIMATION_MS, useMatch, type EventBatch } from './useMatch'

interface PresidentTableProps {
  initial: PresidentMatch
  speed: Speed
  language: Language
  externalPause: boolean
  onSpeed: (speed: Speed) => void
  onLanguage: (language: Language) => void
  onChange: (match: PresidentMatch, meaningful: boolean, action: Action | null) => void
  onLeave: () => void
  onPlayAgain: (format: Format) => void
  onFinish: () => void
}

/** EC-14: how long "Nothing beats it" stays visible before the automatic pass. */
export const AUTO_PASS_MS: Record<Speed, number> = { normal: 1100, fast: 600 }

const placeName = (place: number) => t(`results.place.${place}` as 'results.place.1')
const roleName = (place: number) => t(`role.${place}` as 'role.1')
const cardsKey = (cards: readonly Card[]) => [...cards].sort().join()
const countText = (count: number) => t(count === 1 ? 'pr.exchange.count.1' : 'pr.exchange.count.2')

export function selectFollowingPair(card: Card, selected: readonly Card[], pairs: readonly Card[][]): Card[] | undefined {
  const options = pairs.filter(pair => pair.includes(card))
  if (!options.length) return
  if (selected.includes(card)) return selected.filter(other => other !== card)
  // Keep the last card the player chose if it forms a legal pair with the new tap.
  const partner = selected.find(other => options.some(pair => pair.includes(other)))
    ?? (options[0][0] === card ? options[0][1] : options[0][0])
  return [card, partner]
}

/** Guidance for the current state. While a cut is possible or on the pile, the turn prompt is the accurate text (PR-18). */
export function presidentTip(view: PlayerView): Tip | null {
  if (view.phase !== 'playing' || view.finished.includes(view.seat)) return null
  if (view.turn !== view.seat) return { id: 'goal', text: t('tip.pr.goal') }
  const target = view.pile.at(-1) ?? null
  if (!target) return { id: 'lead', text: t('tip.pr.lead') }
  const plays = view.legal.filter(action => action.type === 'play')
  if (!plays.length || pileHasCut(view.pile) || plays.some(action => isCut(action.cards, target))) return null
  return { id: 'follow', text: t('tip.pr.follow') }
}

/** The short status under a seat's name: out (with place), passed on this pile, or this round's role. */
function seatStatus(view: PlayerView, seat: Seat): string | undefined {
  const out = view.finished.indexOf(seat)
  if (out >= 0) return t('pr.status.out', { place: placeName(out + 1) })
  if (view.phase === 'playing' && view.passed[seat]) return t('pr.status.passed')
  if (view.roles) return roleName(view.roles.indexOf(seat) + 1)
  return undefined
}

export function PresidentTable(props: PresidentTableProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [howTo, setHowTo] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [selected, setSelected] = useState<Card[]>([])
  const paused = props.externalPause || menuOpen || howTo
  const { match, batch, act, speedUp, hurrying } = useMatch(props.initial, presidentDriver, { speed: props.speed, paused, onChange: props.onChange })
  const state = match.state
  const view = useMemo(() => playerView(state, 0), [state])
  const opponents = match.opponents as Opponents
  const myTurn = (view.phase === 'playing' || view.phase === 'exchange') && view.turn === 0
  const giving = myTurn && view.phase === 'exchange'
  const target = view.pile.length ? view.pile[view.pile.length - 1] : null

  const anchors = useRef<(HTMLElement | null)[]>([null, null, null, null])
  const pileRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const lastClick = useRef<DOMRect | null>(null)
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  useAnimations(batch, { anchors, pileRef, handRef, lastClick, speed: props.speed, setBubbles })

  // A new turn, pile or exchange step starts with nothing selected.
  useEffect(() => { setSelected([]) }, [view.turn, view.phase, view.pile.length, view.transfers.length, view.roundNumber])

  const plays = view.legal.filter((action): action is Extract<Action, { type: 'play' }> => action.type === 'play')
  const canPass = myTurn && view.legal.some(action => action.type === 'pass')
  const onlyPass = myTurn && view.phase === 'playing' && plays.length === 0 && canPass
  const giveCount = giving ? (view.legal[0] as Extract<Action, { type: 'give' }>).cards.length : 0
  const playable = new Set<Card>(giving ? view.hand : plays.flatMap(action => action.cards))
  const legalPlay = plays.find(action => cardsKey(action.cards) === cardsKey(selected))
  // PR-18: special cuts are plays too; the human sees which ranks can cut and chooses between a cut and a
  // normal play of the same rank.
  const cutRanks = new Set(plays.filter(action => isCut(action.cards, target)).map(action => rankOf(action.cards[0])))
  const normalRanks = new Set(plays.filter(action => !isCut(action.cards, target)).map(action => rankOf(action.cards[0])))
  const selectedCut = !!legalPlay && isCut(legalPlay.cards, target)
  const withRank = (card: Card, count: number) =>
    [card, ...sortCards(view.hand.filter(c => rankOf(c) === rankOf(card) && c !== card))].slice(0, count)
  const altCut = legalPlay && !selectedCut && cutRanks.has(rankOf(legalPlay.cards[0]))
    ? plays.find(action => cardsKey(action.cards) === cardsKey(withRank(legalPlay.cards[0], cutSize(target))))
    : undefined
  // PR-18 (V0.2.2): a cut stays on the pile. While it is there, a higher triple or four answers it.
  const cutOnPile = pileHasCut(view.pile)
  const counterRanks = cutOnPile ? normalRanks : new Set<string>()
  const received = new Set(view.transfers.filter(move => move.to === 0).flatMap(move => move.cards ?? []))

  // EC-14: with no legal play, the game passes for the human after a short visible pause.
  useEffect(() => {
    if (!onlyPass || paused) return
    const timer = setTimeout(() => act({ type: 'pass', seat: 0 }, true), AUTO_PASS_MS[props.speed])
    return () => clearTimeout(timer)
  }, [onlyPass, paused, act, props.speed, state])

  const onCard = (card: Card, event: MouseEvent<HTMLButtonElement>) => {
    if (!myTurn || paused || !playable.has(card)) return
    lastClick.current = event.currentTarget.getBoundingClientRect()
    if (giving) {
      // Exchange: any cards; picking one more than needed drops the oldest pick.
      setSelected(previous => previous.includes(card) ? previous.filter(c => c !== card) : [...previous, card].slice(-giveCount))
      return
    }
    if (target) {
      const normal = plays.filter(action => !isCut(action.cards, target) && action.cards.includes(card))
      setSelected(previous => {
        if (target.cards.length === 2 && previous.length <= 2) {
          const pair = selectFollowingPair(card, previous, normal.map(action => action.cards))
          if (pair) return pair
        }
        if (previous.includes(card)) return []
        const lowest = withRank(card, target.cards.length)
        if (!normal.length) return withRank(card, cutSize(target))
        return normal.some(action => cardsKey(action.cards) === cardsKey(lowest)) ? lowest : normal[0].cards
      })
      return
    }
    // Leading: build a combination of one rank card by card.
    setSelected(previous => {
      if (previous.includes(card)) return previous.filter(c => c !== card)
      return previous.length && rankOf(previous[0]) !== rankOf(card) ? [card] : [...previous, card]
    })
  }

  const playSelected = (action = legalPlay) => {
    if (!action || paused) return
    const first = handRef.current?.querySelector(`[data-card="${action.cards[0]}"]`)
    lastClick.current = first?.getBoundingClientRect() ?? lastClick.current
    act(action)
  }
  const give = () => {
    if (!giving || selected.length !== giveCount || paused) return
    act({ type: 'give', seat: 0, cards: selected })
  }

  let prompt = ''
  const roles = view.roles
  if (view.phase === 'exchange') {
    if (giving) prompt = t(giveCount === 2 ? 'pr.prompt.give.2' : 'pr.prompt.give.1', { name: seatName(opponents, giveCount === 2 ? roles![3] : roles![2]) })
    else prompt = t('pr.prompt.exchange', { name: seatName(opponents, view.turn) })
  } else if (view.phase === 'playing') {
    const out = view.finished.indexOf(0)
    if (out >= 0) prompt = t('pr.prompt.out', { place: placeName(out + 1) })
    else if (!myTurn) prompt = t('prompt.waiting', { name: seatName(opponents, view.turn) })
    else if (onlyPass) prompt = t('pr.prompt.autoPass')
    else if (target && cutOnPile && counterRanks.size) prompt = t(`pr.prompt.counter.${target.cards.length}` as 'pr.prompt.counter.3')
    else if (target && cutRanks.size) prompt = t(`pr.prompt.followCut.${target.cards.length}` as 'pr.prompt.followCut.1')
    else if (target) prompt = t(`pr.prompt.follow.${target.cards.length}` as 'pr.prompt.follow.1')
    else prompt = t('pr.prompt.lead')
  }
  const aiActing = (view.phase === 'playing' || view.phase === 'exchange') && !myTurn
  // Guidance gives way to the prompt once cards are selected.
  const tip = selected.length ? null : presidentTip(view)
  const result = matchResult(state)
  const hand = sortCards(view.hand)
  const showExchange = view.transfers.length > 0 && view.played.length === 0

  return (
    <div className={`table president ${myTurn ? 'my-turn' : ''}`} onClick={() => { if (aiActing) speedUp() }}>
      <header className="table-header">
        <span className="round-label">{t(`format.${match.format}`)} · {t('table.round', { round: view.roundNumber, total: view.totalRounds })}</span>
        <button type="button" className="menu-button" onClick={event => { event.stopPropagation(); setMenuOpen(true) }}>☰ {t('table.menu')}</button>
      </header>

      {([2, 1, 3] as Seat[]).map(seat => (
        <Opponent key={seat} seat={seat} opponents={opponents} handSize={view.handSizes[seat]} score={view.scores[seat]}
          active={aiActing && view.turn === seat} bubble={bubbles[seat]} status={seatStatus(view, seat)}
          className={view.finished.includes(seat) ? 'out' : view.phase === 'playing' && view.passed[seat] ? 'passed' : ''}
          anchor={element => { anchors.current[seat] = element }} />
      ))}

      <div className={showExchange ? 'center exchanging' : 'center'}>
        <div className="pile" ref={pileRef} aria-live="polite">
          {showExchange ? <ExchangePanel transfers={view.transfers} opponents={opponents} />
            : target ? <PileView pile={view.pile} opponents={opponents} />
              : view.phase === 'playing' && <p className="pile-lead">{view.turn === 0 ? t('pr.pile.yourLead') : t('pr.pile.lead', { name: seatName(opponents, view.turn) })}</p>}
        </div>
      </div>

      <div className="me">
        <div className={`prompt ${myTurn ? 'mine' : ''}`}>
          <span className="prompt-text"><Prompt game="president" tip={tip}>{prompt}{aiActing && !hurrying ? <small> {touchInput() ? t('prompt.tapToSpeed') : t('prompt.clickToSpeed')}</small> : null}</Prompt></span>
          {myTurn && !onlyPass && (
            <span className="prompt-actions">
              {giving
                ? <button type="button" className="primary" disabled={paused || selected.length !== giveCount} onClick={event => { event.stopPropagation(); give() }}>{t('pr.action.give')}</button>
                : <button type="button" className={selectedCut ? 'primary cut' : 'primary'} disabled={paused || !legalPlay} onClick={event => { event.stopPropagation(); playSelected() }}>{selectedCut ? `✂ ${t('pr.action.cut')}` : t('pr.action.play')}</button>}
              {altCut && <button type="button" className="cut" disabled={paused} onClick={event => { event.stopPropagation(); playSelected(altCut) }}>✂ {t('pr.action.cut')}</button>}
              {canPass && <button type="button" disabled={paused} onClick={event => { event.stopPropagation(); act({ type: 'pass', seat: 0 }) }}>{t('action.pass')}</button>}
            </span>
          )}
        </div>
        <div className={`my-info ${view.finished.includes(0) ? 'out' : ''}`} ref={element => { anchors.current[0] = element }}>
          <Avatar id="you" />
          <span className="name">{t('table.you')}</span>
          <span className="points">{t('table.points', { points: number(view.scores[0]) })}</span>
          {seatStatus(view, 0) && <span className="status">{seatStatus(view, 0)}</span>}
          {bubbles[0] && <span key={bubbles[0].key} className="bubble">{bubbles[0].text}</span>}
        </div>
        <Hand cards={hand} playable={playable} selected={new Set(selected)} myTurn={myTurn} blocked={paused || onlyPass}
          onCard={onCard} handRef={handRef} classFor={card => [received.has(card) && view.played.length === 0 ? 'received' : '', myTurn && cutRanks.has(rankOf(card)) ? 'can-cut' : '', myTurn && counterRanks.has(rankOf(card)) ? 'can-counter' : ''].join(' ').trim()} />
      </div>

      {(view.phase === 'roundOver' || view.phase === 'matchOver') && !showResults && (
        <RoundSummary match={match} paused={paused}
          onNext={() => view.phase === 'matchOver' ? setShowResults(true) : act({ type: 'nextRound' })} />
      )}
      {showResults && result && (
        <Results opponents={opponents} scores={state.scores} placements={result.placements} note={t('results.highestWins')}
          paused={paused} onPlayAgain={() => props.onPlayAgain(match.format)} onMenu={props.onFinish} />
      )}

      {menuOpen && (
        <TableMenu speed={props.speed} language={props.language} onSpeed={props.onSpeed} onLanguage={props.onLanguage}
          onHowTo={() => { setMenuOpen(false); setHowTo(true) }} onLeave={props.onLeave} onClose={() => setMenuOpen(false)} />
      )}
      {howTo && <HowToPlay game="president" onClose={() => setHowTo(false)} />}
    </div>
  )
}

/** The current pile: the combination to beat on top, the one it beat peeking out beneath. */
/** PR-18 (V0.2.2): the pile holds a special cut, so it is now a triple or four pile that only a higher one beats. */
const pileHasCut = (pile: PlayerView['pile']) => pile.some((play, i) => i > 0 && isCut(play.cards, pile[i - 1]))

function PileView({ pile, opponents }: { pile: PlayerView['pile']; opponents: Opponents }) {
  const top = pile[pile.length - 1]
  const under = pile.length > 1 ? pile[pile.length - 2] : null
  // The top play is the cut itself, or a higher triple or four answering one.
  const cut = !!under && isCut(top.cards, under)
  const counter = !cut && pileHasCut(pile)
  const name = seatName(opponents, top.seat)
  return (
    <>
      {under && (
        <div className="pile-play under" aria-hidden="true">
          {under.cards.map(card => <CardFace key={card} card={card} />)}
        </div>
      )}
      <div className={cut ? 'pile-play top cut' : 'pile-play top'} key={cardsKey(top.cards)}>
        {top.cards.map(card => <CardFace key={card} card={card} />)}
      </div>
      {cut ? <span className="pile-by cut">✂ {top.seat === 0 ? t('pr.pile.cutYou') : t('pr.pile.cut', { name })}</span>
        : counter ? <span className="pile-by cut">{top.seat === 0 ? t('pr.pile.counterYou') : t('pr.pile.counter', { name })}</span>
        : <span className="pile-by">{name}</span>}
      {(cut || counter) && <span className="pile-type">{t(`pr.pile.type.${top.cards.length}` as 'pr.pile.type.3')}</span>}
    </>
  )
}

/** PR-15: exchanges the human takes part in show the cards; AI-to-AI exchanges show face-down counts only. */
function ExchangePanel({ transfers, opponents }: { transfers: TransferView[]; opponents: Opponents }) {
  return (
    <div className="exchange">
      <h3>{t('pr.exchange.title')}</h3>
      <ul>
        {transfers.map(move => (
          <li key={move.step}>
            <span className="who">{seatName(opponents, move.from)} → {seatName(opponents, move.to)}</span>
            <span className="cards">
              {move.cards ? move.cards.map(card => <CardFace key={card} card={card} className="tiny" />)
                : Array.from({ length: move.count }, (_, index) => <CardBack key={index} className="tiny" />)}
            </span>
            {!move.cards && <span className="count">{countText(move.count)}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RoundSummary({ match, paused, onNext }: { match: PresidentMatch; paused: boolean; onNext: () => void }) {
  const state = match.state
  const end = state.round.end!
  const opponents = match.opponents as Opponents
  const president = end.order[0]
  const headline = president === 0 ? t('pr.summary.youPresident') : t('pr.summary.president', { name: seatName(opponents, president) })
  return (
    <Modal title={t('summary.roundTitle', { round: state.round.number, total: ROUNDS[match.format] })} className="summary">
      <p className="headline">{headline}</p>
      <table className="scores">
        <thead><tr><th /><th>{t('pr.summary.finish')}</th><th>{t('summary.round')}</th><th>{t('summary.total')}</th></tr></thead>
        <tbody>
          {end.order.map((seat, place) => (
            <tr key={seat} className={seat === 0 ? 'me-row' : ''}>
              <td className="who-cell"><Avatar id={seatAvatar(opponents, seat)} /> {seatName(opponents, seat)}</td>
              <td className="finish">{placeName(place + 1)} · {roleName(place + 1)}</td>
              <td className="num">{number(end.points[seat])}</td>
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

/** Card movement with the Web Animations API, and the short action bubbles over each seat. */
function useAnimations(batch: EventBatch<GameEvent>, refs: {
  anchors: RefObject<(HTMLElement | null)[]>
  pileRef: RefObject<HTMLDivElement | null>
  handRef: RefObject<HTMLDivElement | null>
  lastClick: RefObject<DOMRect | null>
  speed: Speed
  setBubbles: Dispatch<SetStateAction<Bubble[]>>
}) {
  useLayoutEffect(() => {
    if (batch.events.length === 0) return
    const duration = reducedMotion() ? 0 : ANIMATION_MS[refs.speed]
    const rect = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? null
    // A new deal starts with no leftover bubbles from the last round.
    if (batch.events.some(event => event.type === 'deal')) refs.setBubbles([])
    const bubble = (seat: Seat, text: string) => refs.setBubbles(previous => {
      const next = [...previous]
      next[seat] = { text, key: batch.id }
      return next
    })
    batch.events.forEach((event, index) => {
      if (event.type === 'play') {
        if (event.cut) bubble(event.seat, t('bubble.pr.cut'))
        const from = event.seat === 0 ? refs.lastClick.current ?? rect(refs.handRef.current) : rect(refs.anchors.current[event.seat])
        const cards = refs.pileRef.current?.querySelectorAll<HTMLElement>('.pile-play.top .card')
        if (from && duration) cards?.forEach(card => animateFrom(card, from, duration))
      } else if (event.type === 'pass') {
        bubble(event.seat, t('bubble.passed'))
      } else if (event.type === 'finish') {
        bubble(event.seat, t('bubble.pr.out', { place: placeName(event.place) }))
      } else if (event.type === 'clear') {
        // When a cut and a clear land in one batch, the cutter's own bubble keeps "Cut!"; only a different leader gets "Leads".
        const cut = batch.events.find(other => other.type === 'play' && other.cut)
        if (!cut || cut.type !== 'play' || cut.seat !== event.leader) bubble(event.leader, t('bubble.pr.leads'))
      } else if (event.type === 'exchange') {
        const { from, to, cards } = event.transfer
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
        bubble(from, t('bubble.pr.gave', { cards: countText(cards.length) }))
      } else if (event.type === 'deal' && duration) {
        const center = rect(refs.pileRef.current)
        refs.handRef.current?.querySelectorAll<HTMLElement>('.card').forEach((card, i) => {
          if (center) animateFrom(card, center, duration, i * 40)
        })
      }
    })
    refs.lastClick.current = null
    // Runs once per event batch; the refs and setters are stable.
  }, [batch])
}
