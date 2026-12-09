import type { Card } from '../../core/cards'
import type { Seat } from '../../match/result'

/**
 * Hearts and Hearts Deluxe share one engine: the deal, passing, legal plays and tricks are identical. Scoring, match
 * end and placement differ by game (docs/rules/hearts.md, docs/rules/hearts-deluxe.md; see scoring.ts).
 */
export type Variant = 'hearts' | 'hearts-deluxe'
export type StandardFormat = 'quick' | 'standard' | 'classic'
/** HD-5: Standard plays to -500, Extended to -1000. */
export type DeluxeFormat = 'standard' | 'extended'
export type Format = StandardFormat | DeluxeFormat
export const FORMATS: readonly StandardFormat[] = ['quick', 'standard', 'classic']
export const DELUXE_FORMATS: readonly DeluxeFormat[] = ['standard', 'extended']
/** HE-11: a fixed number of hands, or null for Classic (play until someone reaches CLASSIC_TARGET). */
export const HANDS: Record<StandardFormat, number | null> = { quick: 4, standard: 8, classic: null }
/** HD-5: the match ends after a hand in which any total is at or below the threshold. */
export const DELUXE_THRESHOLD: Record<DeluxeFormat, number> = { standard: -500, extended: -1000 }
/** HE-11 / EC-22 */
export const CLASSIC_TARGET = 100
/** HE-1 */
export const HAND_SIZE = 13
export const PASS_SIZE = 3
/** HE-9 */
export const QUEEN_POINTS = 13
export const HAND_POINTS = 26
/** Simulator diagnostic (docs/rules/hearts.md → Termination); the live game has no cap. */
export const HAND_CAP = 100
/** Simulator diagnostic for Hearts Deluxe, whose bonuses can lengthen a match (docs/rules/hearts-deluxe.md). */
export const DELUXE_HAND_CAP = 400

/** HE-2: the passing cycle by hand: left, right, across, no pass. "Left" is the next seat clockwise. */
export type PassDirection = 'left' | 'right' | 'across' | 'none'
export const PASS_CYCLE: readonly PassDirection[] = ['left', 'right', 'across', 'none']

export interface TrickPlay { seat: Seat; card: Card }
export interface Trick { leader: Seat; plays: TrickPlay[]; winner: Seat }
/** Three cards one seat passed to another (HE-2). */
export interface PassMove { from: Seat; to: Seat; cards: Card[] }

export interface RoundState {
  /** 1-based hand number within the match. */
  number: number
  hands: Card[][]
  /** While passing: each seat's chosen three cards, or null until chosen. Cards stay in hand until all have chosen. */
  choices: (Card[] | null)[]
  /** The passes applied this hand (empty on a no-pass hand or before passing completes). */
  passes: PassMove[]
  /** Completed tricks, oldest first (public). */
  tricks: Trick[]
  /** The trick in progress: who led it and the cards played so far, in order. */
  trick: { leader: Seat; plays: TrickPlay[] } | null
  /** HE-7: a heart has been played to a trick this hand. */
  heartsBroken: boolean
  /** Seat to act: the seat choosing its pass, or the seat to play. */
  turn: Seat
  end: HandEnd | null
}

export interface HandEnd {
  /** Penalty points taken in tricks this hand, before Shooting the Moon (HE-9). */
  taken: number[]
  /** Points scored this hand, after Shooting the Moon (HE-10). */
  points: number[]
  /** The seat that shot the moon (Hearts Deluxe: took all 13 hearts), or null. */
  moon: Seat | null
  /** Hearts Deluxe only (HD-4): the bonus combination the moon seat made. Absent in Standard Hearts. */
  bonus?: Bonus
}

/** HD-4: all 13 hearts; with QS; with QS and JD. */
export type Bonus = 'allHearts' | 'moon' | 'grandSlam'

export interface MatchState {
  game: Variant
  format: Format
  seed: number
  /** Deal stream RNG state. */
  rng: number
  /** AI stream RNG state. */
  aiRng: number
  phase: 'passing' | 'playing' | 'handOver' | 'matchOver'
  /** Cumulative points per seat. */
  scores: number[]
  /** Points scored per completed hand, per seat (signed in Hearts Deluxe). */
  history: number[][]
  /** The current hand. Named `round` like the other games, so shared screens can read `round.number`. */
  round: RoundState
}

export type Action =
  | { type: 'passCards'; seat: Seat; cards: Card[] }
  | { type: 'play'; seat: Seat; card: Card }
  | { type: 'nextHand' }

export type GameEvent =
  | { type: 'deal'; hand: number; direction: PassDirection }
  /** A seat has chosen its pass. No cards: nothing is received until everyone has chosen (HE-2). */
  | { type: 'passChosen'; seat: Seat }
  /** `cards` identities may be shown only to `from` and `to`. */
  | { type: 'passed'; move: PassMove }
  | { type: 'play'; seat: Seat; card: Card }
  /** The first heart of the hand reached a trick (HE-7). */
  | { type: 'heartsBroken'; seat: Seat }
  | { type: 'trick'; trick: Trick; points: number }
  | { type: 'handEnd'; end: HandEnd }
  | { type: 'matchEnd' }

/** A pass as one seat may see it: card identities only for passes it gave or received. */
export interface PassView { from: Seat; to: Seat; cards: Card[] | null }

/**
 * Everything one seat may know (docs/rules/hearts.md, AI information boundary). Built by playerView; the AI and
 * the human's UI see only this.
 */
export interface PlayerView {
  game: Variant
  seat: Seat
  hand: Card[]
  handSizes: number[]
  phase: MatchState['phase']
  handNumber: number
  /** Null in Classic and in Hearts Deluxe. */
  totalHands: number | null
  /** Classic: 100. Hearts Deluxe: the negative threshold. Null for fixed-length formats. */
  target: number | null
  direction: PassDirection
  /** This seat's own chosen pass while the others are still choosing; null otherwise. */
  myChoice: Card[] | null
  /** Seats that have chosen their pass this hand. */
  chosen: boolean[]
  passes: PassView[]
  tricks: Trick[]
  trick: { leader: Seat; plays: TrickPlay[] } | null
  heartsBroken: boolean
  /** Card value each seat has taken in tricks this hand: Hearts penalty points, or Hearts Deluxe signed values. */
  taken: number[]
  turn: Seat
  scores: number[]
  history: number[][]
  /** Legal actions for this seat now (empty when it is not this seat's turn). */
  legal: Action[]
}
