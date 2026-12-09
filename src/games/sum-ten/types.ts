import type { Card } from '../../core/cards'

export const PLAYER_COUNTS = [3, 4, 5, 6] as const
export type PlayerCount = typeof PLAYER_COUNTS[number]
export const FORMATS = ['standard', 'extended'] as const
export type Format = typeof FORMATS[number]
export const ROUNDS: Record<Format, number> = { standard: 5, extended: 8 }
export const DEFAULT_CONFIG = { playerCount: 4, format: 'standard' } as const
export interface Config { playerCount: PlayerCount; format: Format }

export type Pair = [Card, Card]
export interface RoundResult { winner: number; indicator: Card; pairs: Pair[] }

export interface RoundState {
  number: number
  start: number
  turn: number
  phase: 'draw' | 'discard'
  hands: Card[][]
  stock: Card[]
  discard: Card[]
  indicator: Card
  drawn: { source: 'stock' | 'take'; card: Card } | null
  turns: number
}

export interface MatchState extends Config {
  game: 'sum-ten'
  seed: number
  rng: number
  aiRng: number
  phase: 'playing' | 'roundOver' | 'matchOver'
  scores: number[]
  history: RoundResult[]
  round: RoundState
}

export type Action =
  | { type: 'draw' | 'take' | 'knock'; seat: number }
  | { type: 'discard'; seat: number; card: Card }
  | { type: 'nextRound' }

export type GameEvent = { type: 'deal' | 'roundEnd' | 'recycle' }

export interface PlayerView {
  seat: number
  hand: Card[]
  handSizes: number[]
  indicator: Card
  stockSize: number
  discard: Card[]
  drawn: RoundState['drawn']
  turn: number
  legal: Action[]
}
