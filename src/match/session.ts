// A match as saved: the engine state plus cosmetic and reward bookkeeping. Pure functions used by the UI hook.
import { applyAction, newMatch } from '../games/crazy-eights/rules'
import type { Action, Format, GameEvent } from '../games/crazy-eights/types'
import { pickOpponents } from '../profile/characters'
import type { SavedMatch } from '../profile/save'
import { stepAI } from './controller'

export function newSavedMatch(format: Format, seed: number): { match: SavedMatch; events: GameEvent[] } {
  const { state, events } = newMatch({ format, seed })
  return {
    match: {
      id: `ce-${seed.toString(36)}`, format, opponents: pickOpponents(seed), state,
      roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
    },
    events,
  }
}

export interface Step { match: SavedMatch; events: GameEvent[]; /** Worth writing to storage now (round or match end). */ meaningful: boolean }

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
