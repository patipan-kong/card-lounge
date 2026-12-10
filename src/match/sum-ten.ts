import { deriveSeed, shuffle, STREAM } from '../core/rng'
import { chooseAction } from '../games/sum-ten/ai'
import { applyAction, newMatch, playerView, toAct } from '../games/sum-ten/rules'
import type { Action, Config, GameEvent, MatchState, PlayerView } from '../games/sum-ten/types'
import { CHARACTER_IDS } from '../profile/characters'
import type { SumTenMatch } from '../profile/save'
import type { Driver, Step } from './session'

export type Chooser = (view: PlayerView, rng: number) => { action: Action; rng: number }

export function stepAI(state: MatchState, choose: Chooser = chooseAction) {
  const seat = toAct(state)
  if (seat === null) throw new Error('Sum Ten AI has no active round')
  const { action, rng } = choose(playerView(state, seat), state.aiRng)
  if (!('seat' in action) || action.seat !== seat) throw new Error('Sum Ten AI acted for another seat')
  return { ...applyAction({ ...state, aiRng: rng }, action), action }
}

export function newSumTenMatch(config: Config, seed: number): SumTenMatch {
  const [order] = shuffle(CHARACTER_IDS, deriveSeed(seed, STREAM.characters))
  return {
    id: `st-${seed.toString(36)}`, format: config.format, opponents: order.slice(0, config.playerCount - 1),
    state: newMatch({ ...config, seed }), roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
  }
}

const finish = (match: SumTenMatch, step: { state: MatchState; events: GameEvent[] }): Step<SumTenMatch, GameEvent> => ({
  match: { ...match, state: step.state }, events: step.events,
  meaningful: step.events.some(event => event.type === 'deal' || event.type === 'roundEnd'),
})

export const sumTenDriver: Driver<SumTenMatch, Action, GameEvent> = {
  humanAction: (match, action) => finish(match, applyAction(match.state, action)),
  aiStep: match => finish(match, stepAI(match.state)),
  aiToAct: match => match.state.phase === 'playing' && match.state.round.turn !== 0,
}
