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
} from '@/engine/studies/bloodletter/sweeps'
import { computeRealChampionPreMitDps } from '@/engine/studies/helia/championDps'
import {
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
} from '@/engine/studies/helia/championFit'
import { computeHeliaAnalysis } from '@/engine/studies/helia/coreMath'
import {
  computeSeraphineAnalysis,
  computeSeraphineWAuraTable,
} from '@/engine/studies/seraphine/analysis'
import { createDefaultSeraphineInput } from '@/engine/studies/seraphine/constants'
import { runSeraphineCycleSimulation } from '@/engine/studies/seraphine/cycleSim'
import { computeSeraphineLevelCurves } from '@/engine/studies/seraphine/sweeps'
import {
  buildDraftSlot,
  createDefaultSideBuffs,
  loadDDragonDataset,
} from '../helpers/ddragonFixture'

function measureP95(
  fn: () => void,
  warmupRuns = 5,
  measuredRuns = 25,
): { p50: number; p95: number; max: number } {
  for (let i = 0; i < warmupRuns; i++) {
    fn()
  }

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
  const max = samples.at(-1)!
  return { p50, p95, max }
}

describe('Harness: Micro-Benchmark Performance Budget Gates', () => {
  const dataset = loadDDragonDataset()

  it('Study Labs full sweeps (Helia, Bloodletter, ArmorPen, AdcFirstItem, Seraphine) stay under p95 < 16 ms', () => {
    const stats = measureP95(() => {
      const heliaAnalysis = computeHeliaAnalysis({
        level: 11,
        preMitigationDamage: 450,
        targetResistance: 70,
        healShieldPowerPct: 16,
        grievousWoundsPct: 0,
        preMitigationDps: 180,
        baseProcCooldownSec: 3,
        abilityHaste: 35,
        spellHitRatePct: 85,
        positioning: 'front_to_back',
        fightSize: 'teamfight',
      })

      const blInput = {
        targetMr: 110,
        currentAp: 280,
        baseMagicDamage: 1200,
        vileDecayStacks: 4,
        alliedApSources: 2,
        fightDurationSec: 8,
        spellHitRatePct: 85,
        baseAbilityHaste: 40,
        flatMagicPen: 12,
      }
      computePenComparisonCurves(blInput)
      computePenDecisionMatrix(blInput)

      const apInput = {
        currentAd: 255,
        existingCritPct: 50,
        hasInfinityEdge: true,
        targetArmor: 140,
        targetBonusHp: 900,
        attackCount: 6,
        equalizeGold: true,
        allyHasGrievousWounds: false,
        includeCollectorExecute: true,
      }
      computeArmorPenComparisonCurves(apInput)
      computeArmorPenDecisionMatrix(apInput)

      const adcInput = {
        mode: 'single_item' as const,
        championLevel: 9,
        baseAd: 82,
        existingBonusAsPct: 28,
        existingCritPct: 0,
        hasInfinityEdge: false,
        armorPenPct: 0,
        yunTalStacked: true,
        isRanged: true,
        targetMaxHp: 2200,
        targetArmor: 90,
        fightDurationSec: 7,
      }
      computeAdcFirstItemCurves(adcInput)
      computeAdcFirstItemDecisionMatrix(adcInput)

      const seraphineInput = createDefaultSeraphineInput()
      computeSeraphineAnalysis(seraphineInput)
      computeSeraphineLevelCurves(seraphineInput)
      runSeraphineCycleSimulation(seraphineInput)
      computeSeraphineWAuraTable(seraphineInput)

      const seraphineChamp = dataset.champions['Seraphine']!
      computeRealChampionPreMitDps(seraphineChamp, 11, 120)
      evaluateHeliaChampionFit(extractHeliaChampionProfile(seraphineChamp), heliaAnalysis)
    })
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

    for (const slot of allSlots) {
      expect(slot.primaryKeystone).not.toBeNull()
    }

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
    expect(stats.p95).toBeLessThan(10)
  })
})
