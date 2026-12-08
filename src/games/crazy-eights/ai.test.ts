import { describe, expect, it } from 'vitest'
import type { Card } from '../../core/cards'
import { chooseAction } from './ai'
import { allCards, applyAction, legalActions, newMatch, playerView, toAct } from './rules'
import type { MatchState, PlayerView } from './types'

const view = (partial: Partial<PlayerView>): PlayerView => ({
  seat: 1, hand: [], drawn: null, handSizes: [5, 5, 5, 5], top: '9H', chosenSuit: null, discard: ['9H'], stockSize: 20,
  turn: 1, phase: 'playing', scores: [0, 0, 0, 0], roundNumber: 1, totalRounds: 3, legal: [], ...partial,
})
const plays = (cards: Card[]) => cards.map(card => ({ type: 'play' as const, seat: 1 as const, card }))

describe('information boundary', () => {
  it('a player view contains no other hand and no stock card', () => {
    for (let seed = 0; seed < 30; seed++) {
      let state: MatchState = newMatch({ format: 'quick', seed }).state
      for (let step = 0; step < 40 && state.phase === 'playing'; step++) {
        for (const seat of [0, 1, 2, 3] as const) {
          const text = JSON.stringify(playerView(state, seat))
          const hidden = [...state.round.stock, ...state.round.hands.filter((_, other) => other !== seat).flat()]
          for (const card of hidden) expect(text).not.toContain(`"${card}"`)
        }
        const seat = toAct(state)!
        state = applyAction(state, legalActions(state, seat)[0]).state
      }
    }
  })

  it('the drawn card is visible only to the seat that drew it', () => {
    const state = newMatch({ format: 'quick', seed: 4 }).state
    const drawnState: MatchState = { ...state, round: { ...state.round, drawn: state.round.hands[state.round.turn][0] } }
    const others = [0, 1, 2, 3].filter(seat => seat !== state.round.turn) as (0 | 1 | 2 | 3)[]
    for (const seat of others) expect(playerView(drawnState, seat).drawn).toBeNull()
  })

  it('the AI chooses only from its legal actions', () => {
    for (let seed = 0; seed < 50; seed++) {
      let state = newMatch({ format: 'quick', seed }).state
      while (state.phase === 'playing') {
        const seat = toAct(state)!
        const { action } = chooseAction(playerView(state, seat), state.aiRng)
        expect(legalActions(state, seat)).toContainEqual(action)
        state = applyAction(state, action).state
      }
    }
    expect(allCards(newMatch({ format: 'quick', seed: 0 }).state)).toHaveLength(52)
  })
})

describe('heuristics', () => {
  it('goes out when it can', () => {
    const { action } = chooseAction(view({ hand: ['5H'], legal: plays(['5H']) }), 1)
    expect(action).toEqual({ type: 'play', seat: 1, card: '5H' })
  })

  it('keeps 8s while another card fits', () => {
    const legal = [...plays(['5H']), ...(['C', 'D', 'H', 'S'] as const).map(suit => ({ type: 'play' as const, seat: 1 as const, card: '8C' as Card, suit }))]
    const { action } = chooseAction(view({ hand: ['5H', '8C', '2S'], legal }), 1)
    expect(action).toEqual({ type: 'play', seat: 1, card: '5H' })
  })

  it('names the suggested suit with an 8', () => {
    const legal = (['C', 'D', 'H', 'S'] as const).map(suit => ({ type: 'play' as const, seat: 1 as const, card: '8C' as Card, suit }))
    const { action } = chooseAction(view({ hand: ['8C', '2S', '3S', '4D'], legal }), 1)
    expect(action).toEqual({ type: 'play', seat: 1, card: '8C', suit: 'S' })
  })

  it('sheds the higher penalty card', () => {
    const { action } = chooseAction(view({ hand: ['KH', '2H', '5C'], legal: plays(['KH', '2H']) }), 1)
    expect(action).toMatchObject({ card: 'KH' })
  })

  it('plays a legal drawn card', () => {
    const { action } = chooseAction(view({ hand: ['5C', '4H'], drawn: '4H', legal: [...plays(['4H']), { type: 'keep', seat: 1 }] }), 1)
    expect(action).toEqual({ type: 'play', seat: 1, card: '4H' })
  })
})
