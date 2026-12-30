import fs from 'node:fs'
import path from 'node:path'
import type { SideBuffs } from '@/engine/formulas/monsterService'
import type { Champion } from '@/types/champions'
import type { DraftSlot } from '@/types/draft'
import type { Item } from '@/types/items'
import type { Rune, RuneKeystone } from '@/types/runes'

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
    const data = JSON.parse(raw).data as Record<string, Omit<Item, 'id'>>
    cachedItemsData = Object.fromEntries(
      Object.entries(data).map(([id, item]) => [id, { ...item, id } as Item]),
    )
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

export interface DDragonDataset {
  champions: Record<string, Champion>
  championList: Champion[]
  items: Record<string, Item>
  runes: RuneKeystone[]
}

let cachedDataset: DDragonDataset | null = null

export function loadDDragonDataset(): DDragonDataset {
  if (cachedDataset) {
    return cachedDataset
  }

  const champions = loadChampionsData()
  const items = loadItemsData()
  const runes = loadRunesData()

  cachedDataset = {
    champions,
    championList: Object.values(champions),
    items,
    runes,
  }
  return cachedDataset
}

export function createDefaultSideBuffs(): SideBuffs {
  return {
    red: false,
    blue: false,
    baron: false,
    elder: false,
    infernal: 0,
    mountain: 0,
    ocean: 0,
    cloud: 0,
    hextech: 0,
    chemtech: 0,
    soul: 'none',
  }
}

export interface BuildSlotOptions {
  slotId: number
  side: 'blue' | 'red'
  role: DraftSlot['role'] | 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'
  champion: Champion
  level?: number
  itemIds?: string[]
  itemsMap: Record<string, Item>
  keystoneId?: number | null
  runes?: (Rune | null)[]
  spellRanks?: { q: number; w: number; e: number; r: number }
}

const ROLE_MAP: Record<string, DraftSlot['role']> = {
  TOP: 'Top',
  JUNGLE: 'Jungle',
  MID: 'Mid',
  ADC: 'Bot',
  SUPPORT: 'Support',
  Top: 'Top',
  Jungle: 'Jungle',
  Mid: 'Mid',
  Bot: 'Bot',
  Support: 'Support',
}

function resolveKeystone(keystoneId: number | null | undefined): {
  primaryPath: RuneKeystone | null
  primaryKeystone: Rune | null
} {
  if (keystoneId == null) {
    return { primaryPath: null, primaryKeystone: null }
  }
  const trees = loadRunesData()
  for (const tree of trees) {
    const keystone = tree.slots[0]?.runes.find((rune) => rune.id === keystoneId)
    if (keystone) {
      return { primaryPath: tree, primaryKeystone: keystone }
    }
  }
  throw new Error(`Keystone ID ${keystoneId} not found in runesReforged.json`)
}

export function buildDraftSlot(opts: BuildSlotOptions): DraftSlot {
  const items: (Item | null)[] = Array.from({ length: 6 }, (_, i) => {
    const id = opts.itemIds?.[i]
    if (!id) {
      return null
    }
    const found = opts.itemsMap[id]
    return found ? { ...found, id } : null
  })

  const { primaryPath, primaryKeystone } = resolveKeystone(opts.keystoneId)

  return {
    id: opts.slotId,
    side: opts.side,
    role: ROLE_MAP[opts.role] ?? 'Mid',
    champion: opts.champion,
    level: opts.level ?? 11,
    items,
    spellRanks: opts.spellRanks ?? { q: 5, w: 3, e: 1, r: 2 },
    runes: opts.runes ?? [],
    primaryPath,
    primaryKeystone,
    primaryRune1: null,
    primaryRune2: null,
    primaryRune3: null,
    secondaryPath: null,
    secondaryRune1: null,
    secondaryRune2: null,
  }
}
