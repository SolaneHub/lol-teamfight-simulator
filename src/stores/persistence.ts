/**
 * Minimal, environment-safe localStorage access.
 * Never throws: missing storage (Node/Vitest/SSR), private mode or quota errors
 * degrade to "no persistence".
 */
const hasStorage = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null
  } catch {
    return false
  }
}

export const readStorage = (key: string): string | null => {
  if (!hasStorage()) {
    return null
  }
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export const writeStorage = (key: string, value: string): void => {
  if (!hasStorage()) {
    return
  }
  try {
    localStorage.setItem(key, value)
  } catch {
    // Quota exceeded / private mode: persistence is best-effort.
  }
}
