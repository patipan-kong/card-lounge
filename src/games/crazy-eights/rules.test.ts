import { describe, expect, it } from 'vitest'
import { isCompleteDeck, rankOf, type Card, type Suit } from '../../core/cards'
import type { Seat } from '../../match/result'
import {
  allCards, applyAction, handPenalty, isPlayable, legalActions, matchResult, newMatch, penaltyOf, playerView,
  suggestSuit, toAct,
} from './rules'
import { ROUNDS, type Action, type MatchState } from './types'

/** A playing state built by hand. Unspecified cards fill the stock so the deck stays complete. */
function makeState(options: {
  hands: Card[][]; discard: Card[]; stock?: Card[]; turn?: Seat; chosenSuit?: Suit | null
  format?: MatchState['format']; number?: number; scores?: number[]; history?: number[][]; drawn?: Card | null
}): MatchState {
  const { state: base } = newMatch({ format: options.format ?? 'quick', seed: 1 })
  const used = new Set([...options.hands.flat(), ...options.discard, ...(options.stock ?? [])])
  const rest = allCards(base).filter(card => !used.has(card))
  return {
    ...base,
    scores: options.scores ?? [0, 0, 0, 0],
    history: options.history ?? [],
    round: {
      ...base.round,
      number: options.number ?? 1,
      startSeat: 0,
      hands: options.hands,
      discard: options.discard,
      stock: options.stock ?? rest,
      turn: options.turn ?? 0,
      chosenSuit: options.chosenSuit ?? null,
      drawn: options.drawn ?? null,
      passes: 0,
    },
  }
}

/** Discards the rest of the deck so the stock is exactly `stock`. */
function withStock(hands: Card[][], top: Card, stock: Card[], turn: Seat = 0): MatchState {
  const state = makeState({ hands, discard: [top], stock })
  const used = new Set([...hands.flat(), top, ...stock])
  const rest = allCards(newMatch({ format: 'quick', seed: 1 }).state).filter(card => !used.has(card))
  return { ...state, round: { ...state.round, discard: [...rest, top], turn } }
}

const act = (state: MatchState, action: Action) => applyAction(state, action)
const play = (seat: Seat, card: Card, suit?: Suit): Action => ({ type: 'play', seat, card, ...(suit ? { suit } : {}) })
const conserved = (state: MatchState) => isCompleteDeck(allCards(state))
const otherHands: Card[][] = [['2H', '3H', '4H'], ['2D', '3D', '4D'], ['2S', '3S', '4S']]

describe('setup', () => {
  it('CE-1 deals five cards to each of four players from a complete deck', () => {
    const { state } = newMatch({ format: 'quick', seed: 42 })
    expect(state.round.hands.map(hand => hand.length)).toEqual([5, 5, 5, 5])
    expect(state.round.stock).toHaveLength(52 - 20 - 1)
    expect(state.round.discard).toHaveLength(1)
    expect(conserved(state)).toBe(true)
  })

  it('CE-2 turns a non-8 starter face up', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { state } = newMatch({ format: 'quick', seed })
      expect(rankOf(state.round.discard[0])).not.toBe('8')
    }
  })

  it('CE-3 / A-31 round 1 starting seat comes from the seed, varies across seeds, and that seat acts first', () => {
    const seats = new Set<number>()
    for (let seed = 0; seed < 100; seed++) {
      const { state } = newMatch({ format: 'quick', seed })
      expect(state.round.turn).toBe(state.round.startSeat)
      expect(newMatch({ format: 'quick', seed }).state.round.startSeat).toBe(state.round.startSeat)
      seats.add(state.round.startSeat)
    }
    expect(seats.size).toBe(4)
  })
})

describe('turn', () => {
  it('CE-4 matches by rank or suit, and any 8 is legal', () => {
    expect(isPlayable('5H', '9H', null)).toBe(true)
    expect(isPlayable('9C', '9H', null)).toBe(true)
    expect(isPlayable('5C', '9H', null)).toBe(false)
    expect(isPlayable('8C', '9H', null)).toBe(true)
  })

  it('CE-4 after an 8 only the chosen suit or another 8 is legal', () => {
    expect(isPlayable('5S', '8H', 'S')).toBe(true)
    expect(isPlayable('5H', '8H', 'S')).toBe(false)
    expect(isPlayable('8D', '8H', 'S')).toBe(true)
  })

  it('CE-4 legal actions list exactly the matching cards', () => {
    const state = makeState({ hands: [['5H', '9C', 'KD'], ...otherHands], discard: ['9H'] })
    expect(legalActions(state, 0)).toEqual([play(0, '5H'), play(0, '9C')])
    expect(legalActions(state, 1)).toEqual([])
  })

  it('CE-5 an 8 offers all four suits, and the chosen suit becomes public', () => {
    const state = makeState({ hands: [['8C', 'KD'], ...otherHands], discard: ['9H'] })
    expect(legalActions(state, 0)).toEqual(['C', 'D', 'H', 'S'].map(suit => play(0, '8C', suit as Suit)))
    const { state: after, events } = act(state, play(0, '8C', 'H'))
    expect(after.round.chosenSuit).toBe('H')
    expect(playerView(after, 2).chosenSuit).toBe('H')
    expect(events[0]).toEqual({ type: 'play', seat: 0, card: '8C', suit: 'H' })
  })

  it('CE-5 a suit must be chosen with an 8 that does not go out', () => {
    const state = makeState({ hands: [['8C', 'KD'], ...otherHands], discard: ['9H'] })
    expect(() => act(state, play(0, '8C'))).toThrow()
  })

  it('CE-6 with no legal play the only action is drawing one card', () => {
    const state = makeState({ hands: [['5C', 'KD'], ...otherHands], discard: ['9H'] })
    expect(legalActions(state, 0)).toEqual([{ type: 'draw', seat: 0 }])
  })

  it('CE-6 an unplayable drawn card ends the turn after one draw', () => {
    const state = withStock([['5C', 'KD'], ...otherHands], '9H', ['6S', '2C'])
    const { state: after, events } = act(state, { type: 'draw', seat: 0 })
    expect(after.round.hands[0]).toEqual(['5C', 'KD', '2C'])
    expect(after.round.turn).toBe(1)
    expect(after.round.stock).toEqual(['6S'])
    expect(events).toEqual([{ type: 'draw', seat: 0, card: '2C', playable: false }])
  })

  it('CE-7 an empty stock is rebuilt from the discard pile when a card must be drawn', () => {
    const state = makeState({ hands: [['5C'], ...otherHands], discard: ['2C', '3C', 'JH'], stock: [] })
    const used = new Set([...state.round.hands.flat(), ...state.round.discard])
    const rest = allCards(newMatch({ format: 'quick', seed: 1 }).state).filter(card => !used.has(card))
    const full = { ...state, round: { ...state.round, discard: [...rest, '2C', '3C', 'JH'] as Card[] } }
    const { state: after, events } = act(full, { type: 'draw', seat: 0 })
    expect(events[0]).toEqual({ type: 'reshuffle', cards: rest.length + 2 })
    expect(after.round.discard).toEqual(['JH'])
    expect(after.round.reshuffles).toBe(1)
    expect(conserved(after)).toBe(true)
  })

  it('CE-8 a player who can neither play nor draw passes', () => {
    // Pass tests use partial decks: only the piles and the hand to act matter.
    const state = makeState({ hands: [['5C', '6C'], ['2H'], ['2S'], ['4H']], discard: ['JD'], stock: [] })
    expect(legalActions(state, 0)).toEqual([{ type: 'pass', seat: 0 }])
    const { state: after, events } = act(state, { type: 'pass', seat: 0 })
    expect(events).toEqual([{ type: 'pass', seat: 0 }])
    expect(after.round.passes).toBe(1)
    expect(after.round.turn).toBe(1)
  })
})

describe('end of round and scoring', () => {
  it('CE-9 the round ends immediately when a player empties their hand', () => {
    const state = makeState({ hands: [['5H'], ['2D', '3D'], ['KS'], ['8S', 'AH', 'TC']], discard: ['9H'] })
    const { state: after, events } = act(state, play(0, '5H'))
    expect(after.phase).toBe('roundOver')
    expect(after.round.end).toEqual({ reason: 'out', winner: 0, penalties: [0, 5, 10, 61] })
    expect(events.map(event => event.type)).toEqual(['play', 'roundEnd'])
    expect(toAct(after)).toBeNull()
  })

  it('CE-10 four consecutive passes end the round as blocked', () => {
    let state = makeState({ hands: [['5C'], ['6C'], ['7C'], ['9C']], discard: ['8H'], chosenSuit: 'S', stock: [] })
    for (const seat of [0, 1, 2] as Seat[]) {
      expect(legalActions(state, seat)).toEqual([{ type: 'pass', seat }])
      state = act(state, { type: 'pass', seat }).state
      expect(state.phase).toBe('playing')
    }
    const { state: after } = act(state, { type: 'pass', seat: 3 })
    expect(after.phase).toBe('roundOver')
    expect(after.round.end?.reason).toBe('blocked')
    expect(after.round.end?.winner).toBeNull()
  })

  it('CE-10 a play or a draw resets the pass count', () => {
    const state = makeState({ hands: [['5C', '7D'], ['5D', 'KH'], ['2S'], ['3S']], discard: ['JD'] })
    const passed = { ...state, round: { ...state.round, passes: 3 } }
    const { state: after } = act(passed, play(0, '7D'))
    expect(after.round.passes).toBe(0)
  })

  it('CE-10 penalty values', () => {
    expect(penaltyOf('8S')).toBe(50)
    expect(['TS', 'JS', 'QS', 'KS'].map(c => penaltyOf(c as Card))).toEqual([10, 10, 10, 10])
    expect(penaltyOf('AS')).toBe(1)
    expect(['2S', '3S', '9S'].map(c => penaltyOf(c as Card))).toEqual([2, 3, 9])
  })

  it('CE-11 every player scores their remaining hand and the totals accumulate', () => {
    const state = makeState({
      hands: [['5H'], ['2D', '3D'], ['KS'], ['8S']], discard: ['9H'], format: 'standard', number: 2,
      scores: [10, 20, 30, 40], history: [[10, 20, 30, 40]],
    })
    const { state: after } = act(state, play(0, '5H'))
    expect(after.scores).toEqual([10, 25, 40, 90])
    expect(after.history).toEqual([[10, 20, 30, 40], [0, 5, 10, 50]])
  })

  it('CE-12 / CE-14 lowest cumulative penalty places first', () => {
    const state = makeState({
      hands: [['5H'], ['2D'], ['KS'], ['8S']], discard: ['9H'], number: 3, scores: [30, 0, 5, 1], history: [[], []],
    })
    const { state: after } = act(state, play(0, '5H'))
    expect(after.phase).toBe('matchOver')
    expect(matchResult(after)).toEqual({ placements: [3, 1, 2, 4], scores: [30, 2, 15, 51] })
  })

  it('CE-13 formats last 3, 5 and 8 rounds', () => {
    expect(ROUNDS).toEqual({ quick: 3, standard: 5, extended: 8 })
    for (const format of ['quick', 'standard', 'extended'] as const) {
      const state = makeState({ hands: [['5H'], ['2D'], ['KS'], ['8S']], discard: ['9H'], format, number: ROUNDS[format] - 1 })
      expect(act(state, play(0, '5H')).state.phase).toBe('roundOver')
      const last = makeState({ hands: [['5H'], ['2D'], ['KS'], ['8S']], discard: ['9H'], format, number: ROUNDS[format] })
      expect(act(last, play(0, '5H')).state.phase).toBe('matchOver')
    }
  })

  it('CE-14 ties on total are broken by the lower final-round penalty, then shared', () => {
    const state = makeState({
      hands: [['5H'], ['2D'], ['3D'], ['4D']], discard: ['9H'], number: 3, scores: [10, 10, 9, 8], history: [[], []],
    })
    // Final totals: 10, 12, 12, 12. Final round penalties: 0, 2, 3, 4.
    const tie = act(state, play(0, '5H')).state
    expect(tie.scores).toEqual([10, 12, 12, 12])
    expect(matchResult(tie)?.placements).toEqual([1, 2, 3, 4])

    const shared = makeState({
      hands: [['5H'], ['2D'], ['2C'], ['4D']], discard: ['9H'], number: 3, scores: [10, 10, 10, 0], history: [[], []],
    })
    const result = matchResult(act(shared, play(0, '5H')).state)
    expect(result?.scores).toEqual([10, 12, 12, 4])
    expect(result?.placements).toEqual([2, 3, 3, 1])
  })

  it('matchResult is null until the match is over', () => {
    expect(matchResult(newMatch({ format: 'quick', seed: 3 }).state)).toBeNull()
  })
})

describe('edge cases', () => {
  it('EC-01 an 8 starter is returned and reshuffled until a non-8 is revealed', () => {
    let found = 0
    for (let seed = 0; seed < 2000 && found < 5; seed++) {
      const { state, events } = newMatch({ format: 'quick', seed })
      const deal = events[0]
      if (deal.type !== 'deal' || deal.startersReturned === 0) continue
      found++
      expect(rankOf(deal.starter)).not.toBe('8')
      expect(state.round.stock).toHaveLength(31)
      expect(conserved(state)).toBe(true)
    }
    expect(found).toBe(5)
  })

  it('EC-02 a legal drawn card may be played immediately', () => {
    const state = withStock([['5C', 'KD'], ...otherHands], '9H', ['2C', '4H'])
    const { state: drawn, events } = act(state, { type: 'draw', seat: 0 })
    expect(events).toEqual([{ type: 'draw', seat: 0, card: '4H', playable: true }])
    expect(drawn.round.turn).toBe(0)
    expect(legalActions(drawn, 0)).toEqual([play(0, '4H'), { type: 'keep', seat: 0 }])
    const { state: after } = act(drawn, play(0, '4H'))
    expect(after.round.discard.at(-1)).toBe('4H')
    expect(after.round.turn).toBe(1)
  })

  it('EC-02 / A-32 a legal drawn card may be kept, ending the turn', () => {
    const state = withStock([['5C', 'KD'], ...otherHands], '9H', ['2C', '4H'])
    const drawn = act(state, { type: 'draw', seat: 0 }).state
    const { state: after } = act(drawn, { type: 'keep', seat: 0 })
    expect(after.round.hands[0]).toEqual(['5C', 'KD', '4H'])
    expect(after.round.turn).toBe(1)
    expect(after.round.drawn).toBeNull()
  })

  it('EC-02 only the drawn card may be played after drawing', () => {
    const state = withStock([['5C', 'KD'], ...otherHands], '9H', ['2C', '9S'])
    const drawn = act(state, { type: 'draw', seat: 0 }).state
    // The hand cannot gain other legal plays by drawing, but the rule is enforced regardless.
    expect(() => act(drawn, play(0, '5C'))).toThrow()
  })

  it('EC-02 a drawn 8 that is played chooses a suit', () => {
    const state = withStock([['5C', 'KD'], ...otherHands], '9H', ['2C', '8D'])
    const drawn = act(state, { type: 'draw', seat: 0 }).state
    expect(legalActions(drawn, 0)).toHaveLength(5)
  })

  it('EC-03 drawing is not allowed with a legal play', () => {
    const state = makeState({ hands: [['5H', 'KD'], ...otherHands], discard: ['9H'] })
    expect(() => act(state, { type: 'draw', seat: 0 })).toThrow()
  })

  it('EC-04 the reshuffled stock keeps the top card and the chosen suit', () => {
    const state = makeState({ hands: [['5C', '6C'], ...otherHands], discard: ['8H'], chosenSuit: 'S', stock: [] })
    const used = new Set([...state.round.hands.flat(), '8H'])
    const under = allCards(newMatch({ format: 'quick', seed: 1 }).state).filter(card => !used.has(card))
    const full = { ...state, round: { ...state.round, discard: [...under, '8H'] as Card[] } }
    const { state: after } = act(full, { type: 'draw', seat: 0 })
    expect(after.round.discard).toEqual(['8H'])
    expect(after.round.chosenSuit).toBe('S')
    expect(after.round.stock.length + after.round.hands[0].length).toBe(under.length + 2)
    expect(conserved(after)).toBe(true)
  })

  it('EC-05 a blocked round scores everyone their remaining hand', () => {
    const state = makeState({ hands: [['5C'], ['6C'], ['7C'], ['9C']], discard: ['8H'], chosenSuit: 'S', stock: [] })
    let current = state
    for (const seat of [0, 1, 2, 3] as Seat[]) current = act(current, { type: 'pass', seat }).state
    expect(current.round.end).toEqual({ reason: 'blocked', winner: null, penalties: [5, 6, 7, 9] })
    expect(current.scores).toEqual([5, 6, 7, 9])
  })

  it('EC-06 going out on an 8 needs no suit', () => {
    const state = makeState({ hands: [['8C'], ...otherHands], discard: ['9H'] })
    expect(legalActions(state, 0)).toEqual([play(0, '8C')])
    const { state: after, events } = act(state, play(0, '8C'))
    expect(events[0]).toEqual({ type: 'play', seat: 0, card: '8C', suit: null })
    expect(after.round.end?.winner).toBe(0)
  })

  it('EC-07 the starting seat rotates clockwise each round', () => {
    let { state } = newMatch({ format: 'extended', seed: 9 })
    const starts = [state.round.startSeat]
    while (state.phase !== 'matchOver') {
      if (state.phase === 'roundOver') {
        state = act(state, { type: 'nextRound' }).state
        starts.push(state.round.startSeat)
        expect(state.round.turn).toBe(state.round.startSeat)
        continue
      }
      const seat = toAct(state)!
      state = act(state, legalActions(state, seat)[0]).state
    }
    expect(starts).toHaveLength(8)
    starts.forEach((seat, index) => expect(seat).toBe((starts[0] + index) % 4))
  })

  it('EC-08 / A-33 suit suggestion: most-held non-8 suit, ties to the higher suit, else the 8’s suit', () => {
    expect(suggestSuit(['2H', '3H', '4C'], 'D')).toBe('H')
    expect(suggestSuit(['2H', '3C'], 'D')).toBe('H')
    expect(suggestSuit(['2H', '3S', '4C', '5D'], 'D')).toBe('S')
    expect(suggestSuit(['8S', '8H', '2C'], 'D')).toBe('C')
    expect(suggestSuit(['8S'], 'D')).toBe('D')
    expect(suggestSuit([], 'H')).toBe('H')
  })
})

describe('engine properties', () => {
  function playThrough(seed: number, pick = (legal: Action[], step: number) => legal[step % legal.length]) {
    let { state } = newMatch({ format: 'standard', seed })
    const states = [state]
    const log: unknown[] = []
    for (let step = 0; state.phase !== 'matchOver'; step++) {
      const seat = toAct(state) ?? 0
      const action = pick(legalActions(state, seat), step)
      const before = JSON.stringify(state)
      const result = act(state, action)
      expect(JSON.stringify(state)).toBe(before) // never mutates its input
      log.push(result.events)
      state = result.state
      states.push(state)
    }
    return { state, states, log }
  }

  it('is deterministic for a seed and a sequence of actions', () => {
    const a = playThrough(77)
    const b = playThrough(77)
    expect(b.state).toEqual(a.state)
    expect(b.log).toEqual(a.log)
    expect(playThrough(78).state).not.toEqual(a.state)
  })

  it('keeps the deck complete and survives JSON round trips at every step', () => {
    for (const seed of [1, 2, 3]) {
      for (const state of playThrough(seed).states) {
        expect(conserved(state)).toBe(true)
        expect(JSON.parse(JSON.stringify(state))).toEqual(state)
      }
    }
  })

  it('rejects actions by the wrong seat or out of phase', () => {
    const { state } = newMatch({ format: 'quick', seed: 5 })
    const other = ((state.round.turn + 1) % 4) as Seat
    expect(() => act(state, { type: 'draw', seat: other })).toThrow()
    expect(() => act(state, { type: 'nextRound' })).toThrow()
  })

  it('hand penalty sums card penalties', () => {
    expect(handPenalty(['8S', 'KD', 'AH', '7C'])).toBe(68)
  })
})
