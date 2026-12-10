// Regression tests for the Codex review of Standard Hearts 0.3.0 (P1-01 to P2-01), run against both Hearts games.
import { describe, expect, it } from 'vitest'
import { suitOf, type Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import { heartsAI } from '../../match/hearts'
import { chooseAction, suggestPass } from './ai'
import { chooseDeluxeAction, suggestDeluxePass } from './deluxe-ai'
import { applyAction, newMatch, playerView, toAct } from './rules'
import { RULES } from './scoring'
import type { MatchState, Variant } from './types'
import { isValidHeartsState } from './validate'

const GAMES: Variant[] = ['hearts', 'hearts-deluxe']
const clone = (state: MatchState): MatchState => JSON.parse(JSON.stringify(state))

/** Every state of one AI-played match, in order. */
function playThrough(game: Variant, seed: number): MatchState[] {
  const format = game === 'hearts' ? 'quick' : 'standard'
  const states = [newMatch({ game, format, seed }).state]
  for (let state = states[0]; state.phase !== 'matchOver'; states.push(state)) {
    const seat = toAct(state) ?? 0
    state = applyAction(state, heartsAI(playerView(state, seat), state.aiRng).action).state
  }
  return states
}

/** The first state across seeds that `find` turns into a mutated copy. */
function mutate(game: Variant, find: (state: MatchState) => MatchState | null): { original: MatchState; changed: MatchState } {
  for (let seed = 0; seed < 200; seed++) {
    for (const state of playThrough(game, seed)) {
      const changed = find(clone(state))
      if (changed) return { original: state, changed }
    }
  }
  throw new Error('No state found for the mutation')
}

describe('P1-01 AI passing with a moon hand and few spare cards', () => {
  // The hand from the review: nine hearts-and-spade keepers and only two spare cards (K♣, K♦).
  const HAND: Card[] = ['2H', '3H', '4H', '5H', '6H', '7H', 'QH', 'KH', 'AH', 'QS', 'AS', 'KC', 'KD']

  /** A new match with the fixture hand moved to seat 1 by swapping cards, so the deck stays complete. */
  function withFixture(game: Variant): MatchState {
    const state = clone(newMatch({ game, format: 'standard', seed: 11 }).state)
    const hands = state.round.hands
    for (const card of HAND) {
      if (hands[1].includes(card)) continue
      const owner = hands.findIndex(hand => hand.includes(card))
      const spare = hands[1].find(other => !HAND.includes(other))!
      hands[owner] = hands[owner].map(other => other === card ? spare : other)
      hands[1] = hands[1].map(other => other === spare ? card : other)
    }
    expect([...hands[1]].sort()).toEqual([...HAND].sort())
    return state
  }

  for (const game of GAMES) {
    it(`${game}: Suggest Cards and the AI pass three distinct cards from the hand, and the engine accepts them`, () => {
      let state = withFixture(game)
      expect(state.phase).toBe('passing')
      const suggest = game === 'hearts' ? suggestPass : suggestDeluxePass
      const choose = game === 'hearts' ? chooseAction : chooseDeluxeAction
      // Seat 0 chooses first, then seat 1 holds the fixture hand.
      state = applyAction(state, choose(playerView(state, 0), state.aiRng).action).state
      const view = playerView(state, 1)
      const suggested = suggest(view)
      expect(suggested).toHaveLength(3)
      expect(new Set(suggested).size).toBe(3)
      for (const card of suggested) expect(HAND).toContain(card)
      const { action } = choose(view, state.aiRng)
      expect(view.legal).toContainEqual(action)
      while (state.phase === 'passing') state = applyAction(state, choose(playerView(state, toAct(state)!), state.aiRng).action).state
      expect(state.phase).toBe('playing')
    })
  }
})

describe('P1-02 saved trick plays are replayed in order', () => {
  for (const game of GAMES) {
    it(`${game}: a heart on the first trick while holding a non-penalty card is rejected`, () => {
      const { original, changed } = mutate(game, state => {
        const r = state.round
        const first = r.tricks.length ? r.tricks[0] : null
        if (state.phase !== 'playing' || !first || r.tricks.length !== 1) return null
        // A seat that discarded a plain card on the first trick (void in clubs) and still holds an unpassed heart.
        for (const play of first.plays.slice(1)) {
          if (suitOf(play.card) === 'C' || suitOf(play.card) === 'H' || play.card === 'QS' || play.card === 'JD') continue
          const passed = r.passes.flatMap(move => move.cards)
          const heart = r.hands[play.seat].find(card => suitOf(card) === 'H' && !passed.includes(card))
          if (!heart) continue
          r.hands[play.seat] = r.hands[play.seat].map(card => card === heart ? play.card : card)
          play.card = heart
          r.heartsBroken = true
          return state
        }
        return null
      })
      expect(isValidHeartsState(original, game)).toBe(true)
      expect(isValidHeartsState(changed, game)).toBe(false)
    })

    it(`${game}: leading a heart before hearts are broken, while holding another suit, is rejected`, () => {
      const { original, changed } = mutate(game, state => {
        const r = state.round
        const lead = r.trick?.plays.length === 1 ? r.trick.plays[0] : null
        if (state.phase !== 'playing' || !lead || r.heartsBroken || r.tricks.length === 0) return null
        const passed = r.passes.flatMap(move => move.cards)
        const heart = r.hands[lead.seat].find(card => suitOf(card) === 'H' && !passed.includes(card))
        if (!heart) return null
        r.hands[lead.seat] = r.hands[lead.seat].map(card => card === heart ? lead.card : card)
        lead.card = heart
        r.heartsBroken = true
        r.turn = ((lead.seat + 1) % 4) as Seat
        return state
      })
      expect(isValidHeartsState(original, game)).toBe(true)
      expect(isValidHeartsState(changed, game)).toBe(false)
    })

    it(`${game}: a failure to follow suit hidden by a later play of that suit is rejected`, () => {
      const { original, changed } = mutate(game, state => {
        const r = state.round
        if (state.phase !== 'playing') return null
        const plain = (card: Card) => suitOf(card) !== 'H' && card !== 'QS' && card !== 'JD'
        // Seat s followed suit with c in trick i (not the leader, not the winner), then in a later trick k played d
        // of another suit as a discard that did not win. Swapping c and d keeps every winner, and the current hands
        // still look possible, but in trick i the seat discarded d while holding c.
        for (let i = 1; i < r.tricks.length; i++) {
          const ti = r.tricks[i]
          for (const pi of ti.plays.slice(1)) {
            const led = suitOf(ti.plays[0].card)
            if (pi.seat === ti.winner || suitOf(pi.card) !== led || !plain(pi.card)) continue
            for (let k = i + 1; k < r.tricks.length; k++) {
              const tk = r.tricks[k]
              const pk = tk.plays.find(play => play.seat === pi.seat)!
              const ledK = suitOf(tk.plays[0].card)
              if (pk === tk.plays[0] || pk.seat === tk.winner || !plain(pk.card) || suitOf(pk.card) === led || suitOf(pk.card) === ledK || ledK === led) continue
              const c = pi.card
              pi.card = pk.card
              pk.card = c
              return state
            }
          }
        }
        return null
      })
      expect(isValidHeartsState(original, game)).toBe(true)
      expect(isValidHeartsState(changed, game)).toBe(false)
    })
  }
})

describe('P1-03 impossible completed-hand rows', () => {
  it('Standard: a 26 that is not a moon, or a split with no Q♠ holder, is rejected; real rows pass', () => {
    const ok = RULES.hearts.isHandScore
    expect(ok([26, 0, 0, 0])).toBe(false)
    expect(ok([10, 10, 6, 0])).toBe(false)
    expect(ok([0, 26, 26, 26])).toBe(true)
    expect(ok([13, 13, 0, 0])).toBe(true)
    expect(ok([14, 12, 0, 0])).toBe(true)
    expect(ok([13, 0, 0, 13])).toBe(true)
  })

  it('Deluxe: unconverted all hearts and impossible amounts are rejected; real rows pass', () => {
    const ok = RULES['hearts-deluxe'].isHandScore
    expect(ok([-294, 0, 100, 0])).toBe(false) // Q♠ and all 194 hearts to one seat without the bonus
    expect(ok([-194, -100, 100, 0])).toBe(true) // possible: Q♠ + 94 hearts, 100 hearts, J♦
    expect(ok([-1, 0, 0, 0])).toBe(false)
    expect(ok([-95, -99, 100, 0])).toBe(false)
    expect(ok([194, -100, 100, 0])).toBe(true)
    expect(ok([194, 0, 0, 0])).toBe(true)
    expect(ok([294, 100, 0, 0])).toBe(true)
    expect(ok([394, 0, 0, 0])).toBe(true)
    expect(ok([-120, -174, 100, 0])).toBe(true)
    expect(ok([-102, -3, -189, 100])).toBe(true)
  })

  it('Standard Quick seed 0: a saved [26, 0, 0, 0] history row is rejected', () => {
    const states = playThrough('hearts', 0)
    const state = clone(states.find(s => s.history.length === 1 && s.phase === 'passing')!)
    expect(isValidHeartsState(state, 'hearts')).toBe(true)
    state.history[0] = [26, 0, 0, 0]
    state.scores = [26, 0, 0, 0]
    expect(isValidHeartsState(state, 'hearts')).toBe(false)
  })

  it('Deluxe: a saved unconverted all-hearts row is rejected', () => {
    const states = playThrough('hearts-deluxe', 0)
    const state = clone(states.find(s => s.history.length === 1 && s.phase === 'passing')!)
    expect(isValidHeartsState(state, 'hearts-deluxe')).toBe(true)
    state.history[0] = [-294, 0, 100, 0]
    state.scores = [-294, 0, 100, 0]
    expect(isValidHeartsState(state, 'hearts-deluxe')).toBe(false)
  })
})

describe('P2-01 pass records', () => {
  for (const game of GAMES) {
    const passed = (state: MatchState) => state.phase === 'playing' && state.round.passes.length === 4 ? state : null

    it(`${game}: three copies of one card in a pass are rejected`, () => {
      const { original, changed } = mutate(game, state => {
        if (!passed(state)) return null
        const move = state.round.passes[0]
        move.cards = [move.cards[0], move.cards[0], move.cards[0]]
        return state
      })
      expect(isValidHeartsState(original, game)).toBe(true)
      expect(isValidHeartsState(changed, game)).toBe(false)
    })

    it(`${game}: cards recorded as passed to a seat that never received them are rejected`, () => {
      const { original, changed } = mutate(game, state => {
        if (!passed(state)) return null
        const [a, b] = state.round.passes
        ;[a.cards, b.cards] = [b.cards, a.cards]
        return state
      })
      expect(isValidHeartsState(original, game)).toBe(true)
      expect(isValidHeartsState(changed, game)).toBe(false)
    })
  }
})

/** Seed 0, the first state after all four passes are applied (the review's reproduction point). */
const afterFirstPass = (game: Variant) => clone(playThrough(game, 0).find(state => state.round.passes.length === 4)!)

describe('Final review P2-01 pass ownership', () => {
  for (const game of GAMES) {
    it(`${game}: seed 0, replacing the first passed card with 5♣ kept by seat 1 is rejected`, () => {
      const state = afterFirstPass(game)
      expect(isValidHeartsState(state, game)).toBe(true)
      const move = state.round.passes[0]
      expect(move.from).toBe(0)
      expect(move.cards[0]).toBe('KC')
      // 5♣ was dealt to seat 1, which still holds it after passing.
      expect(state.round.hands[1]).toContain('5C')
      expect(state.round.passes.flatMap(pass => pass.cards)).not.toContain('5C')
      move.cards[0] = '5C'
      expect(isValidHeartsState(state, game)).toBe(false)
    })

    it(`${game}: while passing, a hand that differs from the deal is rejected`, () => {
      const state = clone(playThrough(game, 0)[0])
      expect(state.phase).toBe('passing')
      expect(isValidHeartsState(state, game)).toBe(true)
      const [mine, theirs] = [state.round.hands[0][0], state.round.hands[1][0]]
      state.round.hands[0][0] = theirs
      state.round.hands[1][0] = mine
      expect(isValidHeartsState(state, game)).toBe(false)
    })
  }
})

describe('Final review P2-02 deal RNG', () => {
  for (const game of GAMES) {
    it(`${game}: seed 0, flipping the low bit of the deal RNG after the first pass is rejected`, () => {
      const state = afterFirstPass(game)
      expect(isValidHeartsState(state, game)).toBe(true)
      state.rng = (state.rng ^ 1) >>> 0
      expect(isValidHeartsState(state, game)).toBe(false)
    })

    it(`${game}: every state of whole matches still validates, including later hands`, () => {
      for (let seed = 0; seed < 5; seed++) {
        const states = playThrough(game, seed)
        expect(states[states.length - 1].round.number).toBeGreaterThan(1)
        for (const state of states) expect(isValidHeartsState(clone(state), game)).toBe(true)
      }
    })
  }
})
