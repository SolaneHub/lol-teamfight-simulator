import { describe, expect, it } from 'vitest'
import { computeEffectiveResistance } from '@/engine/mitigation'
import {
  computeAdcFirstItemAnalysis,
  computeAdcFirstItemCurves,
  computeAdcFirstItemDecisionMatrix,
  mapHpToChartX,
} from '@/engine/studies/adcFirstItemMath'

describe('ADC 1st Item Study — Yun Tal Wildarrows vs Kraken Slayer vs BotRK', () => {
  it('favors Kraken Slayer at 1st item spike vs squishies when Yun Tal is not yet stacked', () => {
    const res = computeAdcFirstItemAnalysis({
      championLevel: 9,
      baseAd: 95,
      existingBonusAsPct: 35,
      existingCritPct: 0,
      hasInfinityEdge: false,
      armorPenPct: 0,
      yunTalStacked: false,
      isRanged: true,
      targetMaxHp: 1800,
      targetArmor: 60,
      fightDurationSec: 6,
    })

    expect(res.winner).toBe('KRAKEN')
    expect(res.kraken.passiveDamage).toBeGreaterThan(0)
    expect(res.kraken.dps).toBeGreaterThan(res.yunTal.dps)
  })

  it('favors BotRK vs high-HP frontline targets (4500+ HP)', () => {
    const res = computeAdcFirstItemAnalysis({
      championLevel: 11,
      baseAd: 105,
      existingBonusAsPct: 35,
      existingCritPct: 0,
      hasInfinityEdge: false,
      armorPenPct: 0,
      yunTalStacked: false,
      isRanged: true,
      targetMaxHp: 4600,
      targetArmor: 120,
      fightDurationSec: 6,
    })

    expect(res.winner).toBe('BOTRK')
    expect(res.botrk.passiveDamage).toBeGreaterThan(res.kraken.passiveDamage)
    expect(res.botrk.dps).toBeGreaterThan(res.kraken.dps)
  })

  it('favors stacked Yun Tal once Infinity Edge + 30% Armor Pen come online', () => {
    const res = computeAdcFirstItemAnalysis({
      championLevel: 15,
      baseAd: 220,
      existingBonusAsPct: 55,
      existingCritPct: 50,
      hasInfinityEdge: true,
      armorPenPct: 30,
      yunTalStacked: true,
      isRanged: true,
      targetMaxHp: 2600,
      targetArmor: 120,
      fightDurationSec: 6,
    })

    expect(res.winner).toBe('YUN_TAL')
    expect(res.yunTal.dps).toBeGreaterThan(res.kraken.dps)
    expect(res.yunTal.dps).toBeGreaterThan(res.botrk.dps)
  })

  it('proves Armor Pen dramatically boosts BotRK & Kraken vs 250 Armor tanks', () => {
    const base = {
      championLevel: 13,
      baseAd: 160,
      existingBonusAsPct: 45,
      existingCritPct: 25,
      hasInfinityEdge: false,
      yunTalStacked: true,
      isRanged: true,
      targetMaxHp: 4200,
      targetArmor: 250,
      fightDurationSec: 6,
    }
    const noPen = computeAdcFirstItemAnalysis({ ...base, armorPenPct: 0 })
    const withMortal = computeAdcFirstItemAnalysis({ ...base, armorPenPct: 30 })

    expect(noPen.physicalDamageMultiplier).toBeLessThan(0.3)
    expect(withMortal.botrk.dps).toBeGreaterThan(noPen.botrk.dps * 1.2)
    expect(withMortal.kraken.dps).toBeGreaterThan(noPen.kraken.dps * 1.2)
  })

  it('builds 4x4 HP × Armor decision matrix and pixel-aligned 1600..5000 HP curves', () => {
    expect(mapHpToChartX(1600)).toBe(42)
    expect(mapHpToChartX(5000)).toBe(446)

    const base = {
      championLevel: 9,
      baseAd: 95,
      existingBonusAsPct: 35,
      existingCritPct: 0,
      hasInfinityEdge: false,
      armorPenPct: 0,
      yunTalStacked: false,
      isRanged: true,
      targetMaxHp: 2600,
      targetArmor: 120,
      fightDurationSec: 6,
    }
    const matrix = computeAdcFirstItemDecisionMatrix(base)
    expect(matrix).toHaveLength(4)
    expect(matrix[0]?.cells).toHaveLength(4)
    expect(matrix[0]?.cells[0]?.winner).toBe('KRAKEN') // 1800 HP Squishy
    expect(matrix[3]?.cells[1]?.winner).toBe('BOTRK') // 4600 HP Tank

    const curves = computeAdcFirstItemCurves(base)
    expect(curves.yunTalPolyline.split(' ')).toHaveLength(9)
    expect(curves.krakenPolyline.split(' ')).toHaveLength(9)
    expect(curves.botrkPolyline.split(' ')).toHaveLength(9)
  })

  it('compares Kraken + BotRK dual core vs Yun Tal + IE across HP targets', () => {
    // At 2 items vs high-HP frontline (4200 HP), Kraken + BotRK dual on-hit beats Yun Tal + IE
    const vsTank = computeAdcFirstItemAnalysis({
      mode: 'two_item_core',
      championLevel: 13,
      baseAd: 105,
      existingBonusAsPct: 40,
      existingCritPct: 0,
      hasInfinityEdge: false,
      armorPenPct: 0,
      yunTalStacked: true,
      isRanged: true,
      targetMaxHp: 4200,
      targetArmor: 120,
      fightDurationSec: 6,
    })
    expect(vsTank.winner).toBe('KRAKEN') // Kraken + BotRK dual core
    expect(vsTank.kraken.passiveDamage).toBeGreaterThan(0)

    // At 3-4 items (+25% existing Crit + 30% Armor Pen) vs squishy/fighter, Yun Tal + IE Crit scaling wins
    const lateCrit = computeAdcFirstItemAnalysis({
      mode: 'two_item_core',
      championLevel: 16,
      baseAd: 165,
      existingBonusAsPct: 55,
      existingCritPct: 50,
      hasInfinityEdge: false,
      armorPenPct: 30,
      yunTalStacked: true,
      isRanged: true,
      targetMaxHp: 2200,
      targetArmor: 100,
      fightDurationSec: 6,
    })
    expect(lateCrit.winner).toBe('YUN_TAL') // Yun Tal + IE (100% Crit)
  })

  it('maintains monotonicity, crossover, and consistency with computeEffectiveResistance', () => {
    const base = {
      championLevel: 11,
      baseAd: 105,
      existingBonusAsPct: 35,
      existingCritPct: 0,
      hasInfinityEdge: false,
      armorPenPct: 15,
      yunTalStacked: false,
      isRanged: true,
      targetMaxHp: 2400,
      fightDurationSec: 6,
    }

    const armorSweep = [40, 80, 140, 220]
    const armorResults = armorSweep.map((targetArmor) =>
      computeAdcFirstItemAnalysis({ ...base, targetArmor }),
    )
    for (let i = 1; i < armorResults.length; i++) {
      expect(armorResults[i]?.yunTal.dps).toBeLessThan(armorResults[i - 1]?.yunTal.dps)
      expect(armorResults[i]?.kraken.dps).toBeLessThan(armorResults[i - 1]?.kraken.dps)
      expect(armorResults[i]?.botrk.dps).toBeLessThan(armorResults[i - 1]?.botrk.dps)
    }

    for (let i = 0; i < armorSweep.length; i++) {
      const expectedMit = computeEffectiveResistance(armorSweep[i]!, {
        percentPens: [base.armorPenPct / 100],
      })
      expect(armorResults[i]?.physicalDamageMultiplier).toBeCloseTo(expectedMit.damageMultiplier, 2)
    }

    // HP sweep: BotRK DPS increases monotonically with targetMaxHp and crosses over Kraken
    const hpSweep = [1600, 2600, 3600, 4800]
    const hpResults = hpSweep.map((targetMaxHp) =>
      computeAdcFirstItemAnalysis({ ...base, targetArmor: 100, targetMaxHp }),
    )
    for (let i = 1; i < hpResults.length; i++) {
      expect(hpResults[i]?.botrk.dps).toBeGreaterThan(hpResults[i - 1]?.botrk.dps)
    }
    expect(hpResults[0]?.kraken.dps).toBeGreaterThan(hpResults[0]?.botrk.dps)
    expect(hpResults[hpResults.length - 1]?.botrk.dps).toBeGreaterThan(
      hpResults[hpResults.length - 1]?.kraken.dps,
    )
  })
})
