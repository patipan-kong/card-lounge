import { describe, expect, it } from 'vitest'
import { placementsFrom } from '../match/result'
import { fullDeck, isCard, isCompleteDeck } from './cards'
import { deriveSeed, nextFloat, nextInt, shuffle } from './rng'

describe('cards', () => {
  it('builds a complete 52-card deck', () => {
    expect(fullDeck()).toHaveLength(52)
    expect(isCompleteDeck(fullDeck())).toBe(true)
    expect(isCompleteDeck([...fullDeck().slice(1), '3C'])).toBe(false)
    expect(isCard('QS')).toBe(true)
    expect(isCard('1S')).toBe(false)
  })
})

describe('rng', () => {
  it('is deterministic and in range', () => {
    expect(nextFloat(123)).toEqual(nextFloat(123))
    let state = 5
    for (let i = 0; i < 1000; i++) {
      let value: number
      ;[value, state] = nextInt(state, 7)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(7)
    }
  })

  it('shuffles into a permutation without touching the input, roughly uniformly', () => {
    const deck = fullDeck()
    const [shuffled] = shuffle(deck, 42)
    expect(deck).toEqual(fullDeck())
    expect(isCompleteDeck(shuffled)).toBe(true)
    const firstCounts = new Array(4).fill(0)
    let state = 1
    for (let i = 0; i < 4000; i++) {
      let order: number[]
      ;[order, state] = shuffle([0, 1, 2, 3], state)
      firstCounts[order[0]]++
    }
    for (const count of firstCounts) expect(count).toBeGreaterThan(850)
  })

  it('derives distinct streams', () => {
    expect(deriveSeed(1, 1)).not.toBe(deriveSeed(1, 2))
    expect(deriveSeed(1, 1)).not.toBe(deriveSeed(2, 1))
    expect(deriveSeed(1, 1)).toBe(deriveSeed(1, 1))
  })
})

describe('placement', () => {
  it('orders by keys and shares ties', () => {
    expect(placementsFrom([[3], [1], [2], [4]])).toEqual([3, 1, 2, 4])
    expect(placementsFrom([[1, 0], [1, 1], [0, 9], [1, 0]])).toEqual([2, 4, 1, 2])
  })
})
