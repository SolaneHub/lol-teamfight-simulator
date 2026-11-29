import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import {
  computeAdcFirstItemCurves,
  computeAdcFirstItemDecisionMatrix,
} from '@/engine/studies/adcFirstItemMath'
import {
  computeArmorPenComparisonCurves,
  computeArmorPenDecisionMatrix,
} from '@/engine/studies/armorPenMath'
import {
  computePenComparisonCurves,
  computePenDecisionMatrix,
} from '@/engine/studies/bloodletterMath'
import { computeHeliaAnalysis } from '@/engine/studies/heliaMath'
import { buildDraftSlot, createDefaultSideBuffs, loadDDragonDataset } from './helpers/ddragonLoader'

function measureP95(
  fn: () => void,
  warmupRuns = 5,
  measuredRuns = 25,
): { p50: number; p95: number; max: number } {
  for (let i = 0; i < warmupRuns; i++) fn()

  const samples: number[] = []
  for (let i = 0; i < measuredRuns; i++) {
    const start = performance.now()
    fn()
    samples.push(performance.now() - start)
  }

  samples.sort((a, b) => a - b)
  const p50 = samples[Math.floor(samples.length * 0.5)]!
  const p95Index = Math.min(samples.length - 1, Math.ceil(samples.length * 0.95) - 1)
  const p95 = samples[p95Index]!
  const max = samples[samples.length - 1]!
  return { p50, p95, max }
}

describe('Harness: Micro-Benchmark Performance Budget Gates', () => {
  const dataset = loadDDragonDataset()

  it('Study Labs full sweeps (Helia, Bloodletter, ArmorPen, AdcFirstItem) stay under p95 < 16 ms', () => {
    const stats = measureP95(() => {
      computeHeliaAnalysis({
        championLevel: 11,
        baseAp: 90,
        baseHsp: 0.16,
        baseAh: 35,
        preMitDps: 180,
        fightDurationSec: 8,
        allyHealCastIntervalSec: 3,
        targetMr: 70,
        positioningMode: 'front_to_back',
        fightSizeMode: 'teamfight',
      })

      const blInput = {
        championLevel: 13,
        baseAp: 280,
        baseAh: 40,
        baseHp: 2100,
        targetMr: 110,
        targetHp: 2600,
        fightDurationSec: 8,
        spellCadenceSec: 1.5,
        apAlliesCount: 2,
        alliesPreMitDps: 450,
        selfPreMitDps: 500,
        hasLiandrys: true,
        hasNashors: false,
        hasShadowflame: false,
      }
      computePenComparisonCurves(blInput)
      computePenDecisionMatrix(blInput)

      const apInput = {
        championLevel: 13,
        baseAd: 95,
        bonusAd: 160,
        attackSpeed: 1.7,
        critChance: 0.5,
        hasInfinityEdge: true,
        targetArmor: 140,
        targetMaxHp: 2800,
        targetBonusHp: 900,
        fightDurationSec: 8,
        targetHealingInFight: 300,
        isRanged: true,
      }
      computeArmorPenComparisonCurves(apInput)
      computeArmorPenDecisionMatrix(apInput)

      const adcInput = {
        championLevel: 9,
        baseAd: 76,
        baseAttackSpeed: 0.658,
        bonusAsFromRunesAndGrowth: 0.28,
        bonusAdFromRunes: 5.4,
        targetArmor: 90,
        targetMaxHp: 2200,
        fightDurationSec: 7,
        isRanged: true,
        mode: 'single_item' as const,
      }
      computeAdcFirstItemCurves(adcInput)
      computeAdcFirstItemDecisionMatrix(adcInput)
    })

    console.info(
      `[PERF] Study Labs full sweeps — p50: ${stats.p50.toFixed(2)}ms | p95: ${stats.p95.toFixed(2)}ms | max: ${stats.max.toFixed(2)}ms (budget < 16ms)`,
    )
    expect(stats.p95).toBeLessThan(16)
  })

  it('Extended 5v5 simulation (15s, 10 champions with items & keystones) stays under p95 < 10 ms', () => {
    const getChamp = (id: string) => dataset.champions[id]!

    const allSlots = [
      buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: getChamp('Darius'),
        level: 15,
        itemIds: ['3071', '3078', '3053'],
        itemsMap: dataset.items,
        keystoneId: 8010,
      }),
      buildDraftSlot({
        slotId: 2,
        side: 'blue',
        role: 'JUNGLE',
        champion: getChamp('LeeSin'),
        level: 15,
        itemIds: ['3071', '3053'],
        itemsMap: dataset.items,
        keystoneId: 8010,
      }),
      buildDraftSlot({
        slotId: 3,
        side: 'blue',
        role: 'MID',
        champion: getChamp('Ahri'),
        level: 15,
        itemIds: ['6655', '3089', '3157'],
        itemsMap: dataset.items,
        keystoneId: 8112,
      }),
      buildDraftSlot({
        slotId: 4,
        side: 'blue',
        role: 'ADC',
        champion: getChamp('Jinx'),
        level: 15,
        itemIds: ['6672', '3031', '3036'],
        itemsMap: dataset.items,
        keystoneId: 8008,
      }),
      buildDraftSlot({
        slotId: 5,
        side: 'blue',
        role: 'SUPPORT',
        champion: getChamp('Lulu'),
        level: 15,
        itemIds: ['3504', '6617'],
        itemsMap: dataset.items,
        keystoneId: 8214,
      }),
      buildDraftSlot({
        slotId: 6,
        side: 'red',
        role: 'TOP',
        champion: getChamp('Ornn'),
        level: 15,
        itemIds: ['3068', '3075', '6665'],
        itemsMap: dataset.items,
        keystoneId: 8437,
      }),
      buildDraftSlot({
        slotId: 7,
        side: 'red',
        role: 'JUNGLE',
        champion: getChamp('JarvanIV'),
        level: 15,
        itemIds: ['3071', '3068'],
        itemsMap: dataset.items,
        keystoneId: 8010,
      }),
      buildDraftSlot({
        slotId: 8,
        side: 'red',
        role: 'MID',
        champion: getChamp('Viktor'),
        level: 15,
        itemIds: ['6655', '3089', '3157'],
        itemsMap: dataset.items,
        keystoneId: 8229,
      }),
      buildDraftSlot({
        slotId: 9,
        side: 'red',
        role: 'ADC',
        champion: getChamp('Caitlyn'),
        level: 15,
        itemIds: ['6672', '3031', '3036'],
        itemsMap: dataset.items,
        keystoneId: 8005,
      }),
      buildDraftSlot({
        slotId: 10,
        side: 'red',
        role: 'SUPPORT',
        champion: getChamp('Nautilus'),
        level: 15,
        itemIds: ['3190', '3075'],
        itemsMap: dataset.items,
        keystoneId: 8439,
      }),
    ]

    const stats = measureP95(() => {
      runCombatSimulation({
        allSlots,
        activeBlueSlotIds: [1, 2, 3, 4, 5],
        activeRedSlotIds: [6, 7, 8, 9, 10],
        actions: [],
        duration: 15,
        enableAutoAttacks: true,
        autoCastSpells: true,
        enforceCooldowns: true,
        attackerBuffs: createDefaultSideBuffs(),
        defenderBuffs: createDefaultSideBuffs(),
      })
    })

    console.info(
      `[PERF] Extended 5v5 (15s, 10 champs) — p50: ${stats.p50.toFixed(2)}ms | p95: ${stats.p95.toFixed(2)}ms | max: ${stats.max.toFixed(2)}ms (budget < 10ms)`,
    )
    expect(stats.p95).toBeLessThan(10)
  })
})
