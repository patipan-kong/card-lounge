import { ITEMS, owns, sourceOf, type ItemId } from './collection'
import { levelOf } from './economy'
import { missionProgress } from './engagement'
import { isAvailable } from './pending-art'
import type { SaveData } from './save'

export type MissionProgress = ReturnType<typeof missionProgress>[number]
export type Goal =
  | { kind: 'mission'; mission: MissionProgress }
  | { kind: 'level'; id: ItemId; level: number }
  | { kind: 'coins'; id: ItemId; price: number; remaining: number }

export function nextGoal(save: SaveData, previousBalance = save.profile.coins): Goal | undefined {
  const unfinished = missionProgress(save).filter(mission => !mission.paid && mission.current < mission.target)
  const milestone = unfinished.find(mission => mission.kind === 'matches')
  const first = unfinished.find(mission => mission.id === 'play:crazy-eights')
  const missionGoal = (mission: MissionProgress): Goal => ({ kind: 'mission', mission })
  if (first && milestone?.current === 0) return missionGoal(first)
  if (milestone && milestone.target - milestone.current <= 2) return missionGoal(milestone)

  const { profile } = save
  const level = levelOf(profile.xp)
  const available = Object.values(ITEMS).flat().filter(id => isAvailable(id) && !owns(profile, id))
  const coinGoals = available.flatMap(id => {
    const source = sourceOf(id)
    return source.type === 'coins' ? [{ kind: 'coins' as const, id, price: source.price, remaining: Math.max(0, source.price - profile.coins) }] : []
  }).sort((a, b) => a.price - b.price)
  const levelGoals = available.flatMap(id => {
    const source = sourceOf(id)
    return source.type === 'level' ? [{ kind: 'level' as const, id, level: source.level }] : []
  }).sort((a, b) => a.level - b.level)

  const closePurchase = coinGoals.find(goal => goal.remaining > 0 && goal.remaining <= 100 && profile.coins * 5 >= goal.price * 4)
  if (closePurchase) return closePurchase
  if (levelGoals[0]?.level === level + 1) return levelGoals[0]

  const gameMission = unfinished.find(mission => mission.kind === 'play') ?? unfinished.find(mission => mission.kind === 'win')
  if (gameMission) return missionGoal(gameMission)
  const affordable = coinGoals.find(goal => !goal.remaining && goal.price > previousBalance)
  if (affordable) return affordable
  if (milestone) return missionGoal(milestone)
  return levelGoals[0] ?? coinGoals.find(goal => goal.remaining > 0) ?? coinGoals[0]
}
