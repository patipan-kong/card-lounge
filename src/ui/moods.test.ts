import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS } from '../profile/characters'
import { GAME_IDS } from '../profile/save'
import { FRIENDS, gameIcon, LOGO, MOODS, portrait } from './art'
import { placeMood, seatMoods } from './moods'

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
  it('ranks the final faces, with shared places alike', () => {
    expect([1, 2, 3, 4].map(place => placeMood(place, [1, 2, 3, 4]))).toEqual(['happy', 'normal', 'normal', 'surprised'])
    expect([1, 1, 1, 1].map(place => placeMood(place, [1, 1, 1, 1]))).toEqual(['happy', 'happy', 'happy', 'happy'])
  })
})

it('every picture the UI names exists', () => {
  const urls = [LOGO, FRIENDS, ...GAME_IDS.map(gameIcon), ...[...CHARACTER_IDS, 'you' as const].flatMap(id => MOODS.map(mood => portrait(id, mood)))]
  expect(urls.filter(url => !url)).toEqual([])
  expect(new Set(urls).size).toBe(urls.length)
})
