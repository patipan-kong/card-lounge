// The player's path between matches (V0.5.0): what the title screen offers first, and which analytics events a change
// in a match stands for. Pure functions over the save, so reloads cannot repeat an event: an event belongs to a
// transition, and a loaded match has already made its past transitions.
import { guideDone, learnedTip, withGuide, type HumanAction } from './guidance'
import { settleMissions } from './engagement'
import { levelOf } from './economy'
import { recordAbandoned } from './records'
import { GAME_IDS, type AnyMatch, type GameId, type MatchConfig, type SaveData, type StartSource } from './save'
import { configOf, placements, roundOver, settle } from './settlement'

export { configOf }

export type EventData = Record<string, string | number | boolean>
export type JourneyEvent = [name: string, data: EventData]

export const inProgress = (match: AnyMatch | undefined): match is AnyMatch => !!match && match.state.phase !== 'matchOver'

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

/** Where in which match, as one value, because Playgama counts one field at a time: `hearts/quick/2`, `old-maid/standard/6p/3`.
 * The round stops at 20 (20 or later): matches played to a score have no last round, and the list must stay bounded. */
export function stageOf(match: AnyMatch): string {
  const { game, format, playerCount } = configOf(match)
  return [game, format, ...(playerCount ? [`${playerCount}p`] : []), Math.min(match.state.round.number, 20)].join('/')
}

/** Adds play time to the match in a slot. A match whose earlier time is unknown stays without one. */
export function addActiveTime(save: SaveData, game: GameId, ms: number): SaveData {
  const match = save.matches[game]
  return match?.activeMs === undefined || !inProgress(match) ? save : withMatch(save, game, { ...match, activeMs: match.activeMs + ms })
}

/** The match's active time from its start until now: cumulative, so a later event of the same match contains it again. */
const activeSeconds = ({ activeMs }: AnyMatch): EventData => activeMs === undefined ? {} : { active_seconds: Math.round(activeMs / 1000) }

/** The player goes to the lobby; the match stays in its slot and can be resumed. */
export const leaveEvents = (save: SaveData, game: GameId): JourneyEvent[] => {
  const match = save.matches[game]
  return inProgress(match) ? [['match_left', { ...matchData(save, configOf(match)), round: match.state.round.number, stage: stageOf(match), ...activeSeconds(match) }]] : []
}

/** A new match replaces whatever is in its slot; a match still in progress there is abandoned (A-29), which keeps its
 * round XP and ends the streak of its format. */
export function startMatch(save: SaveData, match: AnyMatch, source: StartSource): { save: SaveData; events: JourneyEvent[] } {
  const config = configOf(match)
  const { game, playerCount } = config
  const events: JourneyEvent[] = []
  const old = save.matches[game]
  if (inProgress(old)) {
    events.push(['match_abandoned', { ...matchData(save, configOf(old)), round: old.state.round.number, stage: stageOf(old), ...activeSeconds(old) }])
    save = recordAbandoned(save, game, old.format)
  }
  const first = isNewPlayer(save)
  events.push(['match_started', { ...matchData(save, config), source, first_match: first, stage: stageOf(match) }])
  const next = touched(withMatch(save, game, { ...match, activeMs: 0, track: { source, first, acted: false } }), game)
  return {
    save: { ...next, profile: { ...next.profile, lastFormat: { ...next.profile.lastFormat, [game]: match.format },
      ...(game === 'sum-ten' ? { sumTenPlayers: playerCount } : game === 'old-maid' ? { oldMaidPlayers: playerCount } : {}) } },
    events,
  }
}

/** Confirming a summary and rearranging an Old Maid hand are not play. */
const NOT_PLAY = ['nextRound', 'nextHand', 'swap']

/** `level_up` when a payment raised the level, once for however many levels. */
const levelUp = (before: SaveData, after: SaveData, game: GameId): JourneyEvent[] =>
  levelOf(after.profile.xp) > levelOf(before.profile.xp) ? [['level_up', { level: levelOf(after.profile.xp), game }]] : []

/** Pays what one slot, or every slot, still owes the player. Every slot when the save is loaded: matches from before 0.6.0
 * have never been paid. */
export function payMatches(save: SaveData, games: readonly GameId[] = GAME_IDS): { save: SaveData; events: JourneyEvent[] } {
  const events: JourneyEvent[] = []
  for (const game of games) {
    const paid = settle(save, game)
    events.push(...levelUp(save, paid, game))
    save = paid
  }
  return { save, events }
}

function missionEvents(rewards: ReturnType<typeof settleMissions>['rewards'], source: 'historical' | 'match'): JourneyEvent[] {
  return rewards.map(({ id, coins }) => ['mission_completed', { mission_id: id, coins, source }])
}

export function settleOnLoad(save: SaveData, allowMissions: boolean) {
  const paid = payMatches(save)
  if (!allowMissions) return { ...paid, missionCoins: 0 }
  const missions = settleMissions(paid.save)
  return { save: missions.save, events: [...paid.events, ...missionEvents(missions.rewards, 'historical')], missionCoins: missions.coins }
}

/** Applies one step of a match to the save. `action` is what the human did, or null for an AI or automatic step. A step of a
 * match no longer in its slot (replaced, abandoned or closed) changes nothing: only `startMatch` fills a slot (review P2-02). */
export function recordStep(save: SaveData, game: GameId, match: AnyMatch, action: HumanAction | null, allowMissions = false): { save: SaveData; events: JourneyEvent[] } {
  const before = save.matches[game]
  if (before?.id !== match.id) return { save, events: [] }
  // The table's copy of the match may predate `track` changes, so the saved copy decides.
  let track = before.track ?? match.track
  const events: JourneyEvent[] = []
  const data = matchData(save, configOf(match))
  let next = save
  if (action && before.state !== match.state && !NOT_PLAY.includes(action.type)) {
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
  if (!roundOver(before) && roundOver(match)) {
    events.push(['round_completed', { ...data, round: match.state.round.number, stage: stageOf(match) }])
    if (match.state.phase === 'matchOver') {
      const places = placements(game, match)
      events.push(['match_completed', { ...data, rounds: match.state.round.number, place: places[0],
        shared: places.filter(place => place === places[0]).length > 1, ...(track ? { source: track.source, first_match: track.first } : {}),
        stage: stageOf(match), ...activeSeconds(before) }])
      next = { ...next, profile: { ...next.profile, lastCompleted: configOf(match) } }
    }
  }
  // The table's copy knows nothing of payments and advertisements either: the saved match alone says what is used up.
  const paid = { roundsRewarded: before.roundsRewarded, matchRewarded: before.matchRewarded, coinsDoubled: before.coinsDoubled,
    adBreaksUsed: before.adBreaksUsed, ...(before.missionCoins ? { missionCoins: before.missionCoins } : {}), ...(before.doubleUsed ? { doubleUsed: before.doubleUsed } : {}), ...(before.earned ? { earned: before.earned } : {}),
    ...(before.activeMs === undefined ? {} : { activeMs: before.activeMs }) }
  const settled = payMatches(withMatch(next, game, { ...match, ...paid, ...(track ? { track } : {}) } as AnyMatch), [game])
  if (!allowMissions || before.matchRewarded || !settled.save.matches[game]?.matchRewarded) {
    return { save: settled.save, events: [...events, ...settled.events] }
  }
  const missions = settleMissions(settled.save)
  const awarded = missions.save.matches[game]!
  return {
    save: missions.coins ? withMatch(missions.save, game, { ...awarded, missionCoins: missions.coins }) : missions.save,
    events: [...events, ...settled.events, ...missionEvents(missions.rewards, 'match')],
  }
}
