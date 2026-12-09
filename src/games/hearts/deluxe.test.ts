// Hearts Deluxe (docs/rules/hearts-deluxe.md): scoring, bonuses, threshold, placement, legality, validation and AI.
import { describe, expect, it } from 'vitest'
import { fullDeck, type Card } from '../../core/cards'
import type { Seat } from '../../match/result'
import { chooseDeluxeAction, suggestDeluxePass } from './deluxe-ai'
import { applyAction, legalActions, legalCards, matchEnds, matchResult, newMatch, playerView, toAct } from './rules'
import { deluxeValue, RULES } from './scoring'
import type { Action, MatchState, PlayerView, Trick, TrickPlay } from './types'
import { isValidHeartsState } from './validate'

const HEARTS = ['2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'QH', 'KH', 'AH'] as Card[]
const score = RULES['hearts-deluxe'].scoreHand
/** One pseudo-trick per seat holding everything it captured: scoring reads only winners and cards. */
const captured = (cards: Card[][]): Trick[] =>
  cards.map((list, seat) => ({ leader: seat as Seat, winner: seat as Seat, plays: list.map(card => ({ seat: seat as Seat, card })) }))
const play = (seat: Seat, card: Card): Action => ({ type: 'play', seat, card })
const apply = (state: MatchState, ...actions: Action[]) => actions.reduce((s, action) => applyAction(s, action).state, state)

function playUntil(state: MatchState, stop: (state: MatchState) => boolean, limit = 40_000): MatchState {
  for (let i = 0; i < limit && !stop(state); i++) {
    const seat = toAct(state) ?? 0
    state = seat === 0 && state.phase !== 'handOver' ? applyAction(state, legalActions(state, 0)[0]).state
      : applyAction(state, chooseDeluxeAction(playerView(state, seat), state.aiRng).action).state
  }
  return state
}

describe('Hearts Deluxe scoring (HD-3)', () => {
  it('HD-3 every scoring card has its value and every other card is 0', () => {
    const expected: Record<string, number> = {
      '2H': -2, '3H': -3, '4H': -4, '5H': -5, '6H': -6, '7H': -7, '8H': -8, '9H': -9, TH: -10, JH: -20, QH: -30, KH: -40, AH: -50,
      QS: -100, JD: 100,
    }
    for (const card of fullDeck()) expect(deluxeValue(card)).toBe(expected[card] ?? 0)
    expect(HEARTS.reduce((sum, card) => sum + deluxeValue(card), 0)).toBe(-194)
    expect(fullDeck().filter(card => deluxeValue(card) < 0).reduce((sum, card) => sum + deluxeValue(card), 0)).toBe(-294)
    expect(fullDeck().reduce((sum, card) => sum + deluxeValue(card), 0)).toBe(-194)
  })

  it('HD-3 a normal hand: each seat scores the cards it took, positive or negative, -194 in all', () => {
    const end = score(captured([['AH', 'KH', '2C'], ['JD', '3H', '4H'], ['QS', '5H', '6H', '7H', '8H', '9H'], ['TH', 'JH', 'QH', '2H']]))
    expect(end).toEqual({ taken: [-90, 93, -135, -62], points: [-90, 93, -135, -62], moon: null })
    expect(end.points.reduce((a, b) => a + b, 0)).toBe(-194)
  })

  it('HD-3 / EC-34 Q♠ and J♦ together cancel out; A♥ with J♦ is +50', () => {
    expect(score(captured([['QS', 'JD'], ['AH', 'TD'], [], []])).points).toEqual([0, -50, 0, 0])
    expect(score(captured([['AH', 'JD'], [], [], []])).points[0]).toBe(50)
  })

  it('HD-3 partial hearts earn no bonus, even twelve of them', () => {
    const end = score(captured([HEARTS.slice(0, 12), ['AH'], ['QS'], ['JD']]))
    expect(end).toEqual({ taken: [-144, -50, -100, 100], points: [-144, -50, -100, 100], moon: null })
    expect(end.bonus).toBeUndefined()
  })
})

describe('Hearts Deluxe bonuses (HD-4)', () => {
  it('HD-4 All Hearts: all 13 hearts score +194', () => {
    const end = score(captured([HEARTS, ['QS'], ['JD'], []]))
    expect(end).toEqual({ taken: [-194, -100, 100, 0], points: [194, -100, 100, 0], moon: 0, bonus: 'allHearts' })
  })

  it('HD-4 Shoot the Moon: all hearts and Q♠ score +294', () => {
    const end = score(captured([[], [...HEARTS, 'QS'], ['JD'], []]))
    expect(end).toEqual({ taken: [0, -294, 100, 0], points: [0, 294, 100, 0], moon: 1, bonus: 'moon' })
  })

  it('HD-4 Grand Slam: all hearts, Q♠ and J♦ score +394', () => {
    const end = score(captured([[], [], [...HEARTS, 'QS', 'JD'], []]))
    expect(end).toEqual({ taken: [0, 0, -194, 0], points: [0, 0, 394, 0], moon: 2, bonus: 'grandSlam' })
  })

  it('HD-4 / EC-33 all hearts with J♦ but without Q♠: +194 and J♦ +100 = +294, labelled All Hearts', () => {
    const end = score(captured([['QS'], [], [], [...HEARTS, 'JD']]))
    expect(end).toEqual({ taken: [-100, 0, 0, -94], points: [-100, 0, 0, 294], moon: 3, bonus: 'allHearts' })
  })

  it('HD-4 other players keep their own scores: nothing is transferred', () => {
    const end = score(captured([[...HEARTS], ['QS', 'JD'], [], []]))
    expect(end.points).toEqual([194, 0, 0, 0])
    expect(score(captured([[...HEARTS], ['QS'], ['JD'], []])).points).toEqual([194, -100, 100, 0])
  })
})

describe('Hearts Deluxe match end and placement (HD-5, HD-6)', () => {
  it('HD-5 / EC-36 the match ends at or below the threshold: exact and overshoot, Standard -500 and Extended -1000', () => {
    expect(matchEnds('standard', 9, [-499, 50, 0, -400], 'hearts-deluxe')).toBe(false)
    expect(matchEnds('standard', 9, [-500, 50, 0, -400], 'hearts-deluxe')).toBe(true)
    expect(matchEnds('standard', 9, [-680, 50, 0, -400], 'hearts-deluxe')).toBe(true)
    expect(matchEnds('extended', 9, [-999, 50, 0, -400], 'hearts-deluxe')).toBe(false)
    expect(matchEnds('extended', 9, [-1000, 50, 0, -400], 'hearts-deluxe')).toBe(true)
    // No fixed hand limit: a long match goes on while nobody is at the threshold.
    expect(matchEnds('standard', 500, [-499, 400, 300, -300], 'hearts-deluxe')).toBe(false)
  })

  /**
   * Through the engine: seat 1 has won 12 tricks holding QS, JD and 12 hearts (the others' cards are fillers), then
   * takes the last heart: Grand Slam, +394. Hand 2, so the totals before are one earlier hand.
   */
  function grandSlam(before: number[]): MatchState {
    const fillers = ['2D', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'QD', 'KD', 'AD', '3S', '4S', '5S', '6S', '7S', '8S', '9S', 'TS', 'JS', 'KS', 'AS', '6C'] as Card[]
    const tricks: Trick[] = HEARTS.slice(0, 12).map((heart, i) => ({
      leader: 1, winner: 1,
      plays: [{ seat: 1, card: i === 0 ? 'QS' : i === 1 ? 'JD' : heart }, { seat: 2, card: fillers[2 * i] }, { seat: 3, card: fillers[2 * i + 1] },
        { seat: 0, card: i <= 1 ? HEARTS[i] : '2C' }],
    }))
    let state = deluxeTable([['3C'], ['AH'], ['4C'], ['5C']], { turn: 1, tricks, broken: true })
    state = { ...state, scores: [...before], history: [[...before]], round: { ...state.round, number: 2 } }
    return apply(state, play(1, 'AH'), play(2, '4C'), play(3, '5C'), play(0, '3C'))
  }

  it('HD-5 / EC-35 the threshold is checked after the bonus: a seat at -480 that takes every heart is saved by the bonus', () => {
    const state = grandSlam([-100, -480, -300, -200])
    expect(state.round.end).toMatchObject({ points: [0, 394, 0, 0], moon: 1, bonus: 'grandSlam' })
    // Without the bonus seat 1 would be at -674 and the match over.
    expect(state.scores).toEqual([-100, -86, -300, -200])
    expect(state.phase).toBe('handOver')
  })

  it('HD-5 positive cumulative scores are kept, never clamped', () => {
    expect(grandSlam([0, 250, -40, 0]).scores).toEqual([0, 644, -40, 0])
  })

  it('HD-6 / EC-38 highest total wins; ties go to the higher final-hand score, then shared', () => {
    const over = (scores: number[], last: number[]): MatchState => ({
      ...newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 1 }).state, phase: 'matchOver', scores, history: [last],
    })
    expect(matchResult(over([120, -40, -510, 300], [10, 10, -100, 20]))!.placements).toEqual([2, 3, 4, 1])
    expect(matchResult(over([100, 100, -510, 0], [-30, 50, -100, 0]))!.placements).toEqual([2, 1, 4, 3])
    expect(matchResult(over([100, 100, -510, 0], [50, 50, -100, 0]))!.placements).toEqual([1, 1, 4, 3])
    // EC-38: two totals past the threshold in the same hand are simply ranked.
    expect(matchResult(over([-520, -600, 10, 20], [-90, -150, 10, 36]))!.placements).toEqual([3, 4, 2, 1])
  })
})

describe('Hearts Deluxe play (HD-2, HD-7)', () => {
  it('HD-7 / EC-37 J♦ may be discarded on the first trick; hearts and Q♠ stay restricted', () => {
    const hand = ['JD', 'QS', '2H', '3D'] as Card[]
    expect(legalCards(hand, [{ seat: 0, card: '2C' }], true, false).sort()).toEqual(['3D', 'JD'])
  })

  it('HD-2 the base rules are Standard Hearts: passing first, then the 2♣ leads', () => {
    const state = newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 4 }).state
    expect(state.phase).toBe('passing')
    const playing = playUntil(state, s => s.phase === 'playing')
    expect(playing.round.hands[playing.round.turn]).toContain('2C')
    expect(legalActions(playing, playing.round.turn)).toEqual([play(playing.round.turn, '2C')])
  })
})

/** A Deluxe hand in play (after passing). */
function deluxeTable(hands: Card[][], options: { turn?: Seat; trick?: TrickPlay[]; tricks?: Trick[]; broken?: boolean } = {}): MatchState {
  const base = newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 1 }).state
  const trick = options.trick?.length ? { leader: options.trick[0].seat, plays: options.trick } : null
  return {
    ...base, phase: 'playing',
    round: {
      ...base.round, number: 4, hands, choices: [null, null, null, null], passes: [],
      tricks: options.tricks ?? [], trick, heartsBroken: options.broken ?? false, turn: options.turn ?? 0, end: null,
    },
  }
}

describe('Hearts Deluxe state and validation (HD-9)', () => {
  it('every state reached in both formats validates as Hearts Deluxe, and never as Hearts', () => {
    for (const format of ['standard', 'extended'] as const) {
      let state = newMatch({ game: 'hearts-deluxe', format, seed: 31 }).state
      let checked = 0
      while (state.phase !== 'matchOver') {
        if (checked++ % 7 === 0) {
          expect(isValidHeartsState(JSON.parse(JSON.stringify(state)), 'hearts-deluxe')).toBe(true)
          expect(isValidHeartsState(state, 'hearts')).toBe(false)
        }
        state = playUntil(state, () => false, 1)
      }
      expect(isValidHeartsState(state, 'hearts-deluxe')).toBe(true)
      expect(state.scores.some(total => total <= (format === 'standard' ? -500 : -1000))).toBe(true)
    }
  })

  it('rejects a Deluxe state with a Standard format, an impossible hand row or wrong totals', () => {
    const done = playUntil(newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 32 }).state, s => s.phase === 'handOver')
    expect(isValidHeartsState(done, 'hearts-deluxe')).toBe(true)
    expect(isValidHeartsState({ ...done, format: 'quick' }, 'hearts-deluxe')).toBe(false)
    const row = structuredClone(done)
    row.history[0][0] += 1
    row.scores[0] += 1
    expect(isValidHeartsState(row, 'hearts-deluxe')).toBe(false)
    const total = structuredClone(done)
    total.scores[1] -= 10
    expect(isValidHeartsState(total, 'hearts-deluxe')).toBe(false)
    const bonus = structuredClone(done)
    bonus.round.end!.bonus = 'grandSlam'
    expect(isValidHeartsState(bonus, 'hearts-deluxe')).toBe(false)
  })

  it('Standard Hearts is unchanged: its hand result has no bonus field and its saves still validate', () => {
    const hearts = playUntil(newMatch({ format: 'quick', seed: 33 }).state, s => s.phase === 'handOver')
    expect(hearts.game).toBe('hearts')
    expect(Object.keys(hearts.round.end!).sort()).toEqual(['moon', 'points', 'taken'])
    expect(isValidHeartsState(hearts)).toBe(true)
    expect(isValidHeartsState(hearts, 'hearts-deluxe')).toBe(false)
  })
})

describe('Hearts Deluxe AI (HD-8)', () => {
  /** A playing view for seat 1 with a hand-made situation. */
  function view(hand: Card[], partial: Partial<PlayerView> & { plays?: TrickPlay[] } = {}): PlayerView {
    const { plays = [], ...rest } = partial
    const tricks = rest.tricks ?? [{ leader: 0, winner: 0, plays: [{ seat: 0, card: '2C' }, { seat: 1, card: '3C' }, { seat: 2, card: '4C' }, { seat: 3, card: '5C' }] } as Trick]
    const broken = rest.heartsBroken ?? false
    const legal: Action[] = legalCards(hand, plays, tricks.length === 0, broken).map(card => ({ type: 'play', seat: 1, card }))
    return {
      game: 'hearts-deluxe', seat: 1, hand, handSizes: [10, hand.length, 10, 10], phase: 'playing', handNumber: 1, totalHands: null,
      target: -500, direction: 'left', myChoice: null, chosen: [false, false, false, false], passes: [], tricks,
      trick: plays.length ? { leader: plays[0].seat, plays } : null, heartsBroken: broken, taken: [0, 0, 0, 0], turn: 1,
      scores: [0, 0, 0, 0], history: [], legal, ...rest,
    }
  }
  const chosen = (v: PlayerView) => {
    const action = chooseDeluxeAction(v, 0).action
    return action.type === 'play' ? action.card : action.type
  }

  it('never passes J♦ and passes an unguarded Q♠', () => {
    const hand = ['JD', 'QS', 'AH', 'KH', '2C', '3C', '4C', '5D', '6D', '7D', '8D', '9C', 'TC'] as Card[]
    const pass = suggestDeluxePass({ ...view(hand), phase: 'passing' })
    expect(pass).toContain('QS')
    expect(pass).not.toContain('JD')
  })

  it('last to play, it takes a trick holding J♦', () => {
    const plays: TrickPlay[] = [{ seat: 2, card: '9D' }, { seat: 3, card: 'JD' }, { seat: 0, card: '4D' }]
    expect(chosen(view(['KD', '2D', '5S'], { plays }))).toBe('KD')
  })

  it('last to play, it ducks a trick holding Q♠', () => {
    const plays: TrickPlay[] = [{ seat: 2, card: '9S' }, { seat: 3, card: 'QS' }, { seat: 0, card: '4S' }]
    expect(chosen(view(['KS', '2S', '5D'], { plays }))).toBe('2S')
  })

  it('void in the led suit, it dumps Q♠ rather than give J♦ away', () => {
    const plays: TrickPlay[] = [{ seat: 2, card: '9C' }]
    expect(chosen(view(['QS', 'JD', '2D'], { plays }))).toBe('QS')
  })

  it('stops another seat from taking every heart', () => {
    // Seat 3 has taken six hearts and nobody else any; seat 3 leads a heart and seat 1 can beat it.
    const tricks: Trick[] = [0, 1].map(i => ({
      leader: 3, winner: 3, plays: [{ seat: 3, card: (['AH', 'KH'] as Card[])[i] }, { seat: 0, card: (['2H', '3H'] as Card[])[i] },
        { seat: 1, card: (['4D', '5D'] as Card[])[i] }, { seat: 2, card: (['4H', '5H'] as Card[])[i] }],
    }))
    tricks.push({ leader: 3, winner: 3, plays: [{ seat: 3, card: 'QH' }, { seat: 0, card: '6H' }, { seat: 1, card: '6D' }, { seat: 2, card: '7D' }] })
    const plays: TrickPlay[] = [{ seat: 3, card: '9H' }, { seat: 0, card: '7H' }]
    expect(chosen(view(['JH', '8H', '3C'], { plays, tricks, heartsBroken: true }))).toBe('JH')
  })

  it('every action it chooses is legal, in every phase', () => {
    const phases = new Set<string>()
    let state = newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 40 }).state
    while (state.phase !== 'matchOver') {
      const seat = toAct(state) ?? 0
      phases.add(state.phase)
      const action = chooseDeluxeAction(playerView(state, seat), state.aiRng).action
      expect(legalActions(state, seat)).toContainEqual(action)
      state = applyAction(state, action).state
    }
    expect([...phases].sort()).toEqual(['handOver', 'passing', 'playing'])
  })

  it('a player view never contains another hand, whatever happens in the match', () => {
    let state = newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 41 }).state
    while (state.phase !== 'matchOver') {
      for (const seat of [0, 1, 2, 3] as Seat[]) {
        const v = playerView(state, seat)
        const text = JSON.stringify(v)
        const visible = new Set([...v.hand, ...v.passes.flatMap(move => move.cards ?? [])])
        for (const other of [0, 1, 2, 3] as Seat[]) {
          if (other === seat) continue
          for (const card of state.round.hands[other]) if (!visible.has(card)) expect(text).not.toContain(`"${card}"`)
        }
      }
      state = playUntil(state, () => false, 1)
    }
  }, 30_000)

  it('is deterministic for the same view', () => {
    const state = playUntil(newMatch({ game: 'hearts-deluxe', format: 'standard', seed: 42 }).state, s => s.phase === 'playing' && s.round.tricks.length === 3)
    const v = playerView(state, state.round.turn)
    expect(chooseDeluxeAction(v, 5)).toEqual(chooseDeluxeAction(v, 5))
  })
})
