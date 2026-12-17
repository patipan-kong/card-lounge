import { afterEach, describe, expect, it } from 'vitest'
import { nextInt } from '../core/rng'
import { chooseAction } from '../games/crazy-eights/ai'
import { applyAction, playerView, toAct } from '../games/crazy-eights/rules'
import { aiStep, humanAction, newSavedMatch } from '../match/session'
import { resetStorage } from '../platform/storage'
import { defaultSave, SAVE_VERSION, flushSave, getSave, isValidSavedMatch, loadSave, parseSave, resetSave, updateSave, type SavedMatch } from './save'

function memoryBackend() {
  const values = new Map<string, string>()
  let writes = 0
  return {
    backend: { read: (key: string) => values.get(key) ?? null, write: (key: string, value: string) => { writes++; values.set(key, value) } },
    values,
    writes: () => writes,
  }
}

/** One step of a match where the human seat is played by the AI heuristic, as a human would through the UI. */
function step(match: SavedMatch): SavedMatch {
  const state = match.state
  if (state.phase === 'roundOver') return humanAction(match, { type: 'nextRound' }).match
  if (toAct(state) === 0) return humanAction(match, chooseAction(playerView(state, 0), 12345).action).match
  return aiStep(match).match
}

afterEach(() => { resetStorage(); resetSave() })

describe('save format', () => {
  it('a missing save gives the defaults', () => {
    expect(parseSave(null)).toEqual({ save: defaultSave(), notice: 'none', writable: true })
  })

  it('round-trips a match in progress', () => {
    let { match } = newSavedMatch('standard', 99)
    for (let i = 0; i < 25; i++) match = step(match)
    const save = { ...defaultSave(), matches: { 'crazy-eights': match } }
    const parsed = parseSave(JSON.stringify(save))
    expect(parsed.notice).toBe('none')
    expect(parsed.save).toEqual(save)
  })

  it('drops a corrupted match but keeps the profile', () => {
    const { match } = newSavedMatch('quick', 5)
    const broken = { ...match, state: { ...match.state, round: { ...match.state.round, stock: match.state.round.stock.slice(1) } } }
    const save = { ...defaultSave(), profile: { ...defaultSave().profile, xp: 40 }, matches: { 'crazy-eights': broken } }
    const parsed = parseSave(JSON.stringify(save))
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.profile.xp).toBe(40)
    expect(parsed.save.matches).toEqual({})
  })

  it('rejects matches with duplicate opponents or impossible scores', () => {
    const { match } = newSavedMatch('quick', 6)
    expect(isValidSavedMatch(match)).toBe(true)
    expect(isValidSavedMatch({ ...match, opponents: ['c1', 'c1', 'c2'] })).toBe(false)
    expect(isValidSavedMatch({ ...match, state: { ...match.state, scores: [5, 0, 0, 0] } })).toBe(false)
    expect(isValidSavedMatch({ ...match, format: 'extended' })).toBe(false)
  })

  it('EC-02 rejects a saved drawn card that cannot be played', () => {
    const { match } = newSavedMatch('quick', 5)
    match.state.round.drawn = '4H'
    expect(match.state.round.hands[match.state.round.turn]).toContain('4H')
    expect(match.state.round.discard.at(-1)).toBe('3C')

    const parsed = parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': match } }))
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches).toEqual({})
  })

  it('EC-02 / EC-03 resumes a legal draw and rejects one made with a legal play in hand', () => {
    let { match } = newSavedMatch('quick', 1)
    match = humanAction(match, { type: 'draw', seat: 0 }).match
    const reload = () => parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': match } }))
    expect(match.state.round.drawn).not.toBeNull()
    expect(reload().save.matches['crazy-eights']).toEqual(match)

    match = newSavedMatch('quick', 14).match
    match.state.round.drawn = '3H'
    expect(reload().notice).toBe('matchDiscarded')
  })

  it('CE-5 rejects an eight on the discard without a suit during play', () => {
    let { match } = newSavedMatch('quick', 14)
    match = humanAction(match, { type: 'play', seat: 0, card: '8H', suit: 'C' }).match
    const reload = () => parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': match } }))
    expect(reload().save.matches['crazy-eights']).toEqual(match)

    match.state.round.chosenSuit = null
    expect(reload().notice).toBe('matchDiscarded')
  })

  it('CE-11 / CE-14 rejects final scores that disagree with the final round penalties', () => {
    let { match } = newSavedMatch('quick', 5)
    while (match.state.phase !== 'matchOver') match = step(match)
    const reload = () => parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': match } }))
    expect(reload().save.matches['crazy-eights']).toEqual(match)

    // JSON storage does not preserve the shared array reference between history and round.end.
    match = reload().save.matches['crazy-eights']!
    match.state.history.at(-1)![0] += 500
    match.state.scores[0] += 500
    expect(reload().notice).toBe('matchDiscarded')
  })

  it('resets unreadable data', () => {
    expect(parseSave('{not json').notice).toBe('saveReset')
    expect(parseSave(JSON.stringify({ version: 1, profile: 'lost' })).notice).toBe('saveReset')
    expect(parseSave(JSON.stringify({ version: 1, profile: { xp: -1 } }))).toEqual({ save: defaultSave(), notice: 'none', writable: true })
  })

  it('never overwrites a save from a newer version', () => {
    const memory = memoryBackend()
    memory.values.set('card-lounge/save', JSON.stringify({ version: SAVE_VERSION + 1, future: true }))
    resetStorage(memory.backend)
    expect(loadSave()).toBe('newerVersion')
    updateSave(save => ({ ...save, profile: { ...save.profile, coins: 5 } }), true)
    flushSave()
    expect(memory.writes()).toBe(0)
    expect(JSON.parse(memory.values.get('card-lounge/save')!).future).toBe(true)
  })

  it('writes meaningful changes at once and others only when flushed', () => {
    const memory = memoryBackend()
    resetStorage(memory.backend)
    loadSave()
    updateSave(save => ({ ...save, profile: { ...save.profile, coins: 1 } }), false)
    expect(memory.writes()).toBe(0)
    flushSave()
    expect(memory.writes()).toBe(1)
    updateSave(save => ({ ...save, profile: { ...save.profile, coins: 2 } }), true)
    expect(memory.writes()).toBe(2)
    expect(JSON.parse(memory.values.get('card-lounge/save')!).profile.coins).toBe(2)
    expect(getSave().profile.coins).toBe(2)
  })
})

describe('resume', () => {
  it('save → load → continue equals playing straight through, at random save points', () => {
    let rng = 2026
    for (let trial = 0; trial < 40; trial++) {
      let seedIndex: number
      ;[seedIndex, rng] = nextInt(rng, 1_000_000)
      const format = (['quick', 'standard', 'extended'] as const)[trial % 3]
      const straight: SavedMatch[] = [newSavedMatch(format, seedIndex).match]
      while (straight[straight.length - 1].state.phase !== 'matchOver') straight.push(step(straight[straight.length - 1]))
      let at: number
      ;[at, rng] = nextInt(rng, straight.length)
      let resumed = parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': straight[at] } })).save.matches['crazy-eights']!
      expect(resumed).toEqual(straight[at])
      while (resumed.state.phase !== 'matchOver') resumed = step(resumed)
      expect(resumed).toEqual(straight[straight.length - 1])
    }
  })

  it('opponents are fixed by the seed and kept through save and resume', () => {
    const a = newSavedMatch('quick', 1234).match
    expect(new Set(a.opponents).size).toBe(3)
    expect(newSavedMatch('quick', 1234).match.opponents).toEqual(a.opponents)
    const reloaded = parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': a } })).save.matches['crazy-eights']!
    expect(reloaded.opponents).toEqual(a.opponents)
    const seen = new Set<string>()
    for (let seed = 0; seed < 60; seed++) newSavedMatch('quick', seed).match.opponents.forEach(id => seen.add(id))
    expect(seen.size).toBe(12)
  })

  it('a finished match stays resumable at its results', () => {
    let match = newSavedMatch('quick', 77).match
    while (match.state.phase !== 'matchOver') match = step(match)
    const parsed = parseSave(JSON.stringify({ ...defaultSave(), matches: { 'crazy-eights': match } }))
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches['crazy-eights']?.state.phase).toBe('matchOver')
    expect(() => applyAction(match.state, { type: 'nextRound' })).toThrow()
  })
})
