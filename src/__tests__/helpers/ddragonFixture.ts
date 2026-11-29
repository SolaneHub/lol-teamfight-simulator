import fs from 'node:fs'
import path from 'node:path'
import type { Champion } from '../../types'

const CANONICAL_CHAMPION_FULL_PATH = path.resolve(
  __dirname,
  '../../../public/ddragon/16.23.1/championFull.json',
)

let cachedChampionsData: Record<string, Champion> | null = null

/**
 * Loads the canonical DDragon `championFull.json` (`data` map keyed by champion ID).
 * Caches the parsed object for the lifetime of the test worker.
 */
export function loadChampionsData(): Record<string, Champion> {
  if (!cachedChampionsData) {
    const raw = fs.readFileSync(CANONICAL_CHAMPION_FULL_PATH, 'utf8')
    cachedChampionsData = JSON.parse(raw).data as Record<string, Champion>
  }
  return cachedChampionsData
}
