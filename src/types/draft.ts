import type { Champion } from '@/types/champions'
import type { Item } from '@/types/items'
import type { Rune, RuneKeystone } from '@/types/runes'

export interface DraftSlot {
  id: number
  side: 'blue' | 'red'
  role: 'Top' | 'Jungle' | 'Mid' | 'Bot' | 'Support'
  champion: Champion | null
  level: number
  items: (Item | null)[]
  masterworkItems?: boolean[]
  itemStacks?: (number | undefined)[]
  spellRanks?: { q: number; w: number; e: number; r: number }

  // Runes Setup
  primaryPath: RuneKeystone | null
  primaryKeystone: Rune | null
  primaryRune1: Rune | null
  primaryRune2: Rune | null
  primaryRune3: Rune | null

  secondaryPath: RuneKeystone | null
  secondaryRune1: Rune | null
  secondaryRune2: Rune | null

  // Stat Shards
  shardOffensive?: 'adaptive' | 'as' | 'haste' | string | null
  shardFlex?: 'adaptive' | 'ms' | 'scaling_hp' | string | null
  shardDefensive?: 'scaling_hp' | 'tenacity' | 'flat_hp' | string | null
  // Stacks / Buffs
  questCompleted?: boolean
  conquerorStacks?: number
  lethalTempoStacks?: number
  darkHarvestStacks?: number
  hailOfBladesActive?: boolean
  runeStacks?: Record<string, number>
  statShards?: (string | null)[]
  runes?: (Rune | null)[]
}
