// President's match controller and session, the counterpart of controller.ts and session.ts for Crazy Eights:
// one AI step from the seat's own view, and the saved match around the engine state.
import { chooseAction } from '../games/president/ai'
import { applyAction, newMatch, playerView, toAct } from '../games/president/rules'
import type { Action, Format, GameEvent, MatchState, PlayerView } from '../games/president/types'
import { pickOpponents } from '../profile/characters'
import type { AvatarId } from '../profile/collection'
import type { PresidentMatch } from '../profile/save'
import type { Seat } from './result'
import type { Driver, Step } from './session'

export type Chooser = (view: PlayerView, rng: number) => { action: Action; rng: number }

/** True when an AI seat (1–3) must act now. */
export const aiToAct = (state: MatchState) => {
  const seat = toAct(state)
  return seat !== null && seat !== 0
}

/** The AI seat to act chooses from its own view only; its RNG stream advances inside the state. */
export function stepAI(state: MatchState, choose: Chooser = chooseAction): { state: MatchState; events: GameEvent[]; action: Action } {
  const seat = toAct(state) as Seat
  const { action, rng } = choose(playerView(state, seat), state.aiRng)
  const result = applyAction({ ...state, aiRng: rng }, action)
  return { ...result, action }
}

export function newPresidentMatch(format: Format, seed: number, avatar: AvatarId = 'cat'): { match: PresidentMatch; events: GameEvent[] } {
  const { state, events } = newMatch({ format, seed })
  return {
    match: {
      id: `pr-${seed.toString(36)}`, format, opponents: pickOpponents(seed, avatar), avatar, state,
      roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
    },
    events,
  }
}

const finish = (match: PresidentMatch, state: MatchState, events: GameEvent[]): Step<PresidentMatch, GameEvent> => ({
  match: { ...match, state },
  events,
  meaningful: events.some(event => event.type === 'roundEnd' || event.type === 'deal'),
})

export const presidentDriver: Driver<PresidentMatch, Action, GameEvent> = {
  humanAction: (match, action) => {
    const { state, events } = applyAction(match.state, action)
    return finish(match, state, events)
  },
  aiStep: match => {
    const { state, events } = stepAI(match.state)
    return finish(match, state, events)
  },
  aiToAct: match => aiToAct(match.state),
}
