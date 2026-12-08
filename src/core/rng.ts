// Seeded pseudo-random numbers. The generator state is a single uint32 kept inside game state, so a saved match
// resumes with exactly the same future shuffles and AI choices. Functions are pure: they return the next state.

/** Mulberry32 step: a float in [0, 1) and the next state. */
export function nextFloat(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) >>> 0
  let bits = Math.imul(next ^ (next >>> 15), next | 1)
  bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
  return [((bits ^ (bits >>> 14)) >>> 0) / 0x100000000, next]
}

/** An integer in [0, n) and the next state. */
export function nextInt(state: number, n: number): [number, number] {
  const [value, next] = nextFloat(state)
  return [Math.floor(value * n), next]
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], state: number): [T[], number] {
  const result = [...items]
  let rng = state
  for (let i = result.length - 1; i > 0; i--) {
    let j: number
    ;[j, rng] = nextInt(rng, i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return [result, rng]
}

/** An independent uint32 seed for a named stream (deal, AI, characters) of one match seed. */
export function deriveSeed(seed: number, stream: number): number {
  let hash = Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b) ^ Math.imul(stream + 1, 0xc2b2ae35)
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x7feb352d)
  hash ^= hash >>> 15
  hash = Math.imul(hash, 0x846ca68b)
  return (hash ^ (hash >>> 16)) >>> 0
}

export const STREAM = { deal: 1, ai: 2, characters: 3 } as const

/** A fresh match seed. The only place outside tests that uses non-deterministic randomness. */
export const randomSeed = () => (Math.random() * 0x100000000) >>> 0

export const isSeed = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff
