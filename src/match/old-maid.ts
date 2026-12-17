import type { Card } from '../core/cards'
import { chooseAction } from '../games/old-maid/ai'
import { applyAction, findPair, newMatch, playerView, toAct } from '../games/old-maid/rules'
import type { Action, Config, GameEvent, MatchState, Pair } from '../games/old-maid/types'
import { seatCharacters } from '../profile/characters'
import type { AvatarId } from '../profile/collection'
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

export function newOldMaidMatch(config: Config, seed: number, avatar: AvatarId = 'cat'): OldMaidMatch {
  return {
    id: `om-${seed.toString(36)}`, format: config.format, opponents: seatCharacters(seed, config.playerCount - 1, avatar), avatar,
    state: newMatch({ ...config, seed }), roundsRewarded: 0, matchRewarded: false, coinsDoubled: false, adBreaksUsed: 0,
  }
}

/** Every pair in a hand, in the order the engine finds them: of three equal ranks the first two, of four both pairs. */
export function pairsIn(hand: readonly Card[]): Pair[] {
  const pair = findPair(hand)
  return pair ? [pair, ...pairsIn(hand.filter(card => !pair.includes(card)))] : []
}

/**
 * What the human can do at the table. Discard All Pairs is only a shortcut: one press for the same single-pair discards
 * the player could make by hand, so the engine, its rules and the save know nothing of it.
 */
export type TableAction = Action | { type: 'discardAll' }

function discardAll(state: MatchState): { state: MatchState; events: GameEvent[] } {
  let step: { state: MatchState; events: GameEvent[] } = { state, events: [] }
  for (const cards of pairsIn(state.round.hands[0])) {
    const next = applyAction(step.state, { type: 'discard', seat: 0, cards })
    // Refused: not the human's turn to discard, or no longer. Nothing after it can apply either.
    if (next.state === step.state) break
    step = { state: next.state, events: [...step.events, ...next.events] }
  }
  return step
}

const finish = (match: OldMaidMatch, step: { state: MatchState; events: GameEvent[] }): Step<OldMaidMatch, GameEvent> => ({
  match: step.state === match.state ? match : { ...match, state: step.state }, events: step.events,
  meaningful: step.events.length > 0,
})

export const oldMaidDriver: Driver<OldMaidMatch, TableAction, GameEvent> = {
  humanAction: (match, action) => finish(match, action.type === 'discardAll' ? discardAll(match.state) : applyAction(match.state, action)),
  aiStep: match => {
    const seat = toAct(match.state)
    let step = stepAI(match.state)
    while (step.state.round.phase === 'initial' && toAct(step.state) === seat) step = stepAI(step.state)
    return finish(match, step)
  },
  aiToAct: match => match.state.phase === 'playing' && match.state.round.turn !== 0,
}
