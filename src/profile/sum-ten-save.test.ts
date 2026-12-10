import { describe, expect, it } from 'vitest'
import { applyAction, legalActions } from '../games/sum-ten/rules'
import { PLAYER_COUNTS } from '../games/sum-ten/types'
import { newOldMaidMatch } from '../match/old-maid'
import { newPresidentMatch } from '../match/president'
import { newSavedMatch } from '../match/session'
import { newSumTenMatch, stepAI } from '../match/sum-ten'
import { defaultSave, parseSave } from './save'

describe('ST-13 Sum Ten saves', () => {
  it.each(PLAYER_COUNTS)('resumes both turn phases and completes deterministically with %s players', playerCount => {
    const match = newSumTenMatch({ format: 'standard', playerCount }, 27)
    const reload = () => parseSave(JSON.stringify({ ...defaultSave(), matches: { 'sum-ten': match } })).save.matches['sum-ten']
    const state = match.state
    const discard = legalActions(state, state.round.turn).find(action => action.type === 'discard')!
    match.state = applyAction(state, discard).state
    expect(match.state.round.phase).toBe('draw')
    expect(reload()).toEqual(match)
    match.state = applyAction(match.state, { type: 'draw', seat: match.state.round.turn }).state
    expect(match.state.round.phase).toBe('discard')
    expect(reload()).toEqual(match)
    expect(new Set(match.opponents).size).toBe(playerCount - 1)
    expect(stepAI(reload()!.state)).toEqual(stepAI(match.state))
    while (match.state.phase === 'playing') match.state = stepAI(match.state).state
    expect(match.state.scores.reduce((sum, score) => sum + score, 0)).toBe(1)
    expect(reload()).toEqual(match)
  })

  it.each([7, '4'])('ST-1 drops only the invalid remembered Sum Ten count %j', invalid => {
    const save = defaultSave()
    Object.assign(save.profile, {
      coins: 230, xp: 87, level: 2, oldMaidPlayers: 6, owned: ['table'],
      settings: { language: 'th', music: false, sfx: true, speed: 'fast' },
      lastFormat: { 'sum-ten': 'extended', 'old-maid': 'standard' },
    })
    save.matches = {
      'crazy-eights': newSavedMatch('quick', 8).match,
      president: newPresidentMatch('quick', 1).match,
      'sum-ten': newSumTenMatch({ format: 'extended', playerCount: 6 }, 7),
      'old-maid': newOldMaidMatch({ format: 'standard', playerCount: 6 }, 28),
    }
    save.records = { existing: { wins: 5 } }
    const raw = { ...save, profile: { ...save.profile, sumTenPlayers: invalid, custom: 'retained' } }
    const parsed = parseSave(JSON.stringify(raw))
    expect(parsed.notice).toBe('none')
    expect(parsed.save).toEqual({ ...save, profile: { ...save.profile, custom: 'retained' } })
  })

  it.each(PLAYER_COUNTS)('ST-1 retains the valid remembered count %s', sumTenPlayers => {
    const save = defaultSave()
    save.profile.sumTenPlayers = sumTenPlayers
    expect(parseSave(JSON.stringify(save)).save).toEqual(save)
  })

  it('discards a corrupted Sum Ten match while preserving both other matches and settings', () => {
    const save = defaultSave()
    const crazyEights = newSavedMatch('quick', 8).match
    const president = newPresidentMatch('quick', 1).match
    const sumTen = newSumTenMatch({ format: 'extended', playerCount: 6 }, 7)
    save.profile.sumTenPlayers = 6
    save.profile.lastFormat['sum-ten'] = 'extended'
    save.matches = { 'crazy-eights': crazyEights, president, 'sum-ten': sumTen }
    expect(parseSave(JSON.stringify(save)).save).toEqual(save)
    sumTen.state.round.stock.push(sumTen.state.round.indicator)
    const { save: loaded, notice } = parseSave(JSON.stringify(save))
    expect(notice).toBe('matchDiscarded')
    expect(loaded.profile).toEqual(save.profile)
    expect(loaded.matches).toEqual({ 'crazy-eights': crazyEights, president })
  })
})
