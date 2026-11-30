import fs from 'node:fs'
import path from 'node:path'
import type { Champion } from '@/types/champions'
import type { Item } from '@/types/items'
import type { RuneKeystone } from '@/types/runes'

const LATEST_PATCH = (
  JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../../public/ddragon/latest.json'), 'utf8'),
  ) as { patch: string }
).patch

const DDRAGON_PATCH_DIR = path.resolve(__dirname, `../../public/ddragon/${LATEST_PATCH}`)

let cachedChampionsData: Record<string, Champion> | null = null
let cachedItemsData: Record<string, Item> | null = null
let cachedRunesData: RuneKeystone[] | null = null

/** Returns the active DDragon patch string from `public/ddragon/latest.json`. */
export function getLatestPatch(): string {
  return LATEST_PATCH
}

/**
 * Loads the canonical DDragon `championFull.json` (`data` map keyed by champion ID).
 * Caches the parsed object for the lifetime of the test worker.
 */
export function loadChampionsData(): Record<string, Champion> {
  if (!cachedChampionsData) {
    const raw = fs.readFileSync(path.join(DDRAGON_PATCH_DIR, 'championFull.json'), 'utf8')
    cachedChampionsData = JSON.parse(raw).data as Record<string, Champion>
  }
  return cachedChampionsData
}

/**
 * Loads the canonical DDragon `item.json` (`data` map keyed by item ID).
 * Caches the parsed object for the lifetime of the test worker.
 */
export function loadItemsData(): Record<string, Item> {
  if (!cachedItemsData) {
    const raw = fs.readFileSync(path.join(DDRAGON_PATCH_DIR, 'item.json'), 'utf8')
    cachedItemsData = JSON.parse(raw).data as Record<string, Item>
  }
  return cachedItemsData
}

/**
 * Loads the canonical DDragon `runesReforged.json` array.
 * Caches the parsed array for the lifetime of the test worker.
 */
export function loadRunesData(): RuneKeystone[] {
  if (!cachedRunesData) {
    const raw = fs.readFileSync(path.join(DDRAGON_PATCH_DIR, 'runesReforged.json'), 'utf8')
    cachedRunesData = JSON.parse(raw) as RuneKeystone[]
  }
  return cachedRunesData
}
