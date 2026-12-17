// Discard All Pairs (A-69): one press must end exactly where the same discards made by hand end.
import { describe, expect, it } from 'vitest'
import { rankOf, type Card } from '../core/cards'
import { applyAction, newMatch, playerView } from '../games/old-maid/rules'
import { checkStep } from '../games/old-maid/sim'
import type { MatchState, Pair } from '../games/old-maid/types'
import { settle } from '../profile/settlement'
import { defaultSave, parseSave } from '../profile/save'
import { PLAYER_COUNTS } from './dynamic-config'
import { newOldMaidMatch, oldMaidDriver, pairsIn, stepAI } from './old-maid'

const match = (state: MatchState) => ({ ...newOldMaidMatch({ playerCount: state.playerCount, format: state.format }, state.seed), state })
const press = (state: MatchState) => oldMaidDriver.humanAction(match(state), { type: 'discardAll' }).match.state
const mayDiscard = ({ phase, round }: MatchState) => phase === 'playing' && round.turn === 0 && (round.phase === 'initial' || round.phase === 'pair')

/** By hand: the given pair each time, until the engine no longer lets the human discard. */
function byHand(state: MatchState, choose: (pairs: Pair[]) => Pair): MatchState {
  while (mayDiscard(state)) {
    const cards = choose(pairsIn(state.round.hands[0]))
    const next = applyAction(state, { type: 'discard', seat: 0, cards }).state
    // The simulator's checker knows single rounds only, not the end of a match.
    if (next.phase !== 'matchOver') checkStep(state, { type: 'discard', seat: 0, cards }, next)
    state = next
  }
  return state
}
/** Every moment of whole matches at which the human may discard; the AI's choices stand in for the human's draws. */
function* moments(playerCount: 3 | 4 | 5 | 6, seeds = 12): Generator<MatchState> {
  for (let seed = 1; seed <= seeds; seed++) {
    let state = newMatch({ seed, playerCount, format: 'standard' })
    while (state.phase !== 'matchOver') {
      if (mayDiscard(state)) yield state
      state = state.phase === 'roundOver' ? applyAction(state, { type: 'nextRound' }).state : stepAI(state).state
    }
  }
}
const withHand = (cards: Card[]): MatchState => {
  const state = newMatch({ seed: 3, playerCount: 4, format: 'standard' })
  const others = newMatch({ seed: 3, playerCount: 4, format: 'standard' }).round.hands.flat().filter(card => !cards.includes(card))
  return { ...state, round: { ...state.round, turn: 0, start: 0, phase: 'initial', target: null, pairs: [], hands: [cards, others.slice(0, 14), others.slice(14, 28), others.slice(28)] } }
}

describe('Discard All Pairs', () => {
  it.each(PLAYER_COUNTS)('equals the same discards by hand, in both phases of whole matches with %i players', playerCount => {
    const phases = new Set<string>()
    let multiple = 0, safe = 0
    for (const state of moments(playerCount)) {
      phases.add(state.round.phase)
      if (pairsIn(state.round.hands[0]).length > 1) multiple++
      const next = press(state)
      expect(next).toEqual(byHand(state, pairs => pairs[0]))
      expect(new Set(next.round.hands[0].map(rankOf)).size).toBe(next.round.hands[0].length)
      if (!next.round.hands[0].length) safe++
    }
    expect([...phases].sort()).toEqual(['initial', 'pair'])
    expect(multiple).toBeGreaterThan(0)
    expect(safe).toBeGreaterThan(0)
  })

  it('leaves the same hand whatever order the player would have chosen, apart from which of three equal cards stays', () => {
    for (const state of moments(3, 6)) {
      const all = press(state), last = byHand(state, pairs => pairs.at(-1)!)
      expect(all.round.hands[0].map(rankOf)).toEqual(last.round.hands[0].map(rankOf))
      expect([all.round.turn, all.round.phase, all.round.target, all.handRng]).toEqual([last.round.turn, last.round.phase, last.round.target, last.handRng])
    }
  })

  it('takes the first two of three equal ranks in the present hand order, and both pairs of four', () => {
    expect(pairsIn(['7S', '4H', '7D', '7C'])).toEqual([['7S', '7D']])
    expect(pairsIn(['7C', '7D', '4H', '7S'])).toEqual([['7C', '7D']])
    expect(pairsIn(['7S', '7D', '2H', '7C', '7H'])).toEqual([['7S', '7D'], ['7C', '7H']])
    const next = press(withHand(['7S', '4H', '7D', 'KS', '7C', 'KD']))
    expect(next.round.hands[0]).toEqual(['4H', '7C'])
  })

  it('pairs two Queens, keeps the third and never pairs a single Queen', () => {
    expect(press(withHand(['QS', '4H', 'QD', '9C'])).round.hands[0]).toEqual(['4H', '9C'])
    expect(press(withHand(['QS', '4H', 'QD', 'QH', '4C'])).round.hands[0]).toEqual(['QH'])
    expect(pairsIn(['QS', '4H'])).toEqual([])
  })

  it('also clears what is left after pairs discarded by hand', () => {
    const state = [...moments(3, 6)].find(({ round }) => pairsIn(round.hands[0]).length >= 3)!
    const [, second] = pairsIn(state.round.hands[0])
    const manual = applyAction(state, { type: 'discard', seat: 0, cards: second }).state
    expect(press(manual).round.hands[0].map(rankOf).sort()).toEqual(press(state).round.hands[0].map(rankOf).sort())
  })

  it('stops with the human turn: a second press, another phase and a finished round change nothing', () => {
    let ended = 0
    for (const state of moments(4)) {
      const next = press(state)
      expect(next).not.toBe(state)
      expect(next.round.number).toBe(state.round.number)
      if (next.phase !== 'playing') ended++
      if (!mayDiscard(next)) expect(press(next)).toBe(next)
    }
    expect(ended).toBeGreaterThan(0)
    let drawing = newMatch({ seed: 1, playerCount: 4, format: 'standard' })
    while (!playerView(drawing, 0).draw) drawing = stepAI(drawing).state
    expect(press(drawing)).toBe(drawing)
  })

  it('reaches the save in one step: before it every pair, after it none', () => {
    const state = [...moments(5, 6)].find(({ round }) => pairsIn(round.hands[0]).length >= 2)!
    const before = match(state)
    const reported = oldMaidDriver.humanAction(before, { type: 'discardAll' })
    for (const saved of [before, reported.match]) {
      const text = JSON.stringify({ ...defaultSave(), matches: { 'old-maid': saved } })
      expect(parseSave(text).notice).toBe('none')
      expect(parseSave(text).save.matches['old-maid']!.state).toEqual(saved.state)
    }
    // Resumed, the match goes on exactly as it would have.
    expect(press(JSON.parse(JSON.stringify(state)) as MatchState)).toEqual(reported.match.state)
  })

  it('pays a round it ends exactly as a round ended by hand', () => {
    const state = [...moments(4, 30)].find(candidate => press(candidate).phase !== 'playing')!
    const pay = (next: MatchState) => settle({ ...defaultSave(), matches: { 'old-maid': { ...match(next), id: 'x' } } }, 'old-maid')
    expect(pay(press(state))).toEqual(pay(byHand(state, pairs => pairs[0])))
    expect(pay(press(state)).profile.xp).toBeGreaterThan(0)
  })
})
