import { describe, expect, it } from 'vitest'
import type { Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import { chooseAction } from './ai'
import { applyAction, legalActions, newMatch, playerView, playsFor, toAct } from './rules'
import type { Action, MatchState, Play, PlayerView } from './types'

function view(hand: Card[], pile: Play[] = [], partial: Partial<PlayerView> = {}): PlayerView {
  const target = pile.length ? pile[pile.length - 1] : null
  const legal: Action[] = playsFor(hand, target, 1)
  if (target) legal.push({ type: 'pass', seat: 1 })
  return {
    seat: 1, hand, handSizes: [10, hand.length, 10, 10], pile, passed: [false, false, false, false], turn: 1,
    phase: 'playing', played: [...pile], finished: [], roles: null, transfers: [], scores: [0, 0, 0, 0],
    roundNumber: 1, totalRounds: 3, legal, ...partial,
  }
}
const cardsOf = (action: Action) => 'cards' in action ? [...action.cards].sort() : action.type

describe('President information boundary', () => {
  it('a player view never contains another hand, whatever happens in the match', () => {
    for (let seed = 0; seed < 6; seed++) {
      let state: MatchState = newMatch({ format: 'standard', seed }).state
      for (let step = 0; step < 160 && state.phase !== 'matchOver'; step++) {
        for (const seat of [0, 1, 2, 3] as Seat[]) {
          const text = JSON.stringify({ ...playerView(state, seat), legal: [] })
          const visible = new Set([
            ...state.round.hands[seat], ...state.round.played.flatMap(play => play.cards),
            ...state.round.transfers.filter(move => move.from === seat || move.to === seat).flatMap(move => move.cards),
          ])
          const hidden = state.round.hands.flat().filter(card => !visible.has(card))
          for (const card of hidden) expect(text).not.toContain(`"${card}"`)
        }
        if (state.phase === 'roundOver') { state = applyAction(state, { type: 'nextRound' }).state; continue }
        const seat = toAct(state)!
        state = applyAction(state, chooseAction(playerView(state, seat), state.aiRng).action).state
      }
    }
  })

  it('the AI always chooses one of its legal actions, in every phase', () => {
    for (let seed = 0; seed < 40; seed++) {
      let state = newMatch({ format: 'standard', seed }).state
      while (state.phase !== 'matchOver') {
        if (state.phase === 'roundOver') { state = applyAction(state, { type: 'nextRound' }).state; continue }
        const seat = toAct(state)!
        const { action } = chooseAction(playerView(state, seat), state.aiRng)
        expect(legalActions(state, seat).map(cardsOf)).toContainEqual(cardsOf(action))
        state = applyAction(state, action).state
      }
    }
  })
})

describe('President AI heuristics', () => {
  it('leads its lowest rank as a whole group and keeps aces and 2s back', () => {
    expect(cardsOf(chooseAction(view(['5C', '5D', '9H', 'KS', '2C']), 0).action)).toEqual(['5C', '5D'])
    expect(cardsOf(chooseAction(view(['2C', 'AH', 'JS']), 0).action)).toEqual(['JS'])
  })

  it('goes out when the whole hand is one combination', () => {
    expect(cardsOf(chooseAction(view(['7C', '7S']), 0).action)).toEqual(['7C', '7S'])
    expect(cardsOf(chooseAction(view(['KC', 'KS'], [{ seat: 0, cards: ['9C', '9D'] }]), 0).action)).toEqual(['KC', 'KS'])
  })

  it('with two groups left, takes the pile with an unbeatable group first', () => {
    // All other 2s are gone, so the 2 cannot be beaten; then the 4 goes out.
    const played: Play[] = [{ seat: 0, cards: ['2C'] }, { seat: 2, cards: ['2D'] }, { seat: 3, cards: ['2H'] }]
    expect(cardsOf(chooseAction(view(['4C', '2S'], [], { played }), 0).action)).toEqual(['2S'])
  })

  it('follows with the lowest card that beats without breaking a pair', () => {
    const action = chooseAction(view(['6C', '6D', '8H', 'JS', 'KD', '3C', '4C'], [{ seat: 0, cards: ['5S'] }]), 0).action
    expect(cardsOf(action)).toEqual(['8H'])
  })

  it('saves aces and 2s for high piles early in the round, but uses them when an opponent is close to going out', () => {
    const hand: Card[] = ['3C', '4D', '5H', '7S', '9C', '2C']
    const low: Play[] = [{ seat: 0, cards: ['TS'] }]
    expect(chooseAction(view(hand, low), 0).action.type).toBe('pass')
    expect(cardsOf(chooseAction(view(hand, [{ seat: 0, cards: ['KS'] }]), 0).action)).toEqual(['2C'])
    expect(cardsOf(chooseAction(view(hand, low, { handSizes: [1, 6, 10, 10] }), 0).action)).toEqual(['2C'])
  })

  it('returns its lowest unpaired cards in the exchange', () => {
    const hand: Card[] = ['3C', '3D', '4H', '6S', 'KD', '2C', '2H', 'AS', 'QC', 'JC', '9D', '8D', '7C', 'TS', '5S']
    const legal: Action[] = [{ type: 'give', seat: 1, cards: ['4H', '5S'] }, { type: 'give', seat: 1, cards: ['3C', '3D'] }]
    const exchange = view(hand, [], { phase: 'exchange', legal })
    expect(cardsOf(chooseAction(exchange, 0).action)).toEqual(['4H', '5S'])
  })
})
