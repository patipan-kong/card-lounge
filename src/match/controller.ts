// The pure part of the match controller: one AI step. The React hook (ui/useMatch.ts) adds timing and saving.
import { chooseAction } from '../games/crazy-eights/ai'
import { applyAction, playerView, toAct } from '../games/crazy-eights/rules'
import type { Action, GameEvent, MatchState, PlayerView } from '../games/crazy-eights/types'
import type { Seat } from './result'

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
