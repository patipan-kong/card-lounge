// Joins the game's two kinds of advertisement to the save and to analytics (A-66): an interstitial on the way out of a
// summary or the results, and the optional Double Coins ad on the results. Where they may come up: profile/ad-breaks.ts;
// the request itself: platform/ads.ts.
import { adActive, adSupported, canPlay, requestAd, type AdOutcome, type AdPlacement } from '../platform/ads'
import { persistNow, storageFailed } from '../platform/storage'
import { breakAt, doubleOffer, spendBreak, spendOffer } from '../profile/ad-breaks'
import { overall } from '../profile/records'
import { flushSave, getSave, saveWritable, updateSave, type GameId } from '../profile/save'
import { doubleCoins } from '../profile/settlement'
import { commit, track } from './analytics'

const savingWorks = () => saveWritable() && !storageFailed()

const markBreak = (game: GameId) => updateSave(save => spendBreak(save, game), true)

const unavailable = (placement: AdPlacement, game: GameId, reason: string) => track(['ad_unavailable', { placement, game, reason }])

/** Goes on from a summary or the results, after an interstitial where one belongs. `go` runs exactly once, whatever
 * becomes of the ad; a press while an ad is active, or while the game is paused or hidden, does nothing. */
export function takeBreak(game: GameId | null, placement: 'round_continue' | 'match_exit', go: () => void) {
  if (adActive() || !canPlay()) return
  const at = game && breakAt(getSave(), game, placement)
  if (!game || !at) return go()
  const missing = at !== 'open' ? null : !adSupported('interstitial') ? 'unsupported' : !savingWorks() ? 'unsaved' : null
  const { format } = getSave().matches[game]!
  const opportunity = (result: string) => track(['ad_opportunity', { placement, game, format, result }])
  if (at !== 'open' || missing) {
    opportunity(missing ? 'unavailable' : at)
    if (missing) unavailable(placement, game, missing)
    return go()
  }
  let requested = false
  // The boundary is used up and the platform has the save before the request, so an ad can cost the player nothing.
  void requestAd('interstitial', placement, () => { markBreak(game); return persistNow() }, {
    onRequested: () => { requested = true; opportunity('requested') },
  })?.then(outcome => {
    if (!requested) opportunity('unavailable')
    // `failed` is also how the Bridge holds an ad back to keep its distance: not a fault, and recorded by the Bridge.
    if (outcome !== 'shown' && outcome !== 'failed') unavailable(placement, game, outcome)
    go()
  })
}

/** Leaves the results for the menu, with no interstitial (owner, V0.9.2); like a break, not while an ad is active or the
 * game is paused or hidden. Play Again keeps its break. */
export function leaveResults(go: () => void) {
  if (!adActive() && canPlay()) go()
}

/** Double Coins is offered only where it can be watched and kept. */
export const canDouble = () => adSupported('rewarded') && savingWorks()

const offerData = (game: GameId) => {
  const save = getSave()
  return { game, format: save.matches[game]!.format, coins: save.matches[game]!.earned!.coins, first_match: overall(save).played <= 1 }
}

const shown = new Set<string>()
/** Once per match and session, however often the results are opened. */
export function offerShown(game: GameId) {
  const { id } = getSave().matches[game]!
  if (shown.has(id)) return
  shown.add(id)
  track(['reward_offer_shown', offerData(game)])
}

/** The player asked for the ad. Returns null when nothing was requested. */
export function watchToDouble(game: GameId): Promise<AdOutcome> | null {
  if (adActive() || !canPlay() || !doubleOffer(getSave(), game) || !canDouble()) return null
  const { id } = getSave().matches[game]!, data = offerData(game)
  track(['reward_offer_clicked', data])
  return requestAd('rewarded', 'double_coins', () => { flushSave(); return persistNow() }, {
    // A real request takes the place of the interstitial on leaving these results, whatever becomes of it; a skipped one
    // does not. A reload needs no mark: reopened results have no interstitial.
    onRequested: () => {
      markBreak(game)
      void persistNow()
    },
    onOpened: () => {
      updateSave(save => spendOffer(save, game, id), true)
      void persistNow()
    },
    onRewarded: () => {
      commit(save => {
        const paid = doubleCoins(save, game, id)
        return { save: paid, events: paid === save ? [] : [['reward_granted', data]] }
      }, true)
      void persistNow()
    },
  })?.then(outcome => {
    if (outcome !== 'shown') unavailable('double_coins', game, outcome)
    return outcome
  }) ?? null
}

/** For tests. */
export const resetAdFlow = () => shown.clear()
