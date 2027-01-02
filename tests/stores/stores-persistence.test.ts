import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import {
  getActivePatch,
  getChampionIconUrl,
  resetActivePatch,
  setActivePatch,
} from '@/data/championService'
import { runeService } from '@/data/runeService'
import {
  CALCULATOR_PERSIST_DEBOUNCE_MS,
  CALCULATOR_SCHEMA_VERSION,
  CALCULATOR_STORAGE_KEY,
  createDefaultCalculatorState,
  parsePersistedCalculatorState,
  useCalculatorStore,
} from '@/stores/calculator'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'
import { readStorage, writeStorage } from '@/stores/persistence'
import { loadChampionsData } from '../helpers/ddragonFixture'

const createMemoryStorage = (seed: Record<string, string> = {}) => {
  const data = new Map(Object.entries(seed))
  const setItem = vi.fn((k: string, v: string) => {
    data.set(k, String(v))
  })
  return {
    data,
    setItem,
    storage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem,
      removeItem: (k: string) => data.delete(k),
      clear: () => data.clear(),
      key: (i: number) => [...data.keys()][i] ?? null,
      get length() {
        return data.size
      },
    },
  }
}

const flushPersist = async () => {
  await nextTick()
  vi.advanceTimersByTime(CALCULATOR_PERSIST_DEBOUNCE_MS + 1)
}

const legacyPayload = {
  selectedAttackerSlotId: 2,
  selectedDefenderSlotId: 7,
  selectedAttackerSlotIds: [2, 3],
  selectedDefenderSlotIds: [7],
  teamfightActions: [{ id: 'k3j9x2a', actorSlotId: 2, action: 'Q', targetSlotIds: [7] }],
  testDuration: 8,
  enforceCooldowns: false,
  attackerBuffs: { ...createDefaultCalculatorState().attackerBuffs, baron: true, infernal: 2 },
  defenderBuffs: createDefaultCalculatorState().defenderBuffs,
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  resetActivePatch()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('stores without localStorage (Node)', () => {
  it('instantiates ddragon and calculator stores without crashing', async () => {
    expect(typeof localStorage).toBe('undefined')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const dd = useDDragonStore()
    expect(dd.currentPatch).toBe('latest')
    const calc = useCalculatorStore()
    expect(calc.selectedAttackerSlotIds).toEqual([1])
    calc.addTeamfightAction(1, 'Q', [])
    await flushPersist()
    await expect(dd.setPatch('14.1.1')).resolves.toBeUndefined()
  })

  it('survives a storage that throws on every access', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    const dd = useDDragonStore()
    expect(dd.currentPatch).toBe('latest')
    const calc = useCalculatorStore()
    calc.enforceCooldowns = false
    await expect(flushPersist()).resolves.toBeUndefined()
  })
})

describe('calculator persistence', () => {
  it('loads a legacy payload (no schemaVersion) and rewrites it as v1 without legacy keys', async () => {
    const mem = createMemoryStorage({ [CALCULATOR_STORAGE_KEY]: JSON.stringify(legacyPayload) })
    vi.stubGlobal('localStorage', mem.storage)
    const calc = useCalculatorStore()
    expect(calc.selectedAttackerSlotIds).toEqual([2, 3])
    expect(calc.enforceCooldowns).toBe(false)
    expect(calc.attackerBuffs.baron).toBe(true)
    expect(calc.teamfightActions[0]?.id).toBe('k3j9x2a')

    await flushPersist()
    expect(mem.setItem).not.toHaveBeenCalled() // no write on hydration

    calc.enforceCooldowns = true
    await flushPersist()
    const saved = JSON.parse(mem.data.get(CALCULATOR_STORAGE_KEY) ?? '{}')
    expect(saved.schemaVersion).toBe(CALCULATOR_SCHEMA_VERSION)
    expect(saved.enforceCooldowns).toBe(true)
    expect(saved.selectedAttackerSlotIds).toEqual([2, 3])
    expect('selectedAttackerSlotId' in saved).toBe(false)
    expect('selectedDefenderSlotId' in saved).toBe(false)
    expect('testDuration' in saved).toBe(false)
  })

  it('falls back to defaults on corrupted JSON', () => {
    const mem = createMemoryStorage({ [CALCULATOR_STORAGE_KEY]: '{not json' })
    vi.stubGlobal('localStorage', mem.storage)
    const calc = useCalculatorStore()
    expect(calc.selectedAttackerSlotIds).toEqual([1])
    expect(calc.teamfightActions).toEqual([])
    expect(parsePersistedCalculatorState('"string"')).toEqual(createDefaultCalculatorState())
    expect(parsePersistedCalculatorState('null')).toEqual(createDefaultCalculatorState())
  })

  it('sanitizes wrongly-typed fields individually and ignores legacy keys', () => {
    const state = parsePersistedCalculatorState(
      JSON.stringify({
        selectedAttackerSlotId: 'x',
        selectedDefenderSlotIds: [99, 8],
        testDuration: 500,
        enforceCooldowns: 'yes',
        attackerBuffs: { red: 'no', infernal: 3 },
        teamfightActions: [
          { actorSlotId: 1, action: 'Z', targetSlotIds: [6] },
          { actorSlotId: 1, action: 'R', targetSlotIds: [6, 42] },
        ],
      }),
    )
    expect(state.selectedDefenderSlotIds).toEqual([8])
    expect(state.enforceCooldowns).toBe(true)
    expect(state.attackerBuffs.red).toBe(false)
    expect(state.attackerBuffs.infernal).toBe(3)
    expect(state.teamfightActions).toEqual([
      { id: 'act-1', actorSlotId: 1, action: 'R', targetSlotIds: [6] },
    ])
    expect('selectedAttackerSlotId' in state).toBe(false)
    expect('selectedDefenderSlotId' in state).toBe(false)
    expect('testDuration' in state).toBe(false)
  })

  it('clamps out-of-range drake stacks to 0..4 and falls back to none for invalid soul', () => {
    const state = parsePersistedCalculatorState(
      JSON.stringify({
        attackerBuffs: {
          red: true,
          blue: false,
          baron: true,
          elder: false,
          infernal: -2,
          mountain: 99,
          ocean: Number.NaN,
          cloud: 2.8,
          hextech: 4,
          chemtech: 0,
          soul: 'invalid_soul',
        },
        defenderBuffs: {
          infernal: 3,
          soul: 'hextech',
        },
      }),
    )
    expect(state.attackerBuffs).toEqual({
      red: true,
      blue: false,
      baron: true,
      elder: false,
      infernal: 0,
      mountain: 4,
      ocean: 0,
      cloud: 2,
      hextech: 4,
      chemtech: 0,
      soul: 'none',
    })
    expect(state.defenderBuffs.infernal).toBe(3)
    expect(state.defenderBuffs.soul).toBe('hextech')
  })

  it('accepts current schemaVersion and rejects unknown future versions', () => {
    const v1 = parsePersistedCalculatorState(
      JSON.stringify({ ...legacyPayload, schemaVersion: CALCULATOR_SCHEMA_VERSION }),
    )
    expect(v1.selectedAttackerSlotIds).toEqual([2, 3])
    const future = parsePersistedCalculatorState(
      JSON.stringify({ ...legacyPayload, schemaVersion: 99 }),
    )
    expect(future).toEqual(createDefaultCalculatorState())
  })

  it('debounces bursts of mutations and persists the final state with schemaVersion', async () => {
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)
    const calc = useCalculatorStore()
    for (let i = 1; i <= 10; i++) {
      calc.attackerBuffs.infernal = i
      await nextTick()
    }
    expect(mem.data.has(CALCULATOR_STORAGE_KEY)).toBe(false)
    vi.advanceTimersByTime(CALCULATOR_PERSIST_DEBOUNCE_MS + 1)
    const saved = JSON.parse(mem.data.get(CALCULATOR_STORAGE_KEY) ?? '{}')
    expect(saved.schemaVersion).toBe(CALCULATOR_SCHEMA_VERSION)
    expect(saved.attackerBuffs.infernal).toBe(10)
  })
})

describe('deterministic action ids', () => {
  it('produces identical ids for identical sequences across fresh stores', () => {
    const run = () => {
      setActivePinia(createPinia())
      const calc = useCalculatorStore()
      calc.addTeamfightAction(1, 'Q', [6])
      calc.addTeamfightAction(6, 'AA', [])
      calc.addTeamfightAction(2, 'R', [7, 8])
      return calc.teamfightActions.map((a) => a.id)
    }
    expect(run()).toEqual(['act-1', 'act-2', 'act-3'])
    expect(run()).toEqual(run())
  })

  it('continues after the highest persisted id without collisions', () => {
    const mem = createMemoryStorage({
      [CALCULATOR_STORAGE_KEY]: JSON.stringify({
        ...legacyPayload,
        teamfightActions: [
          { id: 'act-5', actorSlotId: 1, action: 'Q', targetSlotIds: [6] },
          { id: 'legacy1', actorSlotId: 1, action: 'W', targetSlotIds: [6] },
        ],
      }),
    })
    vi.stubGlobal('localStorage', mem.storage)
    const calc = useCalculatorStore()
    calc.addTeamfightAction(1, 'E', [6])
    expect(calc.teamfightActions.map((a) => a.id)).toEqual(['act-5', 'legacy1', 'act-6'])
  })
})

describe('ddragon patch persistence and activePatch', () => {
  it('reads the legacy selectedPatch key', () => {
    vi.stubGlobal('localStorage', createMemoryStorage({ selectedPatch: '14.1.1' }).storage)
    expect(useDDragonStore().currentPatch).toBe('14.1.1')
  })

  it('uses explicit patch over the display default and ignores invalid patches', () => {
    expect(getChampionIconUrl('Ahri')).toContain('/cdn/latest/')
    setActivePatch('14.1.1')
    expect(getChampionIconUrl('Ahri')).toContain('/cdn/14.1.1/')
    setActivePatch('')
    setActivePatch('../evil')
    expect(getActivePatch()).toBe('14.1.1')
    expect(getChampionIconUrl('Ahri', '13.1.1')).toContain('/cdn/13.1.1/')
  })

  it('runeService.getRunes returns [] gracefully when offline (all fetches fail)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')))
    const runes = await runeService.getRunes('16.99.1')
    expect(runes).toEqual([])
  })
})

describe('calculatorStore full serialization round-trip', () => {
  it('persists and rehydrates all calculator state fields across fresh stores', async () => {
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)

    const calc1 = useCalculatorStore()
    calc1.selectedAttackerSlotIds = [3, 4]
    calc1.selectedDefenderSlotIds = [8, 9]
    calc1.enforceCooldowns = false
    calc1.attackerBuffs.baron = true
    calc1.attackerBuffs.infernal = 3
    calc1.defenderBuffs.mountain = 2
    calc1.addTeamfightAction(3, 'Q', [8, 9])
    calc1.addTeamfightAction(4, 'AA', [8])

    await flushPersist()
    const saved = JSON.parse(mem.data.get(CALCULATOR_STORAGE_KEY) ?? '{}')
    expect(saved.schemaVersion).toBe(CALCULATOR_SCHEMA_VERSION)
    expect(saved.enforceCooldowns).toBe(false)

    setActivePinia(createPinia())
    const calc2 = useCalculatorStore()
    expect(calc2.selectedAttackerSlotIds).toEqual([3, 4])
    expect(calc2.selectedDefenderSlotIds).toEqual([8, 9])
    expect(calc2.enforceCooldowns).toBe(false)
    expect(calc2.attackerBuffs.baron).toBe(true)
    expect(calc2.attackerBuffs.infernal).toBe(3)
    expect(calc2.defenderBuffs.mountain).toBe(2)
    expect(calc2.teamfightActions).toEqual([
      { id: 'act-1', actorSlotId: 3, action: 'Q', targetSlotIds: [8, 9] },
      { id: 'act-2', actorSlotId: 4, action: 'AA', targetSlotIds: [8] },
    ])
  })
})

describe('draftStore integration and reset', () => {
  it('assigns real DDragon champions, prevents duplicates, and resets all 10 slots cleanly', () => {
    const champions = loadChampionsData()
    const ahri = champions['Ahri']
    const jinx = champions['Jinx']
    expect(ahri).toBeDefined()
    expect(jinx).toBeDefined()

    const draft = useDraftStore()
    expect(draft.selectedSlotId).toBe(1)

    draft.assignChampion(ahri!)
    expect(draft.blueDraft[0]?.champion?.id).toBe('Ahri')
    expect(draft.activeCustomizerSlot?.id).toBe(1)

    // Duplicate champion is ignored
    draft.autoAdvance()
    expect(draft.selectedSlotId).toBe(2)
    draft.assignChampion(ahri!)
    expect(draft.blueDraft[1]?.champion).toBeNull()

    // Assign second champion
    draft.assignChampion(jinx!)
    expect(draft.blueDraft[1]?.champion?.id).toBe('Jinx')

    // Reset clears all 10 slots, preserves Bot 7-slot invariant, and resets selection
    draft.resetDraft()
    expect(draft.selectedSlotId).toBe(1)
    expect(draft.activeCustomizerSlot).toBeNull()
    expect(draft.blueDraft.every((s) => s.champion === null && s.level === 1)).toBe(true)
    expect(draft.redDraft.every((s) => s.champion === null && s.level === 1)).toBe(true)
    expect(draft.blueDraft.find((s) => s.role === 'Bot')?.items).toHaveLength(7)
    expect(draft.blueDraft.find((s) => s.role === 'Top')?.items).toHaveLength(6)
    expect(draft.redDraft.find((s) => s.role === 'Bot')?.items).toHaveLength(7)
  })
})

describe('persistence.ts helpers', () => {
  it('reads and writes when localStorage is available and degrades safely when missing', () => {
    expect(readStorage('missing-key')).toBeNull()
    writeStorage('missing-key', 'value')

    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)
    writeStorage('test-key', 'hello')
    expect(readStorage('test-key')).toBe('hello')
  })
})

describe('draftStore versioned persistence and DDragon hydration', () => {
  it('persists champion/item IDs with schemaVersion and rehydrates from DDragon', async () => {
    const { DRAFT_SCHEMA_VERSION, DRAFT_STORAGE_KEY, useDraftStore } = await import(
      '@/stores/draft'
    )
    const { nextTick } = await import('vue')
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)

    const ddragon1 = useDDragonStore()
    ddragon1.allChampions = [
      { id: 'Ahri', name: 'Ahri', key: '103' } as never,
      { id: 'Jinx', name: 'Jinx', key: '222' } as never,
    ]
    ddragon1.allItems = [{ id: '3089', name: "Rabadon's Deathcap" } as never]

    const draft1 = useDraftStore()
    draft1.selectedSlotId = 1
    draft1.assignChampion(ddragon1.allChampions[0]!)
    draft1.selectItemForSlot(0, ddragon1.allItems[0]!)
    await nextTick()

    const raw = mem.storage.getItem(DRAFT_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!)
    expect(parsed.schemaVersion).toBe(DRAFT_SCHEMA_VERSION)
    expect(parsed.data.blueDraft[0].championId).toBe('Ahri')
    expect(parsed.data.blueDraft[0].itemIds[0]).toBe('3089')

    // Simulate fresh reload
    setActivePinia(createPinia())
    const ddragon2 = useDDragonStore()
    ddragon2.allChampions = [
      { id: 'Ahri', name: 'Ahri', key: '103' } as never,
      { id: 'Jinx', name: 'Jinx', key: '222' } as never,
    ]
    ddragon2.allItems = [{ id: '3089', name: "Rabadon's Deathcap" } as never]
    const draft2 = useDraftStore()
    expect(draft2.blueDraft[0]?.champion?.id).toBe('Ahri')
    expect(draft2.blueDraft[0]?.items[0]?.id).toBe('3089')
  })

  it('ignores corrupted or unknown schemaVersion draft payloads safely', async () => {
    const { DRAFT_STORAGE_KEY, useDraftStore } = await import('@/stores/draft')
    const mem = createMemoryStorage({
      [DRAFT_STORAGE_KEY]: JSON.stringify({ schemaVersion: 999, data: { blueDraft: [] } }),
    })
    vi.stubGlobal('localStorage', mem.storage)

    const ddragon = useDDragonStore()
    ddragon.allChampions = [{ id: 'Ahri', name: 'Ahri', key: '103' } as never]
    const draft = useDraftStore()
    expect(draft.blueDraft[0]?.champion).toBeNull()
  })

  it('round-trips masterworkItems, runeStacks, and dedicated stack fields', async () => {
    const { DRAFT_SCHEMA_VERSION, DRAFT_STORAGE_KEY, useDraftStore } = await import(
      '@/stores/draft'
    )
    const { nextTick } = await import('vue')
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)

    const ddragon1 = useDDragonStore()
    ddragon1.allChampions = [{ id: 'Ahri', name: 'Ahri', key: '103' } as never]
    ddragon1.allItems = [{ id: '3089', name: "Rabadon's Deathcap" } as never]

    const draft1 = useDraftStore()
    draft1.selectedSlotId = 1
    draft1.assignChampion(ddragon1.allChampions[0]!)
    draft1.selectItemForSlot(0, ddragon1.allItems[0]!)
    draft1.toggleMasterwork(0)
    draft1.setRuneStack('conqueror', 12)
    draft1.setRuneStack('lethalTempo', 6)
    draft1.setRuneStack('darkHarvest', 15)
    await nextTick()

    const raw = mem.storage.getItem(DRAFT_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!)
    expect(parsed.schemaVersion).toBe(DRAFT_SCHEMA_VERSION)
    expect(parsed.data.blueDraft[0].masterworkItems).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ])
    expect(parsed.data.blueDraft[0].runeStacks).toEqual({
      conqueror: 12,
      lethalTempo: 6,
      darkHarvest: 15,
    })
    expect(parsed.data.blueDraft[0].conquerorStacks).toBe(12)
    expect(parsed.data.blueDraft[0].lethalTempoStacks).toBe(6)
    expect(parsed.data.blueDraft[0].darkHarvestStacks).toBe(15)

    // Rehydrate in fresh store
    setActivePinia(createPinia())
    const ddragon2 = useDDragonStore()
    ddragon2.allChampions = [{ id: 'Ahri', name: 'Ahri', key: '103' } as never]
    ddragon2.allItems = [{ id: '3089', name: "Rabadon's Deathcap" } as never]
    const draft2 = useDraftStore()
    const slot = draft2.blueDraft[0]!
    expect(slot.masterworkItems).toEqual([true, false, false, false, false, false])
    expect(slot.runeStacks).toEqual({ conqueror: 12, lethalTempo: 6, darkHarvest: 15 })
    expect(slot.conquerorStacks).toBe(12)
    expect(slot.lethalTempoStacks).toBe(6)
    expect(slot.darkHarvestStacks).toBe(15)
  })

  it('hydrates legacy v1 payloads without new fields and sanitizes invalid stack/masterwork values', async () => {
    const { DRAFT_SCHEMA_VERSION, DRAFT_STORAGE_KEY, useDraftStore } = await import(
      '@/stores/draft'
    )
    const mem = createMemoryStorage({
      [DRAFT_STORAGE_KEY]: JSON.stringify({
        schemaVersion: DRAFT_SCHEMA_VERSION,
        data: {
          blueDraft: [
            {
              id: 1,
              level: 10,
              championId: 'Ahri',
              itemIds: ['3089', null, null, null, null, null],
              primaryPathId: null,
              primaryKeystoneId: null,
              primaryRune1Id: null,
              primaryRune2Id: null,
              primaryRune3Id: null,
              secondaryPathId: null,
              secondaryRune1Id: null,
              secondaryRune2Id: null,
              shardOffensive: null,
              shardFlex: null,
              shardDefensive: null,
            },
            {
              id: 4,
              level: 12,
              championId: null,
              itemIds: [null, null, null, null, null, null, null],
              masterworkItems: [true],
              runeStacks: { conqueror: -5, valid: 8, bad: 'NaN' },
              conquerorStacks: -3,
              lethalTempoStacks: 4,
              darkHarvestStacks: Number.POSITIVE_INFINITY,
              primaryPathId: null,
              primaryKeystoneId: null,
              primaryRune1Id: null,
              primaryRune2Id: null,
              primaryRune3Id: null,
              secondaryPathId: null,
              secondaryRune1Id: null,
              secondaryRune2Id: null,
              shardOffensive: null,
              shardFlex: null,
              shardDefensive: null,
            },
          ],
          redDraft: [],
          selectedSlotId: 1,
          activeCustomizerSlotId: null,
        },
      }),
    })
    vi.stubGlobal('localStorage', mem.storage)

    const ddragon = useDDragonStore()
    ddragon.allChampions = [{ id: 'Ahri', name: 'Ahri', key: '103' } as never]
    ddragon.allItems = [{ id: '3089', name: "Rabadon's Deathcap" } as never]
    const draft = useDraftStore()

    const legacySlot = draft.blueDraft[0]!
    expect(legacySlot.champion?.id).toBe('Ahri')
    expect(legacySlot.masterworkItems).toBeUndefined()
    expect(legacySlot.runeStacks).toBeUndefined()

    const botSlot = draft.blueDraft[3]!
    expect(botSlot.masterworkItems).toEqual([true, false, false, false, false, false, false])
    expect(botSlot.runeStacks).toEqual({ conqueror: 0, valid: 8 })
    expect(botSlot.conquerorStacks).toBe(0)
    expect(botSlot.lethalTempoStacks).toBe(4)
    expect(botSlot.darkHarvestStacks).toBeUndefined()
  })

  it('resets itemStacks, questCompleted, spellRanks, runeStacks, and dedicated stacks on unassignSlot and resetDraft', () => {
    const champions = loadChampionsData()
    const ahri = champions['Ahri']!
    const jinx = champions['Jinx']!
    const draft = useDraftStore()

    const populateSlot = (slotIdx: number, champ: typeof ahri) => {
      draft.selectedSlotId = draft.blueDraft[slotIdx]!.id
      draft.assignChampion(champ)
      draft.setSpellRank(0, 5)
      draft.toggleQuestCompleted()
      draft.setItemStack(0, 10)
      draft.setRuneStack('conqueror', 12)
      draft.setRuneStack('lethalTempo', 6)
      draft.setRuneStack('darkHarvest', 20)
    }

    populateSlot(0, ahri)
    const slot0 = draft.blueDraft[0]!
    draft.unassignSlot(slot0)
    expect(slot0.itemStacks).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(slot0.questCompleted).toBe(false)
    expect(slot0.spellRanks).toBeUndefined()
    expect(slot0.runeStacks).toBeUndefined()
    expect(slot0.conquerorStacks).toBeUndefined()
    expect(slot0.lethalTempoStacks).toBeUndefined()
    expect(slot0.darkHarvestStacks).toBeUndefined()

    populateSlot(1, jinx)
    draft.resetDraft()
    const slot1 = draft.blueDraft[1]!
    expect(slot1.itemStacks).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(slot1.questCompleted).toBe(false)
    expect(slot1.spellRanks).toBeUndefined()
    expect(slot1.runeStacks).toBeUndefined()
    expect(slot1.conquerorStacks).toBeUndefined()
    expect(slot1.lethalTempoStacks).toBeUndefined()
    expect(slot1.darkHarvestStacks).toBeUndefined()
  })

  it('clears masterworkItems[idx] when an item is removed or replaced', () => {
    const champions = loadChampionsData()
    const ahri = champions['Ahri']!
    const draft = useDraftStore()
    const deathcap = { id: '3089', name: "Rabadon's Deathcap" } as never
    const zhonya = { id: '3157', name: "Zhonya's Hourglass" } as never

    draft.selectedSlotId = draft.blueDraft[0]!.id
    draft.assignChampion(ahri)
    const slot = draft.blueDraft[0]!

    draft.selectItemForSlot(0, deathcap)
    draft.toggleMasterwork(0)
    expect(slot.masterworkItems?.[0]).toBe(true)

    draft.removeItemFromSlot(0)
    expect(slot.masterworkItems?.[0]).toBe(false)

    draft.selectItemForSlot(0, deathcap)
    draft.toggleMasterwork(0)
    expect(slot.masterworkItems?.[0]).toBe(true)

    draft.selectItemForSlot(0, zhonya)
    expect(slot.masterworkItems?.[0]).toBe(false)
  })
})
