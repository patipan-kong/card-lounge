import { describe, expect, it } from 'vitest'
import { rankOf } from '../../core/cards'
import { shuffle } from '../../core/rng'
import { PLAYER_COUNTS } from '../../match/dynamic-config'
import { newOldMaidMatch, oldMaidDriver, stepAI } from '../../match/old-maid'
import {
  applyAction, findPair, isPair, matchResult, newMatch, oldMaidDeck, playerView,
} from './rules'
import { checkStep, simulate } from './sim'
import type { Action, MatchState } from './types'

const initial = (seed: number) => newMatch({ seed, playerCount: 4, format: 'standard' })

function findState(predicate: (state: MatchState) => boolean): MatchState {
  for (let seed = 0; seed < 100; seed++) {
    let state = initial(seed)
    while (state.phase === 'playing') {
      if (predicate(state)) return state
      state = stepAI(state).state
    }
  }
  throw new Error('No seeded test fixture meets the predicate')
}

describe('Old Maid', () => {
  it('uses exactly 51 cards, excluding Q♣', () => {
    const deck = oldMaidDeck()
    expect(new Set(deck).size).toBe(51)
    expect(deck).not.toContain('QC')
    expect(deck.filter(card => rankOf(card) === 'Q')).toEqual(['QD', 'QH', 'QS'])
  })

  it.each(PLAYER_COUNTS)('deals clockwise, including uneven hands, for %i players', playerCount => {
    const config = { seed: 5511, format: 'standard', playerCount } as const
    const state = newMatch(config)
    expect(newMatch(config)).toEqual(state)
    const round = state.round
    expect(round.hands.map(hand => hand.length).reduce((a, b) => a + b)).toBe(51)
    expect(round.hands.flat().sort()).toEqual(oldMaidDeck().sort())
    for (let i = 0; i < playerCount; i++) {
      expect(round.hands[(round.start + i) % playerCount]).toHaveLength(Math.floor(51 / playerCount) + Number(i < 51 % playerCount))
    }
  })

  it('matches by rank across suits, including Queens, but never matches a card with itself', () => {
    expect(isPair('2S', '2H')).toBe(true)
    expect(isPair('2S', '3S')).toBe(false)
    expect(isPair('QS', 'QS')).toBe(false)
    expect(isPair('QD', 'QH')).toBe(true)
  })

  it('accepts a player-chosen initial pair, rejects a mismatch and requires remaining pairs', () => {
    const state = findState(s => s.round.phase === 'initial' && s.round.turn === 0 &&
      new Set(s.round.hands[0].filter(card => s.round.hands[0].some(other => isPair(card, other))).map(rankOf)).size >= 2)
    const hand = state.round.hands[0]
    const first = findPair(hand)!
    const second = findPair(hand.filter(card => rankOf(card) !== rankOf(first[0])))!
    expect(applyAction(state, { type: 'discard', seat: 0, cards: [first[0], second[0]] }).state).toBe(state)
    expect(applyAction(state, { type: 'discard', seat: 0, cards: [first[0], first[0]] }).state).toBe(state)
    const next = applyAction(state, { type: 'discard', seat: 0, cards: second }).state
    expect(next.round.pairs.at(-1)).toEqual(second)
    expect(next.round.turn).toBe(0)
    expect(next.round.phase).toBe('initial')
    expect(next.round.hands[0]).toEqual(hand.filter(card => !second.includes(card)))
    expect(applyAction(next, { type: 'discard', seat: 0, cards: second }).state).toBe(next)
  })

  it('swaps the actual hand order only on the human turn', () => {
    const state = findState(s => s.round.turn === 0)
    const [a, b, ...rest] = state.round.hands[0]
    const swap = { type: 'swap', cards: [a, b], seat: 0 } satisfies Action
    const next = applyAction(state, swap).state
    expect(next.round.hands[0]).toEqual([b, a, ...rest])
    expect(state.round.hands[0]).toEqual([a, b, ...rest])
    const ai = findState(s => s.round.turn !== 0)
    expect(applyAction(ai, swap).state).toBe(ai)
  })

  it('draws exactly one hidden position, and rejects wrong indices or drawing from yourself', () => {
    const state = findState(s => s.round.phase === 'draw')
    const { turn, target, hands } = state.round
    const action = { type: 'draw', seat: turn, target: target!, index: 0 } as const
    expect(applyAction(state, { ...action, target: turn }).state).toBe(state)
    expect(applyAction(state, { ...action, index: -1 }).state).toBe(state)
    expect(applyAction(state, { ...action, index: hands[target!].length }).state).toBe(state)
    const next = applyAction(state, action).state
    expect([...next.round.hands[target!]].sort()).toEqual(hands[target!].slice(1).sort())
    expect([...next.round.hands[turn]].sort()).toEqual([...hands[turn], hands[target!][0]].sort())
    expect(next.round.hands.flat().concat(next.round.pairs.flat()).sort()).toEqual(oldMaidDeck().sort())
    if (next.round.phase === 'pair') expect(applyAction(next, action).state).toBe(next)
  })

  it('OM-1 reshuffles both AI hands after a hidden transfer using seeded order', () => {
    const state = { ...findState(s => s.round.phase === 'draw' && s.round.turn !== 0 &&
      s.round.target !== 0 && s.round.hands[s.round.target!].length >= 3), handRng: 123 }
    const { hands, turn, target } = state.round
    const draw = { type: 'draw', seat: turn, target: target!, index: 0 } as const
    const received = [...hands[turn], hands[target!][0]]
    const remaining = hands[target!].slice(1)
    const [receiverHand, rng] = shuffle(received, state.handRng)
    const [sourceHand, nextRng] = shuffle(remaining, rng)
    const next = applyAction(state, draw).state
    expect(next.round.hands[turn]).toEqual(receiverHand)
    expect(next.round.hands[target!]).toEqual(sourceHand)
    expect([receiverHand, sourceHand]).not.toEqual([received, remaining])
    expect(next.handRng).toBe(nextRng)
    expect(next.rng).toBe(state.rng)
    expect(next.aiRng).toBe(state.aiRng)
    expect(applyAction(structuredClone(state), draw).state).toEqual(next)
    hands.forEach((hand, seat) => {
      if (seat !== turn && seat !== target) expect(next.round.hands[seat]).toBe(hand)
    })
    checkStep(state, draw, next)
  })

  it.each(['initial', 'pair'] as const)('OM-1 reshuffles remaining AI cards after a %s discard', phase => {
    const state = { ...findState(s => s.round.phase === phase && s.round.turn !== 0 &&
      s.round.hands[s.round.turn].length >= 4), handRng: 123 }
    const { hands, turn } = state.round
    const cards = findPair(hands[turn])!
    const remaining = hands[turn].filter(card => !cards.includes(card))
    const [expected, rng] = shuffle(remaining, state.handRng)
    const discard = { type: 'discard', seat: turn, cards } as const
    const next = applyAction(state, discard).state
    expect(next.round.hands[turn]).toEqual(expected)
    expect(next.handRng).toBe(rng)
    expect(next.round.hands[0]).toBe(hands[0])
    checkStep(state, discard, next)
  })

  it('OM-1 preserves human positions on either side of a draw', () => {
    for (const humanDraws of [true, false]) {
      const state = findState(s => s.round.phase === 'draw' && (humanDraws ? s.round.turn === 0 : s.round.target === 0))
      const { hands, turn, target } = state.round
      const draw = { type: 'draw', seat: turn, target: target!, index: 1 } as const
      const safeDraw = { ...draw, index: Math.min(draw.index, hands[target!].length - 1) }
      const next = applyAction(state, safeDraw).state
      expect(next.round.hands[0]).toEqual(humanDraws ? [...hands[0], hands[target!][safeDraw.index]]
        : hands[0].filter((_, i) => i !== safeDraw.index))
      checkStep(state, safeDraw, next)
    }
  })

  it('skips the emptied draw source and retains the card when there is no pair', () => {
    const state = findState(s => s.round.phase === 'draw' && s.round.hands[s.round.target!].length === 1 &&
      !s.round.hands[s.round.turn].some(card => isPair(card, s.round.hands[s.round.target!][0])))
    const { turn, target } = state.round
    const next = applyAction(state, { type: 'draw', seat: turn, target: target!, index: 0 }).state
    expect(next.round.hands[target!]).toEqual([])
    expect(next.round.phase).toBe('draw')
    expect(next.round.turn).not.toBe(target)
    expect(next.round.target).not.toBe(target)
  })

  it('detects a bypassed required pair, then makes both emptied players safe and scores the sole Queen', () => {
    const state = findState(s => s.round.phase === 'draw' && s.round.pairs.length === 24 &&
      s.round.hands[s.round.turn].length === 1 && s.round.hands[s.round.target!].length === 1 &&
      isPair(s.round.hands[s.round.turn][0], s.round.hands[s.round.target!][0]))
    const draw = { type: 'draw', seat: state.round.turn, target: state.round.target!, index: 0 } as const
    const pending = applyAction(state, draw).state
    expect(pending.round.phase).toBe('pair')
    expect(() => checkStep(state, draw, { ...pending, round: { ...pending.round, phase: 'draw' } })).toThrow('Required pair bypassed')
    expect(applyAction(pending, draw).state).toBe(pending)
    const done = stepAI(pending).state
    expect(done.round.hands[draw.seat]).toEqual([])
    expect(done.round.hands[draw.target]).toEqual([])
    expect(done.phase).toBe('roundOver')
    expect(rankOf(done.history[0].queen)).toBe('Q')
    expect(done.scores).toEqual(done.scores.map((_, seat) => Number(seat === done.history[0].loser)))
    expect(applyAction(done, draw).state).toBe(done)
    const next = applyAction(done, { type: 'nextRound' }).state
    expect(next.round.start).toBe(done.history[0].loser)
    expect(next.round.number).toBe(2)
    expect(applyAction(next, { type: 'nextRound' }).state).toBe(next)
  })

  it.each(['standard', 'extended'] as const)('finishes the %s match and shares places without a tie-breaker', format => {
    let state = newMatch({ seed: 85, playerCount: 4, format })
    while (state.phase !== 'matchOver') state = state.phase === 'roundOver'
      ? applyAction(state, { type: 'nextRound' }).state : stepAI(state).state
    expect(state.history).toHaveLength(format === 'standard' ? 5 : 8)
    expect(applyAction(state, { type: 'nextRound' }).state).toBe(state)
    expect(matchResult({ ...state, scores: [1, 1, 3, 2] })).toEqual([1, 1, 4, 3])
  })

  it('AI only receives its own cards and a public target count; identical seeds choose the same position', () => {
    const state = findState(s => s.round.phase === 'draw' && s.round.hands[s.round.target!].length > 1)
    const { turn, target, hands } = state.round
    const hiddenOrder = [...hands]
    hiddenOrder[target!] = [...hands[target!].slice(1), hands[target!][0]]
    const reversed = { ...state, round: { ...state.round, hands: hiddenOrder } }
    const view = playerView(state, turn)
    expect(view).toEqual({ seat: turn, hand: hands[turn], phase: 'draw', draw: { target, count: hands[target!].length } })
    expect(playerView(reversed, turn)).toEqual(view)
    expect(stepAI(reversed).action).toEqual(stepAI(state).action)
    expect(stepAI(reversed).state.round.hands[turn]).not.toEqual(stepAI(state).state.round.hands[turn])
  })

  it('groups an AI seat’s initial discards and stops before the next seat acts', () => {
    const start = findState(s => s.round.turn !== 0 && s.round.phase === 'initial')
    const baseline = newOldMaidMatch({ playerCount: 4, format: 'standard' }, start.seed)
    const { match } = oldMaidDriver.aiStep({ ...baseline, state: start })
    const seat = start.round.turn
    expect(findPair(match.state.round.hands[seat])).toBe(null)
    expect(match.state.round.turn !== seat || match.state.round.phase !== 'initial').toBe(true)
    expect(match.state.round.hands.filter((_, index) => seat !== index)).toEqual(start.round.hands.filter((_, index) => seat !== index))
  })

  it.each(PLAYER_COUNTS)('runs deterministically with no invariant failures for %i players', count => {
    const result = simulate(count, 100, 85)
    expect(result.failures).toEqual([])
    expect(result.stats.losses.reduce((a, b) => a + b)).toBe(100)
    expect(simulate(count, 100, 85)).toEqual(result)
  })
})
