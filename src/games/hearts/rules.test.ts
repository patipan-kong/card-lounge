import { describe, expect, it } from 'vitest'
import { isCompleteDeck, type Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import {
  allCards, applyAction, isLegal, legalActions, matchEnds, matchResult, newMatch, passDirection, passTarget, playerView,
  scoreHand, sortHand, toAct, trickWinner,
} from './rules'
import type { Action, MatchState, Trick, TrickPlay } from './types'
import { isValidHeartsState } from './validate'

const play = (seat: Seat, card: Card): Action => ({ type: 'play', seat, card })
const apply = (state: MatchState, ...actions: Action[]) => actions.reduce((s, action) => applyAction(s, action).state, state)
const cardsOf = (actions: Action[]) => actions.flatMap(action => action.type === 'play' ? [action.card] : []).sort()

/** A hand in play with chosen hands, after passing. Hands need not form a full deck: the engine never assumes it. */
function table(hands: Card[][], options: { turn?: Seat; trick?: TrickPlay[]; tricks?: Trick[]; broken?: boolean; number?: number } = {}): MatchState {
  const base = newMatch({ format: 'standard', seed: 1 }).state
  const trick = options.trick?.length ? { leader: options.trick[0].seat, plays: options.trick } : null
  return {
    ...base, phase: 'playing',
    round: {
      ...base.round, number: options.number ?? 4, hands, choices: [null, null, null, null], passes: [],
      tricks: options.tricks ?? [], trick, heartsBroken: options.broken ?? false, turn: options.turn ?? 0, end: null,
    },
  }
}
/** A completed trick, so the hand is past its first trick. */
const doneTrick: Trick = { leader: 0, winner: 0, plays: [{ seat: 0, card: '2C' }, { seat: 1, card: '3C' }, { seat: 2, card: '4C' }, { seat: 3, card: '5C' }] }

/** Plays with a simple policy: the first legal action, so it reaches every phase quickly. */
function playUntil(state: MatchState, stop: (state: MatchState) => boolean, limit = 20_000): MatchState {
  for (let i = 0; i < limit && !stop(state); i++) {
    const seat = toAct(state) ?? 0
    state = applyAction(state, legalActions(state, seat)[0]).state
  }
  return state
}

describe('Hearts setup and passing', () => {
  it('HE-1 deals 13 cards to each of four players from one seeded deck', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state } = newMatch({ format: 'quick', seed })
      expect(state.round.hands.map(hand => hand.length)).toEqual([13, 13, 13, 13])
      expect(isCompleteDeck(allCards(state))).toBe(true)
      expect(newMatch({ format: 'quick', seed }).state).toEqual(state)
    }
    expect(newMatch({ format: 'quick', seed: 1 }).state.round.hands).not.toEqual(newMatch({ format: 'quick', seed: 2 }).state.round.hands)
  })

  it('HE-2 the pass direction cycles left, right, across, no pass; left is the next seat clockwise', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(passDirection)).toEqual(['left', 'right', 'across', 'none', 'left', 'right', 'across', 'none'])
    expect(passTarget(0, 'left')).toBe(1)
    expect(passTarget(0, 'right')).toBe(3)
    expect(passTarget(0, 'across')).toBe(2)
    expect(passTarget(3, 'left')).toBe(0)
  })

  it('HE-2 all passes are chosen before any are received, then applied together', () => {
    let state = newMatch({ format: 'quick', seed: 3 }).state
    expect(state.phase).toBe('passing')
    const original = state.round.hands.map(hand => [...hand])
    const chosen = original.map(hand => sortHand(hand).slice(0, 3))
    for (const seat of [0, 1, 2] as Seat[]) {
      state = apply(state, { type: 'passCards', seat, cards: chosen[seat] })
      expect(state.round.hands).toEqual(original) // nothing moves yet
      expect(state.round.turn).toBe(seat + 1)
    }
    const { state: done, events } = applyAction(state, { type: 'passCards', seat: 3, cards: chosen[3] })
    expect(done.phase).toBe('playing')
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      const from = ((seat + 3) % 4) as Seat // hand 1 passes left, so each seat receives from its right
      expect([...done.round.hands[seat]].sort()).toEqual([...original[seat].filter(card => !chosen[seat].includes(card)), ...chosen[from]].sort())
    }
    expect(events.filter(event => event.type === 'passed')).toHaveLength(4)
    expect(isCompleteDeck(allCards(done))).toBe(true)
  })

  it('HE-2 / HE-3 a pass is exactly three cards from the hand', () => {
    const state = newMatch({ format: 'quick', seed: 3 }).state
    const hand = state.round.hands[0]
    expect(legalActions(state, 0)).toHaveLength(286) // 13 choose 3
    expect(legalActions(state, 1)).toEqual([])
    expect(isLegal(state, { type: 'passCards', seat: 0, cards: hand.slice(0, 2) })).toBe(false)
    expect(isLegal(state, { type: 'passCards', seat: 0, cards: [hand[0], hand[0], hand[1]] })).toBe(false)
    expect(isLegal(state, { type: 'passCards', seat: 0, cards: [...hand.slice(0, 2), state.round.hands[1][0]] })).toBe(false)
    expect(isLegal(state, { type: 'passCards', seat: 0, cards: hand.slice(0, 3) })).toBe(true)
  })

  it('HE-3 / EC-24 the view shows nothing preselected, and only this seat\'s own choice while others choose', () => {
    let state = newMatch({ format: 'quick', seed: 3 }).state
    expect(playerView(state, 0).myChoice).toBeNull()
    const cards = sortHand(state.round.hands[0]).slice(0, 3)
    state = apply(state, { type: 'passCards', seat: 0, cards })
    expect(playerView(state, 0).myChoice).toEqual(cards)
    expect(playerView(state, 1).myChoice).toBeNull()
    expect(JSON.stringify(playerView(state, 1))).not.toContain(JSON.stringify(cards))
  })

  it('HE-4 / EC-17 after passing, the 2C holder leads it to the first trick', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = playUntil(newMatch({ format: 'quick', seed }).state, s => s.phase === 'playing')
      expect(state.round.hands[state.round.turn]).toContain('2C')
      expect(legalActions(state, state.round.turn)).toEqual([play(state.round.turn, '2C')])
    }
  })

  it('derived: a no-pass hand starts directly with the 2C lead', () => {
    const state = playUntil(newMatch({ format: 'standard', seed: 5 }).state, s => s.round.number === 4)
    expect(passDirection(4)).toBe('none')
    expect(state.phase).toBe('playing')
    expect(state.round.passes).toEqual([])
    expect(state.round.hands[state.round.turn]).toContain('2C')
  })
})

describe('Hearts play', () => {
  it('HE-5 players must follow the led suit when able', () => {
    const state = table([['3D'], ['5D', '9D', 'KS', '4H'], ['6C'], ['7C']], { turn: 1, tricks: [doneTrick], trick: [{ seat: 0, card: '3D' }] })
    expect(cardsOf(legalActions(state, 1))).toEqual(['5D', '9D'])
    expect(isLegal(state, play(1, 'KS'))).toBe(false)
  })

  it('HE-5 a player void in the led suit may play any card', () => {
    const state = table([['3D'], ['KS', '4H', '6C'], ['6D'], ['7D']], { turn: 1, tricks: [doneTrick], trick: [{ seat: 0, card: '3D' }] })
    expect(cardsOf(legalActions(state, 1))).toEqual(['4H', '6C', 'KS'])
  })

  it('HE-6 / EC-18 no hearts or QS on the first trick while a safe card remains', () => {
    const state = table([['2C'], ['QS', '4H', '9D'], ['6C'], ['7C']], { turn: 1, trick: [{ seat: 0, card: '2C' }] })
    expect(cardsOf(legalActions(state, 1))).toEqual(['9D'])
  })

  it('HE-6 / EC-18 a first-trick follower with only hearts and QS may play any of them', () => {
    const state = table([['2C'], ['QS', '4H', 'AH'], ['6C'], ['7C']], { turn: 1, trick: [{ seat: 0, card: '2C' }] })
    expect(cardsOf(legalActions(state, 1))).toEqual(['4H', 'AH', 'QS'])
  })

  it('HE-6 following suit still applies on the first trick', () => {
    const state = table([['2C'], ['QS', '4H', 'KC'], ['6C'], ['7C']], { turn: 1, trick: [{ seat: 0, card: '2C' }] })
    expect(cardsOf(legalActions(state, 1))).toEqual(['KC'])
  })

  it('HE-7 / EC-19 hearts cannot be led until broken, unless the leader holds only hearts', () => {
    const unbroken = table([['4H', '9H', '5D'], ['6C'], ['7C'], ['8C']], { tricks: [doneTrick] })
    expect(cardsOf(legalActions(unbroken, 0))).toEqual(['5D'])
    const onlyHearts = table([['4H', '9H'], ['6C'], ['7C'], ['8C']], { tricks: [doneTrick] })
    expect(cardsOf(legalActions(onlyHearts, 0))).toEqual(['4H', '9H'])
    const broken = table([['4H', '9H', '5D'], ['6C'], ['7C'], ['8C']], { tricks: [doneTrick], broken: true })
    expect(cardsOf(legalActions(broken, 0))).toEqual(['4H', '5D', '9H'])
  })

  it('HE-7 QS may be led any time; with only hearts and QS the leader must lead QS before hearts break', () => {
    const state = table([['QS', '4H'], ['6C'], ['7C'], ['8C']], { tricks: [doneTrick] })
    expect(cardsOf(legalActions(state, 0))).toEqual(['QS'])
  })

  it('HE-7 / EC-20 a heart played to a trick breaks hearts; QS does not', () => {
    let state = table([['3D', '5D'], ['QS', '6C'], ['4H', '7C'], ['8D', '8C']], { tricks: [doneTrick] })
    state = apply(state, play(0, '3D'), play(1, 'QS'))
    expect(state.round.heartsBroken).toBe(false)
    const { state: next, events } = applyAction(state, play(2, '4H'))
    expect(next.round.heartsBroken).toBe(true)
    expect(events).toContainEqual({ type: 'heartsBroken', seat: 2 })
  })

  it('HE-8 the highest card of the led suit wins and its player leads next; off-suit cards never win', () => {
    let state = table([['3D', '2S'], ['AS', '6C'], ['9D', '7C'], ['5D', '8C']], { tricks: [doneTrick] })
    const { state: done, events } = applyAction(apply(state, play(0, '3D'), play(1, 'AS'), play(2, '9D')), play(3, '5D'))
    expect(done.round.tricks.at(-1)!.winner).toBe(2)
    expect(done.round.turn).toBe(2)
    expect(events.find(event => event.type === 'trick')).toMatchObject({ type: 'trick', points: 0 })
    expect(trickWinner([{ seat: 1, card: '2H' }, { seat: 2, card: 'AH' }, { seat: 3, card: 'KH' }, { seat: 0, card: 'AS' }])).toBe(2)
    state = done
    expect(toAct(state)).toBe(2)
  })

  it('a seat cannot act out of turn', () => {
    const state = table([['3D'], ['5D'], ['6D'], ['7D']], { tricks: [doneTrick] })
    expect(legalActions(state, 1)).toEqual([])
    expect(() => applyAction(state, play(1, '5D'))).toThrow()
  })
})

describe('Hearts scoring and formats', () => {
  it('HE-9 hearts score 1 and QS 13; 26 points per hand', () => {
    expect(scoreHand([13, 5, 8, 0])).toEqual({ taken: [13, 5, 8, 0], points: [13, 5, 8, 0], moon: null })
  })

  it('HE-10 / EC-21 Shooting the Moon: the shooter scores 0 and every other player 26, always', () => {
    expect(scoreHand([0, 26, 0, 0])).toEqual({ taken: [0, 26, 0, 0], points: [26, 0, 26, 26], moon: 1 })
    // Through the engine: seat 1 has won all 12 earlier tricks, holding QS and 12 hearts, and takes the last heart.
    const hearts = ['2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'QH', 'KH'] as Card[]
    const fillers = ['2D', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', 'AD', '3S', '4S', '5S', '6S', '7S',
      '8S', '9S', 'TS', 'JS', 'KS', 'AS'] as Card[]
    const tricks: Trick[] = hearts.map((heart, i) => ({
      leader: 1, winner: 1,
      plays: [{ seat: 1, card: i === 0 ? 'QS' : heart }, { seat: 2, card: fillers[2 * i] }, { seat: 3, card: fillers[2 * i + 1] },
        { seat: 0, card: i === 0 ? heart : fillers[(24 + i) % 24] }],
    }))
    let state = table([['3C'], ['AH'], ['4C'], ['5C']], { turn: 1, tricks, broken: true })
    state = { ...state, scores: [90, 95, 10, 20], history: [[90, 95, 10, 20]], round: { ...state.round, number: 2 } }
    state = apply(state, play(1, 'AH'), play(2, '4C'), play(3, '5C'))
    const { state: done, events } = applyAction(state, play(0, '3C'))
    expect(done.round.end).toEqual({ taken: [0, 26, 0, 0], points: [26, 0, 26, 26], moon: 1 })
    expect(done.scores).toEqual([116, 95, 36, 46])
    expect(events.some(event => event.type === 'handEnd')).toBe(true)
  })

  it('HE-9 a full hand scores from the tricks taken and the totals add up', () => {
    const state = playUntil(newMatch({ format: 'quick', seed: 8 }).state, s => s.phase === 'handOver')
    const end = state.round.end!
    expect(end.taken.reduce((a, b) => a + b, 0)).toBe(26)
    expect(state.scores).toEqual(end.points)
    expect(state.history).toEqual([end.points])
    expect(state.round.tricks).toHaveLength(13)
    expect(isValidHeartsState(state)).toBe(true)
  })

  it('HE-11 / EC-23 Quick is one passing cycle of 4 hands; Standard is 8 hands', () => {
    const quick = playUntil(newMatch({ format: 'quick', seed: 4 }).state, s => s.phase === 'matchOver')
    expect(quick.history).toHaveLength(4)
    const standard = playUntil(newMatch({ format: 'standard', seed: 4 }).state, s => s.phase === 'matchOver')
    expect(standard.history).toHaveLength(8)
    expect(legalActions(quick, 0)).toEqual([])
  })

  it('HE-11 / EC-22 Classic ends after the hand in which anyone reaches 100, and not before', () => {
    expect(matchEnds('classic', 5, [99, 20, 30, 40])).toBe(false)
    expect(matchEnds('classic', 5, [100, 20, 30, 40])).toBe(true)
    const classic = playUntil(newMatch({ format: 'classic', seed: 4 }).state, s => s.phase === 'matchOver')
    expect(Math.max(...classic.scores)).toBeGreaterThanOrEqual(100)
    const before = classic.history.slice(0, -1).reduce((sum, row) => sum.map((v, i) => v + row[i]), [0, 0, 0, 0])
    expect(Math.max(...before)).toBeLessThan(100)
  })

  it('HE-12 lowest total first; tie: fewer points in the final hand; still tied: shared', () => {
    const state = playUntil(newMatch({ format: 'quick', seed: 4 }).state, s => s.phase === 'matchOver')
    const set = (scores: number[], last: number[]) => ({ ...state, scores, history: [...state.history.slice(0, -1), last] })
    expect(matchResult(set([30, 40, 50, 60], [5, 5, 8, 8]))!.placements).toEqual([1, 2, 3, 4])
    expect(matchResult(set([40, 40, 50, 60], [9, 4, 8, 5]))!.placements).toEqual([2, 1, 3, 4])
    expect(matchResult(set([40, 40, 50, 60], [6, 6, 8, 6]))!.placements).toEqual([1, 1, 3, 4])
    expect(matchResult({ ...state, phase: 'handOver' })).toBeNull()
  })

  it('derived: several players at 100+ in the same Classic hand end the match, ordered by HE-12', () => {
    const state = playUntil(newMatch({ format: 'classic', seed: 4 }).state, s => s.phase === 'matchOver')
    const result = matchResult({ ...state, scores: [104, 110, 60, 70], history: [...state.history.slice(0, -1), [26, 26, 0, 26]] })!
    expect(result.placements).toEqual([3, 4, 1, 2])
  })
})

describe('Hearts state and boundaries', () => {
  it('a seed and the same actions reproduce the match; states survive JSON and are never mutated', () => {
    const a = playUntil(newMatch({ format: 'standard', seed: 6 }).state, s => s.phase === 'matchOver')
    const b = playUntil(newMatch({ format: 'standard', seed: 6 }).state, s => s.phase === 'matchOver')
    expect(b).toEqual(a)
    expect(JSON.parse(JSON.stringify(a))).toEqual(a)
    const start = newMatch({ format: 'quick', seed: 6 }).state
    const copy = structuredClone(start)
    applyAction(start, legalActions(start, 0)[0])
    expect(start).toEqual(copy)
  })

  it('the player view holds no other hand and only passes this seat took part in', () => {
    const state = playUntil(newMatch({ format: 'quick', seed: 9 }).state, s => s.phase === 'playing' && s.round.passes.length === 4)
    const view = playerView(state, 0)
    expect(view.hand).toEqual(state.round.hands[0])
    expect(view.passes.filter(move => move.cards)).toHaveLength(2)
    expect(view.passes.find(move => move.from === 2)!.cards ?? null).toBeNull()
    for (const seat of [1, 2, 3]) {
      const hidden = state.round.hands[seat].filter(card => !view.passes.some(move => move.cards?.includes(card)))
      for (const card of hidden) expect(JSON.stringify(view)).not.toContain(`"${card}"`)
    }
  })

  it('every state reached in play passes save validation', () => {
    for (const format of ['quick', 'standard', 'classic'] as const) {
      let state = newMatch({ format, seed: 12 }).state
      while (state.phase !== 'matchOver') {
        expect(isValidHeartsState(state)).toBe(true)
        state = applyAction(state, legalActions(state, toAct(state) ?? 0)[0]).state
      }
      expect(isValidHeartsState(state)).toBe(true)
    }
  })

  it('save validation rejects lost cards, wrong scores, a wrong trick winner, and an off-suit play while holding the suit', () => {
    const state = playUntil(newMatch({ format: 'quick', seed: 13 }).state, s => s.round.number === 2 && s.phase === 'playing' && s.round.tricks.length === 3)
    expect(isValidHeartsState(state)).toBe(true)
    const lost = structuredClone(state); lost.round.hands[1].pop()
    const score = structuredClone(state); score.scores[0] += 1
    const winner = structuredClone(state); winner.round.tricks[1].winner = ((winner.round.tricks[1].winner + 1) % 4) as Seat
    const history = structuredClone(state); history.history[0] = [1, 1, 1, 1]; history.scores = [1, 1, 1, 1]
    for (const bad of [lost, score, winner, history]) expect(isValidHeartsState(bad)).toBe(false)
    // A seat played off-suit in trick 2 although it still holds that suit.
    const offSuit = structuredClone(state)
    const trick = offSuit.round.tricks[1]
    const led = trick.plays[0].card[1]
    const follower = trick.plays[1]
    const swap = offSuit.round.hands[follower.seat].find(card => card[1] !== led)
    if (follower.card[1] === led && swap) {
      offSuit.round.hands[follower.seat] = offSuit.round.hands[follower.seat].map(card => card === swap ? follower.card : card)
      follower.card = swap
      expect(isValidHeartsState(offSuit)).toBe(false)
    }
    expect(isValidHeartsState({ ...state, game: 'president' })).toBe(false)
  })
})
