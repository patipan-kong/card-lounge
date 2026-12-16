// Hearts' and Hearts Deluxe's match controller and session, the counterpart of president.ts: one AI step from the
// seat's own view, and the saved match around the engine state.
import { chooseAction } from '../games/hearts/ai'
import { chooseDeluxeAction } from '../games/hearts/deluxe-ai'
import { applyAction, newMatch, playerView, toAct } from '../games/hearts/rules'
import type { Action, Format, GameEvent, MatchState, PlayerView, Variant } from '../games/hearts/types'
import { pickOpponents } from '../profile/characters'
import type { AvatarId } from '../profile/collection'
import type { HeartsMatch } from '../profile/save'
import type { Seat } from './result'
import type { Driver, Step } from './session'

export type Chooser = (view: PlayerView, rng: number) => { action: Action; rng: number }

/** True when an AI seat (1–3) must act now. */
export const aiToAct = (state: MatchState) => {
  const seat = toAct(state)
  return seat !== null && seat !== 0
}

/** Each game's own AI: Hearts Deluxe weighs cards by their Deluxe values (HD-8). */
export const heartsAI: Chooser = (view, rng) => view.game === 'hearts-deluxe' ? chooseDeluxeAction(view, rng) : chooseAction(view, rng)

/** The AI seat to act chooses from its own view only; its RNG stream advances inside the state. */
export function stepAI(state: MatchState, choose: Chooser = heartsAI): { state: MatchState; events: GameEvent[]; action: Action } {
  const seat = toAct(state) as Seat
  const { action, rng } = choose(playerView(state, seat), state.aiRng)
  const result = applyAction({ ...state, aiRng: rng }, action)
  return { ...result, action }
}

export function newHeartsMatch(format: Format, seed: number, game: Variant = 'hearts', avatar: AvatarId = 'cat'): { match: HeartsMatch; events: GameEvent[] } {
  const { state, events } = newMatch({ game, format, seed })
  return {
    match: {
      id: `${game === 'hearts' ? 'he' : 'hd'}-${seed.toString(36)}`, format, opponents: pickOpponents(seed, avatar), avatar, state,
      roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
    },
    events,
  }
}

const finish = (match: HeartsMatch, state: MatchState, events: GameEvent[]): Step<HeartsMatch, GameEvent> => ({
  match: { ...match, state },
  events,
  meaningful: events.some(event => event.type === 'handEnd' || event.type === 'deal'),
})

/** A trick has just been completed: its cards stay in view a little longer before the next lead. */
export const trickJustTaken = (state: MatchState) =>
  state.phase === 'playing' && state.round.trick === null && state.round.tricks.length > 0

export const heartsDriver: Driver<HeartsMatch, Action, GameEvent> = {
  humanAction: (match, action) => {
    const { state, events } = applyAction(match.state, action)
    return finish(match, state, events)
  },
  aiStep: match => {
    const { state, events } = stepAI(match.state)
    return finish(match, state, events)
  },
  aiToAct: match => aiToAct(match.state),
  extraDelay: match => trickJustTaken(match.state) ? 1 : 0,
}
