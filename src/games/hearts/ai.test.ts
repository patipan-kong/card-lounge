import { describe, expect, it } from 'vitest'
import type { Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import { chooseAction, suggestPass } from './ai'
import { applyAction, legalActions, legalCards, newMatch, playerView, toAct } from './rules'
import type { Action, PlayerView, Trick, TrickPlay } from './types'

/** A playing view for seat 1 with a hand-made situation. */
function view(hand: Card[], partial: Partial<PlayerView> & { plays?: TrickPlay[] } = {}): PlayerView {
  const { plays = [], ...rest } = partial
  const tricks = rest.tricks ?? [{ leader: 0, winner: 0, plays: [{ seat: 0, card: '2C' }, { seat: 1, card: '3C' }, { seat: 2, card: '4C' }, { seat: 3, card: '5C' }] } as Trick]
  const broken = rest.heartsBroken ?? false
  const legal: Action[] = legalCards(hand, plays, tricks.length === 0, broken).map(card => ({ type: 'play', seat: 1, card }))
  return {
    game: 'hearts', seat: 1, hand, handSizes: [10, hand.length, 10, 10], phase: 'playing', handNumber: 1, totalHands: 4, target: null, direction: 'left',
    myChoice: null, chosen: [false, false, false, false], passes: [], tricks, trick: plays.length ? { leader: plays[0].seat, plays } : null,
    heartsBroken: broken, taken: [0, 0, 0, 0], turn: 1, scores: [0, 0, 0, 0], history: [], legal, ...rest,
  }
}
const chosen = (v: PlayerView) => {
  const action = chooseAction(v, 0).action
  return action.type === 'play' ? action.card : action.type
}

describe('Hearts information boundary', () => {
  it('a player view never contains another hand, whatever happens in the match', () => {
    for (let seed = 1; seed <= 6; seed++) {
      let state = newMatch({ format: 'quick', seed }).state
      while (state.phase !== 'matchOver') {
        for (const seat of [0, 1, 2, 3] as Seat[]) {
          const v = playerView(state, seat)
          const visible = new Set([...v.hand, ...v.passes.flatMap(move => move.cards ?? [])])
          const text = JSON.stringify(v)
          for (const other of [0, 1, 2, 3] as Seat[]) {
            if (other === seat) continue
            for (const card of state.round.hands[other]) if (!visible.has(card)) expect(text).not.toContain(`"${card}"`)
          }
        }
        const seat = toAct(state) ?? 0
        state = applyAction(state, seat === 0 && state.phase !== 'handOver' ? legalActions(state, 0)[0] : chooseAction(playerView(state, seat), state.aiRng).action).state
      }
    }
  })

  it('the AI always chooses one of its legal actions, in every phase', () => {
    const phases = new Set<string>()
    for (let seed = 20; seed < 28; seed++) {
      let state = newMatch({ format: 'standard', seed }).state
      while (state.phase !== 'matchOver') {
        const seat = toAct(state) ?? 0
        const v = playerView(state, seat)
        phases.add(state.phase)
        const { action } = chooseAction(v, state.aiRng)
        expect(v.legal).toContainEqual(action)
        state = applyAction(state, action).state
      }
    }
    expect(phases).toEqual(new Set(['passing', 'playing', 'handOver']))
  })
})

describe('Hearts AI heuristics', () => {
  const passing = (hand: Card[]): PlayerView => ({ ...view(hand), phase: 'passing', legal: [{ type: 'passCards', seat: 1, cards: hand.slice(0, 3) }] })

  it('passes an unguarded QS and the top spades and hearts', () => {
    const pass = suggestPass(passing(['QS', 'AS', 'AH', '2C', '3C', '4C', '5C', '6D', '7D', '8D', '9D', '2H', '3H']))
    expect([...pass].sort()).toEqual(['AH', 'AS', 'QS'])
  })

  it('keeps a QS guarded by four low spades and passes high cards instead', () => {
    const pass = suggestPass(passing(['QS', '2S', '3S', '4S', '5S', 'AD', 'KD', 'AC', '2C', '3C', '4H', '5H', '6H']))
    expect(pass).not.toContain('QS')
    expect([...pass].sort()).toEqual(['AC', 'AD', 'KD'])
  })

  it('Suggest Cards is the AI\'s own choice of three distinct cards from the hand', () => {
    const state = newMatch({ format: 'quick', seed: 2 }).state
    const v = playerView(state, 0)
    const pass = suggestPass(v)
    expect(new Set(pass).size).toBe(3)
    expect(pass.every(card => v.hand.includes(card))).toBe(true)
    expect(chooseAction(v, 0).action).toMatchObject({ type: 'passCards', cards: expect.arrayContaining(pass) })
  })

  it('ducks under the winning card with its highest losing card', () => {
    expect(chosen(view(['3D', '8D', 'QD', 'KS'], { plays: [{ seat: 0, card: 'TD' }] }))).toBe('8D')
  })

  it('drops QS under the ace or king of spades', () => {
    expect(chosen(view(['QS', '4S', '9D'], { plays: [{ seat: 0, card: 'AS' }] }))).toBe('QS')
  })

  it('void in the led suit, discards QS first, then the high spades while QS is out, then the highest heart', () => {
    expect(chosen(view(['QS', 'AH', '4C'], { plays: [{ seat: 0, card: '3D' }], heartsBroken: true }))).toBe('QS')
    expect(chosen(view(['AS', 'AH', '4C'], { plays: [{ seat: 0, card: '3D' }] }))).toBe('AS')
    expect(chosen(view(['9H', 'AH', '4C'], { plays: [{ seat: 0, card: '3D' }] }))).toBe('AH')
  })

  it('sheds its highest club on the first trick, where no points can fall', () => {
    expect(chosen(view(['3C', 'KC', 'AD'], { tricks: [], plays: [{ seat: 0, card: '2C' }] }))).toBe('KC')
  })

  it('does not lead hearts before they are broken, nor a spade above the queen while QS is out', () => {
    const lead = chosen(view(['AS', '3D', '4H', '9H']))
    expect(lead).toBe('3D')
  })

  it('stops a moon: takes a trick with points from the seat holding all the points so far', () => {
    const plays: TrickPlay[] = [{ seat: 2, card: '5D' }, { seat: 3, card: '7H' }]
    // Seat 2 has taken 16 points and nobody else has any; seat 2 is winning this trick, which has a heart.
    const defend = view(['6D', '9D', 'KD'], { plays, taken: [0, 0, 16, 0] })
    expect(chosen(defend)).toBe('6D')
    // Without the threat it ducks: 3D stays under 5D.
    expect(chosen(view(['3D', '9D', 'KD'], { plays, taken: [5, 0, 11, 0] }))).toBe('3D')
  })

  it('does not feed hearts to a seat that is shooting the moon', () => {
    const plays: TrickPlay[] = [{ seat: 2, card: 'KD' }]
    expect(chosen(view(['AH', '2C', '9S'], { plays, taken: [0, 0, 18, 0], heartsBroken: true }))).not.toBe('AH')
  })
})
