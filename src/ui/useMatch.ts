// React side of the match controller, shared by both games: applies human actions, runs AI turns with a delay, and
// reports every change so App can keep the save current. Each game supplies a Driver (match/session.ts).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { GameEvent as CrazyEightsEvent } from '../games/crazy-eights/types'
import type { Driver, Step } from '../match/session'
import { adActive } from '../platform/ads'
import { currentPlatformState } from '../platform/bridge'
import type { Speed } from '../profile/save'
import { roundOver } from '../profile/settlement'
import { runPlayClock } from './play-clock'

export const AI_DELAY_MS: Record<Speed, number> = { normal: 850, fast: 320 }
export const ANIMATION_MS: Record<Speed, number> = { normal: 320, fast: 170 }
const HURRY_MS = 90

export interface EventBatch<E = CrazyEightsEvent> { id: number; events: E[] }

export function useMatch<M extends { state: { phase: string } }, A, E>(initial: M, driver: Driver<M, A, E>, options: {
  speed: Speed
  paused: boolean
  /** `action` is the human's own action, or null for AI and automatic steps. */
  onChange: (match: M, meaningful: boolean, action: A | null) => void
}) {
  const [match, setMatch] = useState(initial)
  const [batch, setBatch] = useState<EventBatch<E>>({ id: 0, events: [] })
  const [hurry, setHurry] = useState(false)
  const onChange = useRef(options.onChange)
  onChange.current = options.onChange

  const apply = useCallback((step: Step<M, E>, action: A | null) => {
    setMatch(step.match)
    setBatch(previous => ({ id: previous.id + 1, events: step.events }))
    onChange.current(step.match, step.meaningful, action)
  }, [])

  // A host or visibility event can arrive before the render that cancels a scheduled turn.
  const isPaused = useCallback(() => options.paused || adActive() || currentPlatformState().paused || globalThis.document?.hidden, [options.paused])
  /** `automatic`: the game acts for the human (President's forced pass), so it is not reported as their action. */
  const act = useCallback((action: A, automatic = false) => {
    if (isPaused()) return false
    apply(driver.humanAction(match, action), automatic ? null : action)
    return true
  }, [apply, isPaused, match, driver])

  // At once with the render that pauses or ends a round: the page may be frozen before a passive effect runs.
  const playing = !options.paused && !roundOver(match)
  useLayoutEffect(() => {
    runPlayClock(playing)
    return () => runPlayClock(false)
  }, [playing])

  const aiTurn = driver.aiToAct(match)
  // Speeding up lasts until the human must act again.
  useEffect(() => { if (!aiTurn) setHurry(false) }, [aiTurn])

  useEffect(() => {
    if (!aiTurn || options.paused) return
    const timer = setTimeout(() => {
      if (!isPaused()) apply(driver.aiStep(match), null)
    }, hurry ? HURRY_MS : AI_DELAY_MS[options.speed] * (1 + (driver.extraDelay?.(match) ?? 0)))
    return () => clearTimeout(timer)
  }, [match, aiTurn, options.paused, options.speed, hurry, apply, isPaused, driver])

  const speedUp = useCallback(() => { if (aiTurn && !isPaused()) setHurry(true) }, [aiTurn, isPaused])

  return { match, batch, act, speedUp, hurrying: hurry }
}
