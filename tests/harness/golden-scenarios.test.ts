import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import type { SideBuffs } from '@/engine/formulas/monsterService'
import type { DraftSlot } from '@/types'
import { buildDraftSlot, createDefaultSideBuffs, loadDDragonDataset } from './helpers/ddragonLoader'

// Common DDragon 16.23.1 item IDs
const ITEMS = {
  BLACK_CLEAVER: '3071',
  TRINITY_FORCE: '3078',
  SUNFIRE_AEGIS: '3068',
  THORNMAIL: '3075',
  JAKSHO: '6665',
  YOUMUUS: '3142',
  OPPORTUNITY: '6701',
  LUDENS: '6655',
  ZHONYAS: '3157',
  LIANDRYS: '6653',
  MORELLONOMICON: '3165',
  BLOODLETTERS_CURSE: '8010',
  KRAKEN_SLAYER: '6672',
  INFINITY_EDGE: '3031',
  LDR: '3036',
  ARDENT_CENSER: '3504',
  MOONSTONE: '6617',
  SOLARI: '3190',
  SHURELYAS: '2065',
  STERAKS: '3053',
  RABADONS: '3089',
} as const

describe('Harness: Golden Regression Scenarios (DDragon 16.23.1)', () => {
  const dataset = loadDDragonDataset()

  function getChamp(id: string) {
    const c = dataset.champions[id]
    expect(c, `Missing DDragon champion ${id}`).toBeDefined()
    return c!
  }

  function runScenario(
    slots: DraftSlot[],
    duration: number,
    attackerBuffs: SideBuffs = createDefaultSideBuffs(),
    defenderBuffs: SideBuffs = createDefaultSideBuffs(),
  ) {
    const activeBlueSlotIds = slots.filter((s) => s.side === 'blue').map((s) => s.id)
    const activeRedSlotIds = slots.filter((s) => s.side === 'red').map((s) => s.id)
    return runCombatSimulation({
      allSlots: slots,
      activeBlueSlotIds,
      activeRedSlotIds,
      actions: [],
      duration,
      enableAutoAttacks: true,
      autoCastSpells: true,
      enforceCooldowns: true,
      attackerBuffs,
      defenderBuffs,
    })
  }

  it('Scenario 1: 1v1 Top Duel (Darius vs Garen, lvl 11, 2 items)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 11,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
        }),
      ],
      10,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(500)
    expect(res.redTeamTotalDamage).toBeGreaterThan(300)
    expect(res.championResults[6]?.blackCleaverStacks).toBeGreaterThanOrEqual(0)
  })

  it('Scenario 2: 1v1 Mid Assassin vs Mage (Zed vs Syndra, lvl 11)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Zed'),
          level: 11,
          itemIds: [ITEMS.YOUMUUS, ITEMS.OPPORTUNITY],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Syndra'),
          level: 11,
          itemIds: [ITEMS.LUDENS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
        }),
      ],
      8,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(400)
    expect(res.redTeamTotalDamage).toBeGreaterThan(400)
    expect(res.duration).toBeGreaterThan(0)
  })

  it('Scenario 3: 1v1 Late-game ADC vs Tank (Jinx vs Ornn, lvl 16, 3 items)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 16,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL, ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
      ],
      12,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(1500)
    expect(res.redTeamTotalDamage).toBeGreaterThan(300)
  })

  it('Scenario 4: 2v2 Bot Skirmish with Enchanter Shields (Jinx + Lulu vs Caitlyn + Nautilus)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 9,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 9,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 9,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 9,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
        }),
      ],
      10,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(800)
    expect(res.redTeamTotalDamage).toBeGreaterThan(800)
  })

  it('Scenario 5: 2v2 Mid/Jungle Skirmish (Ahri + LeeSin vs Viktor + JarvanIV)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 11,
          itemIds: [ITEMS.LUDENS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 11,
          itemIds: [ITEMS.LUDENS],
          itemsMap: dataset.items,
        }),
      ],
      10,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(1000)
    expect(res.redTeamTotalDamage).toBeGreaterThan(1000)
  })

  it('Scenario 6: 5v5 Standard Teamfight (lvl 14, 3 items each)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE, ITEMS.STERAKS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.STERAKS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 14,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 14,
          itemIds: [ITEMS.ARDENT_CENSER, ITEMS.MOONSTONE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL, ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 14,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 14,
          itemIds: [ITEMS.SOLARI, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
        }),
      ],
      12,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(4000)
    expect(res.redTeamTotalDamage).toBeGreaterThan(4000)
    expect(Object.keys(res.championResults)).toHaveLength(10)
  })

  it('Scenario 7: 5v5 DoT & Anti-Heal Teamfight (Brand + Liandrys + Morello vs Soraka + DrMundo)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 13,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('Brand'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS, ITEMS.MORELLONOMICON],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Malzahar'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS, ITEMS.RABADONS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 13,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Karma'),
          level: 13,
          itemIds: [ITEMS.SHURELYAS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('DrMundo'),
          level: 13,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Zac'),
          level: 13,
          itemIds: [ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Swain'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 13,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Soraka'),
          level: 13,
          itemIds: [ITEMS.MOONSTONE],
          itemsMap: dataset.items,
        }),
      ],
      12,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(3000)
    expect(res.redTeamTotalDamage).toBeGreaterThan(2500)
  })

  it('Scenario 8: 5v5 Shred & Pen Teamfight (Black Cleaver + Bloodletter Curse vs Tank Frontline)', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('Vi'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Cassiopeia'),
          level: 14,
          itemIds: [ITEMS.BLOODLETTERS_CURSE, ITEMS.LIANDRYS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.LDR],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 14,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Sejuani'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Galio'),
          level: 14,
          itemIds: [ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Leona'),
          level: 14,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
        }),
      ],
      12,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(3500)
    expect(res.redTeamTotalDamage).toBeGreaterThan(2500)
  })

  it('Scenario 9: 5v5 Dragon, Baron & Elder Buffs Teamfight', () => {
    const blueBuffs: SideBuffs = {
      ...createDefaultSideBuffs(),
      infernal: 3,
      baron: true,
      elder: true,
    }
    const redBuffs: SideBuffs = {
      ...createDefaultSideBuffs(),
      mountain: 2,
    }

    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 16,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 16,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 16,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 16,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 16,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
        }),
      ],
      10,
      blueBuffs,
      redBuffs,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(res.redTeamTotalDamage)
  })

  it('Scenario 10: 5v5 Thornmail & Auto-Attack Heavy Teamfight', () => {
    const res = runScenario(
      [
        buildDraftSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Jax'),
          level: 15,
          itemIds: [ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('MasterYi'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Yasuo'),
          level: 15,
          itemIds: [ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 15,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Rammus'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Amumu'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Malphite'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
        }),
        buildDraftSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Braum'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SOLARI],
          itemsMap: dataset.items,
        }),
      ],
      12,
    )

    expect(res.blueTeamTotalDamage).toBeGreaterThan(2000)
    expect(res.redTeamTotalDamage).toBeGreaterThan(2000)
  })
})
