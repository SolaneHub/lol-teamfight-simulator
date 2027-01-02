import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import type { SideBuffs } from '@/engine/formulas/monsterService'
import type { DraftSlot } from '@/types/draft'
import {
  type BuildSlotOptions,
  buildDraftSlot,
  createDefaultSideBuffs,
  loadDDragonDataset,
} from '../helpers/ddragonFixture'

// Common DDragon item IDs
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

// Real DDragon rune keystone IDs
const KEYSTONES = {
  CONQUEROR: 8010,
  LETHAL_TEMPO: 8008,
  ELECTROCUTE: 8112,
  ARCANE_COMET: 8229,
  SUMMON_AERY: 8214,
  GRASP: 8437,
  AFTERSHOCK: 8439,
  GUARDIAN: 8465,
} as const

const dataset = loadDDragonDataset()

function hasEventBadge(
  events: Array<{ action: string; badges?: string[] }>,
  needle: string,
): boolean {
  return events.some(
    (ev) => ev.action.includes(needle) || (ev.badges?.some((b) => b.includes(needle)) ?? false),
  )
}

/**
 * Regression bands are ±10% around the deterministic baseline on the active DDragon snapshot.
 * Update these bands ONLY when intentional patch/balance or formula changes shift the baseline.
 */
function expectWithinBand(actual: number, min: number, max: number, label: string) {
  expect(actual, `${label} below regression band [${min}, ${max}]`).toBeGreaterThanOrEqual(min)
  expect(actual, `${label} above regression band [${min}, ${max}]`).toBeLessThanOrEqual(max)
}

describe('Harness: Golden Regression Scenarios', () => {
  function getChamp(id: string) {
    const c = dataset.champions[id]
    expect(c, `Missing DDragon champion ${id}`).toBeDefined()
    return c!
  }

  function buildSlot(opts: BuildSlotOptions & { keystoneId: number }): DraftSlot {
    const slot = buildDraftSlot(opts)
    expect(
      slot.primaryKeystone,
      `Keystone ${opts.keystoneId} failed to resolve for ${opts.champion.id}`,
    ).not.toBeNull()
    return slot
  }

  // biome-ignore lint/complexity/useMaxParams: optional scenario flags preserve Scenarios 1-9 call sites
  function runScenario(
    slots: DraftSlot[],
    duration: number,
    attackerBuffs: SideBuffs = createDefaultSideBuffs(),
    defenderBuffs: SideBuffs = createDefaultSideBuffs(),
    options?: { autoCastSpells?: boolean },
  ) {
    for (const slot of slots) {
      expect(
        slot.primaryKeystone,
        `Slot ${slot.id} (${slot.champion?.id}) must have a resolved keystone`,
      ).not.toBeNull()
    }
    const activeBlueSlotIds = slots.filter((s) => s.side === 'blue').map((s) => s.id)
    const activeRedSlotIds = slots.filter((s) => s.side === 'red').map((s) => s.id)
    return runCombatSimulation({
      allSlots: slots,
      activeBlueSlotIds,
      activeRedSlotIds,
      actions: [],
      duration,
      enableAutoAttacks: true,
      autoCastSpells: options?.autoCastSpells ?? true,
      enforceCooldowns: true,
      attackerBuffs,
      defenderBuffs,
    })
  }

  it('Scenario 1: 1v1 Top Duel (Darius vs Garen, lvl 11, 2 items)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 11,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
      ],
      10,
    )

    expectWithinBand(res.blueTeamTotalDamage, 2372, 2899, 'S1 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 1133, 1385, 'S1 red damage')
    expect(res.championResults[6]?.blackCleaverStacks).toBeGreaterThan(0)
    expect(hasEventBadge(res.events, 'Thornmail Reflect')).toBe(true)
    expect(hasEventBadge(res.events, 'Grievous Wounds')).toBe(true)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 2: 1v1 Mid Assassin vs Mage (Zed vs Syndra, lvl 11)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Zed'),
          level: 11,
          itemIds: [ITEMS.YOUMUUS, ITEMS.OPPORTUNITY],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ELECTROCUTE,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Syndra'),
          level: 11,
          itemIds: [ITEMS.LUDENS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
      ],
      8,
    )

    expectWithinBand(res.blueTeamTotalDamage, 1339, 1637, 'S2 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 1580, 1931, 'S2 red damage')
    expect(res.terminationReason).toBe('ko')
    expect(res.duration).toBeGreaterThan(0)
  })

  it('Scenario 3: 1v1 Late-game ADC vs Tank (Jinx vs Ornn, lvl 16, 3 items)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 16,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL, ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
      ],
      12,
    )

    expectWithinBand(res.blueTeamTotalDamage, 2021, 2471, 'S3 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 2009, 2455, 'S3 red damage')
    expect(hasEventBadge(res.events, 'Thornmail Reflect')).toBe(true)
    expect(hasEventBadge(res.events, 'Grievous Wounds')).toBe(true)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 4: 2v2 Bot Skirmish with Enchanter Shields (Jinx + Lulu vs Caitlyn + Nautilus)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 9,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 9,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 9,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 9,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
      ],
      10,
    )

    expectWithinBand(res.blueTeamTotalDamage, 1294, 1582, 'S4 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 2266, 2770, 'S4 red damage')
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 5: 2v2 Mid/Jungle Skirmish (Ahri + LeeSin vs Viktor + JarvanIV)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 11,
          itemIds: [ITEMS.LUDENS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ELECTROCUTE,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 11,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 11,
          itemIds: [ITEMS.LUDENS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
      ],
      10,
    )

    expectWithinBand(res.blueTeamTotalDamage, 3456, 4224, 'S5 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 2195, 2683, 'S5 red damage')
    expect(
      Math.max(
        res.championResults[7]?.blackCleaverStacks ?? 0,
        res.championResults[8]?.blackCleaverStacks ?? 0,
      ),
    ).toBeGreaterThan(0)
    expect(
      Math.max(
        res.championResults[2]?.blackCleaverStacks ?? 0,
        res.championResults[3]?.blackCleaverStacks ?? 0,
      ),
    ).toBeGreaterThan(0)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 6: 5v5 Standard Teamfight (lvl 14, 3 items each)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE, ITEMS.STERAKS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.STERAKS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 14,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ELECTROCUTE,
        }),
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 14,
          itemIds: [ITEMS.ARDENT_CENSER, ITEMS.MOONSTONE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL, ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 14,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS, ITEMS.ZHONYAS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE, ITEMS.LDR],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 14,
          itemIds: [ITEMS.SOLARI, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
      ],
      12,
    )

    expectWithinBand(res.blueTeamTotalDamage, 11892, 14534, 'S6 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 4460, 5451, 'S6 red damage')
    expect(Object.keys(res.championResults)).toHaveLength(10)
    expect(res.blueTeamTotalDamage).toBeGreaterThan(res.redTeamTotalDamage)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 7: 5v5 DoT & Anti-Heal Teamfight (Brand + Liandrys + Morello vs Soraka + DrMundo)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 13,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('Brand'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS, ITEMS.MORELLONOMICON],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Malzahar'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS, ITEMS.RABADONS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 13,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Karma'),
          level: 13,
          itemIds: [ITEMS.SHURELYAS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('DrMundo'),
          level: 13,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Zac'),
          level: 13,
          itemIds: [ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Swain'),
          level: 13,
          itemIds: [ITEMS.LIANDRYS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 13,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Soraka'),
          level: 13,
          itemIds: [ITEMS.MOONSTONE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
      ],
      12,
    )

    // Re-baselined after completing Brand (E spread, R multi-bounce) and Malzahar (W voidlings, R Null Zone % max HP DoT)
    expectWithinBand(res.blueTeamTotalDamage, 9573, 11701, 'S7 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 3816, 4664, 'S7 red damage')
    expect(hasEventBadge(res.events, 'Grievous Wounds')).toBe(true)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 8: 5v5 Shred & Pen Teamfight (Black Cleaver + Bloodletter Curse vs Tank Frontline)', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('Vi'),
          level: 14,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Cassiopeia'),
          level: 14,
          itemIds: [ITEMS.BLOODLETTERS_CURSE, ITEMS.LIANDRYS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.LDR],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 14,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Ornn'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Sejuani'),
          level: 14,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Galio'),
          level: 14,
          itemIds: [ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 14,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Leona'),
          level: 14,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
      ],
      12,
    )

    expectWithinBand(res.blueTeamTotalDamage, 9380, 11464, 'S8 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 10531, 12871, 'S8 red damage')
    expect(
      Math.max(...[6, 7, 8, 9, 10].map((id) => res.championResults[id]?.blackCleaverStacks ?? 0)),
    ).toBeGreaterThan(0)
    expect(
      Math.max(...[6, 7, 8, 9, 10].map((id) => res.championResults[id]?.vileDecayStacks ?? 0)),
    ).toBeGreaterThan(0)
    expect(res.terminationReason).toBe('ko')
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
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Darius'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER, ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('LeeSin'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Ahri'),
          level: 16,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ELECTROCUTE,
        }),
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 16,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Garen'),
          level: 16,
          itemIds: [ITEMS.SUNFIRE_AEGIS, ITEMS.THORNMAIL],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('JarvanIV'),
          level: 16,
          itemIds: [ITEMS.BLACK_CLEAVER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Viktor'),
          level: 16,
          itemIds: [ITEMS.LUDENS, ITEMS.RABADONS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.ARCANE_COMET,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 16,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Nautilus'),
          level: 16,
          itemIds: [ITEMS.SOLARI],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
      ],
      10,
      blueBuffs,
      redBuffs,
    )

    expectWithinBand(res.blueTeamTotalDamage, 10935, 13365, 'S9 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 4388, 5363, 'S9 red damage')
    expect(res.blueTeamTotalDamage).toBeGreaterThan(res.redTeamTotalDamage)
    expect(res.terminationReason).toBe('ko')
  })

  it('Scenario 10: 5v5 Thornmail & Auto-Attack Heavy Teamfight', () => {
    const res = runScenario(
      [
        buildSlot({
          slotId: 1,
          side: 'blue',
          role: 'TOP',
          champion: getChamp('Jax'),
          level: 15,
          itemIds: [ITEMS.TRINITY_FORCE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.CONQUEROR,
        }),
        buildSlot({
          slotId: 2,
          side: 'blue',
          role: 'JUNGLE',
          champion: getChamp('MasterYi'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 3,
          side: 'blue',
          role: 'MID',
          champion: getChamp('Yasuo'),
          level: 15,
          itemIds: [ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 4,
          side: 'blue',
          role: 'ADC',
          champion: getChamp('Jinx'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER, ITEMS.INFINITY_EDGE],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 5,
          side: 'blue',
          role: 'SUPPORT',
          champion: getChamp('Lulu'),
          level: 15,
          itemIds: [ITEMS.ARDENT_CENSER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.SUMMON_AERY,
        }),
        buildSlot({
          slotId: 6,
          side: 'red',
          role: 'TOP',
          champion: getChamp('Rammus'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS, ITEMS.JAKSHO],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
        buildSlot({
          slotId: 7,
          side: 'red',
          role: 'JUNGLE',
          champion: getChamp('Amumu'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.AFTERSHOCK,
        }),
        buildSlot({
          slotId: 8,
          side: 'red',
          role: 'MID',
          champion: getChamp('Malphite'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SUNFIRE_AEGIS],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GRASP,
        }),
        buildSlot({
          slotId: 9,
          side: 'red',
          role: 'ADC',
          champion: getChamp('Caitlyn'),
          level: 15,
          itemIds: [ITEMS.KRAKEN_SLAYER],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.LETHAL_TEMPO,
        }),
        buildSlot({
          slotId: 10,
          side: 'red',
          role: 'SUPPORT',
          champion: getChamp('Braum'),
          level: 15,
          itemIds: [ITEMS.THORNMAIL, ITEMS.SOLARI],
          itemsMap: dataset.items,
          keystoneId: KEYSTONES.GUARDIAN,
        }),
      ],
      12,
      undefined,
      undefined,
      { autoCastSpells: false },
    )

    expectWithinBand(res.blueTeamTotalDamage, 3654, 4466, 'S10 blue damage')
    expectWithinBand(res.redTeamTotalDamage, 8831, 10793, 'S10 red damage')
    expect(res.redTeamTotalDamage).toBeGreaterThan(res.blueTeamTotalDamage)
    expect(hasEventBadge(res.events, 'Thornmail Reflect')).toBe(true)
    expect(hasEventBadge(res.events, 'Grievous Wounds')).toBe(true)
    expect(res.terminationReason).toBe('timeout')
  })
})
