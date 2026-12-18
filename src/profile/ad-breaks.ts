// Where advertisements may come up (A-66). Pure functions over the save. They decide only where; the Bridge alone decides
// how often an interstitial is really shown, so there is no counter, cooldown or timer here.
import { overall } from './records'
import type { AnyFormat, GameId, SaveData } from './save'
import { doubleBonus, roundOver } from './settlement'

/** Formats with a break after rounds or hands that the match goes on from: after every one, or only after the numbered ones.
 * Every format has one on leaving the results for another match (Play Again); going to the menu has none (V0.9.2). */
const ROUND_BREAKS: Partial<Record<GameId, Partial<Record<AnyFormat, readonly number[] | 'every'>>>> = {
  'crazy-eights': { extended: 'every' }, president: { extended: 'every' },
  // Owner, V0.9.2: eight rounds with a break after each felt like too many.
  'old-maid': { extended: [2, 4, 6] },
  hearts: { standard: 'every', classic: 'every' }, 'hearts-deluxe': { standard: 'every', extended: 'every' },
}
const roundBreak = (game: GameId, format: AnyFormat, round: number) => {
  const after = ROUND_BREAKS[game]?.[format]
  return after === 'every' || !!after?.includes(round)
}

/** `open`: an ad may be requested. `first_match`: the player has not yet completed and left a first match. `used`: this
 * boundary was requested before, was reopened from the save, or had a rewarded ad. Null: no break here. */
export type Break = 'open' | 'first_match' | 'used' | null

export function breakAt(save: SaveData, game: GameId, placement: 'round_continue' | 'match_exit'): Break {
  const match = save.matches[game]
  if (!match) return null
  const over = match.state.phase === 'matchOver'
  if (placement === 'match_exit' ? !over : over || !roundOver(match) || !roundBreak(game, match.format, match.state.round.number)) return null
  // Records count completed matches only, whichever match was started or given up first; this one may be among them.
  if (overall(save).played - (match.matchRewarded ? 1 : 0) <= 0) return 'first_match'
  return match.adBreaksUsed >= match.state.round.number ? 'used' : 'open'
}

/** Uses up the boundary the match stands at; nothing while a round is being played. */
export function spendBreak(save: SaveData, game: GameId): SaveData {
  const match = save.matches[game]
  if (!match || !roundOver(match) || match.adBreaksUsed >= match.state.round.number) return save
  return { ...save, matches: { ...save.matches, [game]: { ...match, adBreaksUsed: match.state.round.number } } }
}

/** The Coins of an open Double Coins offer, or 0. */
export const doubleOffer = (save: SaveData, game: GameId): number => save.matches[game]?.doubleUsed ? 0 : doubleBonus(save, game)

/** An opened ad uses up the offer of exactly its own match. */
export function spendOffer(save: SaveData, game: GameId, matchId: string): SaveData {
  const match = save.matches[game]
  return match?.id !== matchId || match.doubleUsed ? save : { ...save, matches: { ...save.matches, [game]: { ...match, doubleUsed: true } } }
}
