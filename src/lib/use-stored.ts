import { useCallback, useSyncExternalStore } from 'react'
import type { z } from 'zod'

const listeners = new Set<() => void>()
const parsed = new Map<string, { raw: string | null; value: unknown }>()
/** Keeps the page working when the browser refuses storage (private mode, full quota). */
const memory = new Map<string, string>()

function readRaw(key: string): string | null {
  try {
    return memory.get(key) ?? localStorage.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** State kept in this browser. `initial` must be a stable reference. */
export function useStored<T>(key: string, schema: z.ZodType<T>, initial: T) {
  const read = useCallback((): T => {
    const raw = readRaw(key)
    const known = parsed.get(key)
    if (known && known.raw === raw) return known.value as T
    let value = initial
    if (raw !== null) {
      try {
        value = schema.parse(JSON.parse(raw))
      } catch {
        // Written by an older version or damaged: start over.
      }
    }
    parsed.set(key, { raw, value })
    return value
  }, [key, schema, initial])

  const value = useSyncExternalStore(subscribe, read, () => initial)

  const set = useCallback(
    (next: T | ((previous: T) => T)) => {
      const resolved =
        typeof next === 'function' ? (next as (previous: T) => T)(read()) : next
      const raw = JSON.stringify(resolved)
      try {
        localStorage.setItem(key, raw)
        memory.delete(key)
      } catch {
        memory.set(key, raw)
      }
      listeners.forEach((listener) => listener())
    },
    [key, read],
  )
  return [value, set] as const
}
