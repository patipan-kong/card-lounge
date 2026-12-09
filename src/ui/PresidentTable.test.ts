import { describe, expect, it } from 'vitest'
import type { Card } from '../core/cards'
import { playsFor } from '../games/president/rules'
import { selectFollowingPair } from './PresidentTable'

const legalPairs = (hand: Card[], target: Card[]) =>
  playsFor(hand, { seat: 3, cards: target }, 0).flatMap(action =>
    action.type === 'play' && action.cards.length === 2 ? [action.cards] : [])

describe('President following-pair selection', () => {
  it('suggests the lowest partner and lets a second tap choose the previously inaccessible pair', () => {
    const pairs = legalPairs(['QC', 'QD', 'QS'], ['7D', '7H'])
    const selected = selectFollowingPair('QD', [], pairs)!
    expect(selected).toEqual(['QD', 'QC'])
    expect(selectFollowingPair('QS', selected, pairs)).toEqual(['QS', 'QD'])
  })

  it('can reach every legal pair when holding all four suits', () => {
    const pairs = legalPairs(['QC', 'QD', 'QH', 'QS'], ['7D', '7H'])
    expect(pairs).toHaveLength(6)
    for (const [first, second] of pairs) {
      const suggested = selectFollowingPair(first, [], pairs)!
      const chosen = suggested.includes(second) ? suggested : selectFollowingPair(second, suggested, pairs)!
      expect(chosen.sort()).toEqual([first, second])
    }
  })

  it('deselects just the tapped card and keeps its partner for a replacement', () => {
    const pairs = legalPairs(['QC', 'QD', 'QS'], ['7D', '7H'])
    const remaining = selectFollowingPair('QC', ['QS', 'QC'], pairs)!
    expect(remaining).toEqual(['QS'])
    expect(selectFollowingPair('QD', remaining, pairs)).toEqual(['QD', 'QS'])
  })

  it('uses only legal suits and leaves cut-only cards to the cut selection', () => {
    const pairs = legalPairs(['5C', '5D', '5H', '5S', '6C', '6S'], ['6D', '6H'])
    expect(selectFollowingPair('6C', [], pairs)).toEqual(['6C', '6S'])
    expect(selectFollowingPair('5C', ['6C', '6S'], pairs)).toBeUndefined()
  })
})
