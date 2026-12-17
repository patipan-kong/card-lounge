// Active play time of the match at the table (docs/analytics.md → Active play time). The clock runs only while a round can
// be played: useMatch stops it for a pause, a hidden page, an ad, the menu and the summaries. It is monotonic, so a changed
// system clock does not matter. The save holds the total; this holds only what has passed since it was last added there.
import { addActiveTime } from '../profile/journey'
import { flushSave, getSave, updateSave, type GameId, type SaveData } from '../profile/save'

let game: GameId | null = null
let since: number | null = null
let waiting = 0

/** A table opens: nothing left over from another match may count for it. */
export function openPlayClock(id: GameId) {
  game = id
  since = null
  waiting = 0
}

export function runPlayClock(on: boolean) {
  const now = performance.now()
  if (since !== null) waiting += now - since
  since = on ? now : null
}

/** Moves the time since the last call into the match in the save, so every moment is added once. */
export function withPlayTime(save: SaveData): SaveData {
  runPlayClock(since !== null)
  const ms = Math.floor(waiting)
  if (!game || !ms) return save
  waiting -= ms
  return addActiveTime(save, game, ms)
}

/** Writes storage at the moments when the page may not come back, with the time played until now. */
export function saveNow() {
  const save = withPlayTime(getSave())
  if (save !== getSave()) updateSave(() => save, false)
  flushSave()
}
