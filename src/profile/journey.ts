// The player's path between matches (V0.5.0): what the title screen offers first, and which analytics events a change
// in a match stands for. Pure functions over the save, so reloads cannot repeat an event: an event belongs to a
// transition, and a loaded match has already made its past transitions.
import { matchResult as crazyEightsResult } from '../games/crazy-eights/rules'
import { matchResult as heartsResult } from '../games/hearts/rules'
import { matchResult as oldMaidResult } from '../games/old-maid/rules'
import { matchResult as presidentResult } from '../games/president/rules'
import { matchResult as sumTenResult } from '../games/sum-ten/rules'
import { guideDone, learnedTip, withGuide, type HumanAction } from './guidance'
import {
  GAME_IDS, isDynamicGame, type AnyMatch, type GameId, type HeartsMatch, type MatchConfig, type OldMaidMatch,
  type PresidentMatch, type SavedMatch, type SaveData, type StartSource, type SumTenMatch,
} from './save'

export type EventData = Record<string, string | number | boolean>
export type JourneyEvent = [name: string, data: EventData]

export const inProgress = (match: AnyMatch | undefined): match is AnyMatch => !!match && match.state.phase !== 'matchOver'

export function configOf(match: AnyMatch): MatchConfig {
  const game = match.state.game as GameId
  return { game, format: match.format, ...(isDynamicGame(game) ? { playerCount: (match as SumTenMatch).state.playerCount } : {}) }
}

export type HomeAction =
  | { mode: 'continue'; config: MatchConfig; match: AnyMatch }
  | { mode: 'again' | 'new'; config: MatchConfig }

export const FIRST_MATCH: MatchConfig = { game: 'crazy-eights', format: 'quick' }

/** The title screen's primary action. It starts a match only when none is in progress, so it cannot replace one. */
export function homeAction(save: SaveData): HomeAction {
  // Saves from before 0.5.0 have no `recent`; they fall back to the picker order.
  const game = [...(save.profile.recent ?? []), ...GAME_IDS].find(id => inProgress(save.matches[id]))
  if (game) return { mode: 'continue', config: configOf(save.matches[game]!), match: save.matches[game]! }
  const finished = GAME_IDS.find(id => save.matches[id])
  const last = save.profile.lastCompleted ?? (finished && configOf(save.matches[finished]!))
  return last ? { mode: 'again', config: last } : { mode: 'new', config: FIRST_MATCH }
}

/** True until the player has started any match, in this version or an earlier one. */
export const isNewPlayer = (save: SaveData) =>
  !save.profile.lastCompleted && Object.keys(save.profile.lastFormat).length === 0 && !GAME_IDS.some(id => save.matches[id])

export const withMatch = (save: SaveData, game: GameId, match: AnyMatch | undefined): SaveData => {
  const matches: Record<string, AnyMatch | undefined> = { ...save.matches }
  if (match) matches[game] = match
  else delete matches[game]
  return { ...save, matches: matches as SaveData['matches'] }
}

/** Closes a finished match's results. Completion already recorded `lastCompleted`; only a match finished before 0.5.0 lacks
 * it, and an older result must not replace a newer completion. */
export const dismissResult = (save: SaveData, game: GameId): SaveData => {
  const match = save.matches[game]
  const lastCompleted = save.profile.lastCompleted ?? (match && configOf(match))
  return withMatch(lastCompleted ? { ...save, profile: { ...save.profile, lastCompleted } } : save, game, undefined)
}

/** Marks a game as the most recently played. */
export const touched = (save: SaveData, game: GameId): SaveData =>
  ({ ...save, profile: { ...save.profile, recent: [game, ...(save.profile.recent ?? []).filter(id => id !== game)] } })

export function matchData(save: SaveData, config: MatchConfig): EventData {
  return { game: config.game, format: config.format, players: config.playerCount ?? 4, speed: save.profile.settings.speed }
}

/** A new match replaces whatever is in its slot; a match still in progress there is abandoned (A-29). */
export function startMatch(save: SaveData, match: AnyMatch, source: StartSource): { save: SaveData; events: JourneyEvent[] } {
  const config = configOf(match)
  const { game, playerCount } = config
  const events: JourneyEvent[] = []
  const old = save.matches[game]
  if (inProgress(old)) events.push(['match_abandoned', { ...matchData(save, configOf(old)), round: old.state.round.number }])
  const first = isNewPlayer(save)
  events.push(['match_started', { ...matchData(save, config), source, first_match: first }])
  const next = touched(withMatch(save, game, { ...match, track: { source, first, acted: false } }), game)
  return {
    save: { ...next, profile: { ...next.profile, lastFormat: { ...next.profile.lastFormat, [game]: match.format },
      ...(game === 'sum-ten' ? { sumTenPlayers: playerCount } : game === 'old-maid' ? { oldMaidPlayers: playerCount } : {}) } },
    events,
  }
}

function placements(game: GameId, match: AnyMatch): number[] {
  switch (game) {
    case 'crazy-eights': return crazyEightsResult((match as SavedMatch).state)!.placements
    case 'president': return presidentResult((match as PresidentMatch).state)!.placements
    case 'hearts':
    case 'hearts-deluxe': return heartsResult((match as HeartsMatch).state)!.placements
    case 'sum-ten': return sumTenResult((match as SumTenMatch).state)!.placements
    case 'old-maid': return oldMaidResult((match as OldMaidMatch).state)
  }
}

const roundOver = (match: AnyMatch) => ['roundOver', 'handOver', 'matchOver'].includes(match.state.phase)
/** Confirming a summary and rearranging an Old Maid hand are not play. */
const NOT_PLAY = ['nextRound', 'nextHand', 'swap']

/** Applies one step of a match to the save. `action` is what the human did, or null for an AI or automatic step. */
export function recordStep(save: SaveData, game: GameId, match: AnyMatch, action: HumanAction | null): { save: SaveData; events: JourneyEvent[] } {
  const stored = save.matches[game]
  const before = stored?.id === match.id ? stored : undefined
  // The table's copy of the match may predate `track` changes, so the saved copy decides.
  let track = before?.track ?? match.track
  const events: JourneyEvent[] = []
  const data = matchData(save, configOf(match))
  let next = save
  if (action && before && before.state !== match.state && !NOT_PLAY.includes(action.type)) {
    // Matches saved before 0.5.0 have no `track`: whether the player has already acted is unknown, so nothing is sent.
    if (track && !track.acted) {
      track = { ...track, acted: true }
      events.push(['first_human_action', { ...data, source: track.source, first_match: track.first, action: action.type }])
    }
    const tip = learnedTip(game, before.state, action)
    const learned = save.profile.guides?.[game] ?? []
    if (tip && !guideDone(game, learned) && !learned.includes(tip)) {
      next = withGuide(next, game, [...learned, tip])
      if (guideDone(game, [...learned, tip])) events.push(['onboarding_completed', { game }])
    }
  }
  if (before && !roundOver(before) && roundOver(match)) {
    events.push(['round_completed', { ...data, round: match.state.round.number }])
    if (match.state.phase === 'matchOver') {
      const places = placements(game, match)
      events.push(['match_completed', { ...data, rounds: match.state.round.number, place: places[0],
        shared: places.filter(place => place === places[0]).length > 1, ...(track ? { source: track.source, first_match: track.first } : {}) }])
      next = { ...next, profile: { ...next.profile, lastCompleted: configOf(match) } }
    }
  }
  return { save: withMatch(next, game, track ? { ...match, track } : match), events }
}
