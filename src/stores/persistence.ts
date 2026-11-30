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

export interface VersionedEnvelope<T> {
  schemaVersion: number
  data: T
}

export const readVersionedStorage = <T>(
  key: string,
  currentVersion: number,
  migrate?: (raw: unknown, fromVersion: number) => T | null,
): T | null => {
  const raw = readStorage(key)
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as Partial<VersionedEnvelope<unknown>> | null
    if (!parsed || typeof parsed !== 'object' || typeof parsed.schemaVersion !== 'number') {
      return null
    }
    if (parsed.schemaVersion === currentVersion) {
      return (parsed.data as T) ?? null
    }
    if (migrate) {
      return migrate(parsed.data, parsed.schemaVersion)
    }
    return null
  } catch {
    return null
  }
}

export const writeVersionedStorage = <T>(key: string, version: number, data: T): void => {
  try {
    const payload: VersionedEnvelope<T> = { schemaVersion: version, data }
    writeStorage(key, JSON.stringify(payload))
  } catch {
    // Serialization error: ignore.
  }
}
