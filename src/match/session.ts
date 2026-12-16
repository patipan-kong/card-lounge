// A match as saved: the engine state plus cosmetic and reward bookkeeping. Pure functions used by the UI hook.
// `Driver` is the small surface the shared hook (ui/useMatch.ts) needs from each game; President's is in president.ts.
import { applyAction, newMatch } from '../games/crazy-eights/rules'
import type { Action, Format, GameEvent } from '../games/crazy-eights/types'
import { pickOpponents } from '../profile/characters'
import type { AvatarId } from '../profile/collection'
import type { SavedMatch } from '../profile/save'
import { aiToAct, stepAI } from './controller'

export interface Step<M = SavedMatch, E = GameEvent> {
  match: M
  events: E[]
  /** Worth writing to storage now (round or match end, a new deal). */
  meaningful: boolean
}

export interface Driver<M, A, E> {
  humanAction: (match: M, action: A) => Step<M, E>
  aiStep: (match: M) => Step<M, E>
  aiToAct: (match: M) => boolean
  /** Extra AI delays, in multiples of the normal one, before the next AI step (Hearts: after a trick is taken). */
  extraDelay?: (match: M) => number
}

export function newSavedMatch(format: Format, seed: number, avatar: AvatarId = 'cat'): { match: SavedMatch; events: GameEvent[] } {
  const { state, events } = newMatch({ format, seed })
  return {
    match: {
      id: `ce-${seed.toString(36)}`, format, opponents: pickOpponents(seed, avatar), avatar, state,
      roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
    },
    events,
  }
}

const finish = (match: SavedMatch, state: SavedMatch['state'], events: GameEvent[]): Step => ({
  match: { ...match, state },
  events,
  meaningful: events.some(event => event.type === 'roundEnd' || event.type === 'deal'),
})

export function humanAction(match: SavedMatch, action: Action): Step {
  const { state, events } = applyAction(match.state, action)
  return finish(match, state, events)
}

export function aiStep(match: SavedMatch): Step {
  const { state, events } = stepAI(match.state)
  return finish(match, state, events)
}

export const crazyEightsDriver: Driver<SavedMatch, Action, GameEvent> = {
  humanAction, aiStep, aiToAct: match => aiToAct(match.state),
}
