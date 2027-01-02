import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { Champion } from '@/types/champions'
import type { DraftSlot } from '@/types/draft'
import type { Item } from '@/types/items'
import type { Rune, RuneKeystone } from '@/types/runes'
import { useDDragonStore } from './ddragon'
import { readVersionedStorage, writeVersionedStorage } from './persistence'

export const DRAFT_STORAGE_KEY = 'lol_teamfight_sim_draft'
export const DRAFT_SCHEMA_VERSION = 1

export interface PersistedDraftSlot {
  id: number
  level: number
  championId: string | null
  itemIds: (string | null)[]
  itemStacks?: (number | undefined)[] | undefined
  masterworkItems?: boolean[] | undefined
  questCompleted?: boolean | undefined
  spellRanks?: { q: number; w: number; e: number; r: number } | undefined
  runeStacks?: Record<string, number> | undefined
  conquerorStacks?: number | undefined
  lethalTempoStacks?: number | undefined
  darkHarvestStacks?: number | undefined
  primaryPathId: number | null
  primaryKeystoneId: number | null
  primaryRune1Id: number | null
  primaryRune2Id: number | null
  primaryRune3Id: number | null
  secondaryPathId: number | null
  secondaryRune1Id: number | null
  secondaryRune2Id: number | null
  shardOffensive: string | null
  shardFlex: string | null
  shardDefensive: string | null
}

export interface PersistedDraftState {
  blueDraft: PersistedDraftSlot[]
  redDraft: PersistedDraftSlot[]
  selectedSlotId: number | null
  activeCustomizerSlotId: number | null
}

function serializeSlot(slot: DraftSlot): PersistedDraftSlot {
  return {
    id: slot.id,
    level: slot.level,
    championId: slot.champion?.id ?? null,
    itemIds: slot.items.map((item) => item?.id ?? null),
    itemStacks: slot.itemStacks ? [...slot.itemStacks] : undefined,
    masterworkItems: slot.masterworkItems ? [...slot.masterworkItems] : undefined,
    questCompleted: slot.questCompleted,
    spellRanks: slot.spellRanks ? { ...slot.spellRanks } : undefined,
    runeStacks: slot.runeStacks ? { ...slot.runeStacks } : undefined,
    conquerorStacks: slot.conquerorStacks,
    lethalTempoStacks: slot.lethalTempoStacks,
    darkHarvestStacks: slot.darkHarvestStacks,
    primaryPathId: slot.primaryPath?.id ?? null,
    primaryKeystoneId: slot.primaryKeystone?.id ?? null,
    primaryRune1Id: slot.primaryRune1?.id ?? null,
    primaryRune2Id: slot.primaryRune2?.id ?? null,
    primaryRune3Id: slot.primaryRune3?.id ?? null,
    secondaryPathId: slot.secondaryPath?.id ?? null,
    secondaryRune1Id: slot.secondaryRune1?.id ?? null,
    secondaryRune2Id: slot.secondaryRune2?.id ?? null,
    shardOffensive: slot.shardOffensive ?? null,
    shardFlex: slot.shardFlex ?? null,
    shardDefensive: slot.shardDefensive ?? null,
  }
}

function createEmptyDraftSlot(
  id: number,
  side: DraftSlot['side'],
  role: DraftSlot['role'],
): DraftSlot {
  return {
    id,
    side,
    role,
    champion: null,
    level: 1,
    items: new Array(role === 'Bot' ? 7 : 6).fill(null),
    primaryPath: null,
    primaryKeystone: null,
    primaryRune1: null,
    primaryRune2: null,
    primaryRune3: null,
    secondaryPath: null,
    secondaryRune1: null,
    secondaryRune2: null,
    shardOffensive: null,
    shardFlex: null,
    shardDefensive: null,
  }
}

export const useDraftStore = defineStore('draft', () => {
  const blueDraft = ref<DraftSlot[]>([
    createEmptyDraftSlot(1, 'blue', 'Top'),
    createEmptyDraftSlot(2, 'blue', 'Jungle'),
    createEmptyDraftSlot(3, 'blue', 'Mid'),
    createEmptyDraftSlot(4, 'blue', 'Bot'),
    createEmptyDraftSlot(5, 'blue', 'Support'),
  ])

  const redDraft = ref<DraftSlot[]>([
    createEmptyDraftSlot(6, 'red', 'Top'),
    createEmptyDraftSlot(7, 'red', 'Jungle'),
    createEmptyDraftSlot(8, 'red', 'Mid'),
    createEmptyDraftSlot(9, 'red', 'Bot'),
    createEmptyDraftSlot(10, 'red', 'Support'),
  ])

  const selectedSlotId = ref<number | null>(1)
  const activeCustomizerSlot = ref<DraftSlot | null>(null)

  const autoAdvance = () => {
    const nextBlue = blueDraft.value.find((s) => s.champion === null)
    if (nextBlue) {
      selectedSlotId.value = nextBlue.id
      return
    }
    const nextRed = redDraft.value.find((s) => s.champion === null)
    if (nextRed) {
      selectedSlotId.value = nextRed.id
      return
    }
    selectedSlotId.value = null
  }

  const assignChampion = (champ: Champion) => {
    if (selectedSlotId.value === null) {
      const firstEmpty = [...blueDraft.value, ...redDraft.value].find((s) => s.champion === null)
      if (firstEmpty) {
        selectedSlotId.value = firstEmpty.id
      } else {
        return
      }
    }

    // Prevent duplicates
    const isAlreadySelected =
      blueDraft.value.some((s) => s.champion?.id === champ.id) ||
      redDraft.value.some((s) => s.champion?.id === champ.id)

    if (isAlreadySelected) {
      return
    }

    const blueSlot = blueDraft.value.find((s) => s.id === selectedSlotId.value)
    if (blueSlot) {
      blueSlot.champion = champ
      activeCustomizerSlot.value = blueSlot
      return
    }

    const redSlot = redDraft.value.find((s) => s.id === selectedSlotId.value)
    if (redSlot) {
      redSlot.champion = champ
      activeCustomizerSlot.value = redSlot
    }
  }

  const unassignSlot = (slot: DraftSlot) => {
    const slotCount = slot.role === 'Bot' ? 7 : 6
    slot.champion = null
    slot.level = 1
    slot.items = new Array(slotCount).fill(null)
    slot.masterworkItems = new Array(slotCount).fill(false)
    slot.itemStacks = new Array(slotCount).fill(undefined)
    slot.questCompleted = false
    delete slot.spellRanks
    delete slot.runeStacks
    delete slot.conquerorStacks
    delete slot.lethalTempoStacks
    delete slot.darkHarvestStacks
    slot.primaryPath = null
    slot.primaryKeystone = null
    slot.primaryRune1 = null
    slot.primaryRune2 = null
    slot.primaryRune3 = null
    slot.secondaryPath = null
    slot.secondaryRune1 = null
    slot.secondaryRune2 = null
    slot.shardOffensive = null
    slot.shardFlex = null
    slot.shardDefensive = null

    // Sync customized slot to null and keep this slot selected
    selectedSlotId.value = slot.id
    activeCustomizerSlot.value = null
  }

  const selectCustomizerSlot = (slot: DraftSlot) => {
    selectedSlotId.value = slot.id
    if (slot.champion) {
      activeCustomizerSlot.value = slot
    } else {
      activeCustomizerSlot.value = null
    }
  }

  const resetDraft = () => {
    for (const slot of [...blueDraft.value, ...redDraft.value]) {
      const slotCount = slot.role === 'Bot' ? 7 : 6
      slot.champion = null
      slot.level = 1
      slot.items = new Array(slotCount).fill(null)
      slot.masterworkItems = new Array(slotCount).fill(false)
      slot.itemStacks = new Array(slotCount).fill(undefined)
      slot.questCompleted = false
      delete slot.spellRanks
      delete slot.runeStacks
      delete slot.conquerorStacks
      delete slot.lethalTempoStacks
      delete slot.darkHarvestStacks
      slot.primaryPath = null
      slot.primaryKeystone = null
      slot.primaryRune1 = null
      slot.primaryRune2 = null
      slot.primaryRune3 = null
      slot.secondaryPath = null
      slot.secondaryRune1 = null
      slot.secondaryRune2 = null
      slot.shardOffensive = null
      slot.shardFlex = null
      slot.shardDefensive = null
    }

    selectedSlotId.value = 1
    activeCustomizerSlot.value = null
  }

  const toggleMasterwork = (itemIndex: number) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    if (!activeCustomizerSlot.value.masterworkItems) {
      activeCustomizerSlot.value.masterworkItems = new Array(
        activeCustomizerSlot.value.items.length,
      ).fill(false)
    }
    activeCustomizerSlot.value.masterworkItems[itemIndex] =
      !activeCustomizerSlot.value.masterworkItems[itemIndex]
  }

  const setSpellRank = (spellIdx: number, rank: number) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    if (!activeCustomizerSlot.value.spellRanks) {
      activeCustomizerSlot.value.spellRanks = { q: 1, w: 1, e: 1, r: 1 }
    }
    const keys: ('q' | 'w' | 'e' | 'r')[] = ['q', 'w', 'e', 'r']
    const key = keys[spellIdx] || 'q'
    activeCustomizerSlot.value.spellRanks[key] = rank
  }

  // Rune Builder Operations
  const selectPrimaryPath = (tree: RuneKeystone) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    activeCustomizerSlot.value.primaryPath = tree
    activeCustomizerSlot.value.primaryKeystone = null
    activeCustomizerSlot.value.primaryRune1 = null
    activeCustomizerSlot.value.primaryRune2 = null
    activeCustomizerSlot.value.primaryRune3 = null

    if (activeCustomizerSlot.value.secondaryPath?.id === tree.id) {
      activeCustomizerSlot.value.secondaryPath = null
      activeCustomizerSlot.value.secondaryRune1 = null
      activeCustomizerSlot.value.secondaryRune2 = null
    }
  }

  const selectSecondaryPath = (tree: RuneKeystone) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    activeCustomizerSlot.value.secondaryPath = tree
    activeCustomizerSlot.value.secondaryRune1 = null
    activeCustomizerSlot.value.secondaryRune2 = null
  }

  const selectPrimaryRune = (slotIdx: number, rune: Rune) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    if (slotIdx === 0) {
      activeCustomizerSlot.value.primaryKeystone = rune
    } else if (slotIdx === 1) {
      activeCustomizerSlot.value.primaryRune1 = rune
    } else if (slotIdx === 2) {
      activeCustomizerSlot.value.primaryRune2 = rune
    } else if (slotIdx === 3) {
      activeCustomizerSlot.value.primaryRune3 = rune
    }
  }

  const toggleSecondaryRune = (rune: Rune, rowRunes?: Rune[]) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    const slot = activeCustomizerSlot.value
    if (slot.secondaryRune1?.id === rune.id) {
      slot.secondaryRune1 = null
      return
    }
    if (slot.secondaryRune2?.id === rune.id) {
      slot.secondaryRune2 = null
      return
    }

    let currentLineRunes: Rune[] = rowRunes || []
    if (currentLineRunes.length === 0 && slot.secondaryPath?.slots) {
      const parentSlot = slot.secondaryPath.slots.find((s) => s.runes.some((r) => r.id === rune.id))
      if (parentSlot) {
        currentLineRunes = parentSlot.runes
      }
    }

    const isRune1InSameRow = currentLineRunes.some((r) => r.id === slot.secondaryRune1?.id)
    const isRune2InSameRow = currentLineRunes.some((r) => r.id === slot.secondaryRune2?.id)

    if (isRune1InSameRow) {
      slot.secondaryRune1 = rune
    } else if (isRune2InSameRow) {
      slot.secondaryRune2 = rune
    } else if (!slot.secondaryRune1) {
      slot.secondaryRune1 = rune
    } else if (slot.secondaryRune2) {
      slot.secondaryRune2 = rune
    } else {
      slot.secondaryRune2 = rune
    }
  }

  const removeRunePage = () => {
    if (!activeCustomizerSlot.value) {
      return
    }
    activeCustomizerSlot.value.primaryPath = null
    activeCustomizerSlot.value.primaryKeystone = null
    activeCustomizerSlot.value.primaryRune1 = null
    activeCustomizerSlot.value.primaryRune2 = null
    activeCustomizerSlot.value.primaryRune3 = null
    activeCustomizerSlot.value.secondaryPath = null
    activeCustomizerSlot.value.secondaryRune1 = null
    activeCustomizerSlot.value.secondaryRune2 = null
    activeCustomizerSlot.value.shardOffensive = null
    activeCustomizerSlot.value.shardFlex = null
    activeCustomizerSlot.value.shardDefensive = null
  }

  const setShardOffensive = (val: 'adaptive' | 'as' | 'haste') => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.shardOffensive = val
    }
  }

  const setShardFlex = (val: 'adaptive' | 'ms' | 'scaling_hp') => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.shardFlex = val
    }
  }

  const setShardDefensive = (val: 'scaling_hp' | 'tenacity' | 'flat_hp') => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.shardDefensive = val
    }
  }

  const setItemStack = (itemIndex: number, stacks: number) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    if (!activeCustomizerSlot.value.itemStacks) {
      activeCustomizerSlot.value.itemStacks = new Array(
        activeCustomizerSlot.value.items.length,
      ).fill(undefined)
    }
    const item = activeCustomizerSlot.value.items[itemIndex]
    const name = item?.name.toLowerCase() || ''
    const itemId = String(item?.id || '')
    const isMejai = name.includes('mejai') || itemId === '3041' || itemId === '223041'
    const isDarkSeal =
      name.includes('dark seal') ||
      name.includes('sigillo oscuro') ||
      itemId === '1082' ||
      itemId === '221082'
    const isRoA =
      name.includes('rod of ages') ||
      name.includes('bastone delle ere') ||
      itemId === '6657' ||
      itemId === '226657'
    const isHeartsteel =
      name.includes('heartsteel') ||
      name.includes("cuore d'acciaio") ||
      itemId === '3084' ||
      itemId === '223084'
    const isHubris =
      name.includes('hubris') ||
      name.includes('superbia') ||
      itemId === '6697' ||
      itemId === '226697'
    const isShojin = name.includes('shojin') || itemId === '3161' || itemId === '223161'
    const isTear =
      name.includes('tear of the goddess') ||
      name.includes('lacrima della dea') ||
      name.includes("winter's approach") ||
      name.includes("approccio dell'inverno") ||
      itemId === '3070' ||
      itemId === '3119'

    let maxStacks = 0
    if (isHeartsteel) {
      maxStacks = 2000
    } else if (isTear) {
      maxStacks = 360
    } else if (isHubris) {
      maxStacks = 50
    } else if (isMejai) {
      maxStacks = 25
    } else if (isDarkSeal || isRoA) {
      maxStacks = 10
    } else if (isShojin) {
      maxStacks = 4
    }

    const clamped = Math.min(maxStacks, Math.max(0, Number.isNaN(stacks) ? 0 : stacks))
    activeCustomizerSlot.value.itemStacks[itemIndex] = clamped
  }

  const setRuneStack = (runeKey: string, stacks: number) => {
    if (!activeCustomizerSlot.value) {
      return
    }
    if (!activeCustomizerSlot.value.runeStacks) {
      activeCustomizerSlot.value.runeStacks = {}
    }
    const val = Math.max(0, Number.isNaN(stacks) ? 0 : stacks)
    activeCustomizerSlot.value.runeStacks[runeKey] = val
    if (runeKey === 'conqueror') {
      activeCustomizerSlot.value.conquerorStacks = val
    }
    if (runeKey === 'lethalTempo') {
      activeCustomizerSlot.value.lethalTempoStacks = val
    }
    if (runeKey === 'darkHarvest') {
      activeCustomizerSlot.value.darkHarvestStacks = val
    }
  }

  const selectItemForSlot = (idx: number, item: Item) => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.items[idx] = item
      if (activeCustomizerSlot.value.masterworkItems) {
        activeCustomizerSlot.value.masterworkItems[idx] = false
      }
      if (!activeCustomizerSlot.value.itemStacks) {
        activeCustomizerSlot.value.itemStacks = new Array(
          activeCustomizerSlot.value.items.length,
        ).fill(undefined)
      }
      const name = item.name.toLowerCase()
      const itemId = String(item.id || '')
      const isMejai = name.includes('mejai') || itemId === '3041' || itemId === '223041'
      const isDarkSeal =
        name.includes('dark seal') ||
        name.includes('sigillo oscuro') ||
        itemId === '1082' ||
        itemId === '221082'
      const isRoA =
        name.includes('rod of ages') ||
        name.includes('bastone delle ere') ||
        itemId === '6657' ||
        itemId === '226657'
      const isHeartsteel =
        name.includes('heartsteel') ||
        name.includes("cuore d'acciaio") ||
        itemId === '3084' ||
        itemId === '223084'
      const isHubris =
        name.includes('hubris') ||
        name.includes('superbia') ||
        itemId === '6697' ||
        itemId === '226697'
      const isShojin = name.includes('shojin') || itemId === '3161' || itemId === '223161'
      const isTear =
        name.includes('tear of the goddess') ||
        name.includes('lacrima della dea') ||
        name.includes("winter's approach") ||
        name.includes("approccio dell'inverno") ||
        itemId === '3070' ||
        itemId === '3119'

      if (isHeartsteel) {
        activeCustomizerSlot.value.itemStacks[idx] = 300
      } else if (isTear) {
        activeCustomizerSlot.value.itemStacks[idx] = 360
      } else if (isHubris) {
        activeCustomizerSlot.value.itemStacks[idx] = 5
      } else if (isMejai) {
        activeCustomizerSlot.value.itemStacks[idx] = 25
      } else if (isDarkSeal || isRoA) {
        activeCustomizerSlot.value.itemStacks[idx] = 10
      } else if (isShojin) {
        activeCustomizerSlot.value.itemStacks[idx] = 4
      } else {
        activeCustomizerSlot.value.itemStacks[idx] = undefined
      }
    }
  }

  const removeItemFromSlot = (idx: number) => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.items[idx] = null
      if (activeCustomizerSlot.value.masterworkItems) {
        activeCustomizerSlot.value.masterworkItems[idx] = false
      }
      if (activeCustomizerSlot.value.itemStacks) {
        activeCustomizerSlot.value.itemStacks[idx] = undefined
      }
    }
  }

  const toggleQuestCompleted = () => {
    if (activeCustomizerSlot.value) {
      activeCustomizerSlot.value.questCompleted = !activeCustomizerSlot.value.questCompleted
    }
  }

  const ddragonStore = useDDragonStore()
  let isHydrating = false
  let hasHydrated = false

  const findRuneById = (path: RuneKeystone | null, runeId: number | null): Rune | null => {
    if (!path || runeId === null) {
      return null
    }
    for (const slot of path.slots) {
      const found = slot.runes.find((r) => r.id === runeId)
      if (found) {
        return found
      }
    }
    return null
  }

  const hydrateSlot = (target: DraftSlot, persisted: PersistedDraftSlot) => {
    target.level =
      typeof persisted.level === 'number' && persisted.level >= 1 && persisted.level <= 18
        ? persisted.level
        : 1
    target.champion = persisted.championId
      ? (ddragonStore.allChampions.find((c) => c.id === persisted.championId) ?? null)
      : null
    const slotCount = target.role === 'Bot' ? 7 : 6
    target.items = Array.from({ length: slotCount }, (_, idx) => {
      const itemId = persisted.itemIds[idx] ?? null
      return itemId ? (ddragonStore.allItems.find((i) => i.id === itemId) ?? null) : null
    })
    if (persisted.itemStacks) {
      target.itemStacks = [...persisted.itemStacks]
    }
    if (Array.isArray(persisted.masterworkItems)) {
      target.masterworkItems = Array.from(
        { length: slotCount },
        (_, idx) => persisted.masterworkItems?.[idx] === true,
      )
    }
    if (persisted.questCompleted !== undefined) {
      target.questCompleted = persisted.questCompleted
    }
    if (persisted.spellRanks) {
      target.spellRanks = { ...persisted.spellRanks }
    }
    if (persisted.runeStacks && typeof persisted.runeStacks === 'object') {
      const sanitized: Record<string, number> = {}
      for (const [key, val] of Object.entries(persisted.runeStacks)) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          sanitized[key] = Math.max(0, val)
        }
      }
      target.runeStacks = sanitized
    }
    if (
      typeof persisted.conquerorStacks === 'number' &&
      Number.isFinite(persisted.conquerorStacks)
    ) {
      target.conquerorStacks = Math.max(0, persisted.conquerorStacks)
    }
    if (
      typeof persisted.lethalTempoStacks === 'number' &&
      Number.isFinite(persisted.lethalTempoStacks)
    ) {
      target.lethalTempoStacks = Math.max(0, persisted.lethalTempoStacks)
    }
    if (
      typeof persisted.darkHarvestStacks === 'number' &&
      Number.isFinite(persisted.darkHarvestStacks)
    ) {
      target.darkHarvestStacks = Math.max(0, persisted.darkHarvestStacks)
    }

    target.primaryPath =
      persisted.primaryPathId !== null
        ? (ddragonStore.allRunes.find((p) => p.id === persisted.primaryPathId) ?? null)
        : null
    target.primaryKeystone = findRuneById(target.primaryPath, persisted.primaryKeystoneId)
    target.primaryRune1 = findRuneById(target.primaryPath, persisted.primaryRune1Id)
    target.primaryRune2 = findRuneById(target.primaryPath, persisted.primaryRune2Id)
    target.primaryRune3 = findRuneById(target.primaryPath, persisted.primaryRune3Id)

    target.secondaryPath =
      persisted.secondaryPathId !== null
        ? (ddragonStore.allRunes.find((p) => p.id === persisted.secondaryPathId) ?? null)
        : null
    target.secondaryRune1 = findRuneById(target.secondaryPath, persisted.secondaryRune1Id)
    target.secondaryRune2 = findRuneById(target.secondaryPath, persisted.secondaryRune2Id)

    target.shardOffensive = persisted.shardOffensive ?? null
    target.shardFlex = persisted.shardFlex ?? null
    target.shardDefensive = persisted.shardDefensive ?? null
  }

  const hydrateFromDDragon = () => {
    if (ddragonStore.allChampions.length === 0) {
      return
    }
    const persisted = readVersionedStorage<PersistedDraftState>(
      DRAFT_STORAGE_KEY,
      DRAFT_SCHEMA_VERSION,
    )
    if (!persisted) {
      hasHydrated = true
      return
    }
    isHydrating = true
    try {
      for (const pSlot of persisted.blueDraft) {
        const target = blueDraft.value.find((s) => s.id === pSlot.id)
        if (target) {
          hydrateSlot(target, pSlot)
        }
      }
      for (const pSlot of persisted.redDraft) {
        const target = redDraft.value.find((s) => s.id === pSlot.id)
        if (target) {
          hydrateSlot(target, pSlot)
        }
      }
      if (persisted.selectedSlotId !== undefined) {
        selectedSlotId.value = persisted.selectedSlotId
      }
      if (
        persisted.activeCustomizerSlotId !== undefined &&
        persisted.activeCustomizerSlotId !== null
      ) {
        activeCustomizerSlot.value =
          blueDraft.value.find((s) => s.id === persisted.activeCustomizerSlotId) ??
          redDraft.value.find((s) => s.id === persisted.activeCustomizerSlotId) ??
          null
      }
      hasHydrated = true
    } finally {
      isHydrating = false
    }
  }

  // Hydrate immediately if DDragon is already loaded, otherwise wait for load
  if (ddragonStore.allChampions.length > 0) {
    hydrateFromDDragon()
  }
  watch(
    () => ddragonStore.allChampions.length,
    (len) => {
      if (len > 0 && !hasHydrated) {
        hydrateFromDDragon()
      }
    },
  )

  watch(
    [blueDraft, redDraft, selectedSlotId, activeCustomizerSlot],
    () => {
      if (isHydrating) {
        return
      }
      writeVersionedStorage<PersistedDraftState>(DRAFT_STORAGE_KEY, DRAFT_SCHEMA_VERSION, {
        blueDraft: blueDraft.value.map(serializeSlot),
        redDraft: redDraft.value.map(serializeSlot),
        selectedSlotId: selectedSlotId.value,
        activeCustomizerSlotId: activeCustomizerSlot.value?.id ?? null,
      })
    },
    { deep: true },
  )

  return {
    blueDraft,
    redDraft,
    selectedSlotId,
    activeCustomizerSlot,
    hydrateFromDDragon,
    assignChampion,
    unassignSlot,
    selectCustomizerSlot,
    autoAdvance,
    resetDraft,

    // Runes
    selectPrimaryPath,
    selectSecondaryPath,
    selectPrimaryRune,
    toggleSecondaryRune,
    removeRunePage,
    setRuneStack,

    // Shards
    setShardOffensive,
    setShardFlex,
    setShardDefensive,

    // Items
    selectItemForSlot,
    removeItemFromSlot,
    toggleMasterwork,
    setItemStack,
    setSpellRank,
    toggleQuestCompleted,
  }
})
