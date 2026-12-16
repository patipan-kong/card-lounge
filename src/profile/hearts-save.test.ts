import { describe, expect, it } from 'vitest'
import { nextInt } from '../core/rng'
import { playerView, toAct } from '../games/hearts/rules'
import { isValidHeartsState } from '../games/hearts/validate'
import { heartsAI, heartsDriver, newHeartsMatch } from '../match/hearts'
import { newPresidentMatch } from '../match/president'
import { newSavedMatch } from '../match/session'
import { defaultSave, parseSave, type HeartsMatch } from './save'

/** One step of a Hearts match where the human seat is played by the AI heuristic, as through the UI. */
function step(match: HeartsMatch): HeartsMatch {
  const state = match.state
  if (state.phase === 'handOver') return heartsDriver.humanAction(match, { type: 'nextHand' }).match
  if (toAct(state) === 0) return heartsDriver.humanAction(match, heartsAI(playerView(state, 0), 777).action).match
  return heartsDriver.aiStep(match).match
}

const reload = (matches: object, profile = defaultSave().profile) => parseSave(JSON.stringify({ ...defaultSave(), profile, matches }))

describe('Hearts save and resume', () => {
  it('save → load → continue equals playing straight through, at random save points in every phase', () => {
    let rng = 3030
    const phases = new Set<string>()
    for (let trial = 0; trial < 12; trial++) {
      let seed: number
      ;[seed, rng] = nextInt(rng, 1_000_000)
      const format = (['quick', 'standard', 'classic'] as const)[trial % 3]
      const straight: HeartsMatch[] = [newHeartsMatch(format, seed).match]
      while (straight[straight.length - 1].state.phase !== 'matchOver') straight.push(step(straight[straight.length - 1]))
      // A hand summary and the results screen are single states, so random points rarely hit them: add them explicitly.
      const points = [straight.findIndex(match => match.state.phase === 'handOver'), straight.length - 1]
      for (let k = 0; k < 3; k++) {
        let at: number
        ;[at, rng] = nextInt(rng, straight.length)
        points.push(at)
      }
      for (const at of points) {
        phases.add(straight[at].state.phase)
        const parsed = reload({ hearts: straight[at] })
        expect(parsed.notice).toBe('none')
        let resumed = parsed.save.matches.hearts!
        expect(resumed).toEqual(straight[at])
        while (resumed.state.phase !== 'matchOver') resumed = step(resumed)
        expect(resumed).toEqual(straight[straight.length - 1])
      }
    }
    expect(phases).toEqual(new Set(['passing', 'playing', 'handOver', 'matchOver']))
  })

  it('resumes mid-pass: choices already made are kept and nothing has been received', () => {
    let match = newHeartsMatch('quick', 41).match
    while (!(match.state.phase === 'passing' && match.state.round.turn === 2)) match = step(match)
    const resumed = reload({ hearts: match }).save.matches.hearts!
    expect(resumed.state.round.choices.map(choice => !!choice)).toEqual([true, true, false, false])
    expect(resumed.state.round.hands.every(hand => hand.length === 13)).toBe(true)
  })

  it('keeps one match per game: all three games load side by side', () => {
    const crazyEights = newSavedMatch('standard', 3).match
    const president = newPresidentMatch('extended', 4).match
    const hearts = newHeartsMatch('classic', 5).match
    const parsed = reload({ 'crazy-eights': crazyEights, president, hearts })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights, president, hearts })
  })

  it('discards a corrupted Hearts match but keeps the other games and the profile', () => {
    const crazyEights = newSavedMatch('quick', 9).match
    const president = newPresidentMatch('quick', 9).match
    const lost = structuredClone(newHeartsMatch('quick', 9).match)
    lost.state.round.hands[2].pop()
    const profile = { ...defaultSave().profile, lastFormat: { hearts: 'classic' as const, president: 'extended' as const } }
    const parsed = reload({ 'crazy-eights': crazyEights, president, hearts: lost }, profile)
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights, president })
    expect(parsed.save.profile).toEqual(profile)
  })

  it('a Hearts match under another game\'s key, or another game\'s under the Hearts key, is foreign data', () => {
    const hearts = newHeartsMatch('quick', 6).match
    const president = newPresidentMatch('quick', 6).match
    expect(reload({ president: hearts }).notice).toBe('matchDiscarded')
    expect(reload({ 'crazy-eights': hearts }).notice).toBe('matchDiscarded')
    expect(reload({ hearts: president }).notice).toBe('matchDiscarded')
    expect(isValidHeartsState(president.state)).toBe(false)
  })

  it('formats belong to their game: Classic is valid for Hearts only, Extended for the others only', () => {
    const hearts = newHeartsMatch('classic', 7).match
    expect(reload({ hearts: { ...hearts, format: 'extended' } }).notice).toBe('matchDiscarded')
    const president = newPresidentMatch('quick', 7).match
    expect(reload({ president: { ...president, format: 'classic' } }).notice).toBe('matchDiscarded')
    const ok = { ...defaultSave().profile, lastFormat: { hearts: 'classic' as const, 'crazy-eights': 'extended' as const } }
    expect(reload({}, ok).notice).toBe('none')
    const bad = { ...defaultSave().profile, lastFormat: { president: 'classic' } } as unknown as typeof ok
    // Only the foreign format is dropped (V0.6.0 review P2-01).
    expect(reload({}, bad)).toMatchObject({ notice: 'none', save: { profile: defaultSave().profile } })
    expect(reload({}, bad).save.profile.lastFormat).toEqual({})
  })

  it('a save from before Hearts existed still loads unchanged', () => {
    const crazyEights = newSavedMatch('quick', 10).match
    const president = newPresidentMatch('standard', 10).match
    const parsed = reload({ 'crazy-eights': crazyEights, president })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights, president })
  })
})

describe('Hearts Deluxe save and resume (HD-9)', () => {
  it('save → load → continue equals playing straight through, in every phase: no hand is scored twice', () => {
    let rng = 4040
    const phases = new Set<string>()
    for (let trial = 0; trial < 6; trial++) {
      let seed: number
      ;[seed, rng] = nextInt(rng, 1_000_000)
      const format = (['standard', 'extended'] as const)[trial % 2]
      const straight: HeartsMatch[] = [newHeartsMatch(format, seed, 'hearts-deluxe').match]
      while (straight[straight.length - 1].state.phase !== 'matchOver') straight.push(step(straight[straight.length - 1]))
      // Hand 1 opens with passing (left).
      const points = [0, straight.findIndex(match => match.state.phase === 'handOver'), straight.length - 1]
      for (let k = 0; k < 3; k++) {
        let at: number
        ;[at, rng] = nextInt(rng, straight.length)
        points.push(at)
      }
      for (const at of points) {
        phases.add(straight[at].state.phase)
        const parsed = reload({ 'hearts-deluxe': straight[at] })
        expect(parsed.notice).toBe('none')
        let resumed = parsed.save.matches['hearts-deluxe']!
        expect(resumed).toEqual(straight[at])
        while (resumed.state.phase !== 'matchOver') resumed = step(resumed)
        expect(resumed).toEqual(straight[straight.length - 1])
        expect(resumed.state.history.length).toBe(resumed.state.round.number)
      }
    }
    expect(phases).toEqual(new Set(['passing', 'playing', 'handOver', 'matchOver']))
  })

  it('has its own slot: Hearts and Hearts Deluxe load side by side with the other games', () => {
    const crazyEights = newSavedMatch('standard', 3).match
    const president = newPresidentMatch('quick', 4).match
    const hearts = newHeartsMatch('classic', 5).match
    const deluxe = newHeartsMatch('extended', 6, 'hearts-deluxe').match
    const parsed = reload({ 'crazy-eights': crazyEights, president, hearts, 'hearts-deluxe': deluxe })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ 'crazy-eights': crazyEights, president, hearts, 'hearts-deluxe': deluxe })
    expect(deluxe.id.startsWith('hd-')).toBe(true)
  })

  it('a corrupted Deluxe match is discarded; Hearts, the other games and the profile are kept', () => {
    const hearts = newHeartsMatch('quick', 7).match
    const lost = structuredClone(newHeartsMatch('standard', 7, 'hearts-deluxe').match)
    lost.state.scores[0] = 50
    const profile = { ...defaultSave().profile, lastFormat: { 'hearts-deluxe': 'extended' as const, hearts: 'classic' as const } }
    const parsed = reload({ hearts, 'hearts-deluxe': lost }, profile)
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches).toEqual({ hearts })
    expect(parsed.save.profile).toEqual(profile)
  })

  it('a Hearts match is foreign under the Deluxe key and the other way round; formats belong to their game', () => {
    const hearts = newHeartsMatch('standard', 8).match
    const deluxe = newHeartsMatch('standard', 8, 'hearts-deluxe').match
    expect(reload({ 'hearts-deluxe': hearts }).notice).toBe('matchDiscarded')
    expect(reload({ hearts: deluxe }).notice).toBe('matchDiscarded')
    expect(reload({ 'hearts-deluxe': { ...deluxe, format: 'classic' } }).notice).toBe('matchDiscarded')
    const bad = { ...defaultSave().profile, lastFormat: { 'hearts-deluxe': 'quick' } } as unknown as ReturnType<typeof defaultSave>['profile']
    // Only the foreign format is dropped (V0.6.0 review P2-01).
    expect(reload({}, bad)).toMatchObject({ notice: 'none', save: { profile: defaultSave().profile } })
    expect(reload({}, bad).save.profile.lastFormat).toEqual({})
  })

  it('a V0.3.0 save, from before Hearts Deluxe existed, loads unchanged', () => {
    let hearts = newHeartsMatch('classic', 9).match
    for (let i = 0; i < 120; i++) hearts = step(hearts)
    const president = newPresidentMatch('standard', 9).match
    const parsed = reload({ president, hearts })
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual({ president, hearts })
  })
})

describe('Final review P2-01 / P2-02 in a full save', () => {
  /** A match of each Hearts variant just after the first pass. */
  const afterPass = (game: 'hearts' | 'hearts-deluxe') => {
    let match = newHeartsMatch(game === 'hearts' ? 'quick' : 'standard', 0, game).match
    while (match.state.round.passes.length !== 4) match = step(match)
    return match
  }

  it('a forged pass record or deal RNG discards only that slot; the other matches and the profile are kept', () => {
    const president = newPresidentMatch('quick', 11).match
    const profile = { ...defaultSave().profile, lastFormat: { hearts: 'classic' as const, 'hearts-deluxe': 'extended' as const } }
    for (const game of ['hearts', 'hearts-deluxe'] as const) {
      const other = game === 'hearts' ? 'hearts-deluxe' : 'hearts'
      const kept = afterPass(other)
      expect(reload({ president, [game]: afterPass(game), [other]: kept }, profile).notice).toBe('none')
      const forgedPass = structuredClone(afterPass(game))
      forgedPass.state.round.passes[0].cards[0] = '5C'
      const forgedRng = structuredClone(afterPass(game))
      forgedRng.state.rng = (forgedRng.state.rng ^ 1) >>> 0
      for (const lost of [forgedPass, forgedRng]) {
        const parsed = reload({ president, [game]: lost, [other]: kept }, profile)
        expect(parsed.notice).toBe('matchDiscarded')
        expect(parsed.save.matches).toEqual({ president, [other]: kept })
        expect(parsed.save.profile).toEqual(profile)
      }
    }
  })
})
