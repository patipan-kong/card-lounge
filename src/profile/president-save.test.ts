import { describe, expect, it } from 'vitest'
import { nextInt } from '../core/rng'
import { chooseAction } from '../games/president/ai'
import { playerView, toAct } from '../games/president/rules'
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
