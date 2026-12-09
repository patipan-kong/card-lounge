export const PLAYER_COUNTS = [3, 4, 5, 6] as const
export type PlayerCount = typeof PLAYER_COUNTS[number]
export const FORMATS = ['standard', 'extended'] as const
export type Format = typeof FORMATS[number]
export const ROUNDS: Record<Format, number> = { standard: 5, extended: 8 }
export const DEFAULT_CONFIG = { playerCount: 4, format: 'standard' } as const
export interface Config { playerCount: PlayerCount; format: Format }
