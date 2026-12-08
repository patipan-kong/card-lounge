import type { Card, Suit } from '../../core/cards'
import type { Seat } from '../../match/result'

export type Format = 'quick' | 'standard' | 'extended'
export const FORMATS: readonly Format[] = ['quick', 'standard', 'extended']
/** CE-13 */
export const ROUNDS: Record<Format, number> = { quick: 3, standard: 5, extended: 8 }
/** CE-1 */
export const HAND_SIZE = 5

export interface RoundState {
  /** 1-based round number within the match. */
  number: number
  startSeat: Seat
  /** Cards per seat, in the order they were received. */
  hands: Card[][]
  /** Face-down stock; the top card is the last element. */
  stock: Card[]
  /** Face-up discard pile; the top card is the last element. */
  discard: Card[]
  /** Suit chosen with the 8 on top of the discard pile (CE-5); null when the top card is not an 8. */
  chosenSuit: Suit | null
  /** Seat to act while the round is in play. */
  turn: Seat
  /** A legal card the seat to act has just drawn, awaiting Play or Keep (EC-02). It is also in that seat's hand. */
  drawn: Card | null
  /** Consecutive passes (CE-10). A play or a draw resets it. */
  passes: number
  /** Turns taken this round (a turn ends with a play, a keep, an unplayable draw or a pass). */
  turns: number
  reshuffles: number
  /** Set when the round ends. */
  end: RoundEnd | null
}

export interface RoundEnd {
  reason: 'out' | 'blocked'
  /** The seat that emptied its hand; null for a blocked round. */
  winner: Seat | null
  /** Penalty scored this round per seat (CE-11). */
  penalties: number[]
}

export interface MatchState {
  game: 'crazy-eights'
  format: Format
  seed: number
  /** Deal stream RNG state (shuffles). */
  rng: number
  /** AI stream RNG state. */
  aiRng: number
  phase: 'playing' | 'roundOver' | 'matchOver'
  /** Cumulative penalty per seat. */
  scores: number[]
  /** Penalties per completed round, per seat. */
  history: number[][]
  round: RoundState
}

export type Action =
  | { type: 'play'; seat: Seat; card: Card; suit?: Suit }
  | { type: 'draw'; seat: Seat }
  | { type: 'keep'; seat: Seat }
  | { type: 'pass'; seat: Seat }
  | { type: 'nextRound' }

export type GameEvent =
  | { type: 'deal'; round: number; startSeat: Seat; starter: Card; startersReturned: number }
  | { type: 'play'; seat: Seat; card: Card; suit: Suit | null }
  /** `card` is private to `seat`; the UI shows it only to its owner. `playable` says whether Play/Keep follows. */
  | { type: 'draw'; seat: Seat; card: Card; playable: boolean }
  | { type: 'reshuffle'; cards: number }
  | { type: 'keep'; seat: Seat }
  | { type: 'pass'; seat: Seat }
  | { type: 'roundEnd'; end: RoundEnd }
  | { type: 'matchEnd' }

/**
 * Everything one seat may know (docs/rules/crazy-eights.md, AI information boundary). Built by playerView; the AI and
 * the human's UI see only this.
 */
export interface PlayerView {
  seat: Seat
  hand: Card[]
  /** The card this seat just drew and may play or keep; null otherwise. */
  drawn: Card | null
  handSizes: number[]
  top: Card
  chosenSuit: Suit | null
  /** The face-up discard pile, top last. */
  discard: Card[]
  stockSize: number
  turn: Seat
  phase: MatchState['phase']
  scores: number[]
  roundNumber: number
  totalRounds: number
  /** Legal actions for this seat now (empty when it is not this seat's turn). */
  legal: Action[]
}
