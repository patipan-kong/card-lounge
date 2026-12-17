import { createContext, useContext, useState } from 'react'
import { number, t } from '../i18n/i18n'
import { missionProgress } from '../profile/engagement'
import { nextGoal, type Goal, type MissionProgress } from '../profile/next-goal'
import type { GameId, SaveData } from '../profile/save'
import { gameIcon } from './art'
import { Coins } from './Coins'
import { Icon } from './Icon'
import { GAME_NAME, Modal } from './Overlays'
import type { ItemId } from '../profile/collection'

export const GoalBalance = createContext<number | undefined>(undefined)

function missionText(mission: MissionProgress) {
  return mission.kind === 'matches' ? t('mission.matches', { count: number(mission.target) })
    : t(mission.kind === 'play' ? 'mission.play' : 'mission.win', { game: t(GAME_NAME[mission.game]) })
}

export type MissionKind = MissionProgress['kind']
const KINDS: readonly MissionKind[] = ['play', 'win', 'matches']

const Bar = ({ value, max, label }: { value: number; max: number; label: string }) => (
  <span className="progress-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ width: `${value / max * 100}%` }} /></span>
)

/** One mission as a card. The tab says what to do and its note says how, so the card names only the game or the number. */
function MissionCard({ mission }: { mission: MissionProgress }) {
  const { current, target, paid } = mission
  const state = paid ? 'received' : current >= target ? 'completed' : 'todo'
  const name = mission.kind === 'matches' ? t('mission.count', { count: number(target) }) : t(GAME_NAME[mission.game])
  return (
    <li data-state={state} data-game={mission.kind === 'matches' ? undefined : mission.game}>
      {mission.kind === 'matches' ? <span className="mission-icon"><Icon name="trophy" /></span>
        : <img className="mission-icon" src={gameIcon(mission.game)} alt="" draggable={false} />}
      <b className="mission-name">{name}</b>
      {mission.kind === 'matches' && <span className="mission-progress"><Bar value={current} max={target} label={name} />{t('mission.progress', { current: number(current), target: number(target) })}</span>}
      <Coins amount={mission.coins} plus />
      <span className="mission-state">{t(`mission.state.${state}`)}</span>
    </li>
  )
}

/** Rewards arrive on their own, so there is nothing to claim here. Opened from the Next Goal it shows that mission's tab. */
export function Missions({ save, order, initial, onClose }: { save: SaveData; order: readonly GameId[]; initial?: MissionKind; onClose: () => void }) {
  const progress = missionProgress(save)
  const groups = KINDS.map(kind => {
    const list = kind === 'matches' ? progress.filter(mission => mission.kind === kind)
      : order.flatMap(game => progress.filter(mission => mission.kind === kind && mission.game === game))
    return { kind, list, done: list.filter(mission => mission.current >= mission.target).length }
  })
  const done = groups.reduce((sum, group) => sum + group.done, 0)
  const [tab, setTab] = useState<MissionKind>(() => initial ?? groups.find(group => group.done < group.list.length)?.kind ?? 'play')
  const overall = t('mission.overall', { done: number(done), total: number(progress.length) })
  return (
    <Modal title={t('mission.title')} onClose={onClose} className="missions tabbed">
      <div className="mission-overall"><Bar value={done} max={progress.length} label={t('mission.title')} /><span>{overall}</span></div>
      <div className="segmented" role="radiogroup" aria-label={t('mission.title')}>
        {groups.map(({ kind, list, done }) => (
          <button key={kind} type="button" role="radio" aria-checked={tab === kind} className={tab === kind ? 'selected' : ''} onClick={() => setTab(kind)}>
            <span>{t(`mission.group.${kind}`)}</span> <small>{t('mission.progress', { current: number(done), target: number(list.length) })}</small>
          </button>
        ))}
      </div>
      <div key={tab} className="modal-body" tabIndex={0} role="region" aria-label={t(`mission.group.${tab}`)}>
        <ul className="mission-list" data-tab={tab}>
          {groups.find(group => group.kind === tab)!.list.map(mission => <MissionCard key={mission.id} mission={mission} />)}
        </ul>
        <p className="note">{t(`mission.note.${tab}`)}</p>
      </div>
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
