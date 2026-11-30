import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SideBuffs } from '@/engine/formulas/monsterService'
import type { Champion } from '@/types/champions'
import type { DraftSlot } from '@/types/draft'
import type { Item } from '@/types/items'
import type { RuneKeystone } from '@/types/runes'

const LATEST_PATCH = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/ddragon/latest.json'), 'utf-8')) as {
    patch: string
  }
).patch
const DDRAGON_DIR = resolve(process.cwd(), `public/ddragon/${LATEST_PATCH}`)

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

  const champRaw = JSON.parse(readFileSync(resolve(DDRAGON_DIR, 'championFull.json'), 'utf-8')) as {
    data: Record<string, Champion>
  }
  const itemRaw = JSON.parse(readFileSync(resolve(DDRAGON_DIR, 'item.json'), 'utf-8')) as {
    data: Record<string, Item>
  }
  const runes = JSON.parse(
    readFileSync(resolve(DDRAGON_DIR, 'runesReforged.json'), 'utf-8'),
  ) as RuneKeystone[]

  cachedDataset = {
    champions: champRaw.data,
    championList: Object.values(champRaw.data),
    items: itemRaw.data,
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

export function buildDraftSlot(opts: BuildSlotOptions): DraftSlot {
  const items: (Item | null)[] = Array.from({ length: 6 }, (_, i) => {
    const id = opts.itemIds?.[i]
    if (!id) {
      return null
    }
    const found = opts.itemsMap[id]
    return found ? { ...found, id } : null
  })

  return {
    id: opts.slotId,
    side: opts.side,
    role: ROLE_MAP[opts.role] ?? 'Mid',
    champion: opts.champion,
    level: opts.level ?? 11,
    items,
    spellRanks: opts.spellRanks ?? { q: 5, w: 3, e: 1, r: 2 },
    runes: [],
    primaryPath: null,
    primaryKeystone: null,
    primaryRune1: null,
    primaryRune2: null,
    primaryRune3: null,
    secondaryPath: null,
    secondaryRune1: null,
    secondaryRune2: null,
  }
}
