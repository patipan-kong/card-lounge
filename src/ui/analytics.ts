// Sends the game's own events through the Bridge (docs/analytics.md). The Bridge already records sessions, play time,
// game_ready and advertisements; those are not repeated here. In-memory only: nothing here is saved.
import { sendAnalytics } from '../platform/bridge'
import { persistNow } from '../platform/storage'
import type { JourneyEvent } from '../profile/journey'
import { getSave, updateSave, type SaveData } from '../profile/save'

let readyAt: number | null = null
let startedAt: number | null = null
let matchesStarted = 0
const games = new Set<unknown>()

const now = () => Math.round(performance.now())
/** Whole seconds, capped so that a tab left open does not distort the averages. */
const since = (from: number) => Math.min(3600, Math.round((now() - from) / 1000))

export function markReady() { readyAt ??= now() }
/** The player resumed or left: the next first action no longer measures the time from a fresh start. */
export function forgetStart() { startedAt = null }

const FIRST_ACTION = 'first_human_action'

/**
 * Applies a pure step over the save, then reports what it stood for. The first action of a match is written at once:
 * otherwise a page closed before the next write would restore a match that reports it again.
 */
export function commit(step: (save: SaveData) => { save: SaveData; events: JourneyEvent[] }, meaningful: boolean) {
  const { save, events } = step(getSave())
  updateSave(() => save, meaningful || events.some(([name]) => name === FIRST_ACTION))
  track(...events)
}

export function track(...events: JourneyEvent[]) {
  // Times and counts are taken now, even when sending waits.
  const ready: JourneyEvent[] = []
  for (const [name, data] of events) {
    let extra = {}
    if (name === 'match_started') {
      games.add(data.game)
      matchesStarted++
      extra = { session_match: Math.min(matchesStarted, 20), session_games: games.size, ...(readyAt === null ? {} : { ready_seconds: since(readyAt) }) }
      startedAt = now()
    } else if (name === FIRST_ACTION) {
      extra = { ...(startedAt === null ? {} : { start_seconds: since(startedAt) }), ...(readyAt === null ? {} : { ready_seconds: since(readyAt) }) }
      startedAt = null
    }
    ready.push([name, { ...data, ...extra }])
  }
  const send = () => { for (const [name, data] of ready) sendAnalytics(name, data) }
  // Bridge storage queues writes, so the first action waits until its save is handed over. After a failure or the time
  // limit it is sent anyway: a player without working storage still counts.
  if (ready.some(([name]) => name === FIRST_ACTION)) void persistNow().then(send)
  else send()
}

/** For tests. */
export function resetAnalytics() {
  readyAt = startedAt = null
  matchesStarted = 0
  games.clear()
}
