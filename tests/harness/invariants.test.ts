import { describe, expect, it } from 'vitest'
import { computeAdcFirstItemAnalysis } from '../../src/engine/adcFirstItemMath'
import { computeArmorPenAnalysis } from '../../src/engine/armorPenMath'
import { computeBloodletterAnalysis } from '../../src/engine/bloodletterMath'
import { computeHeliaAnalysis } from '../../src/engine/heliaMath'
import { computeEffectiveResistance } from '../../src/engine/mitigation'
import { calculateSpellDamage } from '../../src/services/champions/spellCalculatorService'
import { runCombatSimulation } from '../../src/services/combat/combatSimulationService'
import { buildDraftSlot, createDefaultSideBuffs, loadDDragonDataset } from './helpers/ddragonLoader'

/**
 * Deterministic Mulberry32 PRNG — zero external dependencies, 100% reproducible.
 */
function createSeededRng(seed: number) {
  let state = seed >>> 0
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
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
    const rng = createSeededRng(0x1337beef)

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
    const rng = createSeededRng(0xdeadcafe)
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
          armorPen: rng.range(0, 0.35),
          lethality: rng.range(0, 55),
          magicPenPercent: rng.range(0, 0.4),
          magicPenFlat: rng.range(0, 45),
          adaptiveType: rng.next() > 0.5 ? ('AD' as const) : ('AP' as const),
          healShieldPower: rng.range(0, 0.35),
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
    const rng = createSeededRng(0xc0ffee42)
    const itemIds = Object.keys(dataset.items).filter((id) => {
      const item = dataset.items[id]
      return item && item.gold?.purchasable && (item.gold?.total ?? 0) >= 2400
    })

    for (let i = 0; i < 120; i++) {
      const teamSize = rng.pick([1, 2, 5] as const)
      const allSlots = []
      const activeBlueSlotIds: number[] = []
      const activeRedSlotIds: number[] = []
      const roles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']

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
          }),
          buildDraftSlot({
            slotId: redId,
            side: 'red',
            role: roles[s]!,
            champion: rng.pick(dataset.championList),
            level: rng.int(6, 18),
            itemIds: [rng.pick(itemIds), rng.pick(itemIds)],
            itemsMap: dataset.items,
          }),
        )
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
    const rng = createSeededRng(0x51a7b00b)

    for (let i = 0; i < 100; i++) {
      const heliaRes = computeHeliaAnalysis({
        championLevel: rng.int(1, 18),
        baseAp: rng.range(0, 250),
        baseHsp: rng.range(0, 0.35),
        baseAh: rng.range(0, 80),
        preMitDps: rng.range(40, 450),
        fightDurationSec: rng.range(3, 15),
        allyHealCastIntervalSec: rng.range(1.5, 6),
        targetMr: rng.range(30, 180),
        positioningMode: rng.pick(['free_poke', 'front_to_back', 'heavy_dive'] as const),
        fightSizeMode: rng.pick(['lane', 'skirmish', 'teamfight'] as const),
      })
      assertAllFinite(heliaRes, `helia[${i}]`)

      const blRes = computeBloodletterAnalysis({
        championLevel: rng.int(6, 18),
        baseAp: rng.range(60, 500),
        baseAh: rng.range(0, 90),
        baseHp: rng.range(1200, 3200),
        targetMr: rng.range(35, 240),
        targetHp: rng.range(1400, 4500),
        fightDurationSec: rng.range(3, 14),
        spellCadenceSec: rng.range(0.8, 3.5),
        apAlliesCount: rng.int(0, 4),
        alliesPreMitDps: rng.range(0, 900),
        selfPreMitDps: rng.range(120, 900),
        hasLiandrys: rng.next() > 0.5,
        hasNashors: rng.next() > 0.5,
        hasShadowflame: rng.next() > 0.5,
      })
      assertAllFinite(blRes, `bloodletter[${i}]`)

      const armorPenRes = computeArmorPenAnalysis({
        championLevel: rng.int(6, 18),
        baseAd: rng.range(65, 130),
        bonusAd: rng.range(40, 250),
        attackSpeed: rng.range(0.8, 2.5),
        critChance: rng.range(0, 0.75),
        hasInfinityEdge: rng.next() > 0.5,
        targetArmor: rng.range(40, 300),
        targetMaxHp: rng.range(1600, 5000),
        targetBonusHp: rng.range(0, 2000),
        fightDurationSec: rng.range(3, 12),
        targetHealingInFight: rng.range(0, 1200),
        isRanged: rng.next() > 0.3,
      })
      assertAllFinite(armorPenRes, `armorPen[${i}]`)

      const adcRes = computeAdcFirstItemAnalysis({
        championLevel: rng.int(1, 13),
        baseAd: rng.range(55, 95),
        baseAttackSpeed: rng.range(0.625, 0.7),
        bonusAsFromRunesAndGrowth: rng.range(0, 0.45),
        bonusAdFromRunes: rng.range(0, 20),
        targetArmor: rng.range(30, 220),
        targetMaxHp: rng.range(1600, 5000),
        fightDurationSec: rng.range(3, 12),
        isRanged: rng.next() > 0.2,
        mode: rng.pick(['single_item', 'two_item_core'] as const),
      })
      assertAllFinite(adcRes, `adcFirstItem[${i}]`)
    }
  })
})
