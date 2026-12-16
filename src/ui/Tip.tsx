// A guidance tip shown in place of the turn prompt (V0.5.0). It sits in the normal layout, never over the table, and
// disappears when the player does what it describes or skips the game's tips.
import { useEffect, useReducer, type ReactNode } from 'react'
import { t } from '../i18n/i18n'
import { guideDone, SKIPPED, tipActive, withGuide, type TipId } from '../profile/guidance'
import { getSave, updateSave, type GameId } from '../profile/save'
import { track } from './analytics'

export interface Tip { id: TipId | 'goal'; text: string }

export function Prompt({ game, tip, children }: { game: GameId; tip: Tip | null | false; children: ReactNode }) {
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const shown = tip && tipActive(getSave().profile.guides, game, tip.id) ? tip : null
  useEffect(() => {
    if (!shown || getSave().profile.guides?.[game]) return
    updateSave(save => withGuide(save, game, []), true)
    track(['onboarding_started', { game }])
  }, [shown, game])
  if (!shown) return <>{children}</>
  const skip = () => {
    const learned = getSave().profile.guides?.[game] ?? []
    if (guideDone(game, learned)) return
    updateSave(save => withGuide(save, game, [...learned, SKIPPED]), true)
    track(['onboarding_skipped', { game, learned: learned.length }])
    refresh()
  }
  return (
    <span className="tip" data-tip={shown.id}>
      <span className="tip-text">{shown.text}</span>
      <button type="button" className="tip-skip" onClick={event => { event.stopPropagation(); skip() }}>{t('tip.skip')}</button>
    </span>
  )
}
