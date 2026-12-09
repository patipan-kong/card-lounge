// What differs between Hearts and Hearts Deluxe: card values, hand scoring, match end and placement direction.
// Everything else (deal, passing, legal plays, tricks) is the shared engine in rules.ts. A small table, not a framework.
import { suitOf, type Card } from '../../core/cards'
import { placementsFrom, SEATS, type Seat } from '../../match/result'
import {
  CLASSIC_TARGET, DELUXE_FORMATS, DELUXE_HAND_CAP, DELUXE_THRESHOLD, FORMATS, HAND_CAP, HAND_POINTS, HANDS, QUEEN_POINTS,
  type Bonus, type DeluxeFormat, type Format, type HandEnd, type StandardFormat, type Trick, type TrickPlay, type Variant,
} from './types'

/** HE-9: a heart is 1 point, QS is 13. */
export const cardPoints = (card: Card) => card === 'QS' ? QUEEN_POINTS : suitOf(card) === 'H' ? 1 : 0

/** HD-3: hearts 2–10 at face value, J 20, Q 30, K 40, A 50, all negative; QS -100; JD +100; everything else 0. */
const DELUXE_HEART: Record<string, number> = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, T: 10, J: 20, Q: 30, K: 40, A: 50 }
export const deluxeValue = (card: Card) => card === 'QS' ? -100 : card === 'JD' ? 100 : suitOf(card) === 'H' ? -DELUXE_HEART[card[0]] : 0
/** HD-3: the 13 hearts together. */
export const DELUXE_HEARTS_TOTAL = -194

export interface VariantRules {
  formats: readonly Format[]
  defaultFormat: Format
  /** The value a card adds to its taker's hand total before any bonus (shown on tricks and while playing). */
  cardValue: (card: Card) => number
  /** Hands in a fixed-length format, or null. */
  totalHands: (format: Format) => number | null
  /** The score that ends the match (Classic 100, Deluxe a negative threshold), or null for fixed lengths. */
  target: (format: Format) => number | null
  scoreHand: (tricks: readonly Trick[]) => HandEnd
  matchEnds: (format: Format, handsPlayed: number, scores: readonly number[]) => boolean
  /** Placement key per seat: lower keys place better (match/result placementsFrom). */
  placementKey: (score: number, lastHand: number) => number[]
  /** Whether a completed hand's row of scores is possible (save validation). */
  isHandScore: (row: readonly number[]) => boolean
  /** Simulator diagnostic only; the live game has no cap. */
  handCap: number
}

/** Each seat's captured cards in completed tricks. */
export function capturedCards(tricks: readonly Trick[]): Card[][] {
  const captured: Card[][] = [[], [], [], []]
  for (const trick of tricks) captured[trick.winner].push(...trick.plays.map(play => play.card))
  return captured
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
export const trickValue = (game: Variant, plays: readonly TrickPlay[]) => sum(plays.map(play => RULES[game].cardValue(play.card)))
/** Card value each seat has taken in completed tricks this hand, before any bonus. */
export const takenValues = (game: Variant, tricks: readonly Trick[]) => capturedCards(tricks).map(cards => sum(cards.map(RULES[game].cardValue)))

/** HE-9, HE-10: a seat that took all 26 points scores 0 and every other seat scores 26. */
export function scoreStandardTaken(taken: readonly number[]): HandEnd {
  const moon = SEATS.find(seat => taken[seat] === HAND_POINTS) ?? null
  const points = moon === null ? [...taken] : SEATS.map(seat => seat === moon ? 0 : HAND_POINTS)
  return { taken: [...taken], points, moon }
}

/**
 * HD-4: a seat that took all 13 hearts turns their -194 into +194, and its QS (if taken) from -100 into +100. JD is
 * always +100 to whoever took it. Other seats keep their own captured values; nothing is transferred.
 */
function scoreDeluxe(tricks: readonly Trick[]): HandEnd {
  const captured = capturedCards(tricks)
  const taken = captured.map(cards => sum(cards.map(deluxeValue)))
  const moon = SEATS.find(seat => captured[seat].filter(card => suitOf(card) === 'H').length === 13) ?? null
  if (moon === null) return { taken, points: [...taken], moon: null }
  const queen = captured[moon].includes('QS'), jack = captured[moon].includes('JD')
  const bonus: Bonus = !queen ? 'allHearts' : jack ? 'grandSlam' : 'moon'
  const points = [...taken]
  points[moon] = -DELUXE_HEARTS_TOTAL + (queen ? 100 : 0) + (jack ? 100 : 0)
  return { taken, points, moon, bonus }
}

/**
 * A possible Standard Hearts hand row (review P1-03). A moon: 0 for the shooter and 26 for the rest (HE-10). Otherwise
 * the 26 points are shared out with nobody at 26 (that would have been a moon) and one seat holding QS, so at least 13.
 */
function isStandardHandScore(row: readonly number[]): boolean {
  if (!row.every(points => Number.isSafeInteger(points) && points >= 0 && points <= HAND_POINTS)) return false
  if ([...row].sort((a, b) => a - b).join() === `0,${HAND_POINTS},${HAND_POINTS},${HAND_POINTS}`) return true
  return sum(row) === HAND_POINTS && row.every(points => points < HAND_POINTS) && row.some(points => points >= QUEEN_POINTS)
}

/** The 13 heart values (HD-3) as positive amounts, largest first. */
const HEART_AMOUNTS = [50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4, 3, 2]

/** Whether the hearts can be split so each seat's hearts total exactly its amount. */
function heartsSplit(amounts: readonly number[]): boolean {
  const seen = new Set<string>()
  const caps = [...amounts]
  const place = (i: number): boolean => {
    if (i === HEART_AMOUNTS.length) return caps.every(cap => cap === 0)
    const key = `${i}:${[...caps].sort((a, b) => a - b).join()}`
    if (seen.has(key)) return false
    seen.add(key)
    const tried = new Set<number>()
    for (let seat = 0; seat < caps.length; seat++) {
      if (caps[seat] < HEART_AMOUNTS[i] || tried.has(caps[seat])) continue
      tried.add(caps[seat])
      caps[seat] -= HEART_AMOUNTS[i]
      const ok = place(i + 1)
      caps[seat] += HEART_AMOUNTS[i]
      if (ok) return true
    }
    return false
  }
  return place(0)
}

/**
 * A possible Hearts Deluxe hand row (review P1-03): some placement of QS and JD, and of the hearts, gives exactly these
 * scores. Without a bonus nobody holds all 13 hearts; with one, the bonus seat holds them all and the others score
 * only QS (-100) and JD (+100) (HD-3, HD-4).
 */
function isDeluxeHandScore(row: readonly number[]): boolean {
  if (!row.every(points => Number.isSafeInteger(points))) return false
  for (const queen of SEATS) {
    for (const jack of SEATS) {
      const special = (seat: Seat) => (seat === queen ? -100 : 0) + (seat === jack ? 100 : 0)
      // A bonus seat: its hearts and its QS are reversed; the others hold no hearts.
      const bonus = SEATS.find(seat => row[seat] === -DELUXE_HEARTS_TOTAL + (seat === queen ? 100 : 0) + (seat === jack ? 100 : 0) &&
        SEATS.every(other => other === seat || row[other] === special(other)))
      if (bonus !== undefined) return true
      const amounts = SEATS.map(seat => special(seat) - row[seat])
      if (amounts.every(amount => amount >= 0 && amount < -DELUXE_HEARTS_TOTAL) && heartsSplit(amounts)) return true
    }
  }
  return false
}

export const RULES: Record<Variant, VariantRules> = {
  hearts: {
    formats: FORMATS,
    defaultFormat: 'quick',
    cardValue: cardPoints,
    totalHands: format => HANDS[format as StandardFormat],
    target: format => HANDS[format as StandardFormat] === null ? CLASSIC_TARGET : null,
    scoreHand: tricks => scoreStandardTaken(takenValues('hearts', tricks)),
    // HE-11 / EC-22
    matchEnds: (format, handsPlayed, scores) => {
      const fixed = HANDS[format as StandardFormat]
      return fixed === null ? scores.some(score => score >= CLASSIC_TARGET) : handsPlayed >= fixed
    },
    // HE-12: lowest total first; tie: fewer points in the final hand.
    placementKey: (score, lastHand) => [score, lastHand],
    isHandScore: isStandardHandScore,
    handCap: HAND_CAP,
  },
  'hearts-deluxe': {
    formats: DELUXE_FORMATS,
    defaultFormat: 'standard',
    cardValue: deluxeValue,
    totalHands: () => null,
    target: format => DELUXE_THRESHOLD[format as DeluxeFormat],
    scoreHand: scoreDeluxe,
    // HD-5: checked after the whole hand is scored, bonuses included.
    matchEnds: (format, _handsPlayed, scores) => scores.some(score => score <= DELUXE_THRESHOLD[format as DeluxeFormat]),
    // HD-6: highest total first; tie: higher final-hand score.
    placementKey: (score, lastHand) => [-score, -lastHand],
    isHandScore: isDeluxeHandScore,
    handCap: DELUXE_HAND_CAP,
  },
}

/** Placements for final totals and the final hand's scores. */
export const placements = (game: Variant, scores: readonly number[], lastHand: readonly number[]) =>
  placementsFrom(SEATS.map((seat: Seat) => RULES[game].placementKey(scores[seat], lastHand[seat])))
