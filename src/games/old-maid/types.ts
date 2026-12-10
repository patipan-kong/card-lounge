import type { Card } from '../../core/cards'

export type { Config, PlayerCount } from '../../match/dynamic-config'
import type { Config } from '../../match/dynamic-config'

export type Pair = [Card, Card]
export interface RoundResult { loser: number; queen: Card }
export interface RoundState {
  number: number
  start: number
  turn: number
  target: number | null
  phase: 'initial' | 'draw' | 'pair' | 'done'
  hands: Card[][]
  pairs: Pair[]
  turns: number
}

export interface MatchState extends Config {
  game: 'old-maid'
  seed: number
  rng: number
  aiRng: number
  /** Absent in saves from before AI hand reshuffling. */
  handRng?: number
  phase: 'playing' | 'roundOver' | 'matchOver'
  scores: number[]
  history: RoundResult[]
  round: RoundState
}

export type Action =
  | { type: 'draw'; seat: number; target: number; index: number }
  | { type: 'discard'; seat: number; cards: Pair }
  | { type: 'swap'; seat: number; cards: Pair }
  | { type: 'nextRound' }

export type GameEvent = { type: 'deal' | 'roundEnd' }
export interface PlayerView {
  seat: number
  hand: readonly Card[]
  phase: RoundState['phase']
  draw: { target: number; count: number } | null
}
