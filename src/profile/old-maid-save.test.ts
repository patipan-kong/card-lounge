import { expect, it } from 'vitest'
import { applyAction, matchResult } from '../games/old-maid/rules'
import { newOldMaidMatch, stepAI } from '../match/old-maid'
import { newSumTenMatch } from '../match/sum-ten'
import { defaultSave, parseSave, type OldMaidMatch } from './save'

const create = () => newOldMaidMatch({ playerCount: 6, format: 'extended' }, 15)
const reload = (oldMaid: OldMaidMatch) => parseSave(JSON.stringify({
  ...defaultSave(), matches: { 'old-maid': oldMaid },
})).save.matches['old-maid']

it('round-trips all live phases, retains RNG and hand order, and does not rescore a resumed summary', () => {
  let match = create()
  const phases = new Set<string>()
  let swapped = false
  let boundaries = 0
  const scores = Array<number>(match.state.playerCount).fill(0)
  while (match.state.phase !== 'matchOver') {
    const { state } = match
    phases.add(state.round.phase)
    if (!swapped && state.phase === 'playing' && state.round.turn === 0 && state.round.hands[0].length > 1) {
      const [a, b] = state.round.hands[0]
      const ordered = applyAction(state, { type: 'swap', seat: 0, cards: [a, b] }).state
      expect(reload({ ...match, state: ordered })?.state.round.hands[0].slice(0, 2)).toEqual([b, a])
      match = { ...match, state: ordered }
      swapped = true
    }
    const resumed = reload(match)!
    expect(resumed).toEqual(match)
    const advance = (current: OldMaidMatch['state']) => current.phase === 'roundOver'
      ? applyAction(current, { type: 'nextRound' }).state : stepAI(current).state
    const stateAfter = advance(resumed.state)
    expect(stateAfter).toEqual(advance(match.state))
    if (state.phase === 'roundOver') {
      boundaries++
      expect(stateAfter.round.start).toBe(state.history.at(-1)!.loser)
      expect(stateAfter.history).toEqual(state.history)
      expect(stateAfter.scores).toEqual(state.scores)
    }
    if (stateAfter.history.length > state.history.length) {
      scores[stateAfter.history.at(-1)!.loser]++
      expect(stateAfter.scores).toEqual(scores)
      expect(stateAfter.history.slice(0, -1)).toEqual(state.history)
    }
    match = { ...match, state: stateAfter }
  }
  expect(boundaries).toBe(7)
  const places = matchResult(match.state)
  expect(new Set(places).size).toBeLessThan(places.length)
  expect(places).toEqual(scores.map(score => 1 + scores.filter(other => other < score).length))
  expect([...phases].sort()).toEqual(['done', 'draw', 'initial', 'pair'])
  expect(swapped).toBe(true)
  expect(reload(match)).toEqual(match)
  expect(match.state.scores.reduce((a, b) => a + b)).toBe(8)
})

it('OM-1 loads a legacy saved hand in its actual order before starting seeded reshuffles', () => {
  let match = create()
  while (match.state.round.turn === 0) match = { ...match, state: stepAI(match.state).state }
  delete match.state.handRng
  const loaded = reload(match)!
  expect(loaded).toEqual(match)
  const next = stepAI(loaded.state).state
  expect(next.handRng).toBeDefined()
  expect(reload({ ...loaded, state: next })?.state).toEqual(next)
  expect(stepAI(structuredClone(next))).toEqual(stepAI(next))
})

it('rejects invalid Old Maid slots without losing Sum Ten or its settings', () => {
  const save = defaultSave()
  save.profile.sumTenPlayers = 3
  save.profile.lastFormat['sum-ten'] = 'standard'
  save.matches['sum-ten'] = newSumTenMatch({ playerCount: 3, format: 'standard' }, 8)
  const wrongTarget = create()
  while (wrongTarget.state.round.phase === 'initial') wrongTarget.state = stepAI(wrongTarget.state).state
  expect(wrongTarget.state.round.phase).toBe('draw')
  wrongTarget.state.round.target = wrongTarget.state.round.turn
  const duplicate = create()
  duplicate.state.round.hands[0][0] = duplicate.state.round.hands[1][0]
  const wrongScore = create()
  wrongScore.state.scores[0]++
  const swappedHiddenDeal = create()
  const hands = swappedHiddenDeal.state.round.hands
  ;[hands[0][0], hands[1][0]] = [hands[1][0], hands[0][0]]
  const wrongHandRng = create()
  wrongHandRng.state.handRng = -1
  for (const invalid of [wrongTarget, duplicate, wrongScore, swappedHiddenDeal, wrongHandRng]) {
    const result = parseSave(JSON.stringify({
      ...save, profile: { ...save.profile, oldMaidPlayers: 7 }, matches: { ...save.matches, 'old-maid': invalid },
    }))
    expect(result.notice).toBe('matchDiscarded')
    expect(result.save).toEqual(save)
  }
})
