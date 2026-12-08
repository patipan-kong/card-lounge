// Key-value persistence for the save (adapted from The Merchant's Journey).
// - Hosted (Bridge present): every key goes through Bridge storage, read once at start-up in a single get
//   (SDK required step 4). Bridge batches writes and keeps unsent ones locally until the platform confirms them.
//   Under Bridge's mock platform (a plain browser) Bridge storage is localStorage under the same keys.
// - Without the Bridge: localStorage directly.
// If the platform cannot be read at start-up, nothing is written this session, so an unreachable cloud save is never
// overwritten by a fresh one.
import { useSyncExternalStore } from 'react'
import type { BridgeLike } from './bridge'

export const storageKeys = ['card-lounge/save'] as const
export type StorageKey = typeof storageKeys[number]

interface Backend {
  read(key: StorageKey): string | null
  write(key: StorageKey, value: string): void
}

const browser: Backend = {
  read: key => localStorage.getItem(key),
  write: (key, value) => localStorage.setItem(key, value),
}
let backend: Backend = browser
let writing: Promise<unknown> = Promise.resolve()
let flushPlatform: (() => Promise<unknown>) | null = null

let failed = false
const listeners = new Set<() => void>()
function reportFailure() {
  if (failed) return
  failed = true
  for (const listener of listeners) listener()
}

function cached(values: Map<StorageKey, string | null>, save?: (key: StorageKey, value: string) => Promise<void>): Backend {
  return {
    read: key => values.get(key) ?? null,
    write(key, value) {
      if (values.get(key) === value) return
      values.set(key, value)
      if (!save) return
      const saving = save(key, value).catch(reportFailure)
      writing = Promise.all([writing, saving])
    },
  }
}

/** Platform values may come back parsed; the save module expects the stored text. */
function text(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export async function initStorage(bridge: BridgeLike | null): Promise<void> {
  if (!bridge) return
  try {
    const loaded = await bridge.storage.get([...storageKeys], false)
    const list = Array.isArray(loaded) ? loaded : [loaded]
    const values = new Map(storageKeys.map((key, index) => [key, text(list[index])] as const))
    backend = cached(values, (key, value) => bridge.storage.set([key], [value]))
    if (bridge.storage.flush) flushPlatform = () => bridge.storage.flush!()
  } catch (error) {
    console.warn('Platform storage could not be read; progress will not be saved this session.', error)
    backend = cached(new Map())
    reportFailure()
  }
}

/** Without the Bridge, a browser that refuses storage is reported before play. */
export function checkBrowserStorage() {
  if (backend !== browser) return
  try {
    localStorage.setItem('card-lounge/probe', '1')
    localStorage.removeItem('card-lounge/probe')
  } catch {
    reportFailure()
  }
}

/** Hands pending writes to the platform now; resolves false on failure or after `limitMs`. Never rejects. */
export async function persistNow(limitMs = 3000): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const settle = (async () => { await writing; await flushPlatform?.(); return !failed })().catch(() => false)
  const persisted = await Promise.race([settle, new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), limitMs) })])
  clearTimeout(timer)
  return persisted
}

export function readKey(key: StorageKey): string | null {
  try { return backend.read(key) } catch { reportFailure(); return null }
}
export function writeKey(key: StorageKey, value: string) {
  try { backend.write(key, value) } catch { reportFailure() }
}

export const storageFailed = () => failed
export const useStorageFailure = () => useSyncExternalStore(listener => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}, () => failed)

/** For tests. */
export function resetStorage(custom?: Backend) {
  backend = custom ?? browser
  failed = false
  writing = Promise.resolve()
  flushPlatform = null
}
