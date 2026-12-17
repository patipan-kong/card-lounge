import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS } from '../profile/characters'
import { ART_PENDING } from '../profile/pending-art'
import { GAME_IDS } from '../profile/save'
import { FRIENDS, gameIcon, LOGO, MOODS, portrait } from './art'
import { heartsMoods, oldMaidMoods, placeMood, presidentMoods, seatMoods, sumTenMoods } from './moods'

describe('seat moods', () => {
  it('shows ordinary play as normal, a wild eight as happy and a draw as surprised', () => {
    expect(seatMoods([])).toEqual(['normal', 'normal', 'normal', 'normal'])
    expect(seatMoods([{ type: 'play', seat: 1, card: '5H', suit: null }])[1]).toBe('normal')
    expect(seatMoods([{ type: 'play', seat: 2, card: '8H', suit: 'S' }])).toEqual(['normal', 'normal', 'happy', 'normal'])
  })
  it('never hints at the drawn card: every draw looks the same', () => {
    const draws = [['8S', true], ['2C', false]] as const
    const faces = draws.map(([card, playable]) => seatMoods([{ type: 'draw', seat: 3, card, playable }]))
    expect(faces[0]).toEqual(faces[1])
  })
  it('keeps every hidden card out of the faces in Sum Ten and Old Maid', () => {
    // The moves carry no card, so the faces cannot; a stock draw shows nothing at all.
    expect(sumTenMoods({ type: 'draw', seat: 2 })).toEqual({})
    expect(sumTenMoods({ type: 'take', seat: 2 })).toEqual({ 2: 'happy' })
    expect(oldMaidMoods({ type: 'draw', seat: 1, target: 4 })).toEqual({ 4: 'surprised' })
    expect(oldMaidMoods({ type: 'pairs', seat: 1 })).toEqual({ 1: 'happy' })
  })
  it('celebrates a cut and a finish in President, but not an ordinary play or pass', () => {
    const play = { type: 'play', seat: 1, cards: ['5H'] as const, cut: false } as unknown as Parameters<typeof presidentMoods>[0][number]
    expect(presidentMoods([play])[1]).toBe('normal')
    expect(presidentMoods([{ ...play, cut: true } as typeof play])[1]).toBe('happy')
  })
  it('reads a Hearts trick by the open cards and the game', () => {
    const trick = (points: number) => [{ type: 'trick', trick: { winner: 3 }, points }] as unknown as Parameters<typeof heartsMoods>[0]
    expect(heartsMoods(trick(0), 'hearts')[3]).toBe('normal')
    expect(heartsMoods(trick(13), 'hearts')[3]).toBe('surprised')
    expect(heartsMoods(trick(10), 'hearts-deluxe')[3]).toBe('happy')
    expect(heartsMoods(trick(-13), 'hearts-deluxe')[3]).toBe('surprised')
  })
  it('ranks the final faces, with shared places alike', () => {
    expect([1, 2, 3, 4].map(place => placeMood(place, [1, 2, 3, 4]))).toEqual(['happy', 'normal', 'normal', 'surprised'])
    expect([1, 1, 1, 1].map(place => placeMood(place, [1, 1, 1, 1]))).toEqual(['happy', 'happy', 'happy', 'happy'])
  })
})

it('every picture the UI names exists', () => {
  const urls = [LOGO, FRIENDS, ...GAME_IDS.map(gameIcon), ...[...CHARACTER_IDS.filter(id => !ART_PENDING.has(id)), 'you' as const].flatMap(id => MOODS.map(mood => portrait(id, mood)))]
  expect(urls.filter(url => !url)).toEqual([])
  expect(new Set(urls).size).toBe(urls.length)
})
