// Six-game integration (V0.4.0): all six save slots side by side, each validated by its own game and isolated from
// the others, with per-game formats and the remembered player counts of the 3-6 player games.
import { describe, expect, it } from 'vitest'
import { applyAction as applyCrazyEights } from '../games/crazy-eights/rules'
import { applyAction as applyHearts } from '../games/hearts/rules'
import { applyAction as applyOldMaid } from '../games/old-maid/rules'
import { applyAction as applyPresident } from '../games/president/rules'
import { applyAction as applySumTen } from '../games/sum-ten/rules'
import { stepAI as stepCrazyEights } from '../match/controller'
import { newHeartsMatch, stepAI as stepHearts } from '../match/hearts'
import { newOldMaidMatch, stepAI as stepOldMaid } from '../match/old-maid'
import { newPresidentMatch, stepAI as stepPresident } from '../match/president'
import { newSavedMatch } from '../match/session'
import { newSumTenMatch, stepAI as stepSumTen } from '../match/sum-ten'
import { defaultSave, GAME_FORMATS, GAME_IDS, parseSave, type GameId, type SaveData } from './save'

/** Advances a state by `steps` actions, every seat played by its game's AI and between-round screens confirmed. */
function advance<S extends { phase: string }>(state: S, steps: number, step: (state: S) => S, next: (state: S) => S, between: string): S {
  for (let i = 0; i < steps && state.phase !== 'matchOver'; i++) state = state.phase === between ? next(state) : step(state)
  return state
}

/** Six matches in progress: Crazy Eights Extended, President Standard, Hearts Classic in hand 3 or later, Hearts
 * Deluxe Extended, Sum Ten with six players and Old Maid with five (its AI hands reshuffled by the seeded stream). */
function sixMatches(): SaveData['matches'] {
  const crazyEights = newSavedMatch('extended', 101).match
  crazyEights.state = advance(crazyEights.state, 120, s => stepCrazyEights(s).state, s => applyCrazyEights(s, { type: 'nextRound' }).state, 'roundOver')
  const president = newPresidentMatch('standard', 102).match
  president.state = advance(president.state, 150, s => stepPresident(s).state, s => applyPresident(s, { type: 'nextRound' }).state, 'roundOver')
  const hearts = newHeartsMatch('classic', 103).match
  hearts.state = advance(hearts.state, 140, s => stepHearts(s).state, s => applyHearts(s, { type: 'nextHand' }).state, 'handOver')
  const deluxe = newHeartsMatch('extended', 104, 'hearts-deluxe').match
  deluxe.state = advance(deluxe.state, 70, s => stepHearts(s).state, s => applyHearts(s, { type: 'nextHand' }).state, 'handOver')
  const sumTen = newSumTenMatch({ format: 'extended', playerCount: 6 }, 105)
  sumTen.state = advance(sumTen.state, 60, s => stepSumTen(s).state, s => applySumTen(s, { type: 'nextRound' }).state, 'roundOver')
  const oldMaid = newOldMaidMatch({ format: 'standard', playerCount: 5 }, 106)
  oldMaid.state = advance(oldMaid.state, 90, s => stepOldMaid(s).state, s => applyOldMaid(s, { type: 'nextRound' }).state, 'roundOver')
  return { 'crazy-eights': crazyEights, president, hearts, 'hearts-deluxe': deluxe, 'sum-ten': sumTen, 'old-maid': oldMaid }
}

const PROFILE: SaveData['profile'] = {
  ...defaultSave().profile,
  xp: 1234, level: 5, coins: 777, owned: ['back-red'],
  settings: { language: 'th', music: false, sfx: true, speed: 'fast' },
  lastFormat: { 'crazy-eights': 'extended', president: 'standard', hearts: 'classic', 'hearts-deluxe': 'extended', 'sum-ten': 'extended', 'old-maid': 'standard' },
  sumTenPlayers: 6, oldMaidPlayers: 5,
}
const RECORDS = { 'hearts/classic': { played: 3 } }
const load = (profile: unknown, matches: unknown, records: unknown = RECORDS) =>
  parseSave(JSON.stringify({ ...defaultSave(), profile, records, matches }))

describe('Six-game save (V0.4.0 integration)', () => {
  const matches = sixMatches()

  it('the fixture covers every game mid-match, Hearts Classic past hand 2 and the 3-6 player games', () => {
    expect(Object.keys(matches)).toEqual(GAME_IDS)
    for (const game of GAME_IDS) expect(matches[game]!.state.phase, game).not.toBe('matchOver')
    expect(matches.hearts!.state.round.number).toBeGreaterThan(2)
    expect(matches['sum-ten']!.opponents).toHaveLength(5)
    expect(matches['old-maid']!.opponents).toHaveLength(4)
    expect(matches['old-maid']!.state.handRng).toBeDefined()
  })

  it('loads all six slots side by side, exactly, with the profile, settings and records', () => {
    const parsed = load(PROFILE, matches)
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual(matches)
    expect(parsed.save.profile).toEqual(PROFILE)
    expect(parsed.save.records).toEqual(RECORDS)
    // Old Maid's seeded AI hand order is restored exactly, not just as a set.
    expect(parsed.save.matches['old-maid']!.state.round.hands).toEqual(matches['old-maid']!.state.round.hands)
  })

  it.each(GAME_IDS)('a corrupted %s slot is discarded alone; the other five slots and the profile are kept', game => {
    const broken = structuredClone(matches) as Record<GameId, { state: { scores: number[] } }>
    broken[game].state.scores[0] += 7
    const parsed = load(PROFILE, broken)
    expect(parsed.notice).toBe('matchDiscarded')
    const { [game]: _lost, ...rest } = matches
    expect(parsed.save.matches).toEqual(rest)
    expect(parsed.save.profile).toEqual(PROFILE)
  })

  it.each(GAME_IDS)('a %s match under another game\'s slot is foreign data and only that slot is dropped', game => {
    const other = GAME_IDS[(GAME_IDS.indexOf(game) + 1) % GAME_IDS.length]
    const parsed = load(PROFILE, { ...matches, [other]: matches[game] })
    expect(parsed.notice).toBe('matchDiscarded')
    expect(parsed.save.matches[other]).toBeUndefined()
    expect(parsed.save.matches[game]).toEqual(matches[game])
  })

  it('formats are per game: every supported format is remembered; a format from another game resets nothing else', () => {
    for (const game of GAME_IDS) {
      for (const format of GAME_FORMATS[game]) {
        const parsed = load({ ...PROFILE, lastFormat: { [game]: format } }, matches)
        expect(parsed.notice, `${game} ${format}`).toBe('none')
        expect(parsed.save.profile.lastFormat[game]).toBe(format)
      }
    }
    // Hearts Classic survives (the pre-integration Sum Ten branch checked every game against Crazy Eights' formats).
    expect(load(PROFILE, matches).save.profile.lastFormat.hearts).toBe('classic')
    // A saved match whose format belongs to another game is rejected in its own slot only.
    const parsed = load(PROFILE, { ...matches, 'sum-ten': { ...matches['sum-ten']!, format: 'quick' } })
    expect(parsed.notice).toBe('matchDiscarded')
    expect(Object.keys(parsed.save.matches)).toHaveLength(5)
  })

  it.each([[7, 5], ['4', 5], [6, 2], [null, 'six'], [4.5, 3.5]])(
    'malformed remembered player counts (%j, %j) are dropped; matches, coins, XP, settings and records survive',
    (sumTenPlayers, oldMaidPlayers) => {
      const parsed = load({ ...PROFILE, sumTenPlayers, oldMaidPlayers }, matches)
      expect(parsed.notice).toBe('none')
      expect(parsed.save.matches).toEqual(matches)
      const valid = (value: unknown) => [3, 4, 5, 6].includes(value as number)
      expect(parsed.save.profile.sumTenPlayers).toBe(valid(sumTenPlayers) ? sumTenPlayers : undefined)
      expect(parsed.save.profile.oldMaidPlayers).toBe(valid(oldMaidPlayers) ? oldMaidPlayers : undefined)
      const { sumTenPlayers: _a, oldMaidPlayers: _b, ...kept } = parsed.save.profile
      const { sumTenPlayers: _c, oldMaidPlayers: _d, ...expected } = PROFILE
      expect(kept).toEqual(expected)
      expect(parsed.save.records).toEqual(RECORDS)
    })

  it('malformed records fall back to empty without touching the profile or matches', () => {
    const parsed = load(PROFILE, matches, 'oops')
    expect(parsed.notice).toBe('none')
    expect(parsed.save.records).toEqual({})
    expect(parsed.save.matches).toEqual(matches)
  })

  it('a V0.3.1 save (four games, no player counts) loads unchanged', () => {
    const { 'sum-ten': _s, 'old-maid': _o, ...four } = matches
    const { sumTenPlayers: _a, oldMaidPlayers: _b, ...profile } = PROFILE
    const v031 = { ...profile, lastFormat: { hearts: 'classic', 'hearts-deluxe': 'extended', president: 'quick' } }
    const parsed = load(v031, four)
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual(four)
    expect(parsed.save.profile).toEqual(v031)
  })

  it('a Sum Ten / Old Maid branch save, including an Old Maid match from before AI hand reshuffling, loads unchanged', () => {
    const oldMaid = structuredClone(newOldMaidMatch({ format: 'extended', playerCount: 3 }, 107))
    delete oldMaid.state.handRng
    const branch = { 'crazy-eights': matches['crazy-eights'], president: matches.president, 'sum-ten': matches['sum-ten'], 'old-maid': oldMaid }
    const profile = { ...PROFILE, lastFormat: { 'sum-ten': 'standard', 'old-maid': 'extended', 'crazy-eights': 'quick' } }
    const parsed = load(profile, branch)
    expect(parsed.notice).toBe('none')
    expect(parsed.save.matches).toEqual(branch)
  })

  it('resuming continues exactly as playing straight through, in every slot', () => {
    const parsed = load(PROFILE, matches).save.matches
    const steps: [GameId, (state: never) => unknown][] = [
      ['crazy-eights', s => stepCrazyEights(s).state], ['president', s => stepPresident(s).state],
      ['hearts', s => stepHearts(s).state], ['hearts-deluxe', s => stepHearts(s).state],
      ['sum-ten', s => stepSumTen(s).state], ['old-maid', s => stepOldMaid(s).state],
    ]
    for (const [game, step] of steps) {
      const original = matches[game]!.state as never, resumed = parsed[game]!.state as never
      if ((original as { phase: string }).phase !== 'playing' && (original as { phase: string }).phase !== 'passing') continue
      expect(step(resumed), game).toEqual(step(original))
    }
  })
})
