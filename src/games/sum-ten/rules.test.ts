import { describe, expect, it } from 'vitest'
import { fullDeck, isCompleteDeck, type Card } from '../../core/cards'
import { chooseAction, chooseRandomAction } from './ai'
import { applyAction, canPair, legalActions, matchResult, newMatch, playerView, topDiscard, winningPairs } from './rules'
import { simulate, TURN_CAP } from './sim'
import { PLAYER_COUNTS, type MatchState } from './types'

const aces: Card[] = ['2C', '2H', '8C', '5D', '5H', 'AH']

function winningDeal(): MatchState {
  const state = newMatch({ format: 'standard', playerCount: 4, seed: 42 })
  const indicator = '2S'
  const stock = fullDeck().filter(card => card !== indicator && !aces.includes(card))
  state.round = {
    ...state.round, start: 0, turn: 0, indicator,
    hands: [aces.slice(), ...Array.from({ length: 3 }, () => stock.splice(0, 5))], stock,
  }
  return state
}

function emptyStock() {
  const state = newMatch({ format: 'standard', playerCount: 3, seed: 6 })
  state.round = applyAction(state, { type: 'discard', seat: state.round.turn, card: state.round.hands[state.round.turn][0] }).state.round
  state.round.discard.unshift(...state.round.stock)
  state.round.stock = []
  return state
}

describe('Sum Ten rules', () => {
  it.each<[Card, Card]>([
    ['AC', '9H'], ['2C', '8S'], ['3C', '7D'], ['4H', '6H'], ['5H', '5S'],
    ['TC', 'TD'], ['JC', 'JS'], ['QD', 'QS'], ['KH', 'KS'],
  ])('ST-02 pairs %s and %s without considering suit', (a, b) => {
    const indicator = a[0] === 'A' ? '2S' : 'AS'
    expect(canPair(a, b, indicator)).toBe(true)
    expect(canPair(b, a, indicator)).toBe(true)
  })

  it('ST-03 wilds pair with any normal card or another wildcard', () => {
    expect(canPair('2C', 'KH', '2S')).toBe(true)
    expect(canPair('2C', '2H', '2S')).toBe(true)
    expect(canPair('2S', 'KH', '2S')).toBe(false)
    expect(canPair('4H', '5D', '2S')).toBe(false)
  })

  it('ST-08 backtracks when pairing two wilds first makes the rest impossible', () => {
    const pairs = winningPairs(aces, '2S')
    expect(pairs).toHaveLength(3)
    expect(pairs?.flat().sort()).toEqual([...aces].sort())
    expect(pairs?.every(([a, b]) => canPair(a, b, '2S'))).toBe(true)
  })

  it('ST-08 rejects unmatched hands, wrong sizes, indicators and reused physical cards', () => {
    expect(winningPairs(['3C', '3D', '5H', '5S', 'KH', 'KS'], '2S')).toBeNull()
    expect(winningPairs(aces.slice(0, 5), '2S')).toBeNull()
    expect(winningPairs(['2S', ...aces.slice(1)], '2S')).toBeNull()
    expect(winningPairs(['2C', '2C', ...aces.slice(2)], '2S')).toBeNull()
  })

  it.each(PLAYER_COUNTS)('ST-01 / ST-04 conserves all cards, deals correctly and is deterministic for %s players', playerCount => {
    const config = { format: 'standard', seed: 1337, playerCount } as const
    const { round } = newMatch(config)
    expect(round.hands.map(hand => hand.length)).toEqual(Array.from({ length: playerCount }, (_, seat) => seat === round.turn ? 6 : 5))
    expect(isCompleteDeck([round.indicator, ...round.hands.flat(), ...round.stock, ...round.discard])).toBe(true)
    expect(newMatch(config).round).toEqual(round)
  })

  it('ST-05 / ST-09 permits an immediate knock, awards once and lets the winner start the next round', () => {
    const initial = winningDeal()
    const knock = { type: 'knock', seat: 0 } as const
    const { state } = applyAction(initial, knock)
    expect(initial.scores).toEqual([0, 0, 0, 0])
    expect(state.phase).toBe('roundOver')
    expect(state.scores).toEqual([1, 0, 0, 0])
    expect(state.history[0].pairs).toHaveLength(3)
    expect(() => applyAction(state, knock)).toThrow('Illegal')
    const next = applyAction(state, { type: 'nextRound' }).state
    expect(next.round).toMatchObject({ number: 2, start: 0, turn: 0, phase: 'discard' })
    expect(next.round.hands[0]).toHaveLength(6)
  })

  it('ST-06 permits any top pickup, even without a pair, and a legal return of that card', () => {
    const state = winningDeal()
    const withWild = state.round.hands[1]
    const wild = withWild.indexOf('2D')
    if (wild >= 0) {
      state.round.stock.push('2D')
      withWild[wild] = state.round.stock.shift()!
    }
    const afterDiscard = applyAction(state, { type: 'discard', seat: 0, card: '8C' }).state
    expect(afterDiscard.round.hands[1].some(card => canPair(card, '8C', '2S'))).toBe(false)
    const pickup = applyAction(afterDiscard, { type: 'take', seat: 1 }).state
    expect(pickup.round.hands[1]).toContain('8C')
    expect(() => applyAction(pickup, { type: 'take', seat: 1 })).toThrow('Illegal')
    const returned = applyAction(pickup, { type: 'discard', seat: 1, card: '8C' }).state
    expect(topDiscard(returned.round)).toBe('8C')
    expect(returned.round.turn).toBe(2)
  })

  it('ST-07 recycles deterministically without using the latest discard, indicator or hands', () => {
    const state = emptyStock()
    const action = { type: 'draw', seat: state.round.turn } as const
    const { state: next, events } = applyAction(state, action)
    expect(events).toEqual([{ type: 'recycle' }])
    expect(next.round.discard).toEqual([topDiscard(state.round)])
    expect([...next.round.stock, next.round.drawn!.card].sort()).toEqual(state.round.discard.slice(0, -1).sort())
    expect(next.round.indicator).toBe(state.round.indicator)
    expect(applyAction(state, action).state).toEqual(next)
  })

  it('ST-07 leaves only discard pickup when there is no stock or recyclable discard', () => {
    const state = emptyStock()
    state.round.discard = state.round.discard.slice(-1)
    expect(legalActions(state, state.round.turn)).toEqual([{ type: 'take', seat: state.round.turn }])
  })

  it('ST-10 uses shared competition placements without a tie-break', () => {
    const state = newMatch({ format: 'standard', playerCount: 6, seed: 7 })
    expect(matchResult({ ...state, phase: 'matchOver', scores: [2, 0, 2, 1, 0, 0] })).toEqual({
      placements: [1, 4, 1, 3, 4, 4], scores: [2, 0, 2, 1, 0, 0],
    })
  })

  it('ST-11 uses only public information and the active seat’s private pickup stays private', () => {
    const source = emptyStock()
    const active = source.round.turn
    const { state } = applyAction(source, { type: 'draw', seat: active })
    const own = playerView(state, active)
    const other = playerView(state, (active + 1) % state.playerCount)
    expect(own.drawn).toEqual(state.round.drawn)
    expect(other.drawn).toBeNull()
    expect(other.legal).toEqual([])
    for (const card of [...state.round.stock, ...state.round.hands[active]]) expect(JSON.stringify(other)).not.toContain(`"${card}"`)
    expect(chooseAction(own, state.aiRng).action).toEqual(expect.objectContaining({ seat: active }))
  })

  it('ST-11 takes a winning pickup even if its five-card score cannot improve', () => {
    const hand: Card[] = ['4C', '6H', 'JS', 'JC', 'AC']
    expect(chooseAction({
      seat: 0, hand, handSizes: [5, 5, 5], indicator: '2S', stockSize: 17, discard: ['9D'],
      turn: 0, drawn: null, legal: [{ type: 'draw', seat: 0 }, { type: 'take', seat: 0 }],
    }, 42).action).toEqual({ type: 'take', seat: 0 })
  })

  it.each(PLAYER_COUNTS)('ST-14 short seeded simulations finish for %s players', playerCount => {
    const config = { format: 'standard', playerCount, baseSeed: 44, rounds: 50 } as const
    const result = simulate(config)
    expect(result.failures).toEqual([])
    expect(result.stats.rounds).toBe(config.rounds)
    expect(simulate({ ...config, players: [chooseRandomAction] }).failures).toEqual([])
    expect(simulate(config)).toEqual(result)
  })

  it('ST-14 diagnoses a repeated pickup/return loop with seed and round', () => {
    const cycle: typeof chooseAction = (view, rng) => ({
      action: view.legal.find(action => action.type === 'take' ||
        (action.type === 'discard' && action.card === view.drawn?.card)) ?? view.legal.find(action => action.type === 'discard')!,
      rng,
    })
    const { stats, failures } = simulate({ format: 'standard', playerCount: 3, rounds: 1, baseSeed: 25, players: [cycle, cycle, cycle] })
    expect(stats.sameCardReturns).toBeGreaterThan(TURN_CAP - 3)
    expect(failures).toEqual([{ kind: 'turnCap', seed: expect.any(Number), round: 1, message: `round reached ${TURN_CAP} turns` }])
  })
})
