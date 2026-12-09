import type { Card } from '../../core/cards'
import type { Seat } from '../../match/result'

export type Format = 'quick' | 'standard' | 'extended'
export const FORMATS: readonly Format[] = ['quick', 'standard', 'extended']
/** PR-16 */
export const ROUNDS: Record<Format, number> = { quick: 3, standard: 5, extended: 8 }
/** PR-1 */
export const HAND_SIZE = 13
/** PR-12: points by finishing position (1st, 2nd, 3rd, 4th). */
export const ROUND_POINTS = [3, 2, 1, 0] as const
/** Simulator diagnostic (docs/rules/president.md → Termination); the live game has no cap. */
export const ACTION_CAP = 500

/** One combination laid on the pile. */
export interface Play { seat: Seat; cards: Card[] }

/** One card movement of the exchange (PR-13). `step` is 1–4 in the rule's order. */
export interface Transfer { step: 1 | 2 | 3 | 4; from: Seat; to: Seat; cards: Card[] }

export interface RoundState {
  /** 1-based round number within the match. */
  number: number
  hands: Card[][]
  /** The previous round's finishing order (1st → 4th), which sets the exchange roles; null in round 1. */
  roles: Seat[] | null
  /** Exchange transfers made this round, in order. */
  transfers: Transfer[]
  /** The current pile, oldest first; the last play is the combination to beat. Empty when a new pile starts. */
  pile: Play[]
  /** Seats that passed on the current pile (PR-7); cleared with the pile. */
  passed: boolean[]
  /** Seat to act: the giver during the exchange, the player to lead or follow during play. */
  turn: Seat
  /** Every play of the round, in order (public information). */
  played: Play[]
  /** Seats that have emptied their hands, in finishing order (PR-10). */
  finished: Seat[]
  /** Plays and passes this round, for the simulator's cap. */
  actions: number
  end: RoundEnd | null
}

export interface RoundEnd {
  /** Finishing order, 1st → 4th. */
  order: Seat[]
  /** Points scored this round per seat (PR-12). */
  points: number[]
}

export interface MatchState {
  game: 'president'
  format: Format
  seed: number
  /** Deal stream RNG state. */
  rng: number
  /** AI stream RNG state. */
  aiRng: number
  phase: 'exchange' | 'playing' | 'roundOver' | 'matchOver'
  /** Cumulative points per seat. */
  scores: number[]
  /** Points per completed round, per seat. */
  history: number[][]
  round: RoundState
}

export type Action =
  | { type: 'play'; seat: Seat; cards: Card[] }
  | { type: 'pass'; seat: Seat }
  /** Exchange steps 2 and 4: the President or Vice President returns cards of their choice. */
  | { type: 'give'; seat: Seat; cards: Card[] }
  | { type: 'nextRound' }

export type GameEvent =
  | { type: 'deal'; round: number }
  /** `cards` identities may be shown only to `from` and `to` (PR-15). */
  | { type: 'exchange'; transfer: Transfer }
  /** `cut` marks a special cut (PR-18). It stays on the pile as the combination to beat (V0.2.2). */
  | { type: 'play'; seat: Seat; cards: Card[]; cut?: true }
  | { type: 'pass'; seat: Seat }
  /** `place` is 1–3; the fourth place is set by the round end. */
  | { type: 'finish'; seat: Seat; place: number }
  | { type: 'clear'; leader: Seat }
  | { type: 'roundEnd'; end: RoundEnd }
  | { type: 'matchEnd' }

/** An exchange movement as one seat may see it: card identities only when it took part (PR-15, EC-16). */
export interface TransferView { step: Transfer['step']; from: Seat; to: Seat; count: number; cards: Card[] | null }

/**
 * Everything one seat may know (docs/rules/president.md, AI information boundary). Built by playerView; the AI and
 * the human's UI see only this.
 */
export interface PlayerView {
  seat: Seat
  hand: Card[]
  handSizes: number[]
  /** The current pile, oldest first. */
  pile: Play[]
  passed: boolean[]
  turn: Seat
  phase: MatchState['phase']
  /** Every play this round, in order. */
  played: Play[]
  finished: Seat[]
  roles: Seat[] | null
  transfers: TransferView[]
  scores: number[]
  roundNumber: number
  totalRounds: number
  /** Legal actions for this seat now (empty when it is not this seat's turn). */
  legal: Action[]
}
