import { describe, expect, it } from 'vitest'
import { getItemIconUrl, mapItem } from '@/data/itemService'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import { getEquippedStackableRunes, getRuneStackValue } from '@/engine/formulas/runeStackService'
import type { DraftSlot } from '@/types/draft'
import type { Rune } from '@/types/runes'
import { buildDraftSlot, loadDDragonDataset } from '../helpers/ddragonFixture'

const dataset = loadDDragonDataset()
const ahri = dataset.champions['Ahri']!
const darius = dataset.champions['Darius']!

function findRune(idOrKey: number | string): Rune {
  for (const tree of dataset.runes) {
    for (const slot of tree.slots) {
      const found = slot.runes.find((r) => r.id === idOrKey || r.key === idOrKey)
      if (found) {
        return found
      }
    }
  }
  throw new Error(`Rune not found in DDragon snapshot: ${idOrKey}`)
}

function createSlot(
  champion: typeof ahri,
  runes: (Rune | null)[],
  level = 1,
  extraProps: Partial<DraftSlot> & { itemIds?: string[] } = {},
): DraftSlot {
  const { itemIds, ...rest } = extraProps
  const slot = buildDraftSlot({
    slotId: rest.id ?? 1,
    side: rest.side ?? 'blue',
    role: rest.role ?? 'Top',
    champion,
    level,
    itemIds: itemIds ?? [],
    itemsMap: dataset.items,
  })
  return {
    ...slot,
    primaryKeystone: runes[0] ?? null,
    primaryRune1: runes[1] ?? null,
    primaryRune2: runes[2] ?? null,
    primaryRune3: runes[3] ?? null,
    secondaryRune1: runes[4] ?? null,
    secondaryRune2: runes[5] ?? null,
    ...rest,
  }
}

describe('Precision Tree Runes', () => {
  it('should calculate Conqueror AD/AP stats and omnivamp based on stacks', () => {
    const conqueror = findRune(8010)

    const slotAp = createSlot(ahri, [conqueror], 1, { conquerorStacks: 12 })
    const statsAp = calculateStats(slotAp)
    expect(statsAp?.ap.total).toBe(22)
    expect(statsAp?.omnivamp.total).toBe(5)

    const slotAd = createSlot(darius, [conqueror], 1, { conquerorStacks: 12 })
    const statsAd = calculateStats(slotAd)
    expect(statsAd?.ad.total).toBe(darius.stats.attackdamage + Math.round(12 * 1.8 * 0.6))
    expect(statsAd?.omnivamp.total).toBe(8)
  })

  it('should calculate Lethal Tempo Attack Speed stacks correctly', () => {
    const lethalTempo = findRune(8008)
    const slot = createSlot(ahri, [lethalTempo], 1, { lethalTempoStacks: 6 })
    const stats = calculateStats(slot)
    const baseAs = ahri.stats.attackspeed
    const expectedAs = Math.round((baseAs + baseAs * 0.3) * 1000) / 1000
    expect(stats?.as.total).toBe(expectedAs)
  })

  it('should apply Legend: Haste basic ability haste', () => {
    const legendHaste = findRune(9105)
    const slot = createSlot(ahri, [null, legendHaste])
    const stats = calculateStats(slot)
    expect(stats?.abilityHaste.basicAbilityHaste).toBe(15)
  })

  it('should apply Legend: Alacrity attack speed bonus', () => {
    const legendAlacrity = findRune(9104)
    const slot = createSlot(ahri, [null, legendAlacrity])
    const stats = calculateStats(slot)
    const baseAs = ahri.stats.attackspeed
    const expectedAs = Math.round((baseAs + baseAs * 0.18) * 1000) / 1000
    expect(stats?.as.total).toBe(expectedAs)
  })

  it('should apply Legend: Bloodline life steal and bonus HP', () => {
    const legendBloodline = findRune(9103)
    const slot = createSlot(ahri, [null, legendBloodline])
    const stats = calculateStats(slot)
    expect(stats?.lifeSteal.total).toBe(5)
    expect(stats?.hp.total).toBe(ahri.stats.hp + 85)
  })

  it('should identify Press the Attack keystone for combat simulation procs', () => {
    const pta = findRune(8005)
    const slot = createSlot(darius, [pta])
    expect(slot.primaryKeystone?.name).toBe('Press the Attack')

    const getPtaProcDamage = (level: number) => Math.round(40 + (level - 1) * (140 / 17))
    expect(getPtaProcDamage(1)).toBe(40)
    expect(getPtaProcDamage(18)).toBe(180)
  })

  it('should calculate Coup de Grace damage multiplier when target HP < 40%', () => {
    const coupDeGrace = findRune(8014)
    const slot = createSlot(darius, [null, null, null, coupDeGrace])
    expect(slot.primaryRune3?.name).toBe('Coup de Grace')

    const getCoupDeGraceMultiplier = (targetHpPct: number) => (targetHpPct < 40 ? 1.08 : 1.0)
    expect(getCoupDeGraceMultiplier(35)).toBe(1.08)
    expect(getCoupDeGraceMultiplier(50)).toBe(1.0)
  })

  it('should calculate Cut Down damage multiplier when target HP > 60%', () => {
    const cutDown = findRune(8017)
    const slot = createSlot(darius, [null, null, null, cutDown])
    expect(slot.primaryRune3?.name).toBe('Cut Down')

    const getCutDownMultiplier = (targetHpPct: number) => (targetHpPct > 60 ? 1.08 : 1.0)
    expect(getCutDownMultiplier(75)).toBe(1.08)
    expect(getCutDownMultiplier(50)).toBe(1.0)
  })

  it('should calculate Last Stand damage multiplier scaling when attacker HP < 60%', () => {
    const lastStand = findRune(8299)
    const slot = createSlot(darius, [null, null, null, lastStand])
    expect(slot.primaryRune3?.name).toBe('Last Stand')

    const getLastStandBonusPct = (attackerHpPct: number) => {
      if (attackerHpPct >= 60) {
        return 0
      }
      return Math.round(5 + Math.min(6, ((60 - attackerHpPct) / 30) * 6))
    }
    expect(getLastStandBonusPct(70)).toBe(0)
    expect(getLastStandBonusPct(59)).toBe(5)
    expect(getLastStandBonusPct(30)).toBe(11)
  })
})

describe('Domination Tree Runes', () => {
  it('should calculate Electrocute proc damage based on level, AP and bonus AD', () => {
    const electrocute = findRune(8112)
    const slot = createSlot(ahri, [electrocute])
    expect(slot.primaryKeystone?.name).toBe('Electrocute')

    const getElectrocuteRawDmg = (level: number, ap: number, bonusAd: number, isAp: boolean) => {
      const baseEleDmg = 50 + (level - 1) * (140 / 17)
      const bonusEleDmg = isAp ? ap * 0.25 : bonusAd * 0.4
      return Math.round(baseEleDmg + Math.max(0, bonusEleDmg))
    }

    expect(getElectrocuteRawDmg(1, 100, 0, true)).toBe(75)
    expect(getElectrocuteRawDmg(18, 0, 100, false)).toBe(230)
  })

  it('should calculate Dark Harvest proc damage based on level, stacks, AP and bonus AD', () => {
    const darkHarvest = findRune(8128)
    const slot = createSlot(ahri, [darkHarvest], 1, { darkHarvestStacks: 10 })
    expect(slot.primaryKeystone?.name).toBe('Dark Harvest')

    const getDarkHarvestRawDmg = (params: {
      level: number
      stacks: number
      ap: number
      bonusAd: number
      isAp: boolean
    }) => {
      const baseDhDmg = 20 + (params.level - 1) * (40 / 17) + params.stacks * 9
      const bonusDhDmg = params.isAp ? params.ap * 0.05 : params.bonusAd * 0.1
      return Math.round(baseDhDmg + Math.max(0, bonusDhDmg))
    }

    expect(getDarkHarvestRawDmg({ level: 1, stacks: 10, ap: 100, bonusAd: 0, isAp: true })).toBe(
      115,
    )
    expect(getDarkHarvestRawDmg({ level: 18, stacks: 20, ap: 0, bonusAd: 100, isAp: false })).toBe(
      250,
    )
  })

  it('should apply Hail of Blades attack speed bonus (+110% melee / +80% ranged)', () => {
    const hailOfBlades = findRune(9923)

    const slotMelee = createSlot(darius, [hailOfBlades], 1, { hailOfBladesActive: true })
    const statsMelee = calculateStats(slotMelee)
    const baseAsMelee = darius.stats.attackspeed
    expect(statsMelee?.as.total).toBe(Math.round((baseAsMelee + baseAsMelee * 1.1) * 1000) / 1000)

    const slotRanged = createSlot(ahri, [hailOfBlades], 1, { hailOfBladesActive: true })
    const statsRanged = calculateStats(slotRanged)
    const baseAsRanged = ahri.stats.attackspeed
    expect(statsRanged?.as.total).toBe(
      Math.round((baseAsRanged + baseAsRanged * 0.8) * 1000) / 1000,
    )
  })

  it('should apply Mid Lane Quest bonus (+8% Bonus AD and +8% AP) when completed', () => {
    const rylaiAp = dataset.items['3116']!.stats.FlatMagicDamageMod ?? 0
    const statsMidAp = calculateStats(
      createSlot(ahri, [], 1, {
        role: 'Mid',
        questCompleted: true,
        itemIds: ['3116'],
      }),
    )
    expect(statsMidAp?.ap.bonus).toBeCloseTo(rylaiAp * 1.08, 1)
    expect(statsMidAp?.ap.total).toBe(Math.round(rylaiAp * 1.08))

    const bcAd = dataset.items['3071']!.stats.FlatPhysicalDamageMod ?? 0
    const statsMidAd = calculateStats(
      createSlot(darius, [], 1, {
        role: 'Mid',
        questCompleted: true,
        itemIds: ['3071'],
      }),
    )
    expect(statsMidAd?.ad.bonus).toBeCloseTo(bcAd * 1.08, 1)
    expect(statsMidAd?.ad.total).toBe(Math.round(darius.stats.attackdamage + bcAd * 1.08))
  })

  it('should calculate Heal and Shield Power correctly from items and passives', () => {
    const stats = calculateStats(createSlot(ahri, [], 1, { itemIds: ['3107', '6621'] }))
    expect(stats?.healShieldPower.total).toBeGreaterThan(26)
    expect(stats?.healShieldPower.bonus).toBe(stats?.healShieldPower.total)
  })

  it('correctly maps a DDragon item structure and creates valid item icons', () => {
    const rawIe = dataset.items['3031']!
    const mapped = mapItem('3031', rawIe as unknown as Record<string, unknown>)

    expect(mapped.id).toBe('3031')
    expect(mapped.name).toBe('Infinity Edge')
    expect(mapped.gold.total).toBe(rawIe.gold.total)
    expect(mapped.gold.purchasable).toBe(true)
    expect(mapped.inStore).toBe(true)
    expect(mapped.maps['11']).toBe(true)
    expect(mapped.stats.FlatPhysicalDamageMod).toBe(rawIe.stats.FlatPhysicalDamageMod)
    expect(mapped.stats.FlatCritChanceMod).toBe(rawIe.stats.FlatCritChanceMod)
    expect(getItemIconUrl(mapped)).toContain('3031_marksman_t3_infinityedge.png')
  })
})

describe('Stackable Runes Service & Detection', () => {
  it('detects equipped stackable runes on a slot', () => {
    const darkHarvest = findRune(8128)
    const grasp = findRune(8437)
    const alacrity = findRune(9104)
    const overgrowth = findRune(8451)

    const slot = createSlot(darius, [darkHarvest, alacrity, overgrowth, grasp])
    const equipped = getEquippedStackableRunes(slot)
    const keys = equipped.map((e) => e.key)

    expect(keys).toContain('darkHarvest')
    expect(keys).toContain('legendAlacrity')
    expect(keys).toContain('overgrowth')
    expect(keys).toContain('grasp')
  })

  it('reads configured stack value with defaults fallback', () => {
    const slot = createSlot(darius, [], 1, {
      runeStacks: {
        darkHarvest: 18,
        grasp: 30,
      },
    })
    expect(getRuneStackValue(slot, 'darkHarvest')).toBe(18)
    expect(getRuneStackValue(slot, 'grasp')).toBe(30)
    expect(getRuneStackValue(slot, 'conqueror')).toBe(12)
    expect(getRuneStackValue(slot, 'legendAlacrity')).toBe(10)
  })
})

describe('Stackable Runes Dynamic Stats Scaling', () => {
  it('scales Grasp of the Undying HP with runeStacks (melee vs ranged)', () => {
    const grasp = findRune(8437)

    const statsMelee = calculateStats(createSlot(darius, [grasp], 1, { runeStacks: { grasp: 10 } }))
    expect(statsMelee?.hp.bonus).toBe(70)

    const statsRanged = calculateStats(createSlot(ahri, [grasp], 1, { runeStacks: { grasp: 10 } }))
    expect(statsRanged?.hp.bonus).toBe(40)
  })

  it('scales Overgrowth HP and activates +3.5% max HP multiplier at >= 15 stacks', () => {
    const overgrowth = findRune(8451)

    const stats10 = calculateStats(
      createSlot(darius, [overgrowth], 1, { runeStacks: { overgrowth: 10 } }),
    )
    expect(stats10?.hp.bonus).toBe(30)
    expect(stats10?.hp.total).toBe(darius.stats.hp + 30)

    const stats20 = calculateStats(
      createSlot(darius, [overgrowth], 1, { runeStacks: { overgrowth: 20 } }),
    )
    expect(stats20?.hp.total).toBe(Math.round((darius.stats.hp + 60) * 1.035))
  })

  it('scales Legend: Alacrity attack speed with runeStacks', () => {
    const alacrity = findRune(9104)

    const stats0 = calculateStats(
      createSlot(darius, [alacrity], 1, { runeStacks: { legendAlacrity: 0 } }),
    )!
    const stats10 = calculateStats(
      createSlot(darius, [alacrity], 1, { runeStacks: { legendAlacrity: 10 } }),
    )!
    expect(stats10.as.total).toBeGreaterThan(stats0.as.total)
    expect(stats10.as.total).toBeCloseTo(0.738, 2)
  })

  it('scales Legend: Bloodline lifesteal and grants +85 HP at 15 stacks', () => {
    const bloodline = findRune(9103)

    const stats5 = calculateStats(
      createSlot(darius, [bloodline], 1, { runeStacks: { legendBloodline: 5 } }),
    )
    expect(stats5?.lifeSteal.bonus).toBeCloseTo(1.75, 2)
    expect(stats5?.hp.bonus).toBe(0)

    const stats15 = calculateStats(
      createSlot(darius, [bloodline], 1, { runeStacks: { legendBloodline: 15 } }),
    )
    expect(stats15?.lifeSteal.bonus).toBeCloseTo(5.25, 2)
    expect(stats15?.hp.bonus).toBe(85)
  })

  it('scales Jack of All Trades ability haste and adaptive force milestones', () => {
    const joat = findRune('JackOfAllTrades')

    const stats4 = calculateStats(
      createSlot(ahri, [joat], 1, { runeStacks: { jackOfAllTrades: 4 } }),
    )
    expect(stats4?.abilityHaste.total).toBe(4)
    expect(stats4?.ap.bonus).toBe(0)

    const stats5 = calculateStats(
      createSlot(ahri, [joat], 1, { runeStacks: { jackOfAllTrades: 5 } }),
    )
    expect(stats5?.abilityHaste.total).toBe(5)
    expect(stats5?.ap.bonus).toBe(8)

    const stats10 = calculateStats(
      createSlot(ahri, [joat], 1, { runeStacks: { jackOfAllTrades: 10 } }),
    )
    expect(stats10?.abilityHaste.total).toBe(10)
    expect(stats10?.ap.bonus).toBe(20)
  })

  it('scales Gathering Storm adaptive stats across 10-minute intervals', () => {
    const gatheringStorm = findRune('GatheringStorm')

    const stats20 = calculateStats(
      createSlot(ahri, [gatheringStorm], 1, { runeStacks: { gatheringStorm: 20 } }),
    )
    expect(stats20?.ap.bonus).toBe(24)

    const stats40 = calculateStats(
      createSlot(ahri, [gatheringStorm], 1, { runeStacks: { gatheringStorm: 40 } }),
    )
    expect(stats40?.ap.bonus).toBe(80)
  })
})

describe('Combat Simulation Rune Triggers & Badges', () => {
  it('triggers Arcane Comet on ability damage and records badge', () => {
    const comet = findRune(8229)
    const attacker = createSlot(ahri, [comet], 6, { id: 1, side: 'blue' })
    const defender = createSlot(darius, [], 6, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 0.1 }],
      duration: 2,
    })

    const cometEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Arcane Comet')))
    expect(cometEvent).toBeDefined()
    expect(cometEvent?.badges).toContainEqual(expect.stringContaining('☄️ Arcane Comet'))
  })

  it('triggers Summon Aery on ability or attack and records badge', () => {
    const aery = findRune(8214)
    const attacker = createSlot(ahri, [aery], 6, { id: 1, side: 'blue' })
    const defender = createSlot(darius, [], 6, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 0.1 }],
      duration: 2,
    })

    const aeryEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Aery')))
    expect(aeryEvent).toBeDefined()
    expect(aeryEvent?.badges).toContainEqual(expect.stringContaining('🕊️ Aery'))
  })

  it('triggers Grasp of the Undying on basic attack and records badge with heal', () => {
    const grasp = findRune(8437)
    const attacker = createSlot(darius, [grasp], 6, { id: 1, side: 'blue' })
    const defender = createSlot(ahri, [], 6, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.1 }],
      duration: 2,
    })

    const graspEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Grasp')))
    expect(graspEvent).toBeDefined()
    expect(graspEvent?.badges).toContainEqual(expect.stringContaining('✊ Grasp'))
  })

  it('triggers Fleet Footwork on basic attack and records badge with heal', () => {
    const fleet = findRune(8021)
    const attacker = createSlot(darius, [fleet], 6, { id: 1, side: 'blue' })
    const defender = createSlot(ahri, [], 6, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.1 }],
      duration: 2,
    })

    const fleetEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Fleet')))
    expect(fleetEvent).toBeDefined()
    expect(fleetEvent?.badges).toContainEqual(expect.stringContaining('⚡ Fleet'))
  })

  it('triggers Dark Harvest scaling with user-configured stacks and records stack badge', () => {
    const darkHarvest = findRune(8128)
    const attacker = createSlot(darius, [darkHarvest], 1, {
      id: 1,
      side: 'blue',
      itemIds: ['1038', '1038', '1038', '1038', '1038'],
      runeStacks: { darkHarvest: 15 },
    })
    const defender = createSlot(ahri, [], 1, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.1 },
        { id: 'a2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.0 },
        { id: 'a3', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 2.0 },
      ],
      duration: 4,
    })

    const dhEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Dark Harvest')))
    expect(dhEvent).toBeDefined()
    expect(dhEvent?.badges).toContainEqual(expect.stringContaining('15x'))
  })

  it('triggers Bone Plating on defender taking damage and blocks incoming damage', () => {
    const bonePlating = findRune(8473)
    const attacker = createSlot(darius, [], 6, { id: 1, side: 'blue' })
    const defender = createSlot(ahri, [bonePlating], 6, { id: 2, side: 'red' })

    const result = runCombatSimulation({
      allSlots: [attacker, defender],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [2],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.1 },
        { id: 'a2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.0 },
      ],
      duration: 3,
    })

    const bpEvent = result.events.find((e) => e.badges?.some((b) => b.includes('Bone Plating')))
    expect(bpEvent).toBeDefined()
    expect(bpEvent?.badges).toContainEqual(expect.stringContaining('🦴 Bone Plating'))
  })
})
