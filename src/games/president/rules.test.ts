import { describe, expect, it } from 'vitest'
import { isCompleteDeck, type Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import {
  allCards, applyAction, beats, byRank, cardStrength, comboStrength, follows, highestCards, isLegal, legalActions, matchResult,
  newMatch, playerView, rankValue, sortCards, toAct,
} from './rules'
import type { Action, MatchState, Play } from './types'
import { isValidPresidentState } from './validate'

const play = (seat: Seat, ...cards: Card[]): Action => ({ type: 'play', seat, cards })
const pass = (seat: Seat): Action => ({ type: 'pass', seat })
const apply = (state: MatchState, ...actions: Action[]) => actions.reduce((s, action) => applyAction(s, action).state, state)

/** A round in play with chosen hands. Hands need not form a full deck: the engine never assumes it does. */
function table(hands: Card[][], options: { turn?: Seat; pile?: Play[]; passed?: boolean[]; finished?: Seat[] } = {}): MatchState {
  const base = newMatch({ format: 'quick', seed: 1 }).state
  const pile = options.pile ?? []
  return {
    ...base,
    round: {
      ...base.round, hands, turn: options.turn ?? 0, pile, played: [...pile],
      passed: options.passed ?? [false, false, false, false], finished: options.finished ?? [],
    },
  }
}

/** Plays a match with a simple policy: lead the lowest card, follow with the lowest legal play, give the lowest cards. */
function lowestPolicy(state: MatchState): Action {
  const seat = toAct(state) ?? 0
  const legal = legalActions(state, seat)
  const plays = legal.filter(action => action.type !== 'pass')
  return plays[0] ?? legal[0]
}

function playUntil(state: MatchState, stop: (state: MatchState) => boolean, limit = 5000): MatchState {
  for (let i = 0; i < limit && !stop(state); i++) state = applyAction(state, lowestPolicy(state)).state
  return state
}

describe('President setup', () => {
  it('PR-1 deals 13 cards to each of four players from one deck', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state } = newMatch({ format: 'quick', seed })
      expect(state.round.hands.map(hand => hand.length)).toEqual([13, 13, 13, 13])
      expect(isCompleteDeck(allCards(state))).toBe(true)
    }
  })

  it('PR-2 ranks 3 lowest and 2 highest, then suits C < D < H < S', () => {
    expect(rankValue('3S')).toBeLessThan(rankValue('4C'))
    expect(rankValue('AS')).toBeLessThan(rankValue('2C'))
    expect(beats(['2C'], { seat: 1, cards: ['AS'] })).toBe(true)
    expect(beats(['KS'], { seat: 1, cards: ['KC'] })).toBe(true)
    expect(beats(['TD'], { seat: 1, cards: ['9S'] })).toBe(true)
  })

  it('PR-3 / EC-09 the 3C holder leads round 1', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { state } = newMatch({ format: 'quick', seed })
      expect(state.phase).toBe('playing')
      expect(state.round.hands[state.round.turn]).toContain('3C')
    }
  })
})

describe('President combinations and piles', () => {
  it('PR-4 allows singles, pairs, triples and four of a kind of one rank only', () => {
    const state = table([['3C', '3D', '3H', '3S', '5C', '6D'], ['9C'], ['9D'], ['9H']])
    const sizes = legalActions(state, 0).map(action => 'cards' in action ? action.cards.length : 0)
    expect(new Set(sizes)).toEqual(new Set([1, 2, 3, 4]))
    expect(isLegal(state, play(0, '3C', '3D', '3H', '3S'))).toBe(true)
    expect(isLegal(state, play(0, '5C', '6D'))).toBe(false)
    expect(isLegal(state, play(0, '3C', '5C'))).toBe(false)
    expect(() => applyAction(state, play(0, '5C', '6D'))).toThrow()
  })

  it('PR-5 the leader may lead any combination, need not include 3C, and cannot pass', () => {
    const { state } = newMatch({ format: 'quick', seed: 3 })
    const leader = state.round.turn
    const legal = legalActions(state, leader)
    expect(legal.some(action => action.type === 'pass')).toBe(false)
    expect(legal.some(action => action.type === 'play' && !action.cards.includes('3C'))).toBe(true)
  })

  it('PR-6 a follower beats with the same number of cards and a higher rank, or passes even when able', () => {
    const state = table([['5C'], ['6C', '6D', '7H', '4S'], ['9D'], ['9H']], { turn: 1, pile: [{ seat: 0, cards: ['5C'] }] })
    const legal = legalActions(state, 1)
    expect(isLegal(state, play(1, '6C'))).toBe(true)
    expect(isLegal(state, play(1, '6C', '6D'))).toBe(false)
    expect(isLegal(state, play(1, '4S'))).toBe(false)
    expect(legal.some(action => action.type === 'pass')).toBe(true)
  })

  it('EC-11 the same rank with a lower suit does not beat', () => {
    const state = table([['5C', '9S'], ['5D', '5H', '9C'], ['9D'], ['9H']], { turn: 1, pile: [{ seat: 0, cards: ['5S'] }] })
    expect(isLegal(state, play(1, '5D'))).toBe(false)
    expect(isLegal(state, play(1, '9C'))).toBe(true)
  })

  it('PR-7 / EC-10 a player who passed is skipped until the pile clears', () => {
    let state = table([['4C', 'KC', 'QD'], ['5C', '8C'], ['6C', '9C'], ['7C', 'TC']])
    state = apply(state, play(0, '4C'), pass(1), play(2, '6C'))
    expect(state.round.turn).toBe(3)
    state = apply(state, play(3, '7C'))
    expect(state.round.turn).toBe(0) // seat 1 is locked out
    expect(legalActions(state, 1)).toEqual([])
    state = apply(state, play(0, 'KC'), pass(2), pass(3))
    // Pile cleared: seat 1 may play again, and seat 0 leads.
    expect(state.round.pile).toEqual([])
    expect(state.round.passed).toEqual([false, false, false, false])
    expect(state.round.turn).toBe(0)
  })

  it('PR-8 the pile clears when all others have passed and the last player leads', () => {
    let state = table([['4C', 'KC'], ['5C', '8C'], ['6C', '9C'], ['7C', 'TC']])
    const { events } = applyAction(apply(state, play(0, '4C'), play(1, '8C'), pass(2), pass(3)), pass(0))
    expect(events).toContainEqual({ type: 'clear', leader: 1 })
    state = apply(state, play(0, '4C'), play(1, '8C'), pass(2), pass(3), pass(0))
    expect(state.round.turn).toBe(1)
    expect(legalActions(state, 1).some(action => action.type === 'pass')).toBe(false)
  })

  it('EC-12 when the last player has finished, the next player clockwise with cards leads', () => {
    let state = table([['4C', '5C'], ['AS'], ['6C', '9C'], ['7C', 'TC']], { turn: 1, pile: [{ seat: 0, cards: ['3C'] }] })
    state = apply(state, play(1, 'AS'))
    expect(state.round.finished).toEqual([1])
    state = apply(state, pass(2), pass(3), pass(0))
    expect(state.round.pile).toEqual([])
    expect(state.round.turn).toBe(2)
  })

  it('EC-12 others may still beat a finishing play', () => {
    let state = table([['4C', '5C'], ['KS'], ['AC', '9C'], ['7C', 'TC']], { turn: 1, pile: [{ seat: 0, cards: ['3C'] }] })
    state = apply(state, play(1, 'KS'))
    expect(state.round.turn).toBe(2)
    expect(isLegal(state, play(2, 'AC'))).toBe(true)
    state = apply(state, play(2, 'AC'), pass(3), pass(0))
    expect(state.round.turn).toBe(2)
  })

  it('PR-9 / EC-14 with no legal play, passing is the only action', () => {
    const state = table([['4C', '5D'], ['2S', '3C'], ['9D'], ['9H']], { turn: 0, pile: [{ seat: 1, cards: ['KC'] }] })
    expect(legalActions(state, 0)).toEqual([pass(0)])
  })

  it('EC-13 finishing on a 2 is allowed and has no special effect', () => {
    let state = table([['2C'], ['4C', '5C'], ['6C', '9C'], ['7C', 'TC']], { turn: 0, pile: [{ seat: 3, cards: ['AS'] }] })
    state = apply(state, play(0, '2C'))
    expect(state.round.finished).toEqual([0])
    expect(state.round.turn).toBe(1)
  })
})

describe('President special cuts (PR-18, counterable since V0.2.2)', () => {
  it('PR-18 / EC-29 a triple cuts a single 2 and becomes the pile; higher triples answer it; the last player leads', () => {
    // The brief's example: A plays a single 2, B cuts with 5s, C answers with 9s, D with kings, everyone else passes.
    let state = table(
      [['2S', '4C', '4D'], ['5C', '5D', '5H', '3C'], ['9C', '9D', '9H', '3D'], ['KC', 'KD', 'KH', '3H']],
      { turn: 0 },
    )
    state = apply(state, play(0, '2S'))
    const cut = applyAction(state, play(1, '5C', '5D', '5H'))
    expect(cut.events).toEqual([{ type: 'play', seat: 1, cards: ['5C', '5D', '5H'], cut: true }])
    expect(cut.state.round.pile.at(-1)).toEqual({ seat: 1, cards: ['5C', '5D', '5H'] })
    expect(cut.state.round.turn).toBe(2)
    // The pile is now a triple: only a higher triple follows (PR-6); singles and fours do not.
    expect(legalActions(cut.state, 2)).toEqual([play(2, '9C', '9D', '9H'), pass(2)])
    const counter = applyAction(cut.state, play(2, '9C', '9D', '9H'))
    expect(counter.events).toEqual([{ type: 'play', seat: 2, cards: ['9C', '9D', '9H'] }])
    state = apply(counter.state, play(3, 'KC', 'KD', 'KH'), pass(0), pass(1))
    expect(state.round.turn).toBe(2)
    const { state: cleared, events } = applyAction(state, pass(2))
    expect(events).toEqual([{ type: 'pass', seat: 2 }, { type: 'clear', leader: 3 }])
    expect(cleared.round.pile).toEqual([])
    expect(cleared.round.passed).toEqual([false, false, false, false])
    expect(cleared.round.turn).toBe(3)
  })

  it('PR-18 / EC-29 four of a kind cuts a pair and is answered only by a higher four', () => {
    let state = table(
      [['2C', '2D', '3C'], ['4C', '4D', '4H', '4S', '3D'], ['8C', '8D', '8H', '8S', '3H'], ['JC', 'JD', 'JH', '3S']],
      { turn: 0 },
    )
    state = apply(state, play(0, '2C', '2D'))
    const cut = applyAction(state, play(1, '4C', '4D', '4H', '4S'))
    expect(cut.events).toEqual([{ type: 'play', seat: 1, cards: ['4C', '4D', '4H', '4S'], cut: true }])
    expect(cut.state.round.turn).toBe(2)
    expect(isLegal(cut.state, play(2, '8C', '8D', '8H', '8S'))).toBe(true)
    expect(isLegal(cut.state, play(2, '8C', '8D', '8H'))).toBe(false)
    state = apply(cut.state, play(2, '8C', '8D', '8H', '8S'))
    // Seat 3's three jacks are not a four: it can only pass.
    expect(legalActions(state, 3)).toEqual([pass(3)])
    state = apply(state, pass(3), pass(0), pass(1))
    expect(state.round.pile).toEqual([])
    expect(state.round.turn).toBe(2)
  })

  it('PR-18 / EC-30 an equal or lower combination cannot answer a cut', () => {
    const low = table([['3S'], ['5C', '5D', '5H'], ['4C', '4D', '4H'], ['5S', 'KC']], { turn: 2, pile: [{ seat: 0, cards: ['2S'] }, { seat: 1, cards: ['5C', '5D', '5H'] }] })
    expect(legalActions(low, 2)).toEqual([pass(2)])
    const quads = table([['3S'], ['9C'], ['6C', '6D', '6H', '6S'], ['5S']], { turn: 2, pile: [{ seat: 0, cards: ['2S', '2H'] }, { seat: 1, cards: ['7C', '7D', '7H', '7S'] }] })
    expect(isLegal(quads, play(2, '6C', '6D', '6H', '6S'))).toBe(false)
    expect(legalActions(quads, 2)).toEqual([pass(2)])
  })

  it('PR-18 / EC-25 rank does not matter: a lower or equal-ranked triple cuts a single', () => {
    const state = table([['9S'], ['3C', '3D', '3H', 'KC'], ['6C'], ['7C']], { turn: 1, pile: [{ seat: 0, cards: ['3S'] }] })
    expect(isLegal(state, play(1, '3C', '3D', '3H'))).toBe(true)
  })

  it('PR-18 / EC-28 four of a kind cuts any pair; nothing else is a special cut', () => {
    const pair = table([['9S'], ['4C', '4D', '4H', '4S', 'KC'], ['6C'], ['7C']], { turn: 1, pile: [{ seat: 0, cards: ['2C', '2D'] }] })
    expect(isLegal(pair, play(1, '4C', '4D', '4H', '4S'))).toBe(true)
    expect(isLegal(pair, play(1, '4C', '4D', '4H'))).toBe(false) // a triple does not cut a pair
    const single = table([['9S'], ['4C', '4D', '4H', '4S', 'KC'], ['6C'], ['7C']], { turn: 1, pile: [{ seat: 0, cards: ['2C'] }] })
    expect(isLegal(single, play(1, '4C', '4D', '4H', '4S'))).toBe(false) // four on a single is not a cut
    expect(isLegal(single, play(1, '4C', '4D', '4H'))).toBe(true) // three of the four are
    const triple = table([['9S'], ['4C', '4D', '4H', '4S', 'KC'], ['6C'], ['7C']], { turn: 1, pile: [{ seat: 0, cards: ['5C', '5D', '5H'] }] })
    expect(isLegal(triple, play(1, '4C', '4D', '4H', '4S'))).toBe(false) // triples are only beaten by higher triples
  })

  it('PR-18 normal same-size, strictly higher plays are unchanged and are not cuts', () => {
    const start = table([['9S', '3S'], ['6C', '6D', '6H', 'KC'], ['7C', '7D', '7H'], ['8C']], { turn: 1, pile: [{ seat: 0, cards: ['5C', '5D', '5H'] }] })
    const { state, events } = applyAction(start, play(1, '6C', '6D', '6H'))
    expect(events).toEqual([{ type: 'play', seat: 1, cards: ['6C', '6D', '6H'] }])
    expect(state.round.turn).toBe(2)
    expect(isLegal(state, play(2, '7C', '7D', '7H'))).toBe(true)
  })

  it('PR-18 / EC-26 a player who passed stays out after a cut until the pile clears, then may play again', () => {
    let state = table([['4C', '3C'], ['5C', '8C', '8D', '8H'], ['6C', 'TC', 'TD', 'TH'], ['7C', '9C']])
    state = apply(state, play(0, '4C'), pass(1))
    // Seat 1 holds three 8s but passed. Seat 2 cuts; seat 1 still may not answer it.
    state = apply(state, play(2, 'TC', 'TD', 'TH'))
    expect(state.round.passed).toEqual([false, true, false, false])
    expect(state.round.turn).toBe(3)
    expect(legalActions(state, 1)).toEqual([])
    state = apply(state, pass(3), pass(0))
    // Everyone else has passed: the pile clears, the cutter leads and seat 1 is back in.
    expect(state.round.pile).toEqual([])
    expect(state.round.passed).toEqual([false, false, false, false])
    expect(state.round.turn).toBe(2)
    state = apply(state, play(2, '6C'))
    expect(isLegal(state, play(3, '7C'))).toBe(true)
    state = apply(state, play(3, '7C'), pass(0))
    expect(isLegal(state, play(1, '8C', '8D', '8H'))).toBe(true)
  })

  it('PR-18 / EC-27 a cut may be the final play; the pile stays open, and if nobody answers the next player with cards leads', () => {
    let state = table([['4C', '9S'], ['5C', '5D', '5H'], ['6C', '9C'], ['7C', 'TC']], { turn: 1, pile: [{ seat: 0, cards: ['KS'] }] })
    const { state: after, events } = applyAction(state, play(1, '5C', '5D', '5H'))
    expect(events).toEqual([
      { type: 'play', seat: 1, cards: ['5C', '5D', '5H'], cut: true },
      { type: 'finish', seat: 1, place: 1 },
    ])
    expect(after.round.finished).toEqual([1])
    expect(after.round.turn).toBe(2)
    expect(legalActions(after, 2)).toEqual([pass(2)])
    const { state: cleared, events: clearEvents } = applyAction(apply(after, pass(2), pass(3)), pass(0))
    // EC-12: the last player is out, so the next player clockwise with cards leads.
    expect(clearEvents).toEqual([{ type: 'pass', seat: 0 }, { type: 'clear', leader: 2 }])
    expect(cleared.round.turn).toBe(2)
    // A cut that empties the third hand ends the round.
    state = table([['4C', '9S'], ['5C', '5D', '5H'], [], []], { turn: 1, pile: [{ seat: 0, cards: ['KS'] }], finished: [2, 3] })
    const end = apply(state, play(1, '5C', '5D', '5H'))
    expect(end.phase).toBe('roundOver')
    expect(end.round.end!.order).toEqual([2, 3, 1, 0])
  })

  it('PR-18 follows(): a cut may follow a single or a pair on the pile; a triple may not follow a pair', () => {
    expect(follows(['5C', '5D', '5H'], { seat: 0, cards: ['2S'] })).toBe(true)
    expect(follows(['5C', '5D', '5H', '5S'], { seat: 0, cards: ['2S', '2H'] })).toBe(true)
    expect(follows(['5C', '5D', '5H'], { seat: 0, cards: ['2S', '2H'] })).toBe(false)
  })
})

describe('President suit ranking (PR-2, V0.2.3)', () => {
  const single = (card: Card): Play => ({ seat: 1, cards: [card] })

  it('PR-2 every same-rank single beats the lower suits and only them: C < D < H < S', () => {
    const suits = ['C', 'D', 'H', 'S']
    for (const rank of '3456789TJQKA2') {
      for (const [i, a] of suits.entries()) for (const [j, b] of suits.entries()) {
        expect(beats([`${rank}${a}` as Card], single(`${rank}${b}` as Card))).toBe(i > j)
      }
    }
    expect(beats(['2D'], single('2C'))).toBe(true)
    expect(beats(['2H'], single('2D'))).toBe(true)
    expect(beats(['2S'], single('2H'))).toBe(true)
  })

  it('EC-32 rank takes precedence over suit; 3C is the lowest card and 2S the highest', () => {
    expect(beats(['AS'], single('2C'))).toBe(false)
    expect(beats(['2C'], single('AS'))).toBe(true)
    expect(beats(['4C'], single('3S'))).toBe(true)
    expect(beats(['KS', 'KH'], { seat: 1, cards: ['2C', '2D'] })).toBe(false)
    const deck = sortCards(allCards(newMatch({ format: 'quick', seed: 1 }).state))
    expect(deck[0]).toBe('3C')
    expect(deck[51]).toBe('2S')
    expect(new Set(deck.map(cardStrength)).size).toBe(52)
  })

  it('EC-31 same-rank pairs compare their highest suit', () => {
    expect(beats(['2S', '2C'], { seat: 1, cards: ['2H', '2D'] })).toBe(true)
    expect(beats(['2H', '2D'], { seat: 1, cards: ['2S', '2C'] })).toBe(false)
    expect(beats(['7H', '7C'], { seat: 1, cards: ['7D', '7S'] })).toBe(false)
    expect(beats(['7S', '7C'], { seat: 1, cards: ['7D', '7H'] })).toBe(true)
    expect(comboStrength(['2S', '2C'])).toBe(cardStrength('2S'))
  })

  it('PR-6 legal plays include same-rank higher suits and choose the right pair', () => {
    const state = table([['5C'], ['9C', '9S', 'KC', 'KD', 'KS'], ['9D'], ['9H']], { turn: 1, pile: [{ seat: 0, cards: ['9H'] }] })
    expect(isLegal(state, play(1, '9S'))).toBe(true)
    expect(isLegal(state, play(1, '9C'))).toBe(false)
    const pairPile = table([['5C'], ['QC', 'QS', '4C'], ['9D'], ['9H']], { turn: 1, pile: [{ seat: 0, cards: ['QD', 'QH'] }] })
    expect(isLegal(pairPile, play(1, 'QC', 'QS'))).toBe(true)
    const lowPair = table([['5C'], ['QC', 'QD', '4C'], ['9D'], ['9H']], { turn: 1, pile: [{ seat: 0, cards: ['QH', 'QS'] }] })
    expect(legalActions(lowPair, 1)).toEqual([pass(1)])
  })

  it('PR-9 / EC-14 auto-pass only when no card of the same rank has a higher suit', () => {
    const lower = table([['KC', 'KD', '4C'], ['2S'], ['9D'], ['9H']], { turn: 0, pile: [{ seat: 1, cards: ['KH'] }] })
    expect(legalActions(lower, 0)).toEqual([pass(0)])
    const higher = table([['KS', '4C'], ['2S'], ['9D'], ['9H']], { turn: 0, pile: [{ seat: 1, cards: ['KH'] }] })
    expect(legalActions(higher, 0)).toEqual([play(0, 'KS'), pass(0)])
  })

  it('PR-18 cuts are unchanged by suit, and answers follow the cut size under PR-2', () => {
    // A triple of 3s cuts the top card; a higher triple answers; a lower one cannot.
    let state = table([['4C', '2S'], ['3C', '3D', '3H', '6C'], ['9C', '9D', '9H', '5S'], ['8C', '8D', '8H', '7S']], { turn: 0 })
    state = apply(state, play(0, '2S'))
    expect(isLegal(state, play(1, '3C', '3D', '3H'))).toBe(true)
    state = apply(state, play(1, '3C', '3D', '3H'))
    expect(state.round.pile.at(-1)!.cards).toEqual(['3C', '3D', '3H'])
    expect(isLegal(state, play(2, '9C', '9D', '9H'))).toBe(true)
    state = apply(state, play(2, '9C', '9D', '9H'))
    expect(isLegal(state, play(3, '8C', '8D', '8H'))).toBe(false)
    // A four cuts a same-rank-beaten pair pile; a higher four answers it.
    let pairs = table([['QC', 'QD', '5C'], ['QH', 'QS', '6C'], ['4C', '4D', '4H', '4S', '7C'], ['JC', 'JD', 'JH', 'JS', '8C']], { turn: 0 })
    pairs = apply(pairs, play(0, 'QC', 'QD'), play(1, 'QH', 'QS'))
    expect(isLegal(pairs, play(2, '4C', '4D', '4H', '4S'))).toBe(true)
    pairs = apply(pairs, play(2, '4C', '4D', '4H', '4S'))
    expect(isLegal(pairs, play(3, 'JC', 'JD', 'JH', 'JS'))).toBe(true)
  })

  it('byRank sorts hands by rank, then suit', () => {
    expect(sortCards(['2C', 'KS', '3S', 'KC', '3C', '2S'])).toEqual(['3C', '3S', 'KC', 'KS', '2C', '2S'])
  })
})

describe('President round end and scoring', () => {
  it('PR-10 / PR-11 / PR-12 three players out end the round; points 3, 2, 1, 0', () => {
    let state = table([['3C'], ['4C', 'KH'], ['5C'], ['6C', 'KD']], { turn: 0 })
    state = apply(state, play(0, '3C'))              // seat 0 is 1st
    state = apply(state, play(1, '4C'), play(2, '5C')) // seat 2 is 2nd
    expect(state.round.finished).toEqual([0, 2])
    state = apply(state, play(3, '6C'), pass(1))      // seat 3 leads after the clear
    expect(state.round.turn).toBe(3)
    const { state: done, events } = applyAction(state, play(3, 'KD'))
    expect(done.round.end).toEqual({ order: [0, 2, 3, 1], points: [3, 0, 2, 1] })
    expect(done.scores).toEqual([3, 0, 2, 1])
    expect(done.phase).toBe('roundOver')
    expect(events.map(event => event.type)).toEqual(['play', 'finish', 'roundEnd'])
  })
})

describe('President card exchange', () => {
  const afterRound1 = () => playUntil(newMatch({ format: 'standard', seed: 7 }).state, s => s.phase === 'roundOver')

  it('PR-13 / PR-14 the exchange runs in order; automatic steps give the highest cards', () => {
    const ended = afterRound1()
    const order = ended.round.end!.order
    const { state, events } = applyAction(ended, { type: 'nextRound' })
    expect(state.phase).toBe('exchange')
    const first = order[0], second = order[1], third = order[2], fourth = order[3]
    const step1 = state.round.transfers[0]
    expect(step1).toMatchObject({ step: 1, from: fourth, to: first })
    // The given cards were the 4th's two highest from the fresh deal.
    const dealt = [...state.round.hands[fourth], ...step1.cards]
    expect([...step1.cards].sort()).toEqual([...highestCards(dealt, 2)].sort())
    expect(events.map(event => event.type)).toEqual(['deal', 'exchange'])
    expect(toAct(state)).toBe(first)
    expect(legalActions(state, first).every(action => action.type === 'give' && action.cards.length === 2)).toBe(true)

    // Step 2: the President may return a card just received. Step 3 follows automatically.
    const returned: Card[] = [step1.cards[0], state.round.hands[first].find(card => !step1.cards.includes(card))!]
    const s2 = applyAction(state, { type: 'give', seat: first, cards: returned })
    expect(s2.state.round.transfers.map(move => move.step)).toEqual([1, 2, 3])
    expect(s2.state.round.hands[fourth]).toEqual(expect.arrayContaining(returned))
    const step3 = s2.state.round.transfers[2]
    expect(step3).toMatchObject({ from: third, to: second })
    expect(step3.cards).toEqual(highestCards([...s2.state.round.hands[third], ...step3.cards], 1))
    expect(toAct(s2.state)).toBe(second)

    // Step 4, then the previous 4th place leads (PR-3).
    const give = legalActions(s2.state, second)[0]
    const s4 = applyAction(s2.state, give).state
    expect(s4.phase).toBe('playing')
    expect(s4.round.turn).toBe(fourth)
    expect(s4.round.hands.map(hand => hand.length)).toEqual([13, 13, 13, 13])
    expect(isCompleteDeck(allCards(s4))).toBe(true)
  })

  it('EC-15 / PR-14 (V0.2.3) the highest cards follow rank, then suit', () => {
    expect(highestCards(['KC', '2D', 'KS', '5H', 'KD'], 2)).toEqual(['2D', 'KS'])
    expect(highestCards(['AC', 'AH', 'AD'], 1)).toEqual(['AH'])
    expect(highestCards(['2H', 'AS', '2C', '2S', '3C'], 2)).toEqual(['2S', '2H'])
    expect(highestCards(['AS', '2C', 'KS'], 1)).toEqual(['2C'])
  })

  it('PR-13 / PR-14 (V0.2.3) the automatic exchange steps give the highest card by suit', () => {
    // Find a deal where the Underdog or the Citizen holds two cards of the same rank among its highest.
    for (let seed = 1; seed < 400; seed++) {
      const ended = playUntil(newMatch({ format: 'standard', seed }).state, s => s.phase === 'roundOver')
      const { state } = applyAction(ended, { type: 'nextRound' })
      const step1 = state.round.transfers[0]
      const dealt = [...state.round.hands[step1.from], ...step1.cards]
      const top3 = sortCards(dealt).slice(-3)
      if (top3[1][0] !== top3[2][0] && top3[0][0] !== top3[1][0]) continue
      expect([...step1.cards].sort(byRank)).toEqual(top3.slice(1))
      return
    }
    throw new Error('no deal with a same-rank tie among the Underdog\'s highest cards')
  })

  it('PR-15 / EC-16 exchange cards are visible only to the two seats involved', () => {
    const state = applyAction(afterRound1(), { type: 'nextRound' }).state
    const move = state.round.transfers[0]
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      const seen = playerView(state, seat).transfers[0]
      expect(seen.count).toBe(2)
      expect(seen.cards).toEqual(seat === move.from || seat === move.to ? move.cards : null)
    }
  })
})

describe('President formats, placement and boundaries', () => {
  it('PR-16 matches last 3, 5 and 8 rounds; rounds 2+ include the exchange', () => {
    for (const [format, rounds] of [['quick', 3], ['standard', 5], ['extended', 8]] as const) {
      let state = newMatch({ format, seed: 11 }).state
      let exchanges = 0
      for (let i = 0; i < 20000 && state.phase !== 'matchOver'; i++) {
        if (state.phase === 'exchange' && state.round.transfers.length === 1) exchanges++
        state = applyAction(state, lowestPolicy(state)).state
      }
      expect(state.phase).toBe('matchOver')
      expect(state.history.length).toBe(rounds)
      expect(exchanges).toBe(rounds - 1)
    }
  })

  it('PR-17 highest total wins; ties go to the better final-round finish, never shared', () => {
    let state = table([['3C'], ['4C', 'KH'], ['5C'], ['6C', 'KD']], { turn: 0 })
    state = { ...state, format: 'quick', scores: [3, 3, 4, 4], history: [[3, 0, 2, 1], [0, 3, 2, 1]], round: { ...state.round, number: 3 } }
    state = apply(state, play(0, '3C'), play(1, '4C'), play(2, '5C'), play(3, '6C'), pass(1), play(3, 'KD'))
    // Final round: 0 first (+3), 2 second (+2), 3 third (+1), 1 fourth.
    expect(state.scores).toEqual([6, 3, 6, 5])
    expect(matchResult(state)!.placements).toEqual([1, 4, 2, 3])
  })

  it('the player view holds no other hand and no AI-to-AI exchange cards', () => {
    const { state } = newMatch({ format: 'quick', seed: 5 })
    const view = playerView(state, 2)
    const others = [0, 1, 3].flatMap(seat => state.round.hands[seat])
    expect(JSON.stringify(view)).not.toMatch(new RegExp(others.map(card => `"${card}"`).join('|')))
  })

  it('a seed and the same actions reproduce the match; states survive JSON and are never mutated', () => {
    const run = () => playUntil(newMatch({ format: 'quick', seed: 21 }).state, s => s.phase === 'matchOver')
    expect(run()).toEqual(run())
    const state = playUntil(newMatch({ format: 'standard', seed: 4 }).state, s => s.phase === 'exchange')
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
    const before = JSON.stringify(state)
    applyAction(state, lowestPolicy(state))
    expect(JSON.stringify(state)).toBe(before)
  })

  it('every state reached in play passes save validation', () => {
    let state = newMatch({ format: 'standard', seed: 9 }).state
    for (let i = 0; i < 20000 && state.phase !== 'matchOver'; i++) {
      expect(isValidPresidentState(state)).toBe(true)
      state = applyAction(state, lowestPolicy(state)).state
    }
    expect(isValidPresidentState(state)).toBe(true)
  })
})
