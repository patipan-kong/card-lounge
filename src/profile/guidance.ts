// Contextual guidance (V0.5.0): which short tips a player still needs in each game. A tip counts as learned when the
// player performs the action it teaches, whether or not they read it. Pure: the UI (ui/Tip.tsx) shows tips in place of
// the turn prompt, so they never cover the table or block an action.
import { rankOf, type Card } from '../core/cards'
import type { AnyMatch, GameId, SaveData } from './save'

export const TIPS = {
  'crazy-eights': ['match', 'wild', 'draw'],
  president: ['lead', 'follow'],
  hearts: ['pass', 'trick'],
  'hearts-deluxe': ['pass', 'trick'],
  'sum-ten': ['draw', 'discard'],
  'old-maid': ['pair', 'draw'],
} as const satisfies Record<GameId, readonly string[]>
export type TipId = typeof TIPS[GameId][number]
/** Per game: absent = never started, then the learned tips, with SKIPPED once the player dismisses the rest. */
export const SKIPPED = 'skipped'
export type Guides = Partial<Record<GameId, string[]>>

/** What the human did. Loose on purpose: each game has its own action union. */
export interface HumanAction { type: string; card?: Card }

export const guideDone = (game: GameId, learned: readonly string[] | undefined) =>
  !!learned && (learned.includes(SKIPPED) || TIPS[game].every(tip => learned.includes(tip)))

/** `goal` is the opening line shown while others play, until the first tip is learned. */
export function tipActive(guides: Guides | undefined, game: GameId, tip: TipId | 'goal'): boolean {
  const learned = guides?.[game] ?? []
  if (guideDone(game, learned)) return false
  return tip === 'goal' ? learned.length === 0 : !learned.includes(tip)
}

/** The tip an action makes unnecessary. `before` is the state the human acted on. */
export function learnedTip(game: GameId, before: AnyMatch['state'], action: HumanAction): TipId | null {
  const { type } = action
  switch (game) {
    case 'crazy-eights': return type === 'play' && action.card ? (rankOf(action.card) === '8' ? 'wild' : 'match') : type === 'draw' ? 'draw' : null
    case 'president':
      if (type !== 'play' && type !== 'pass') return null
      return (before as { round: { pile?: unknown[] } }).round.pile?.length ? 'follow' : 'lead'
    case 'hearts':
    case 'hearts-deluxe': return type === 'passCards' ? 'pass' : type === 'play' ? 'trick' : null
    case 'sum-ten': return type === 'draw' || type === 'take' ? 'draw' : type === 'discard' ? 'discard' : null
    case 'old-maid': return type === 'discard' ? 'pair' : type === 'draw' ? 'draw' : null
  }
}

export const withGuide = (save: SaveData, game: GameId, learned: string[]): SaveData =>
  ({ ...save, profile: { ...save.profile, guides: { ...save.profile.guides, [game]: learned } } })
