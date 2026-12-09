import { describe, expect, it } from 'vitest'
import { setLanguage } from '../i18n/i18n'
import { characterName } from '../ui/CardView'
import { CHARACTER_IDS, CHARACTER_NAMES, pickOpponents } from './characters'

describe('AI characters', () => {
  it('A-47 uses the approved international names, unchanged in English and Thai', () => {
    expect(CHARACTER_IDS.map(id => CHARACTER_NAMES[id])).toEqual(['Oliver', 'Leo', 'Noah', 'Emma', 'Sophie', 'Mia'])
    for (const language of ['en', 'th'] as const) {
      setLanguage(language)
      expect(CHARACTER_IDS.map(characterName)).toEqual(CHARACTER_IDS.map(id => CHARACTER_NAMES[id]))
    }
    setLanguage('en')
  })

  it('placeholder avatar initials are distinct', () => {
    expect(new Set(CHARACTER_IDS.map(id => CHARACTER_NAMES[id][0])).size).toBe(6)
  })

  it('A-25 picks three distinct characters from the seed', () => {
    for (let seed = 1; seed <= 200; seed++) expect(new Set(pickOpponents(seed)).size).toBe(3)
    expect(pickOpponents(42)).toEqual(pickOpponents(42))
  })
})
