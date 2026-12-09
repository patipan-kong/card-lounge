import { describe, expect, it } from 'vitest'
import { nextInt } from '../core/rng'
import { chooseAction } from '../games/president/ai'
import { cardStrength, legalActions, playerView, toAct } from '../games/president/rules'
import type { Card } from '../core/cards'
import type { GameEvent } from '../games/president/types'
import type { Seat } from '../match/result'
import { isValidPresidentState } from '../games/president/validate'
import { newSavedMatch } from '../match/session'
import { newPresidentMatch, presidentDriver } from '../match/president'
import { defaultSave, parseSave, type PresidentMatch } from './save'

/** One step of a President match where the human seat is played by the AI heuristic, as through the UI. */
function step(match: PresidentMatch): PresidentMatch {
  const state = match.state
  if (state.phase === 'roundOver') return presidentDriver.humanAction(match, { type: 'nextRound' }).match
  if (toAct(state) === 0) return presidentDriver.humanAction(match, chooseAction(playerView(state, 0), 777).action).match
  return presidentDriver.aiStep(match).match
}

const reload = (matches: object) => parseSave(JSON.stringify({ ...defaultSave(), matches }))

function reach(seed: number, ready: (state: PresidentMatch['state']) => boolean): PresidentMatch {
  let match = newPresidentMatch('quick', seed).match
  while (match.state.phase !== 'matchOver' && !ready(match.state)) match = step(match)
  expect(ready(match.state)).toBe(true)
  return match
}

/** The first match from `seed` upward that reaches the state, so the test does not depend on one seed's AI play. */
function reachAny(seed: number, ready: (state: PresidentMatch['state']) => boolean): PresidentMatch {
  for (let s = seed; s < seed + 100; s++) {
    let match = newPresidentMatch('quick', s).match
    while (match.state.phase !== 'matchOver' && !ready(match.state)) match = step(match)
    if (ready(match.state)) return match
  }
  throw new Error('no seed reached the state')
}

describe('President save and resume', () => {
  it('save → load → continue equals playing straight through, at random save points in every phase', () => {
    let rng = 1216
    const phases = new Set<string>()
    for (let trial = 0; trial < 30; trial++) {
      let seed: number
      ;[seed, rng] = nextInt(rng, 1_000_000)
      const format = (['quick', 'standard', 'extended'] as const)[trial % 3]
      const straight: PresidentMatch[] = [newPresidentMatch(format, seed).match]
      while (straight[straight.length - 1].state.phase !== 'matchOver') straight.push(step(straight[straight.length - 1]))
      for (let k = 0; k < 4; k++) {
        let at: number
        ;[at, rng] = nextInt(rng, straight.length)
        phases.add(straight[at].state.phase)
        let resumed = reload({ president: straight[at] }).save.matches.president!
        expect(resumed).toEqual(straight[at])
        while (resumed.state.phase !== 'matchOver') resumed = step(resumed)
        expect(resumed).toEqual(straight[straight.length - 1])
      }
    }
    expect(phases).toEqual(new Set(['exchange', 'playing', 'roundOver', 'matchOver']))
  })

  it('keeps one match per game: Crazy Eights and President saves load side by side', () => {
    const crazyEights = newSavedMatch('standard', 3).match
    const president = newPresidentMatch('extended', 4).match
    const parsed = reload({ 'crazy-eights': crazyEights, president })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights, president })
  })

  it('a save from before President existed still loads unchanged', () => {
    const crazyEights = newSavedMatch('quick', 9).match
    const parsed = reload({ 'crazy-eights': crazyEights })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights })
  })

  it('discards a corrupted President match but keeps the Crazy Eights match and the profile', () => {
    const crazyEights = newSavedMatch('quick', 9).match
    const president = newPresidentMatch('quick', 5).match
    const lost = structuredClone(president)
    lost.state.round.hands[1].pop() // a card vanishes
    const parsed = reload({ 'crazy-eights': crazyEights, president: lost })
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights })

    // A Crazy Eights state under the President key is foreign data.
    expect(reload({ president: { ...president, state: crazyEights.state } }).notice).toBe('matchDiscarded')
  })

  it('PR-13 rejects an exchange that does not follow last round\'s finishing order', () => {
    let match = newPresidentMatch('standard', 8).match
    while (match.state.phase !== 'exchange') match = step(match)
    expect(reload({ president: match }).notice).toBe('none')
    const wrong = structuredClone(match)
    wrong.state.round.roles = [...wrong.state.round.roles!].reverse()
    expect(reload({ president: wrong }).notice).toBe('matchDiscarded')
  })

  it('PR-13 rejects a fifth exchange transfer and keeps the other game and profile loadable', () => {
    const president = reach(0, state => state.round.transfers.length === 4)
    expect(reload({ president }).save.matches.president).toEqual(president)

    const transfers = [...president.state.round.transfers, { ...president.state.round.transfers[3], step: 5 }]
    const invalid = { ...president, state: { ...president.state, round: { ...president.state.round, transfers } } }
    expect(isValidPresidentState(invalid.state)).toBe(false)

    const save = defaultSave()
    save.profile.settings.language = 'th'
    const crazyEights = newSavedMatch('extended', 14).match
    const parsed = parseSave(JSON.stringify({ ...save, matches: { 'crazy-eights': crazyEights, president: invalid } }))
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.profile).toEqual(save.profile)
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights })
  })

  it.each([{ seed: 0, step: 1 }, { seed: 1, step: 3 }])('PR-13 validates every hand size after exchange step $step', ({ seed, step }) => {
    const president = reachAny(seed, state => state.phase === 'exchange' && state.round.transfers.length === step && state.round.turn === 0)
    expect(reload({ president }).save.matches.president).toEqual(president)

    // The full deck is still present, but the human has no cards to return.
    const [giver, other] = president.state.round.hands
    other.push(...giver.splice(0))
    const parsed = reload({ president })
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches.president).toBeUndefined()
  })

  it('PR-6 rejects a saved turn that would let the last player follow their own play', () => {
    const president = reach(0, state => state.round.actions === 3)
    const top = president.state.round.pile.at(-1)!
    expect(top.cards.length).toBeGreaterThan(0)
    expect(reload({ president }).save.matches.president).toEqual(president)

    president.state.round.turn = top.seat
    const parsed = reload({ president })
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches.president).toBeUndefined()
  })

  /** Plays seeds until `count` AI or human steps produce the wanted event, then checks save → load → continue there. */
  function resumeAt(wanted: (events: GameEvent[], before: PresidentMatch) => boolean, check: (match: PresidentMatch) => void) {
    let found = 0
    for (let seed = 0; found < 5 && seed < 300; seed++) {
      let match = newPresidentMatch('quick', seed).match
      while (match.state.phase !== 'matchOver') {
        const before = match
        const state = match.state
        const next = state.phase === 'roundOver' || toAct(state) === 0 ? { match: step(match), events: [] as GameEvent[] } : presidentDriver.aiStep(match)
        match = next.match
        if (!wanted(next.events, before) || match.state.phase !== 'playing') continue
        found++
        check(match)
        const resumed = reload({ president: match })
        expect(resumed.notice).toBe('none')
        expect(resumed.save.matches.president).toEqual(match)
        let a = resumed.save.matches.president!, b = match
        while (b.state.phase !== 'matchOver') { a = step(a); b = step(b) }
        expect(a).toEqual(b)
        break
      }
    }
    expect(found).toBe(5)
  }

  it('PR-18 resumes right after a special cut: the cut stays on the pile and play continues identically', () => {
    resumeAt(events => events.some(event => event.type === 'play' && event.cut), match => {
      const round = match.state.round
      const cut = round.played.at(-1)!
      if (round.pile.length) expect(round.pile.at(-1)).toEqual(cut)
      expect(round.pile.length === 0 || round.pile.at(-1)!.cards.length >= 3).toBe(true)
    })
  })

  it('PR-18 resumes right after a cut is answered by a higher triple or four', () => {
    resumeAt((events, before) => {
      const pile = before.state.round.pile
      const top = pile.at(-1), under = pile.at(-2)
      const cutOnTop = !!top && !!under && top.cards.length > under.cards.length
      return cutOnTop && events.some(event => event.type === 'play' && !event.cut)
    }, match => {
      const pile = match.state.round.pile
      if (pile.length) expect(pile.at(-1)!.cards.length).toBe(pile.at(-2)!.cards.length)
    })
  })

  it('PR-18 accepts a saved pile holding a cut, but rejects a pile whose combination neither beats nor cuts', () => {
    let match = newPresidentMatch('quick', 21).match
    while (!(match.state.phase === 'playing' && match.state.round.pile.at(-1)?.cards.length === 1)) match = step(match)
    // Move three cards of one rank from the player to act onto the pile, as a cut of the single.
    const build = (count: number) => {
      const copy = structuredClone(match)
      const round = copy.state.round
      const seat = round.turn
      const rank = '3456789TJQKA2'.split('').find(r => round.hands.flat().filter(card => card[0] === r).length >= count &&
        round.hands[seat].some(card => card[0] === r))!
      const cards = round.hands.flat().filter(card => card[0] === rank).slice(0, count).sort()
      round.hands = round.hands.map(hand => hand.filter(card => !cards.includes(card)))
      round.pile.push({ seat, cards })
      round.played.push({ seat, cards })
      round.turn = ((seat + 1) % 4) as Seat
      while (!round.hands[round.turn].length || round.passed[round.turn]) round.turn = ((round.turn + 1) % 4) as Seat
      return copy
    }
    expect(reload({ president: match }).notice).toBe('none')
    // A cut moved cards from other hands too, so only the pile shape is under test: compare a triple with a pair.
    const triple = build(3), pair = build(2)
    expect(isValidPresidentState(triple.state)).toBe(true)
    expect(isValidPresidentState(pair.state)).toBe(false)
  })

  it('V0.2.3 a saved pile from before suit ranking loads, and resumes with same-rank higher suits now legal', () => {
    // A V0.2.2 pile holds only strictly higher ranks, which are also stronger under PR-2, so it stays valid.
    const match = reachAny(40, state => {
      const top = state.phase === 'playing' ? state.round.pile.at(-1) : undefined
      return !!top && top.cards.length === 1 &&
        state.round.pile.every((play, i) => i === 0 || play.cards[0][0] !== state.round.pile[i - 1].cards[0][0]) &&
        state.round.hands[state.round.turn].some(card => card[0] === top.cards[0][0] && cardStrength(card) > cardStrength(top.cards[0]))
    })
    const resumed = reload({ president: match })
    expect(resumed.notice).toBe('none')
    const state = resumed.save.matches.president!.state
    const top = state.round.pile.at(-1)!.cards[0]
    const higher = state.round.hands[state.round.turn].filter(card => card[0] === top[0] && cardStrength(card) > cardStrength(top))
    expect(legalActions(state, state.round.turn)).toContainEqual({ type: 'play', seat: state.round.turn, cards: [higher[0]] })
  })

  it('V0.2.3 accepts a saved pile where a same-rank pair beats on suit, and rejects the reverse', () => {
    let match = newPresidentMatch('quick', 33).match
    while (!(match.state.phase === 'playing' && match.state.round.pile.length === 0 && match.state.round.finished.length === 0)) match = step(match)
    // Move the four 2s from wherever they are onto the pile as two pairs, so the deck stays complete.
    const build = (first: Card[], second: Card[]) => {
      const copy = structuredClone(match)
      const round = copy.state.round
      const lead = round.turn, next = ((lead + 1) % 4) as Seat
      round.hands = round.hands.map(hand => hand.filter(card => card[0] !== '2'))
      round.pile = [{ seat: lead, cards: first }, { seat: next, cards: second }]
      round.played.push(...round.pile)
      round.turn = ((next + 1) % 4) as Seat
      return copy
    }
    const ok = build(['2D', '2H'], ['2C', '2S'])
    const reverse = build(['2C', '2S'], ['2D', '2H'])
    expect(ok.state.round.hands.every(hand => hand.length > 0)).toBe(true)
    expect(isValidPresidentState(ok.state)).toBe(true)
    expect(isValidPresidentState(reverse.state)).toBe(false)
  })

  it('PR-6 rejects a pile where a play does not beat the one before', () => {
    let match = newPresidentMatch('quick', 12).match
    while (match.state.round.pile.length < 2) match = step(match)
    const wrong = structuredClone(match)
    const pile = wrong.state.round.pile
    ;[pile[0], pile[1]] = [pile[1], pile[0]]
    const played = wrong.state.round.played
    played.splice(played.length - 2, 2, pile[0], pile[1])
    expect(reload({ president: match }).notice).toBe('none')
    expect(reload({ president: wrong }).notice).toBe('matchDiscarded')
  })
})
