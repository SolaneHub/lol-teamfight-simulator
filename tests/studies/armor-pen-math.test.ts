import { describe, expect, it } from 'vitest'
import { computeEffectiveResistance } from '@/engine/mitigation'
import {
  computeArmorPenAnalysis,
  computeArmorPenComparisonCurves,
  computeArmorPenDecisionMatrix,
  GOLD_DIFF_AD_EQUIV,
  mapArmorToChartX,
} from '@/engine/studies/armorPenMath'

describe("Armor Pen Study — Lord Dominik's Regards vs The Collector vs Mortal Reminder", () => {
  it('favors The Collector on pure damage vs squishies (low Armor, 0 bonus HP)', () => {
    const res = computeArmorPenAnalysis({
      currentAd: 220,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetArmor: 55,
      targetBonusHp: 0,
      attackCount: 6,
      equalizeGold: true,
      allyHasGrievousWounds: false,
      includeCollectorExecute: true,
    })

    expect(res.giantSlayerAmpPct).toBe(0)
    expect(res.collectorEffectiveArmor).toBe(45)
    expect(res.pureDamageWinner).toBe('COLLECTOR')
    expect(res.collectorDamage).toBeGreaterThan(res.ldrDamage)
  })

  it('favors Lord Dominik Regards on pure damage vs high-Armor / high-HP tanks', () => {
    const res = computeArmorPenAnalysis({
      currentAd: 240,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetArmor: 240,
      targetBonusHp: 1500,
      attackCount: 6,
      equalizeGold: true,
      allyHasGrievousWounds: false,
      includeCollectorExecute: true,
    })

    expect(res.giantSlayerAmpPct).toBe(15)
    expect(res.ldrEffectiveArmor).toBeCloseTo(240 * 0.65, 2)
    expect(res.pureDamageWinner).toBe('LDR')
    expect(res.ldrDamage).toBeGreaterThan(res.collectorDamage)
    expect(res.ldrDamage).toBeGreaterThan(res.mortalDamage)
    expect(res.mortalBreakEvenHealHp).toBeGreaterThan(0)
  })

  it('quantifies the 300g gold savings (+8.57 AD) and lowers Mortal Reminder break-even healing', () => {
    const base = {
      currentAd: 220,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetArmor: 140,
      targetBonusHp: 500,
      attackCount: 6,
      allyHasGrievousWounds: false,
      includeCollectorExecute: true,
    }
    const equalized = computeArmorPenAnalysis({ ...base, equalizeGold: true })
    const raw = computeArmorPenAnalysis({ ...base, equalizeGold: false })

    expect(equalized.goldBonusAdApplied).toBeCloseTo(GOLD_DIFF_AD_EQUIV, 2)
    expect(raw.goldBonusAdApplied).toBe(0)
    expect(equalized.mortalDamage).toBeGreaterThan(raw.mortalDamage)
    expect(equalized.mortalBreakEvenHealHp!).toBeLessThan(raw.mortalBreakEvenHealHp!)
    // At 140 Armor + 500 Bonus HP with 300g equalized, break-even is ≤ 350 HP -> Mortal Reminder is recommended
    expect(equalized.recommendedItem).toBe('MORTAL_REMINDER')
  })

  it('sets Mortal Reminder break-even to null when an ally already applies Grievous Wounds', () => {
    const allyHasGw = computeArmorPenAnalysis({
      currentAd: 220,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetArmor: 140,
      targetBonusHp: 800,
      attackCount: 6,
      equalizeGold: true,
      allyHasGrievousWounds: true,
      includeCollectorExecute: true,
    })

    expect(allyHasGw.mortalBreakEvenHealHp).toBeNull()
    expect(allyHasGw.mortalBreakEvenLabel).toContain('Ally')
    expect(allyHasGw.pureDamageWinner).toBe('LDR')
    expect(allyHasGw.recommendedItem).toBe('LDR')
  })

  it('builds 4x4 Bonus HP × Armor decision matrix and pixel-aligned 40..300 Armor curves', () => {
    expect(mapArmorToChartX(40)).toBe(42)
    expect(mapArmorToChartX(300)).toBe(446)

    const base = {
      currentAd: 220,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetArmor: 120,
      targetBonusHp: 500,
      attackCount: 6,
      equalizeGold: true,
      allyHasGrievousWounds: false,
      includeCollectorExecute: true,
    }
    const matrix = computeArmorPenDecisionMatrix(base)
    expect(matrix).toHaveLength(4)
    expect(matrix[0]?.cells).toHaveLength(4)
    expect(matrix[0]?.cells[0]?.recommendedItem).toBe('COLLECTOR') // +0 Bonus HP, Squishy 60 Armor
    expect(matrix[1]?.cells[1]?.recommendedItem).toBe('MORTAL_REMINDER') // +500 Bonus HP, Bruiser 120 Armor (break-even ≤ 350 HP)
    expect(matrix[3]?.cells[3]?.recommendedItem).toBe('LDR') // +1500 Bonus HP, Tank 260 Armor
    expect(matrix[3]?.cells[3]?.mortalBreakEvenHealHp).toBeGreaterThan(0)

    const curves = computeArmorPenComparisonCurves(base)
    expect(curves.ldrPolyline.split(' ')).toHaveLength(9)
    expect(curves.collectorPolyline.split(' ')).toHaveLength(9)
    expect(curves.mortalPolyline.split(' ')).toHaveLength(9)
  })

  it('maintains monotonicity, crossover, and consistency with computeEffectiveResistance', () => {
    const base = {
      currentAd: 220,
      existingCritPct: 50,
      hasInfinityEdge: true,
      targetBonusHp: 500,
      attackCount: 6,
      equalizeGold: true,
      allyHasGrievousWounds: false,
      includeCollectorExecute: true,
    }

    const armorSweep = [40, 80, 140, 200, 280]
    const results = armorSweep.map((targetArmor) =>
      computeArmorPenAnalysis({ ...base, targetArmor }),
    )

    for (let i = 1; i < results.length; i++) {
      expect(results[i]?.ldrDamage).toBeLessThan(results[i - 1]?.ldrDamage)
      expect(results[i]?.collectorDamage).toBeLessThan(results[i - 1]?.collectorDamage)
      expect(results[i]?.mortalDamage).toBeLessThan(results[i - 1]?.mortalDamage)
    }

    // Crossover: Collector beats LDR at 40 Armor, LDR beats Collector at 280 Armor
    expect(results[0]?.collectorDamage).toBeGreaterThan(results[0]?.ldrDamage)
    expect(results[results.length - 1]?.ldrDamage).toBeGreaterThan(
      results[results.length - 1]?.collectorDamage,
    )

    // Consistency with computeEffectiveResistance
    for (let i = 0; i < armorSweep.length; i++) {
      const armor = armorSweep[i]!
      const res = results[i]!
      expect(res.ldrEffectiveArmor).toBeCloseTo(
        computeEffectiveResistance(armor, { percentPens: [0.35] }).effectiveResistance,
        4,
      )
      expect(res.collectorEffectiveArmor).toBeCloseTo(
        computeEffectiveResistance(armor, { flatPen: 10 }).effectiveResistance,
        4,
      )
      expect(res.mortalEffectiveArmor).toBeCloseTo(
        computeEffectiveResistance(armor, { percentPens: [0.3] }).effectiveResistance,
        4,
      )
    }
  })
})
