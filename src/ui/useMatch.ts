// React side of the match controller: applies human actions, runs AI turns with a delay, and reports every change
// so App can keep the save current.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action, GameEvent } from '../games/crazy-eights/types'
import { aiToAct } from '../match/controller'
import { aiStep, humanAction, type Step } from '../match/session'
import { currentPlatformState } from '../platform/bridge'
import type { SavedMatch, Speed } from '../profile/save'

export const AI_DELAY_MS: Record<Speed, number> = { normal: 850, fast: 320 }
export const ANIMATION_MS: Record<Speed, number> = { normal: 320, fast: 170 }
const HURRY_MS = 90

export interface EventBatch { id: number; events: GameEvent[] }

export function useMatch(initial: SavedMatch, options: {
  speed: Speed
  paused: boolean
  onChange: (match: SavedMatch, meaningful: boolean) => void
}) {
  const [match, setMatch] = useState(initial)
  const [batch, setBatch] = useState<EventBatch>({ id: 0, events: [] })
  const [hurry, setHurry] = useState(false)
  const onChange = useRef(options.onChange)
  onChange.current = options.onChange

  const apply = useCallback((step: Step) => {
    setMatch(step.match)
    setBatch(previous => ({ id: previous.id + 1, events: step.events }))
    onChange.current(step.match, step.meaningful)
  }, [])

  // A host or visibility event can arrive before the render that cancels a scheduled turn.
  const isPaused = useCallback(() => options.paused || currentPlatformState().paused || globalThis.document?.hidden, [options.paused])
  const act = useCallback((action: Action) => {
    if (isPaused()) return false
    apply(humanAction(match, action))
    return true
  }, [apply, isPaused, match])

  const aiTurn = aiToAct(match.state)
  // Speeding up lasts until the human must act again.
  useEffect(() => { if (!aiTurn) setHurry(false) }, [aiTurn])

  useEffect(() => {
    if (!aiTurn || options.paused) return
    const timer = setTimeout(() => {
      if (!isPaused()) apply(aiStep(match))
    }, hurry ? HURRY_MS : AI_DELAY_MS[options.speed])
    return () => clearTimeout(timer)
  }, [match, aiTurn, options.paused, options.speed, hurry, apply, isPaused])

  const speedUp = useCallback(() => { if (aiTurn && !isPaused()) setHurry(true) }, [aiTurn, isPaused])

  return { match, batch, act, speedUp, hurrying: hurry }
}
