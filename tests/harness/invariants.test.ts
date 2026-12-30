import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeEffectiveResistance } from '@/engine/mitigation'
import { computeAdcFirstItemAnalysis } from '@/engine/studies/adcFirstItemMath'
import { computeArmorPenAnalysis } from '@/engine/studies/armorPenMath'
import { computeBloodletterAnalysis } from '@/engine/studies/bloodletter/analysis'
import { computeHeliaAnalysis } from '@/engine/studies/helia/coreMath'
import { computeSeraphineAnalysis } from '@/engine/studies/seraphine/analysis'
import { createDefaultSeraphineInput } from '@/engine/studies/seraphine/constants'
import type { DraftSlot } from '@/types/draft'
import {
  buildDraftSlot,
  createDefaultSideBuffs,
  loadDDragonDataset,
} from '../helpers/ddragonFixture'

/**
 * Deterministic Mulberry32 PRNG — zero external dependencies, 100% reproducible.
 */
function createSeededRng(seed: number) {
  let state = seed >>> 0
  const next = (): number => {
    state = (state + 0x6d_2b_79_f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
  const range = (min: number, max: number): number => min + next() * (max - min)
  const int = (min: number, maxInclusive: number): number =>
    Math.floor(range(min, maxInclusive + 1))
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)]!
  return { next, range, int, pick }
}

function assertAllFinite(obj: unknown, path = 'root'): void {
  if (typeof obj === 'number') {
    expect(Number.isFinite(obj), `Expected finite number at ${path}, got ${obj}`).toBe(true)
    return
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      assertAllFinite(obj[i], `${path}[${i}]`)
    }
    return
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' || typeof v === 'object') {
        assertAllFinite(v, `${path}.${k}`)
      }
    }
  }
}

describe('Harness: Deterministic Property & Invariant Tests', () => {
  const dataset = loadDDragonDataset()

  it('computeEffectiveResistance: 300 seeded profiles satisfy Riot 4-step order, finiteness, and monotonicity', () => {
    const rng = createSeededRng(0x13_37_be_ef)

    for (let i = 0; i < 300; i++) {
      const baseRes = rng.range(0, 400)
      const flatShred = rng.range(0, 60)
      const percentShreds = [rng.range(0, 0.4), rng.range(0, 0.3)]
      const percentPens = [rng.range(0, 0.45)]
      const flatPen = rng.range(0, 60)

      const res = computeEffectiveResistance(baseRes, {
        flatShred,
        percentShreds,
        percentPens,
        flatPen,
      })

      assertAllFinite(res, `mitigation[${i}]`)

      // Step 1: flat shred can go below 0
      expect(res.afterFlatShred).toBeCloseTo(baseRes - flatShred, 6)

      // Step 2 & 3: % shred and % pen only apply if R > 0
      if (res.afterFlatShred <= 0) {
        expect(res.afterPercentShred).toBeCloseTo(res.afterFlatShred, 6)
        expect(res.afterPercentPen).toBeCloseTo(res.afterFlatShred, 6)
        expect(res.effectiveResistance).toBeCloseTo(res.afterFlatShred, 6)
      } else {
        expect(res.afterPercentShred).toBeLessThanOrEqual(res.afterFlatShred + 1e-9)
        expect(res.afterPercentPen).toBeLessThanOrEqual(res.afterPercentShred + 1e-9)
        // Step 4: flat pen never reduces below 0
        expect(res.effectiveResistance).toBeGreaterThanOrEqual(0)
      }

      // Monotonicity: lower base resistance => higher or equal damageMultiplier
      const lowerBaseRes = Math.max(0, baseRes - rng.range(5, 80))
      const resLower = computeEffectiveResistance(lowerBaseRes, {
        flatShred,
        percentShreds,
        percentPens,
        flatPen,
      })
      expect(resLower.damageMultiplier).toBeGreaterThanOrEqual(res.damageMultiplier - 1e-9)
    }
  })

  it('calculateSpellDamage: 200 seeded profiles satisfy finiteness and resistance monotonicity', () => {
    const rng = createSeededRng(0xde_ad_ca_fe)
    const actions = ['Q', 'W', 'E', 'R', 'AA'] as const

    for (let i = 0; i < 200; i++) {
      const champ = rng.pick(dataset.championList)
      const action = rng.pick(actions)
      const level = rng.int(1, 18)
      const armor = rng.range(20, 350)
      const mr = rng.range(20, 300)
      const maxHp = rng.range(1200, 4500)
      const currentHp = rng.range(200, maxHp)

      const baseInput = {
        champion: champ,
        action,
        spellRanks: { q: rng.int(1, 5), w: rng.int(1, 5), e: rng.int(1, 5), r: rng.int(1, 3) },
        attacker: {
          ad: rng.range(60, 420),
          baseAd: rng.range(55, 130),
          ap: rng.range(0, 750),
          crit: rng.range(0, 1),
          level,
          hp: rng.range(800, 3500),
          maxHp: 3500,
          mana: rng.range(200, 1800),
          armorPen: rng.range(0, 35),
          lethality: rng.range(0, 55),
          magicPenPercent: rng.range(0, 40),
          magicPenFlat: rng.range(0, 45),
          adaptiveType: rng.next() > 0.5 ? ('AD' as const) : ('AP' as const),
          healShieldPower: rng.range(0, 35),
        },
        defender: {
          currentHp,
          maxHp,
          armor,
          mr,
          blackCleaverStacks: rng.int(0, 5),
          vileDecayStacks: rng.int(0, 4),
        },
      }

      const result = calculateSpellDamage(baseInput)
      assertAllFinite(result, `spell[${i}]`)
      expect(result.rawDmg).toBeGreaterThanOrEqual(0)

      // Monotonicity: lowering defender Armor/MR must not reduce mitigated damage multiplier
      const lowerArmorMr = calculateSpellDamage({
        ...baseInput,
        defender: {
          ...baseInput.defender,
          armor: Math.max(0, armor - 40),
          mr: Math.max(0, mr - 40),
        },
      })
      if (result.dmgType === 'physical') {
        expect(lowerArmorMr.physMult).toBeGreaterThanOrEqual(result.physMult - 1e-9)
      } else if (result.dmgType === 'magic') {
        expect(lowerArmorMr.magicMult).toBeGreaterThanOrEqual(result.magicMult - 1e-9)
      }
    }
  })

  it('runCombatSimulation: 120 seeded 1v1/2v2/5v5 profiles satisfy HP bounds, finiteness, and damageDealtByType coherence', () => {
    const rng = createSeededRng(0xc0_ff_ee_42)
    const itemIds = Object.keys(dataset.items).filter((id) => {
      const item = dataset.items[id]
      return item?.gold?.purchasable && (item.gold?.total ?? 0) >= 2400
    })
    const keystoneIds = dataset.runes.flatMap((t) => t.slots[0]?.runes.map((r) => r.id) ?? [])

    for (let i = 0; i < 120; i++) {
      const teamSize = rng.pick([1, 2, 5] as const)
      const allSlots: DraftSlot[] = []
      const activeBlueSlotIds: number[] = []
      const activeRedSlotIds: number[] = []
      const roles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const

      for (let s = 0; s < teamSize; s++) {
        const blueId = s + 1
        const redId = s + 6
        activeBlueSlotIds.push(blueId)
        activeRedSlotIds.push(redId)

        allSlots.push(
          buildDraftSlot({
            slotId: blueId,
            side: 'blue',
            role: roles[s]!,
            champion: rng.pick(dataset.championList),
            level: rng.int(6, 18),
            itemIds: [rng.pick(itemIds), rng.pick(itemIds)],
            itemsMap: dataset.items,
            keystoneId: rng.pick(keystoneIds),
          }),
          buildDraftSlot({
            slotId: redId,
            side: 'red',
            role: roles[s]!,
            champion: rng.pick(dataset.championList),
            level: rng.int(6, 18),
            itemIds: [rng.pick(itemIds), rng.pick(itemIds)],
            itemsMap: dataset.items,
            keystoneId: rng.pick(keystoneIds),
          }),
        )
      }

      for (const slot of allSlots) {
        expect(slot.primaryKeystone).not.toBeNull()
      }

      const simResult = runCombatSimulation({
        allSlots,
        activeBlueSlotIds,
        activeRedSlotIds,
        actions: [],
        duration: rng.int(3, 12),
        enableAutoAttacks: true,
        autoCastSpells: true,
        enforceCooldowns: true,
        attackerBuffs: createDefaultSideBuffs(),
        defenderBuffs: createDefaultSideBuffs(),
      })

      expect(Number.isFinite(simResult.blueTeamTotalDamage)).toBe(true)
      expect(Number.isFinite(simResult.redTeamTotalDamage)).toBe(true)
      expect(Number.isFinite(simResult.blueTeamDps)).toBe(true)
      expect(Number.isFinite(simResult.redTeamDps)).toBe(true)
      expect(simResult.blueTeamTotalDamage).toBeGreaterThanOrEqual(0)
      expect(simResult.redTeamTotalDamage).toBeGreaterThanOrEqual(0)

      for (const champRes of Object.values(simResult.championResults)) {
        expect(Number.isFinite(champRes.currentHp)).toBe(true)
        expect(Number.isFinite(champRes.maxHp)).toBe(true)
        expect(champRes.currentHp).toBeGreaterThanOrEqual(0)
        expect(champRes.currentHp).toBeLessThanOrEqual(champRes.maxHp + 1e-6)

        const baseTypesSum =
          champRes.damageDealtByType.physical +
          champRes.damageDealtByType.magic +
          champRes.damageDealtByType.true
        expect(Number.isFinite(baseTypesSum)).toBe(true)
        expect(Number.isFinite(champRes.damageDealtByType.dot)).toBe(true)
        expect(baseTypesSum).toBeCloseTo(champRes.totalDamageDealt, 1)
      }
    }
  })

  it('4 Study Lab engines (heliaMath, bloodletterMath, armorPenMath, adcFirstItemMath): 100 seeded profiles each produce finite, valid outputs', () => {
    const rng = createSeededRng(0x51_a7_b0_0b)

    for (let i = 0; i < 100; i++) {
      const heliaRes = computeHeliaAnalysis({
        level: rng.int(1, 18),
        preMitigationDamage: rng.range(80, 900),
        targetResistance: rng.range(30, 180),
        healShieldPowerPct: rng.range(0, 35),
        grievousWoundsPct: rng.pick([0, 40] as const),
        preMitigationDps: rng.range(40, 450),
        baseProcCooldownSec: rng.range(1.5, 8),
        abilityHaste: rng.range(0, 80),
        spellHitRatePct: rng.range(40, 100),
        positioning: rng.pick(['free_poke', 'front_to_back', 'heavy_dive'] as const),
        fightSize: rng.pick(['lane', 'skirmish', 'teamfight'] as const),
      })
      assertAllFinite(heliaRes, `helia[${i}]`)

      const blRes = computeBloodletterAnalysis({
        targetMr: rng.range(35, 240),
        currentAp: rng.range(100, 600),
        baseMagicDamage: rng.range(400, 2200),
        vileDecayStacks: rng.int(1, 4),
        alliedApSources: rng.int(0, 3),
        fightDurationSec: rng.range(3, 14),
        spellHitRatePct: rng.range(30, 100),
        baseAbilityHaste: rng.range(0, 90),
        flatMagicPen: rng.pick([0, 12, 27] as const),
        championRole: rng.pick(['frontline_aura', 'backline_dot', 'backline_burst'] as const),
      })
      assertAllFinite(blRes, `bloodletter[${i}]`)

      const armorPenRes = computeArmorPenAnalysis({
        currentAd: rng.range(100, 420),
        existingCritPct: rng.pick([0, 25, 50, 75] as const),
        hasInfinityEdge: rng.next() > 0.5,
        targetArmor: rng.range(40, 300),
        targetBonusHp: rng.range(0, 2000),
        attackCount: rng.int(3, 10),
        equalizeGold: rng.next() > 0.5,
        allyHasGrievousWounds: rng.next() > 0.5,
        includeCollectorExecute: rng.next() > 0.5,
      })
      assertAllFinite(armorPenRes, `armorPen[${i}]`)

      const adcRes = computeAdcFirstItemAnalysis({
        mode: rng.pick(['single_item', 'two_item_core'] as const),
        championLevel: rng.int(1, 18),
        baseAd: rng.range(70, 220),
        existingBonusAsPct: rng.range(0, 80),
        existingCritPct: rng.pick([0, 25, 50, 75] as const),
        hasInfinityEdge: rng.next() > 0.5,
        armorPenPct: rng.pick([0, 30, 35] as const),
        yunTalStacked: rng.next() > 0.5,
        isRanged: rng.next() > 0.2,
        targetMaxHp: rng.range(1600, 5000),
        targetArmor: rng.range(40, 260),
        fightDurationSec: rng.range(3, 12),
      })
      assertAllFinite(adcRes, `adcFirstItem[${i}]`)
    }
  })

  it('runCombatSimulation: bit-for-bit determinism (identical 5v5 inputs produce exact toEqual results & events)', () => {
    const getChamp = (id: string) => dataset.champions[id]!
    const makeSlots = () => [
      buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: getChamp('Darius'),
        level: 13,
        itemIds: ['3071', '3078'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 2,
        side: 'blue',
        role: 'JUNGLE',
        champion: getChamp('LeeSin'),
        level: 13,
        itemIds: ['3071'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 3,
        side: 'blue',
        role: 'MID',
        champion: getChamp('Ahri'),
        level: 13,
        itemIds: ['6655', '3089'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 4,
        side: 'blue',
        role: 'ADC',
        champion: getChamp('Jinx'),
        level: 13,
        itemIds: ['6672', '3031'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 5,
        side: 'blue',
        role: 'SUPPORT',
        champion: getChamp('Lulu'),
        level: 13,
        itemIds: ['3504', '6617'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 6,
        side: 'red',
        role: 'TOP',
        champion: getChamp('Ornn'),
        level: 13,
        itemIds: ['3068', '3075'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 7,
        side: 'red',
        role: 'JUNGLE',
        champion: getChamp('JarvanIV'),
        level: 13,
        itemIds: ['3071'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 8,
        side: 'red',
        role: 'MID',
        champion: getChamp('Viktor'),
        level: 13,
        itemIds: ['6655', '3089'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 9,
        side: 'red',
        role: 'ADC',
        champion: getChamp('Caitlyn'),
        level: 13,
        itemIds: ['6672', '3031'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 10,
        side: 'red',
        role: 'SUPPORT',
        champion: getChamp('Nautilus'),
        level: 13,
        itemIds: ['3190', '3075'],
        itemsMap: dataset.items,
      }),
    ]

    const runOnce = () =>
      runCombatSimulation({
        allSlots: makeSlots(),
        activeBlueSlotIds: [1, 2, 3, 4, 5],
        activeRedSlotIds: [6, 7, 8, 9, 10],
        actions: [],
        duration: 10,
        enableAutoAttacks: true,
        autoCastSpells: true,
        enforceCooldowns: true,
        attackerBuffs: createDefaultSideBuffs(),
        defenderBuffs: createDefaultSideBuffs(),
      })

    const runA = runOnce()
    const runB = runOnce()
    expect(runA).toEqual(runB)
  })

  it('calculateSpellDamage: effectiveArmor and effectiveMr with Black Cleaver / Vile Decay stacks match computeEffectiveResistance', () => {
    const rng = createSeededRng(0xbe_ef_12_34)
    const champ = dataset.champions['Jinx']!

    for (let i = 0; i < 50; i++) {
      const armor = rng.range(40, 320)
      const mr = rng.range(40, 280)
      const bcStacks = rng.int(1, 5)
      const vdStacks = rng.int(1, 4)
      const armorPen = rng.range(0, 35)
      const lethality = rng.range(0, 45)
      const magicPenPercent = rng.range(0, 40)
      const magicPenFlat = rng.range(0, 40)

      const res = calculateSpellDamage({
        champion: champ,
        action: 'Q',
        spellRanks: { q: 5, w: 3, e: 1, r: 2 },
        attacker: {
          ad: 220,
          baseAd: 110,
          ap: 150,
          crit: 0.25,
          level: 14,
          hp: 2400,
          maxHp: 2400,
          mana: 800,
          armorPen,
          lethality,
          magicPenPercent,
          magicPenFlat,
          adaptiveType: 'AD',
          healShieldPower: 0,
        },
        defender: {
          currentHp: 2000,
          maxHp: 2500,
          armor,
          mr,
          blackCleaverStacks: bcStacks,
          vileDecayStacks: vdStacks,
        },
      })

      const expectedArmor = computeEffectiveResistance(armor, {
        percentShreds: [bcStacks * 0.05],
        percentPens: [armorPen / 100],
        flatPen: lethality,
      })
      const expectedMr = computeEffectiveResistance(mr, {
        percentShreds: [vdStacks * 0.075],
        percentPens: [magicPenPercent / 100],
        flatPen: magicPenFlat,
      })

      expect(res.physMult).toBeCloseTo(expectedArmor.damageMultiplier, 6)
      expect(res.magicMult).toBeCloseTo(expectedMr.damageMultiplier, 6)
    }
  })

  it('runCombatSimulation: healing & shield conservation bounds (no NaN, no HP > maxHp, no negative damage)', () => {
    const getChamp = (id: string) => dataset.champions[id]!
    const allSlots = [
      buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: getChamp('Jinx'),
        level: 12,
        itemIds: ['3153', '6672'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 2,
        side: 'blue',
        role: 'SUPPORT',
        champion: getChamp('Lulu'),
        level: 12,
        itemIds: ['3504', '6617', '6620'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 6,
        side: 'red',
        role: 'TOP',
        champion: getChamp('Ornn'),
        level: 12,
        itemIds: ['3068', '3075'],
        itemsMap: dataset.items,
      }),
      buildDraftSlot({
        slotId: 7,
        side: 'red',
        role: 'SUPPORT',
        champion: getChamp('Nautilus'),
        level: 12,
        itemIds: ['3190'],
        itemsMap: dataset.items,
      }),
    ]

    const simResult = runCombatSimulation({
      allSlots,
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6, 7],
      actions: [],
      duration: 12,
      enableAutoAttacks: true,
      autoCastSpells: true,
      enforceCooldowns: true,
      attackerBuffs: createDefaultSideBuffs(),
      defenderBuffs: createDefaultSideBuffs(),
    })

    for (const champRes of Object.values(simResult.championResults)) {
      expect(Number.isFinite(champRes.currentHp)).toBe(true)
      expect(Number.isFinite(champRes.maxHp)).toBe(true)
      expect(champRes.currentHp).toBeGreaterThanOrEqual(0)
      expect(champRes.currentHp).toBeLessThanOrEqual(champRes.maxHp + 1e-6)
      expect(champRes.totalDamageDealt).toBeGreaterThanOrEqual(0)
      expect(champRes.damageTaken).toBeGreaterThanOrEqual(0)
    }

    for (const ev of simResult.events) {
      expect(Number.isFinite(ev.amount)).toBe(true)
      expect(ev.amount).toBeGreaterThanOrEqual(0)
      if (typeof ev.healAmount === 'number') {
        expect(Number.isFinite(ev.healAmount)).toBe(true)
        expect(ev.healAmount).toBeGreaterThanOrEqual(0)
      }
      if (typeof ev.shieldAmount === 'number') {
        expect(Number.isFinite(ev.shieldAmount)).toBe(true)
        expect(ev.shieldAmount).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('computeSeraphineAnalysis: 100 seeded profiles satisfy finiteness and AP/HSP/rank monotonicity', () => {
    const rng = createSeededRng(0x5e_fa_94_1e)
    const base = createDefaultSeraphineInput()

    for (let i = 0; i < 100; i++) {
      const qRank = rng.int(1, 5)
      const wRank = rng.int(1, 5)
      const eRank = rng.int(1, 5)
      const rRank = rng.int(0, 3)
      const input = {
        ...base,
        spellRanks: { q: qRank, w: wRank, e: eRank, r: rRank },
        targetMr: rng.range(30, 200),
        targetMissingHpPct: rng.range(0, 100),
        allyMissingHpPct: rng.range(0, 100),
        alliesInW: rng.int(1, 5),
        echoEnabled: rng.next() > 0.3,
        echoChoice: rng.pick(['QQ', 'WW', 'EE'] as const),
      }

      const res = computeSeraphineAnalysis(input)
      assertAllFinite(res, `seraphine[${i}]`)

      // Monotonicity: adding AP (Rabadon's) must not reduce Q/E/R damage or W shield
      const moreAp = computeSeraphineAnalysis({
        ...input,
        items: { ...input.items, rabadonsDeathcap: true },
      })
      expect(moreAp.damage.totalComboPostMit).toBeGreaterThanOrEqual(
        res.damage.totalComboPostMit - 1e-6,
      )
      expect(moreAp.healing.wShieldPerAlly).toBeGreaterThanOrEqual(
        res.healing.wShieldPerAlly - 1e-6,
      )

      // Monotonicity: adding HSP (Dawncore) must not reduce W shield or heal
      const moreHsp = computeSeraphineAnalysis({
        ...input,
        items: { ...input.items, dawncore: true },
      })
      expect(moreHsp.healing.wShieldPerAlly).toBeGreaterThanOrEqual(
        res.healing.wShieldPerAlly - 1e-6,
      )
      expect(moreHsp.healing.wHealPerAlly).toBeGreaterThanOrEqual(res.healing.wHealPerAlly - 1e-6)

      // Monotonicity: higher W rank must not reduce W shield
      if (wRank < 5) {
        const higherW = computeSeraphineAnalysis({
          ...input,
          spellRanks: { ...input.spellRanks, w: wRank + 1 },
        })
        expect(higherW.healing.wShieldPerAlly).toBeGreaterThanOrEqual(
          res.healing.wShieldPerAlly - 1e-6,
        )
      }
    }
  })
})
