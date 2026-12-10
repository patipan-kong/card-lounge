import { isCard, rankOf, type Card } from '../../core/cards'
import { deriveSeed, isSeed, nextInt, STREAM } from '../../core/rng'
import { FORMATS, PLAYER_COUNTS, ROUNDS } from '../../match/dynamic-config'
import { dealtHands, findPair, isPair, nextActive } from './rules'
import type { MatchState, RoundResult } from './types'

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const liveCard = (value: unknown): value is Card => isCard(value) && value !== 'QC'
const queen = (value: unknown) => liveCard(value) && rankOf(value) === 'Q'

export function isValidOldMaidState(value: unknown): value is MatchState {
  if (!object(value)) return false
  const s = value as unknown as MatchState
  if (s.game !== 'old-maid' || !PLAYER_COUNTS.includes(s.playerCount) || !FORMATS.includes(s.format) ||
    !isSeed(s.seed) || !isSeed(s.rng) || !isSeed(s.aiRng) || (s.handRng !== undefined && !isSeed(s.handRng))) return false
  const seat = (id: unknown): id is number => natural(id) && id < s.playerCount
  const round = s.round
  if (!object(round) || !seat(round.start) || !seat(round.turn) || !natural(round.turns) ||
    !Array.isArray(round.hands) || round.hands.length !== s.playerCount ||
    !round.hands.every(hand => Array.isArray(hand) && hand.every(liveCard)) ||
    !Array.isArray(round.pairs) || !round.pairs.every(pair =>
      Array.isArray(pair) && pair.length === 2 && pair.every(liveCard) && isPair(...pair))) return false
  const cards = [...round.hands.flat(), ...round.pairs.flat()]
  if (cards.length !== 51 || new Set(cards).size !== 51) return false

  const total = ROUNDS[s.format]
  if (!natural(round.number) || round.number < 1 || round.number > total) return false
  const playing = round.phase !== 'done'
  const expectedPhase = playing ? 'playing' : round.number === total ? 'matchOver' : 'roundOver'
  if (s.phase !== expectedPhase || !Array.isArray(s.history) ||
    s.history.length !== round.number - Number(playing) ||
    !s.history.every((result: RoundResult) => object(result) && seat(result.loser) && queen(result.queen))) return false
  const scores = Array<number>(s.playerCount).fill(0)
  for (const result of s.history) scores[result.loser]++
  if (!Array.isArray(s.scores) || s.scores.length !== scores.length || !scores.every((score, i) => score === s.scores[i])) return false
  let [starter, rng] = nextInt(deriveSeed(s.seed, STREAM.deal), s.playerCount)
  for (let i = 1; i < round.number; i++) {
    rng = dealtHands(s.playerCount, starter, rng).rng
    starter = s.history[i - 1].loser
  }
  const dealt = dealtHands(s.playerCount, starter, rng)
  if (round.start !== starter || s.rng !== dealt.rng) return false

  const hand = round.hands[round.turn]
  if (round.phase === 'done') {
    const { loser, queen: final } = s.history.at(-1)!
    return round.target === null && round.pairs.length === 25 && round.turn === loser && hand[0] === final
  }
  if (round.pairs.length === 25 || !hand.length) return false
  const paired = round.hands.map(findPair)
  if (round.phase === 'initial') {
    if (round.target !== null || round.turns !== 0 || !paired[round.turn]) return false
    const firstPending = Array.from({ length: s.playerCount }, (_, i) => (round.start + i) % s.playerCount)
      .find(id => paired[id])
    const currentOffset = (round.turn - round.start + s.playerCount) % s.playerCount
    return firstPending === round.turn && round.hands.every((cards, i) => {
      const offset = (i - round.start + s.playerCount) % s.playerCount
      return cards.every(card => dealt.hands[i].includes(card)) &&
        (offset <= currentOffset || cards.length === dealt.hands[i].length)
    }) && round.pairs.every(pair => dealt.hands.some(hand => pair.every(card => hand.includes(card))))
  }
  if (round.phase === 'draw') {
    const target = nextActive(round.hands, round.turn)
    return target !== null && round.target === target && paired.every(pair => pair === null)
  }
  return round.phase === 'pair' && round.target === null && round.turns > 0 && paired[round.turn] !== null &&
    findPair(hand.filter(card => !paired[round.turn]!.includes(card))) === null &&
    paired.every((pair, i) => i === round.turn || pair === null)
}
