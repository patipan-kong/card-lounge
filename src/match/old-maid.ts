import { deriveSeed, shuffle, STREAM } from '../core/rng'
import { chooseAction } from '../games/old-maid/ai'
import { applyAction, newMatch, playerView, toAct } from '../games/old-maid/rules'
import type { Action, Config, GameEvent, MatchState } from '../games/old-maid/types'
import { CHARACTER_IDS } from '../profile/characters'
import type { OldMaidMatch } from '../profile/save'
import type { Driver, Step } from './session'

export function stepAI(state: MatchState, choose = chooseAction) {
  const seat = toAct(state)
  if (seat === null) throw new Error('Old Maid AI has no active round')
  const { action, rng } = choose(playerView(state, seat), state.aiRng)
  const step = applyAction(state, action)
  if (step.state === state) throw new Error('Illegal Old Maid AI move')
  return { ...step, state: { ...step.state, aiRng: rng }, action }
}

export function newOldMaidMatch(config: Config, seed: number): OldMaidMatch {
  const [order] = shuffle(CHARACTER_IDS, deriveSeed(seed, STREAM.characters))
  return {
    id: `om-${seed.toString(36)}`, format: config.format, opponents: order.slice(0, config.playerCount - 1),
    state: newMatch({ ...config, seed }), roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
  }
}

const finish = (match: OldMaidMatch, step: { state: MatchState; events: GameEvent[] }): Step<OldMaidMatch, GameEvent> => ({
  match: step.state === match.state ? match : { ...match, state: step.state }, events: step.events,
  meaningful: step.events.length > 0,
})

export const oldMaidDriver: Driver<OldMaidMatch, Action, GameEvent> = {
  humanAction: (match, action) => finish(match, applyAction(match.state, action)),
  aiStep: match => {
    const seat = toAct(match.state)
    let step = stepAI(match.state)
    while (step.state.round.phase === 'initial' && toAct(step.state) === seat) step = stepAI(step.state)
    return finish(match, step)
  },
  aiToAct: match => match.state.phase === 'playing' && match.state.round.turn !== 0,
}
