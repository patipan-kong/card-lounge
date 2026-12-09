import type { Card } from '../../core/cards'

import type { Config } from '../../match/dynamic-config'
export { DEFAULT_CONFIG, FORMATS, PLAYER_COUNTS, ROUNDS } from '../../match/dynamic-config'
export type { Config, Format, PlayerCount } from '../../match/dynamic-config'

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
