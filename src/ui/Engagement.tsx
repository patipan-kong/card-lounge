import { createContext, useContext } from 'react'
import { number, t } from '../i18n/i18n'
import { missionProgress } from '../profile/engagement'
import { nextGoal, type Goal, type MissionProgress } from '../profile/next-goal'
import type { SaveData } from '../profile/save'
import { GAME_NAME, Modal } from './Overlays'
import type { ItemId } from '../profile/collection'

export const GoalBalance = createContext<number | undefined>(undefined)

function missionText(mission: MissionProgress) {
  return mission.kind === 'matches' ? t('mission.matches', { count: number(mission.target) })
    : t(mission.kind === 'play' ? 'mission.play' : 'mission.win', { game: t(GAME_NAME[mission.game]) })
}

export function Missions({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const progress = missionProgress(save)
  const done = progress.filter(mission => mission.paid).length
  return (
    <Modal title={t('mission.title')} onClose={onClose} className="missions">
      <p className="mission-overall">{t('mission.overall', { done: number(done), total: number(progress.length) })}</p>
      {(['play', 'win', 'matches'] as const).map(kind => (
        <section key={kind}>
          <h3>{t(`mission.group.${kind}`)}</h3>
          <ul className="mission-list">
            {progress.filter(mission => mission.kind === kind).map(mission => (
              <li key={mission.id} className={mission.paid ? 'mission-done' : undefined}>
                <span>{missionText(mission)}</span>
                <span>{mission.paid ? <><span aria-hidden="true">✓ </span>{t('mission.done')}</>
                  : t('mission.progress', { current: number(mission.current), target: number(mission.target) })}</span>
                <span>{t('mission.coins', { coins: number(mission.coins) })}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  )
}

function goalText(goal: Goal, itemName: (id: ItemId) => string) {
  if (goal.kind === 'mission') {
    const { mission } = goal
    return `${missionText(mission)} · ${t('mission.progress', { current: number(mission.current), target: number(mission.target) })}`
  }
  const item = itemName(goal.id)
  if (goal.kind === 'level') return t('goal.level', { item, level: number(goal.level) })
  return goal.remaining ? t('goal.remaining', { item, coins: number(goal.remaining) }) : t('goal.affordable', { item })
}

export function NextGoal({ save, itemName, onOpen }: {
  save: SaveData; itemName: (id: ItemId) => string; onOpen?: (goal: Goal) => void
}) {
  const goal = nextGoal(save, useContext(GoalBalance))
  if (!goal) return null
  const label = <><strong>{t('goal.title')}</strong> <span>{goalText(goal, itemName)}</span></>
  return onOpen
    ? <button type="button" className="next-goal" onClick={() => onOpen(goal)}>{label}</button>
    : <p className="next-goal">{label}</p>
}
