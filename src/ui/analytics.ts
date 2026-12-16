// Sends the game's own events through the Bridge (docs/analytics.md). The Bridge already records sessions, play time,
// game_ready and advertisements; those are not repeated here. In-memory only: nothing here is saved.
import { sendAnalytics } from '../platform/bridge'
import type { JourneyEvent } from '../profile/journey'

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

export function track(...events: JourneyEvent[]) {
  for (const [name, data] of events) {
    let extra = {}
    if (name === 'match_started') {
      games.add(data.game)
      matchesStarted++
      extra = { session_match: Math.min(matchesStarted, 20), session_games: games.size, ...(readyAt === null ? {} : { ready_seconds: since(readyAt) }) }
      startedAt = now()
    } else if (name === 'first_human_action') {
      extra = { ...(startedAt === null ? {} : { start_seconds: since(startedAt) }), ...(readyAt === null ? {} : { ready_seconds: since(readyAt) }) }
      startedAt = null
    }
    sendAnalytics(name, { ...data, ...extra })
  }
}

/** For tests. */
export function resetAnalytics() {
  readyAt = startedAt = null
  matchesStarted = 0
  games.clear()
}
