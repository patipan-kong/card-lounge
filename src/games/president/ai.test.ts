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
    // All other 2s are gone, but anyone could still hold three of a kind to cut the lone 2 (PR-18): lead the 4.
    const twos: Play[] = [{ seat: 0, cards: ['2C'] }, { seat: 2, cards: ['2D'] }, { seat: 3, cards: ['2H'] }]
    expect(cardsOf(chooseAction(view(['4C', '2S'], [], { played: twos }), 0).action)).toEqual(['4C'])
    // With two of every rank gone as well, nobody can hold a triple: the 2 wins the pile, then the 4 goes out.
    const pairs: Play[] = [...'3456789TJQKA'].map(rank => ({ seat: 2 as Seat, cards: rank === '4' ? ['4D', '4H'] : [`${rank}C`, `${rank}D`] as Card[] }))
    expect(cardsOf(chooseAction(view(['4C', '2S'], [], { played: [...twos, ...pairs] }), 0).action)).toEqual(['2S'])
  })

  it('PR-18 goes out with a special cut, or cuts and then leads its last group', () => {
    expect(cardsOf(chooseAction(view(['6C', '6D', '6H'], [{ seat: 0, cards: ['2S'] }]), 0).action)).toEqual(['6C', '6D', '6H'])
    expect(cardsOf(chooseAction(view(['6C', '6D', '6H', '9S', '9D'], [{ seat: 0, cards: ['KS'] }]), 0).action)).toEqual(['6C', '6D', '6H'])
    const four: Card[] = ['8C', '8D', '8H', '8S', 'JC']
    expect(cardsOf(chooseAction(view(four, [{ seat: 0, cards: ['AC', 'AD'] }]), 0).action)).toEqual(four.slice(0, 4))
  })

  it('PR-18 with exactly three cards but no triple, still follows a single normally (V0.2.1 AI passed here)', () => {
    expect(cardsOf(chooseAction(view(['5C', '9D', 'KS'], [{ seat: 0, cards: ['4S'] }]), 0).action)).toEqual(['5C'])
    expect(cardsOf(chooseAction(view(['5C', '5D', '9D', 'KS'], [{ seat: 0, cards: ['4S', '4H'] }]), 0).action)).toEqual(['5C', '5D'])
  })

  it('PR-18 keeps a triple when a normal follow will do', () => {
    const hand: Card[] = ['8C', '8D', '8H', '9S', '3C', '4D', 'JH', 'QS', 'KC']
    expect(cardsOf(chooseAction(view(hand, [{ seat: 0, cards: ['5S'] }]), 0).action)).toEqual(['9S'])
  })

  it('PR-18 with no normal follow, cuts with a low triple but keeps a high one unless an opponent is about to go out', () => {
    const hand: Card[] = ['5C', '5D', '5H', '3C', '4D', '6H', '7S', '9C', 'TD']
    expect(cardsOf(chooseAction(view(hand, [{ seat: 0, cards: ['2S'] }]), 0).action)).toEqual(['5C', '5D', '5H'])
    const high: Card[] = ['QC', 'QD', 'QH', '3C', '4D', '6H', '7S', '9C', 'TD']
    expect(chooseAction(view(high, [{ seat: 0, cards: ['KS'] }]), 0).action.type).toBe('pass')
    expect(cardsOf(chooseAction(view(high, [{ seat: 0, cards: ['KS'] }], { handSizes: [2, 9, 10, 10] }), 0).action)).toEqual(['QC', 'QD', 'QH'])
  })

  it('PR-18 (V0.2.2) answers an opponent cut with its lowest higher triple, keeping power triples back', () => {
    const cut: Play[] = [{ seat: 0, cards: ['2S'] }, { seat: 2, cards: ['5C', '5D', '5H'] }]
    const hand: Card[] = ['9C', '9D', '9H', 'JC', 'JD', 'JH', '4C', '6D', '8S']
    expect(cardsOf(chooseAction(view(hand, cut), 0).action)).toEqual(['9C', '9D', '9H'])
    expect(chooseAction(view(['AC', 'AD', 'AH', '4C', '6D', '8S', 'TC'], cut), 0).action.type).toBe('pass')
  })

  it('PR-18 (V0.2.2) with two groups left, leads the one nobody has enough cards to answer', () => {
    expect(cardsOf(chooseAction(view(['3C', 'KC', 'KD']), 0).action)).toEqual(['3C'])
    expect(cardsOf(chooseAction(view(['3C', 'KC', 'KD'], [], { handSizes: [1, 3, 1, 1] }), 0).action)).toEqual(['KC', 'KD'])
  })

  it('PR-18 leads other groups before its triples', () => {
    expect(cardsOf(chooseAction(view(['4C', '4D', '4H', '9S', 'KD']), 0).action)).toEqual(['9S'])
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

  it('V0.2.3 follows a same-rank single with the lowest higher suit when that is its cheapest beat', () => {
    const hand: Card[] = ['8C', '8D', '8S', '4C', '5D', 'QS']
    // 8D and 8C cannot beat 8H; 8S can, but breaking the 8s is avoided early, so the Q is used.
    expect(cardsOf(chooseAction(view(hand, [{ seat: 0, cards: ['8H'] }]), 0).action)).toEqual(['QS'])
    expect(cardsOf(chooseAction(view(['7S', '4C', '5D', 'QS'], [{ seat: 0, cards: ['7H'] }]), 0).action)).toEqual(['7S'])
    expect(cardsOf(chooseAction(view(['7C', '7D', '4C', '5D'], [{ seat: 0, cards: ['7H'] }]), 0).action)).toBe('pass')
  })

  it('V0.2.3 beats a same-rank pair with the pair holding a higher suit', () => {
    const pile: Play[] = [{ seat: 0, cards: ['9D', '9H'] }]
    expect(cardsOf(chooseAction(view(['9C', '9S', '4C', '6D'], pile), 0).action)).toEqual(['9C', '9S'])
    expect(chooseAction(view(['9C', '9D', '4C', '6D'], [{ seat: 0, cards: ['9H', '9S'] }]), 0).action.type).toBe('pass')
  })

  it('V0.2.3 counts a same-rank higher suit as a threat: 2H 2D is not safe while 2S and 2C are unseen', () => {
    // One card of every rank 4 to A is gone, so no four of a kind can cut a pair. With two groups left, the AI leads
    // its pair of 2s first only when no pair of 2s holding a higher suit can be out there.
    const gone: Play[] = ['4S', '5S', '6S', '7S', '8S', '9S', 'TS', 'JS', 'QS', 'KS', 'AS'].map(card => ({ seat: 0 as const, cards: [card as Card] }))
    const hand: Card[] = ['3C', '2H', '2D']
    expect(cardsOf(chooseAction(view(hand, [], { played: gone }), 0).action)).toEqual(['3C'])
    expect(cardsOf(chooseAction(view(hand, [], { played: [...gone, { seat: 2, cards: ['2S'] }] }), 0).action)).toEqual(['2D', '2H'])
  })

  it('returns its lowest unpaired cards in the exchange', () => {
    const hand: Card[] = ['3C', '3D', '4H', '6S', 'KD', '2C', '2H', 'AS', 'QC', 'JC', '9D', '8D', '7C', 'TS', '5S']
    const legal: Action[] = [{ type: 'give', seat: 1, cards: ['4H', '5S'] }, { type: 'give', seat: 1, cards: ['3C', '3D'] }]
    const exchange = view(hand, [], { phase: 'exchange', legal })
    expect(cardsOf(chooseAction(exchange, 0).action)).toEqual(['4H', '5S'])
  })
})
