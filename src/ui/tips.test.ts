// V0.5.0 review fixes: each guidance tip must be true in the state where it is shown (docs/rules).
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { legalActions as crazyLegal, playerView as crazyView } from '../games/crazy-eights/rules'
import type { MatchState as CrazyState } from '../games/crazy-eights/types'
import { legalActions as presidentLegal, playerView as presidentView } from '../games/president/rules'
import type { MatchState as PresidentState } from '../games/president/types'
import { applyAction, playerView as sumTenView } from '../games/sum-ten/rules'
import type { MatchState as SumTenState } from '../games/sum-ten/types'
import { loadCatalog } from '../i18n/catalogs'
import { setLanguage, t } from '../i18n/i18n'
import { newPresidentMatch } from '../match/president'
import { newSavedMatch } from '../match/session'
import { newSumTenMatch } from '../match/sum-ten'
import { presidentTip } from './PresidentTable'
import { sumTenTip } from './SumTenTable'
import { crazyEightsTip } from './Table'

beforeAll(async () => { await loadCatalog('th') })
afterEach(() => setLanguage('en'))
const texts = (id: Parameters<typeof t>[0]) => (['en', 'th'] as const).map(language => { setLanguage(language); return t(id) })

describe('Sum Ten (ST-06, ST-07)', () => {
  const drawing = (round: Partial<SumTenState['round']>) => {
    const { state } = newSumTenMatch({ format: 'standard', playerCount: 3 }, 5)
    return { ...state, round: { ...state.round, turn: 0, phase: 'draw' as const, hands: [['2C', '3C', '4C', '5C', 'KD'], ...state.round.hands.slice(1)], discard: ['9H', 'AS'], ...round } } as SumTenState
  }
  const tip = (state: SumTenState) => sumTenTip(sumTenView(state, 0))

  it('offers both sources without asking for a pair; a take that makes none is legal', () => {
    const state = drawing({})
    expect(tip(state)).toEqual({ id: 'draw', text: t('tip.st.draw') })
    expect(() => applyAction(state, { type: 'take', seat: 0 })).not.toThrow()
    const [en, th] = texts('tip.st.draw')
    expect(en).toContain('doesn’t have to make a pair')
    expect(en).not.toContain('if it makes')
    expect(th).toContain('ยังไม่ต้องจับคู่')
    expect(th).not.toContain('ถ้าจับคู่ได้')
  })

  it('names only the source that is available', () => {
    expect(tip(drawing({ stock: [], discard: ['9H'] }))?.text).toBe(t('tip.st.drawDiscard'))
    expect(tip(drawing({ discard: [] }))?.text).toBe(t('tip.st.drawStock'))
    // An empty stock that can be refilled from the discards is still a source.
    expect(tip(drawing({ stock: [] }))?.text).toBe(t('tip.st.draw'))
  })
})

describe('Crazy Eights (CE-4, CE-5, EC-06)', () => {
  const view = (hand: string[], round: Partial<CrazyState['round']> = {}) => {
    const { state } = newSavedMatch('quick', 5).match
    const next = { ...state, round: { ...state.round, turn: 0, hands: [hand, ...state.round.hands.slice(1)], discard: ['5H'], chosenSuit: null, drawn: null, ...round } } as CrazyState
    return { view: crazyView(next, 0), legal: crazyLegal(next, 0) }
  }

  it('an eight as the last card promises no suit choice, and none is legal', () => {
    const last = view(['8C'])
    expect(last.legal).toEqual([expect.not.objectContaining({ suit: expect.anything() })])
    expect(crazyEightsTip(last.view, undefined)).toEqual({ id: 'wild', text: t('tip.ce.wildLast') })
    expect(crazyEightsTip(view(['8C', '2S']).view, undefined)).toEqual({ id: 'wild', text: t('tip.ce.wild') })
    for (const text of texts('tip.ce.wildLast')) expect(text).not.toMatch(/suit|ดอก/)
  })

  it('matching, after a suit change and in the suit picker, always allows another eight', () => {
    const both = view(['8C', '5S', '2C'])
    expect(both.legal.some(action => action.type === 'play' && action.card === '8C')).toBe(true)
    expect(crazyEightsTip(both.view, undefined)).toEqual({ id: 'match', text: t('tip.ce.match') })
    const changed = view(['8C', '2S'], { discard: ['8H'], chosenSuit: 'S' })
    expect(crazyEightsTip(changed.view, undefined)?.id).toBe('match')
    expect(crazyEightsTip(changed.view, { 'crazy-eights': ['match'] })?.id).toBe('wild')
    for (const id of ['tip.ce.match', 'tip.ce.matchSuit', 'tip.ce.suit'] as const) for (const text of texts(id)) expect(text).toMatch(/8.*$/)
    for (const text of texts('tip.ce.suit')) expect(text).toMatch(/another 8|หรือไพ่ 8/)
  })

  it('a drawn card keeps the Play or Keep prompt', () => {
    expect(crazyEightsTip(view(['5S'], { drawn: '5S' }).view, undefined)).toBeNull()
    expect(crazyEightsTip(view(['2S']).view, undefined)?.id).toBe('draw')
  })
})

describe('President (PR-18)', () => {
  const tip = (hand: string[], pile: { seat: number; cards: string[] }[]) => {
    const { state } = newPresidentMatch('quick', 5).match
    const next = { ...state, round: { ...state.round, turn: 0, hands: [hand, ...state.round.hands.slice(1)], pile, passed: [false, false, false, false] } } as PresidentState
    expect(presidentLegal(next, 0).length).toBeGreaterThan(0)
    return presidentTip(presidentView(next, 0))?.id ?? null
  }

  it('gives way to the prompt whenever a cut is possible or on the pile', () => {
    const single = { seat: 3, cards: ['7D'] }, pair = { seat: 3, cards: ['7D', '7H'] }
    expect(tip(['9C', '4C', '4D', '4H'], [single])).toBeNull() // higher single or cut
    expect(tip(['4C', '4D', '4H', '3C'], [single])).toBeNull() // only the cut
    expect(tip(['9C', '9D', '4C', '4D', '4H', '4S'], [pair])).toBeNull()
    expect(tip(['9C', '9D', '9H', '3C'], [{ seat: 2, cards: ['7D'] }, { seat: 3, cards: ['4C', '4D', '4H'] }])).toBeNull() // answering a cut
  })

  it('still guides ordinary following and leading', () => {
    expect(tip(['9C', '4C', '4D'], [{ seat: 3, cards: ['7D'] }])).toBe('follow')
    expect(tip(['9C', '9D', '9H', '3C'], [{ seat: 3, cards: ['7C', '7D', '7H'] }])).toBe('follow')
    expect(tip(['9C', '4C'], [])).toBe('lead')
  })
})
