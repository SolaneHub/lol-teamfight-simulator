import { describe, expect, it } from 'vitest'
import { computeEffectiveResistance } from '@/engine/mitigation'
import {
  computeAverageStacksOverFight,
  computeBloodletterAnalysis,
  evaluateBloodletterChampionFit,
} from '@/engine/studies/bloodletter/analysis'
import { extractBloodletterChampionProfile } from '@/engine/studies/bloodletter/constants'
import {
  BLOODLETTER_TIERS,
  computeBloodletterTierList,
  computePenComparisonCurves,
  computePenDecisionMatrix,
  mapBloodletterMrToChartX,
} from '@/engine/studies/bloodletter/sweeps'
import { loadChampionsData } from '../helpers/ddragonFixture'

describe("Bloodletter's Curse — Vile Decay Mathematical Engine", () => {
  it('computes exact 4-stack MR shred (30%) and Riot 4-step mitigation order before flat pen', () => {
    // 200 MR -> 30% shred = 140 MR -> -12 Sorc Shoes = 128 effective MR
    const res = computeBloodletterAnalysis(
      {
        targetMr: 200,
        baseMagicDamage: 1000,
        vileDecayStacks: 4,
        alliedApSources: 1,
        fightDurationSec: 6,
        spellHitRatePct: 100,
        championStackRatePerSec: 3.5,
      },
      {
        liandrysTorment: false,
        blackfireTorch: false,
        abyssalMask: false,
        shadowflame: false,
        sorcerersShoes: true,
      },
    )

    expect(res.shredPct).toBe(30)
    expect(res.mrRemoved).toBe(60)
    expect(res.effectiveMrAfterShred).toBe(128)
    expect(res.personalDamageAmpPct).toBeGreaterThan(20)
    expect(res.teamDamageAmpPct).toBeGreaterThan(15)
  })

  it('shows Void Staff winning solo burst while Bloodletter overtakes with allied AP teammates', () => {
    const solo = computeBloodletterAnalysis({
      targetMr: 140,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 6,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.5,
    })
    const multiAp = computeBloodletterAnalysis({
      targetMr: 140,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 2,
      fightDurationSec: 6,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.5,
    })

    expect(solo.voidStaffPersonalDmg).toBeGreaterThan(solo.bloodletterPersonalDmg)
    expect(solo.bloodletterVsVoidTeamPct).toBeLessThan(0)
    expect(multiAp.bloodletterTeamDmg).toBeGreaterThan(multiAp.voidStaffTeamDmg)
    expect(multiAp.bloodletterVsVoidTeamPct).toBeGreaterThan(0)
    expect(multiAp.recommendedItem).toBe('BLOODLETTER')
  })

  it('integrates post-damage Vile Decay stack ramp (1st hit = 0 stacks) and aligns X-axis chart coordinates', () => {
    // 1 hit at 1/s over 1s => 1st hit benefits from 0 stacks
    const firstHitOnly = computeAverageStacksOverFight(1.0, 1, 4)
    expect(firstHitOnly.avgStacks).toBe(0)

    // 4 hits at 1/s over 4s => hits benefit from 0, 1, 2, 3 stacks => exact mean = 1.5
    const fourHits = computeAverageStacksOverFight(1.0, 4, 4)
    expect(fourHits.timeToFullSec).toBe(4)
    expect(fourHits.avgStacks).toBeCloseTo(1.5, 2)

    // 8 hits at 2/s over 4s => hits benefit from 0,1,2,3,4,4,4,4 => exact mean = 22/8 = 2.75
    const eightHits = computeAverageStacksOverFight(2.0, 4, 4)
    expect(eightHits.timeToFullSec).toBe(2)
    expect(eightHits.avgStacks).toBeCloseTo(2.75, 2)

    expect(mapBloodletterMrToChartX(30)).toBe(42)
    expect(mapBloodletterMrToChartX(260)).toBe(446)
  })

  it('classifies all 24 curated AP bruisers & DoT mages into Z–G tiers and rates Brand/Rumble BUILD', () => {
    const champsData = loadChampionsData()
    const allChamps = Object.values(champsData)

    const groups = computeBloodletterTierList(allChamps, {
      targetMr: 120,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
    })

    expect(groups.map((g) => g.tier)).toEqual([...BLOODLETTER_TIERS])
    const total = groups.reduce((acc, g) => acc + g.entries.length, 0)
    expect(total).toBe(27)

    // Frontline aura (Amumu) must outrank backline burst (Lux) as a Bloodletter carrier
    const amumuProf = extractBloodletterChampionProfile(champsData['Amumu']!)
    const luxProf = extractBloodletterChampionProfile(champsData['Lux']!)
    expect(amumuProf.role).toBe('frontline_aura')
    expect(luxProf.role).toBe('backline_burst')
    const amumuRes = computeBloodletterAnalysis({
      targetMr: 120,
      baseMagicDamage: amumuProf.baseRotationMagicDmg,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
      championStackRatePerSec: amumuProf.stackRatePerSec,
      championRole: amumuProf.role,
    })
    const luxRes = computeBloodletterAnalysis({
      targetMr: 120,
      baseMagicDamage: luxProf.baseRotationMagicDmg,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
      championStackRatePerSec: luxProf.stackRatePerSec,
      championRole: luxProf.role,
    })
    expect(evaluateBloodletterChampionFit(amumuProf, amumuRes, 1).score).toBeGreaterThan(
      evaluateBloodletterChampionFit(luxProf, luxRes, 1).score,
    )

    const brandProf = extractBloodletterChampionProfile(champsData['Brand']!)
    const brandRes = computeBloodletterAnalysis({
      targetMr: 120,
      baseMagicDamage: brandProf.baseRotationMagicDmg,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
      championStackRatePerSec: brandProf.stackRatePerSec,
    })
    const brandFit = evaluateBloodletterChampionFit(brandProf, brandRes, 1)
    expect(brandFit.verdict).toBe('BUILD')
    expect(brandFit.score).toBeGreaterThanOrEqual(70)
  })

  it('distinguishes Burst (Void Staff) vs Extended Solo (Cryptbloom +20 AH) vs Multi-AP (Bloodletter) in the 4x4 matrix', () => {
    // 1) Short 3s solo burst vs 160 MR: Void Staff beats Cryptbloom and Bloodletter
    const soloBurst = computeBloodletterAnalysis({
      targetMr: 160,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 3,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.0,
    })
    expect(soloBurst.recommendedItem).toBe('VOID_STAFF')
    expect(soloBurst.hasteWeightUsed).toBe(0)

    // 2) Extended 10s solo fight vs 80 MR: Cryptbloom's +20 AH beats Void Staff in sustained DPS
    const soloExtended = computeBloodletterAnalysis({
      targetMr: 80,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 10,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.0,
    })
    expect(soloExtended.cryptbloomPersonalDmg).toBeGreaterThan(soloExtended.voidStaffPersonalDmg)
    expect(soloExtended.recommendedItem).toBe('CRYPTBLOOM')

    // 2b) With Utility Value enabled on a backline mage in Solo AP Skirmish (6s), Cryptbloom's Heal Nova + 20 AH wins
    const soloWithUtility = computeBloodletterAnalysis({
      targetMr: 100,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 6,
      spellHitRatePct: 85,
      championStackRatePerSec: 1.6,
      championRole: 'backline_burst',
      includeUtilityValue: true,
    })
    expect(soloWithUtility.cryptbloomUtilityValue).toBeGreaterThan(150)
    expect(soloWithUtility.recommendedItem).toBe('CRYPTBLOOM')

    // 2c) If an ally ALREADY has Bloodletter, a 2nd Bloodletter adds 0 shred -> never recommended even in Quad AP!
    const duplicateBloodletter = computeBloodletterAnalysis({
      targetMr: 200,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 3,
      fightDurationSec: 6,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.5,
      championRole: 'backline_dot',
      allyHasBloodletter: true,
      includeUtilityValue: false,
    })
    expect(duplicateBloodletter.recommendedItem).toBe('VOID_STAFF')
    expect(duplicateBloodletter.bloodletterVsVoidTeamPct).toBeLessThan(0)

    // 2d) Higher existing currentAp shrinks Void Staff's +30 AP relative edge over Bloodletter
    const lowAp = computeBloodletterAnalysis({
      targetMr: 100,
      currentAp: 125,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 3,
      spellHitRatePct: 100,
      championRole: 'frontline_aura',
    })
    const highAp = computeBloodletterAnalysis({
      targetMr: 100,
      currentAp: 600,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 0,
      fightDurationSec: 3,
      spellHitRatePct: 100,
      championRole: 'frontline_aura',
    })
    expect(highAp.bloodletterVsVoidTeamPct).toBeGreaterThan(lowAp.bloodletterVsVoidTeamPct)

    // 3) 4x4 Decision Matrix & 3-Item Comparison Curves
    const matrix = computePenDecisionMatrix({
      targetMr: 100,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
      championStackRatePerSec: 3.2,
    })
    expect(matrix).toHaveLength(4)
    expect(matrix[0]?.cells).toHaveLength(4)
    // Quad AP vs Tank (220 MR) must always favor Bloodletter's Curse
    expect(matrix[3]?.cells[3]?.winner).toBe('BLOODLETTER')

    const curves = computePenComparisonCurves({
      targetMr: 100,
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 80,
      championStackRatePerSec: 3.2,
    })
    expect(curves.bloodletterPolyline.split(' ')).toHaveLength(9)
    expect(curves.voidStaffPolyline.split(' ')).toHaveLength(9)
    expect(curves.cryptbloomPolyline.split(' ')).toHaveLength(9)
  })

  it('maintains monotonicity, crossover, and consistency with computeEffectiveResistance', () => {
    const base = {
      baseMagicDamage: 1000,
      vileDecayStacks: 4,
      alliedApSources: 1,
      fightDurationSec: 6,
      spellHitRatePct: 90,
      championStackRatePerSec: 3.5,
    }

    const mrSweep = [40, 80, 140, 220]
    const mrResults = mrSweep.map((targetMr) =>
      computeBloodletterAnalysis(
        { ...base, targetMr },
        {
          liandrysTorment: false,
          blackfireTorch: false,
          abyssalMask: false,
          shadowflame: false,
          sorcerersShoes: true,
        },
      ),
    )
    for (let i = 1; i < mrResults.length; i++) {
      expect(mrResults[i]!.bloodletterPersonalDmg).toBeLessThan(
        mrResults[i - 1]!.bloodletterPersonalDmg,
      )
      expect(mrResults[i]!.voidStaffPersonalDmg).toBeLessThan(
        mrResults[i - 1]!.voidStaffPersonalDmg,
      )
    }

    for (let i = 0; i < mrSweep.length; i++) {
      const expected = computeEffectiveResistance(mrSweep[i]!, {
        percentShreds: [mrResults[i]!.shredPct / 100],
        flatPen: 12,
      })
      expect(mrResults[i]!.effectiveMrAfterShred).toBeCloseTo(expected.effectiveResistance, 4)
    }

    // Crossover: Void Staff wins solo (0 allies), Bloodletter overtakes with allied AP sources
    const allySweep = [0, 1, 2, 3]
    const allyResults = allySweep.map((alliedApSources) =>
      computeBloodletterAnalysis({ ...base, targetMr: 140, alliedApSources }),
    )
    for (let i = 1; i < allyResults.length; i++) {
      expect(allyResults[i]!.bloodletterTeamDmg).toBeGreaterThan(
        allyResults[i - 1]!.bloodletterTeamDmg,
      )
      expect(allyResults[i]!.bloodletterVsVoidTeamPct).toBeGreaterThan(
        allyResults[i - 1]!.bloodletterVsVoidTeamPct,
      )
    }
    expect(allyResults[0]!.bloodletterVsVoidTeamPct).toBeLessThan(0)
    expect(allyResults.at(-1)!.bloodletterVsVoidTeamPct).toBeGreaterThan(0)
  })
})
