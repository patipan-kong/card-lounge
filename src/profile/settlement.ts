// Pays what a saved match has earned (A-12, A-13, A-64). `settle` is the only place that grants XP and match Coins, and
// `doubleCoins` the only one that grants the advertisement bonus (A-66). Each reads the match in the save, pays only what
// its markers say is unpaid, and returns the profile, Records and markers together, so one write stores them all and
// repeating it changes nothing.
import { matchResult as crazyEightsResult } from '../games/crazy-eights/rules'
import { matchResult as heartsResult } from '../games/hearts/rules'
import { matchResult as oldMaidResult } from '../games/old-maid/rules'
import { matchResult as presidentResult } from '../games/president/rules'
import { matchResult as sumTenResult } from '../games/sum-ten/rules'
import { unlockedBetween } from './collection'
import { levelOf, matchCoins, roundXp } from './economy'
import { recordCompleted } from './records'
import {
  isDynamicGame, type AnyMatch, type Earned, type GameId, type HeartsMatch, type MatchConfig, type OldMaidMatch, type PresidentMatch,
  type SavedMatch, type SaveData, type SumTenMatch,
} from './save'

export const roundOver = (match: { state: { phase: string } }) => ['roundOver', 'handOver', 'matchOver'].includes(match.state.phase)

export function configOf(match: AnyMatch): MatchConfig {
  const game = match.state.game as GameId
  return { game, format: match.format, ...(isDynamicGame(game) ? { playerCount: (match as SumTenMatch).state.playerCount } : {}) }
}

/** Places per seat of a completed match. */
export function placements(game: GameId, match: AnyMatch): number[] {
  switch (game) {
    case 'crazy-eights': return crazyEightsResult((match as SavedMatch).state)!.placements
    case 'president': return presidentResult((match as PresidentMatch).state)!.placements
    case 'hearts':
    case 'hearts-deluxe': return heartsResult((match as HeartsMatch).state)!.placements
    case 'sum-ten': return sumTenResult((match as SumTenMatch).state)!.placements
    case 'old-maid': return oldMaidResult((match as OldMaidMatch).state)
  }
}

const NOTHING: Earned = { roundXp: 0, matchXp: 0, coins: 0, levels: 0, level: 1, last: { xp: 0, levels: 0 } }

/** Pays the match in a game's slot. Returns the same save when nothing is due. */
export function settle(save: SaveData, game: GameId): SaveData {
  const match = save.matches[game]
  if (!match) return save
  const rounds = match.state.round.number - (roundOver(match) ? 0 : 1)
  const unpaid = Math.max(0, rounds - match.roundsRewarded)
  const completes = match.state.phase === 'matchOver' && !match.matchRewarded
  if (!unpaid && !completes) return save

  const config = configOf(match)
  const earned = match.earned ?? NOTHING
  const { profile } = save
  const before = levelOf(profile.xp)
  const roundGain = unpaid * roundXp(config)
  const place = completes ? placements(game, match)[0] : 0
  const coins = completes ? matchCoins(config, place) : 0
  const xp = profile.xp + roundGain + coins
  const level = levelOf(xp), afterRound = levelOf(profile.xp + roundGain)
  const next: SaveData = {
    ...save,
    profile: { ...profile, xp, level, coins: profile.coins + coins },
    matches: { ...save.matches, [game]: {
      ...match, roundsRewarded: match.roundsRewarded + unpaid, matchRewarded: match.matchRewarded || completes,
      earned: {
        roundXp: earned.roundXp + roundGain, matchXp: earned.matchXp + coins, coins: earned.coins + coins,
        levels: earned.levels + level - before, level, unlocked: [...(earned.unlocked ?? []), ...unlockedBetween(before, level)],
        last: { xp: roundGain, levels: afterRound - before, unlocked: unlockedBetween(before, afterRound) },
      },
    } },
  }
  return completes ? recordCompleted(next, game, match.format, place, match.state.scores[0]) : next
}

/** The Coins a Double Coins ad would add to a finished match, or 0 when nothing may be added. */
export function doubleBonus(save: SaveData, game: GameId): number {
  const match = save.matches[game]
  return match?.state.phase === 'matchOver' && match.matchRewarded && !match.coinsDoubled ? match.earned?.coins ?? 0 : 0
}

/** Adds the match Coins once more, for exactly the match the ad was watched for. Coins and marker change together; XP,
 * levels, Records and `earned` stay. Returns the same save when nothing is due. */
export function doubleCoins(save: SaveData, game: GameId, matchId: string): SaveData {
  const match = save.matches[game], bonus = doubleBonus(save, game)
  if (match?.id !== matchId || !bonus) return save
  return {
    ...save, profile: { ...save.profile, coins: save.profile.coins + bonus },
    matches: { ...save.matches, [game]: { ...match, coinsDoubled: true } },
  }
}
