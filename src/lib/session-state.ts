import { useEffect, useState } from 'react'

function read<T>(key: string, initial: T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw === null ? initial : (JSON.parse(raw) as T)
  } catch {
    return initial
  }
}

// useState backed by sessionStorage: the value survives navigation and reloads
// for the current browser session (tab) only.
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => read(key, initial))
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage full or unavailable: keep the in-memory value only.
    }
  }, [key, value])
  return [value, setValue] as const
}
