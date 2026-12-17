import { overall, playedIn, recordOf } from './records'
import { GAME_FORMATS, GAME_IDS, type GameId, type SaveData } from './save'

const WIN_COINS = { 'crazy-eights': 50, president: 75, hearts: 100, 'hearts-deluxe': 100, 'sum-ten': 50, 'old-maid': 75 }
export type MissionId = `play:${GameId}` | `win:${GameId}` | 'matches:10' | 'matches:20' | 'matches:50'
export type Mission =
  | { id: MissionId; kind: 'play' | 'win'; game: GameId; target: 1; coins: number }
  | { id: MissionId; kind: 'matches'; target: number; coins: number }
export interface Engagement {
  lastDailyUtcDay?: number | null
  paidMissions: MissionId[]
}
export const DAY_MS = 86_400_000
export const DAILY_COINS = 50

export function missions(): Mission[] {
  return [
    ...GAME_IDS.map((game): Mission => ({ id: `play:${game}`, kind: 'play', game, target: 1, coins: 25 })),
    ...GAME_IDS.map((game): Mission => ({ id: `win:${game}`, kind: 'win', game, target: 1, coins: WIN_COINS[game] })),
    { id: 'matches:10', kind: 'matches', target: 10, coins: 200 },
    { id: 'matches:20', kind: 'matches', target: 20, coins: 400 },
    { id: 'matches:50', kind: 'matches', target: 50, coins: 800 },
  ]
}

export function missionProgress(save: SaveData) {
  const played = overall(save).played
  return missions().map(mission => {
    const current = mission.kind === 'matches' ? played : GAME_FORMATS[mission.game].reduce((sum, format) => {
      const record = recordOf(save, mission.game, format)
      return sum + (mission.kind === 'play' ? playedIn(record) : record.places[0])
    }, 0)
    const paid = save.profile.engagement?.paidMissions.includes(mission.id) ?? false
    return { ...mission, current: paid ? mission.target : Math.min(current, mission.target), paid }
  })
}

const validDay = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 18_262 && value < 2_932_897

/** Repair a damaged ledger without paying uncertain historical rewards again. */
export function readEngagement(save: SaveData, value: unknown): Engagement | undefined {
  if (value === undefined) return undefined
  const data = value && typeof value === 'object' && !Array.isArray(value) ? value as Partial<Engagement> : null
  const ids = new Set(missions().map(mission => mission.id))
  const ledger = data?.paidMissions
  const paid = new Set(Array.isArray(ledger) ? ledger.filter(id => ids.has(id)) : [])
  if (!Array.isArray(ledger) || ledger.some(id => !ids.has(id))) {
    for (const mission of missionProgress(save)) if (mission.current >= mission.target) paid.add(mission.id)
  }
  const day = data?.lastDailyUtcDay
  return { paidMissions: [...paid], ...(data && day === undefined ? {} : { lastDailyUtcDay: validDay(day) ? day : null }) }
}

export function settleMissions(save: SaveData) {
  const rewards = missionProgress(save).filter(({ paid, current, target }) => !paid && current >= target)
  const coins = rewards.reduce((sum, reward) => sum + reward.coins, 0)
  if (!coins || !Number.isSafeInteger(save.profile.coins + coins)) return { save, rewards: [], coins: 0 }
  return {
    save: { ...save, profile: { ...save.profile, coins: save.profile.coins + coins, engagement: {
      ...save.profile.engagement, paidMissions: [...(save.profile.engagement?.paidMissions ?? []), ...rewards.map(reward => reward.id)],
    } } },
    rewards, coins,
  }
}

export function settleDaily(save: SaveData, day: number) {
  const before = save.profile.engagement?.lastDailyUtcDay
  if (!validDay(day) || (before != null && day <= before) || !Number.isSafeInteger(save.profile.coins + DAILY_COINS)) return { save, coins: 0 }
  // When the previous day is damaged, observe a trusted day before awarding again.
  const coins = before === null ? 0 : DAILY_COINS
  return { coins, save: { ...save, profile: { ...save.profile, coins: save.profile.coins + coins, engagement: {
    paidMissions: save.profile.engagement?.paidMissions ?? [], lastDailyUtcDay: day,
  } } } }
}
