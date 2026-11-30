import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { CALCULATOR_STORAGE_KEY, useCalculatorStore } from '@/stores/calculator'
import { useDraftStore } from '@/stores/draft'
import type { Champion } from '@/types/champions'
import type { Item } from '@/types/items'
import type { RuneKeystone } from '@/types/runes'

interface DDragonChampionFile {
  data: Record<string, Champion>
}

interface DDragonItemFile {
  data: Record<string, Omit<Item, 'id'>>
}

const LATEST_PATCH = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/ddragon/latest.json'), 'utf8')) as {
    patch: string
  }
).patch
const DDRAGON_DIR = resolve(process.cwd(), 'public/ddragon', LATEST_PATCH)

let championsById: Record<string, Champion>
let itemsById: Record<string, Item>
let runeTrees: RuneKeystone[]

function getChampion(id: string): Champion {
  const champ = championsById[id]
  if (!champ) {
    throw new Error(`Missing champion ${id} in DDragon ${LATEST_PATCH}`)
  }
  return champ
}

function getItem(id: string): Item {
  const item = itemsById[id]
  if (!item) {
    throw new Error(`Missing item ${id} in DDragon ${LATEST_PATCH}`)
  }
  return item
}

function getRuneTree(key: string): RuneKeystone {
  const tree = runeTrees.find((t) => t.key === key)
  if (!tree) {
    throw new Error(`Missing rune tree ${key} in DDragon ${LATEST_PATCH}`)
  }
  return tree
}

beforeAll(() => {
  const champRaw = JSON.parse(
    readFileSync(resolve(DDRAGON_DIR, 'championFull.json'), 'utf-8'),
  ) as DDragonChampionFile
  championsById = champRaw.data

  const itemRaw = JSON.parse(
    readFileSync(resolve(DDRAGON_DIR, 'item.json'), 'utf-8'),
  ) as DDragonItemFile
  itemsById = Object.fromEntries(
    Object.entries(itemRaw.data).map(([id, item]) => [id, { ...item, id } as Item]),
  )

  runeTrees = JSON.parse(
    readFileSync(resolve(DDRAGON_DIR, 'runesReforged.json'), 'utf-8'),
  ) as RuneKeystone[]
})

beforeEach(() => {
  setActivePinia(createPinia())
})

describe(`Integration: Draft Store -> Calculator Store -> Combat Simulation (Real DDragon ${LATEST_PATCH})`, () => {
  it(`loads real champions, items, and runes from public/ddragon/${LATEST_PATCH}`, () => {
    expect(Object.keys(championsById).length).toBeGreaterThan(150)
    expect(Object.keys(itemsById).length).toBeGreaterThan(150)
    expect(runeTrees.length).toBe(5)

    const darius = getChampion('Darius')
    expect(darius.name).toBe('Darius')
    expect(darius.spells.length).toBeGreaterThanOrEqual(4)

    const blackCleaver = getItem('3071')
    expect(blackCleaver.name).toContain('Black Cleaver')

    const precision = getRuneTree('Precision')
    expect(precision.slots[0]?.runes.some((r) => r.key === 'Conqueror')).toBe(true)
  })

  it('runs a full 1v1 simulation from draft & calculator stores with coherent DPS and buff scaling', () => {
    const draft = useDraftStore()
    const calc = useCalculatorStore()

    const darius = getChampion('Darius')
    const malphite = getChampion('Malphite')
    const blackCleaver = getItem('3071')
    const steraks = getItem('3053')
    const sunfire = getItem('3068')
    const thornmail = getItem('3075')
    const precision = getRuneTree('Precision')
    const resolveTree = getRuneTree('Resolve')

    // Populate Blue Top (slot 1)
    draft.selectCustomizerSlot(draft.blueDraft[0]!)
    draft.selectedSlotId = 1
    draft.assignChampion(darius)
    draft.blueDraft[0]!.level = 11
    draft.selectItemForSlot(0, blackCleaver)
    draft.selectItemForSlot(1, steraks)
    draft.selectPrimaryPath(precision)
    const conqueror = precision.slots[0]?.runes[2]
    if (!conqueror) {
      throw new Error('Missing Conqueror rune')
    }
    draft.selectPrimaryRune(0, conqueror) // Conqueror
    draft.setSpellRank(0, 5)
    draft.setSpellRank(3, 2)

    // Populate Red Top (slot 6)
    draft.selectCustomizerSlot(draft.redDraft[0]!)
    draft.selectedSlotId = 6
    draft.assignChampion(malphite)
    draft.redDraft[0]!.level = 11
    draft.selectItemForSlot(0, sunfire)
    draft.selectItemForSlot(1, thornmail)
    draft.selectPrimaryPath(resolveTree)
    const grasp = resolveTree.slots[0]?.runes[0]
    if (!grasp) {
      throw new Error('Missing Grasp rune')
    }
    draft.selectPrimaryRune(0, grasp) // Grasp of the Undying

    // Configure Calculator 1v1
    calc.setPresetScenario('1v1')
    calc.testDuration = 6
    calc.enforceCooldowns = true
    calc.addTeamfightAction(1, 'Q', [6], 0.0)
    calc.addTeamfightAction(1, 'AA', [6], 0.5)
    calc.addTeamfightAction(1, 'W', [6], 1.0)
    calc.addTeamfightAction(1, 'AA', [6], 1.5)
    calc.addTeamfightAction(1, 'R', [6], 2.5)
    calc.addTeamfightAction(6, 'Q', [1], 0.5)
    calc.addTeamfightAction(6, 'E', [1], 1.5)

    const allSlots = [...draft.blueDraft, ...draft.redDraft]
    const baseResult = runCombatSimulation({
      allSlots,
      activeBlueSlotIds: calc.selectedAttackerSlotIds,
      activeRedSlotIds: calc.selectedDefenderSlotIds,
      actions: calc.teamfightActions,
      duration: calc.testDuration,
      enforceCooldowns: calc.enforceCooldowns,
      enableAutoAttacks: true,
      attackerBuffs: calc.attackerBuffs,
      defenderBuffs: calc.defenderBuffs,
    })

    expect(baseResult.blueTeamTotalDamage).toBeGreaterThan(0)
    expect(baseResult.blueTeamDps).toBeGreaterThan(0)
    expect(baseResult.duration).toBeGreaterThan(0)
    expect(baseResult.blueTeamDps).toBeCloseTo(
      baseResult.blueTeamTotalDamage / baseResult.duration,
      1,
    )
    expect(baseResult.events.length).toBeGreaterThan(0)
    expect(baseResult.championResults[1]).toBeDefined()
    expect(baseResult.championResults[6]).toBeDefined()
    expect(baseResult.championResults[1]?.totalDamageDealt).toBeGreaterThan(0)

    // Now enable attacker buffs (Red buff + 2 Infernal drakes) and verify higher damage output
    calc.attackerBuffs.red = true
    calc.attackerBuffs.infernal = 2

    const buffedResult = runCombatSimulation({
      allSlots,
      activeBlueSlotIds: calc.selectedAttackerSlotIds,
      activeRedSlotIds: calc.selectedDefenderSlotIds,
      actions: calc.teamfightActions,
      duration: calc.testDuration,
      enforceCooldowns: calc.enforceCooldowns,
      enableAutoAttacks: true,
      attackerBuffs: calc.attackerBuffs,
      defenderBuffs: calc.defenderBuffs,
    })

    expect(buffedResult.championResults[1]!.totalDamageDealt).toBeGreaterThan(
      baseResult.championResults[1]!.totalDamageDealt,
    )
  })

  it('runs a full 5v5 teamfight simulation with real champions, items, stacks, and runes', () => {
    const draft = useDraftStore()
    const calc = useCalculatorStore()

    const blueChamps = ['Darius', 'LeeSin', 'Ahri', 'Jinx', 'Thresh']
    const redChamps = ['Malphite', 'Vi', 'Lux', 'Caitlyn', 'Leona']
    const blueItems = ['3071', '3078', '6653', '3031', '3190']
    const redItems = ['3068', '3053', '3089', '3031', '3075']

    for (const [idx, champId] of blueChamps.entries()) {
      const slotId = idx + 1
      draft.selectCustomizerSlot(draft.blueDraft[idx]!)
      draft.selectedSlotId = slotId
      draft.assignChampion(getChampion(champId))
      draft.blueDraft[idx]!.level = 13
      draft.selectItemForSlot(0, getItem(blueItems[idx]!))
      draft.setItemStack(0, 5)
    }

    for (const [idx, champId] of redChamps.entries()) {
      const slotId = idx + 6
      draft.selectCustomizerSlot(draft.redDraft[idx]!)
      draft.selectedSlotId = slotId
      draft.assignChampion(getChampion(champId))
      draft.redDraft[idx]!.level = 13
      draft.selectItemForSlot(0, getItem(redItems[idx]!))
    }

    calc.setPresetScenario('5v5')
    calc.testDuration = 8
    calc.enforceCooldowns = true
    calc.attackerBuffs.baron = true
    calc.defenderBuffs.mountain = 2

    // Add actions for both teams
    calc.addTeamfightAction(1, 'Q', [6], 0.0)
    calc.addTeamfightAction(3, 'Q', [8, 9], 0.2)
    calc.addTeamfightAction(4, 'R', [6, 7, 8, 9, 10], 1.0)
    calc.addTeamfightAction(8, 'R', [3, 4], 0.5)
    calc.addTeamfightAction(9, 'Q', [4], 0.8)

    const result = runCombatSimulation({
      allSlots: [...draft.blueDraft, ...draft.redDraft],
      activeBlueSlotIds: calc.selectedAttackerSlotIds,
      activeRedSlotIds: calc.selectedDefenderSlotIds,
      actions: calc.teamfightActions,
      duration: calc.testDuration,
      enforceCooldowns: calc.enforceCooldowns,
      enableAutoAttacks: true,
      attackerBuffs: calc.attackerBuffs,
      defenderBuffs: calc.defenderBuffs,
    })

    expect(Object.keys(result.championResults)).toHaveLength(10)
    expect(result.blueTeamTotalDamage).toBeGreaterThan(0)
    expect(result.blueTeamDps).toBeGreaterThan(0)
    expect(Number.isFinite(result.blueTeamDps)).toBe(true)

    for (const slotId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const champRes = result.championResults[slotId]
      expect(champRes).toBeDefined()
      expect(Number.isNaN(champRes?.totalDamageDealt)).toBe(false)
      expect(Number.isNaN(champRes?.damageTaken)).toBe(false)
    }
  })

  it('persists calculator state and resets draft/calculator cleanly', () => {
    const storeMap = new Map<string, string>()
    const originalStorage = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => storeMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storeMap.set(k, String(v))
        },
        removeItem: (k: string) => storeMap.delete(k),
        clear: () => storeMap.clear(),
      },
    })

    try {
      const draft = useDraftStore()
      const calc = useCalculatorStore()

      draft.selectedSlotId = 1
      draft.assignChampion(getChampion('Darius'))
      draft.selectedSlotId = 6
      draft.assignChampion(getChampion('Lux'))
      calc.setPresetScenario('1v1')
      calc.testDuration = 10
      calc.addTeamfightAction(1, 'Q', [6], 0)
      calc.persistNow()

      const saved = storeMap.get(CALCULATOR_STORAGE_KEY)
      expect(saved).toBeDefined()
      expect(JSON.parse(saved!).testDuration).toBe(10)

      // Reset draft and clear actions
      draft.resetDraft()
      calc.clearComboSequence()

      expect(draft.blueDraft[0]?.champion).toBeNull()
      expect(draft.redDraft[0]?.champion).toBeNull()
      expect(calc.teamfightActions).toHaveLength(0)

      const emptyResult = runCombatSimulation({
        allSlots: [...draft.blueDraft, ...draft.redDraft],
        activeBlueSlotIds: calc.selectedAttackerSlotIds,
        activeRedSlotIds: calc.selectedDefenderSlotIds,
        actions: calc.teamfightActions,
        duration: calc.testDuration,
        enforceCooldowns: calc.enforceCooldowns,
        enableAutoAttacks: false,
        attackerBuffs: calc.attackerBuffs,
        defenderBuffs: calc.defenderBuffs,
      })

      expect(emptyResult.blueTeamTotalDamage).toBe(0)
      expect(emptyResult.blueTeamDps).toBe(0)
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: originalStorage,
      })
    }
  })

  it('reflects in-place mutations to slot.items, slot.primaryKeystone, and attackerBuffs deterministically', () => {
    const draft = useDraftStore()
    const calc = useCalculatorStore()

    draft.selectedSlotId = 1
    draft.assignChampion(getChampion('Darius'))
    draft.blueDraft[0]!.level = 11

    draft.selectedSlotId = 6
    draft.assignChampion(getChampion('Garen'))
    draft.redDraft[0]!.level = 11

    calc.setPresetScenario('1v1')
    calc.testDuration = 8
    calc.addTeamfightAction(1, 'Q', [6], 0)
    calc.addTeamfightAction(1, 'W', [6], 1.5)

    const simInput = () => ({
      allSlots: [...draft.blueDraft, ...draft.redDraft],
      activeBlueSlotIds: calc.selectedAttackerSlotIds,
      activeRedSlotIds: calc.selectedDefenderSlotIds,
      actions: calc.teamfightActions,
      duration: calc.testDuration,
      enforceCooldowns: calc.enforceCooldowns,
      enableAutoAttacks: true,
      attackerBuffs: calc.attackerBuffs,
      defenderBuffs: calc.defenderBuffs,
    })

    const sim1 = runCombatSimulation(simInput())
    expect(sim1.blueTeamTotalDamage).toBeGreaterThan(0)

    // Mutate in-place: items, primaryKeystone, and attackerBuffs
    const blueSlot = draft.blueDraft[0]!
    blueSlot.items = [getItem('3071'), getItem('3078'), null, null, null, null]
    blueSlot.primaryKeystone = {
      id: 8010,
      key: 'Conqueror',
      icon: '',
      name: 'Conqueror',
      shortDesc: '',
      longDesc: '',
    }
    calc.attackerBuffs.baron = true
    calc.attackerBuffs.infernal = 2

    const sim2 = runCombatSimulation(simInput())
    const sim2Repeat = runCombatSimulation(simInput())

    expect(sim2.blueTeamTotalDamage).toBeGreaterThan(sim1.blueTeamTotalDamage)
    expect(sim2Repeat.blueTeamTotalDamage).toBe(sim2.blueTeamTotalDamage)
    expect(sim2Repeat.blueTeamDps).toBe(sim2.blueTeamDps)
  })
})
