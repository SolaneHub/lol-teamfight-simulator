import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Champion, DraftSlot, Item, RuneTree, SideBuffs } from '../../../src/types'

const DDRAGON_DIR = resolve(process.cwd(), 'public/ddragon/16.23.1')

export interface DDragonDataset {
  champions: Record<string, Champion>
  championList: Champion[]
  items: Record<string, Item>
  runes: RuneTree[]
}

let cachedDataset: DDragonDataset | null = null

export function loadDDragonDataset(): DDragonDataset {
  if (cachedDataset) return cachedDataset

  const champRaw = JSON.parse(readFileSync(resolve(DDRAGON_DIR, 'championFull.json'), 'utf-8')) as {
    data: Record<string, Champion>
  }
  const itemRaw = JSON.parse(readFileSync(resolve(DDRAGON_DIR, 'item.json'), 'utf-8')) as {
    data: Record<string, Item>
  }
  const runes = JSON.parse(readFileSync(resolve(DDRAGON_DIR, 'runesReforged.json'), 'utf-8')) as RuneTree[]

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
    infernalStacks: 0,
    mountainStacks: 0,
    oceanStacks: 0,
    cloudStacks: 0,
    chemtechStacks: 0,
    hextechStacks: 0,
    baronBuff: false,
    elderBuff: false,
    atakhanBuff: false,
    feastOfWarfare: false,
  }
}

export interface BuildSlotOptions {
  slotId: number
  side: 'blue' | 'red'
  role: string
  champion: Champion
  level?: number
  itemIds?: string[]
  itemsMap: Record<string, Item>
  keystoneId?: number | null
  spellRanks?: { q: number; w: number; e: number; r: number }
}

export function buildDraftSlot(opts: BuildSlotOptions): DraftSlot {
  const items: (Item | null)[] = Array.from({ length: 6 }, (_, i) => {
    const id = opts.itemIds?.[i]
    if (!id) return null
    const found = opts.itemsMap[id]
    return found ? { ...found, id } : null
  })

  return {
    id: opts.slotId,
    side: opts.side,
    role: opts.role,
    champion: opts.champion,
    level: opts.level ?? 11,
    items,
    spellRanks: opts.spellRanks ?? { q: 5, w: 3, e: 1, r: 2 },
    runes: [],
    summonerSpells: [null, null],
  }
}
