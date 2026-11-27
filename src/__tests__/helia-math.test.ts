import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Champion } from '@/types'
import {
  applyHeliaSynergies,
  computeHeliaAnalysis,
  computeHeliaMaxCharges,
  computeHeliaTierList,
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
  HELIA_CONVERSION_RATE,
  HELIA_TIERS,
} from '@/engine/heliaMath'

const latestPatch = (
  JSON.parse(fs.readFileSync(path.resolve('public/ddragon/latest.json'), 'utf8')) as {
    patch: string
  }
).patch
const champsJsonPath = path.resolve(`public/ddragon/${latestPatch}/championFull.json`)

describe('Echoes of Helia — Soul Siphon Mathematical & Logarithmic Engine', () => {
  it('scales max Soul Charges with (70 + 10 * level) up to Lv 20 (266.67 – 900 D_pre)', () => {
    expect(computeHeliaMaxCharges(1)).toBe(80)
    expect(computeHeliaMaxCharges(18)).toBe(250)
    expect(computeHeliaMaxCharges(20)).toBe(270)

    const lv1 = computeHeliaAnalysis({
      level: 1,
      preMitigationDamage: 100,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 100,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
    })
    expect(lv1.damageCapThreshold).toBeCloseTo(266.67, 2)
    expect(lv1.damageRemainingToCap).toBeCloseTo(166.67, 2)
    expect(lv1.postMitDamageAtCap).toBeCloseTo(133.33, 2)

    const lv20 = computeHeliaAnalysis({
      level: 20,
      preMitigationDamage: 900,
      targetResistance: 200,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
    })
    expect(lv20.damageCapThreshold).toBe(900)
    expect(lv20.damageRemainingToCap).toBe(0)
    expect(lv20.postMitDamageAtCap).toBe(300)
  })

  it('exhibits elasticity 1.0 below saturation cap and 0.0 with overcap waste above cap', () => {
    // Lv 20 => cap = 270 charges => D_cap = (70 + 10 * 20) / 0.30 = 900 pre-mitigation damage
    const unsaturated = computeHeliaAnalysis({
      level: 20,
      preMitigationDamage: 400,
      targetResistance: 100,
      healShieldPowerPct: 20,
      grievousWoundsPct: 0,
      preMitigationDps: 150,
      baseProcCooldownSec: 6,
      abilityHaste: 50,
    })

    expect(unsaturated.maxSoulCharges).toBe(270)
    expect(unsaturated.damageCapThreshold).toBe(900)
    expect(unsaturated.storedSoulCharges).toBeCloseTo(400 * HELIA_CONVERSION_RATE, 2)
    expect(unsaturated.overcapWasteCharges).toBe(0)
    expect(unsaturated.effectiveHeal).toBeCloseTo(120 * 1.2, 2)
    expect(unsaturated.damageElasticity).toBe(1)
    expect(unsaturated.logEfficiencyPct).toBe(100)

    const saturated = computeHeliaAnalysis({
      level: 20,
      preMitigationDamage: 1200,
      targetResistance: 100,
      healShieldPowerPct: 20,
      grievousWoundsPct: 0,
      preMitigationDps: 150,
      baseProcCooldownSec: 6,
      abilityHaste: 50,
    })

    expect(saturated.isSaturated).toBe(true)
    expect(saturated.storedSoulCharges).toBe(270)
    expect(saturated.overcapWasteCharges).toBe(90)
    expect(saturated.effectiveHeal).toBeCloseTo(270 * 1.2, 2)
    expect(saturated.damageElasticity).toBe(0)
    expect(saturated.logEfficiencyPct).toBeLessThan(100)
  })

  it('computes exact logarithmic resistance advantage ln(1 + R/100) and diminishing HSP returns', () => {
    const res = computeHeliaAnalysis({
      level: 15,
      preMitigationDamage: 500,
      targetResistance: 200, // 1 + R/100 = 3.0 => ln(3) ≈ 1.0986 nats
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 6,
      abilityHaste: 20,
    })

    expect(res.resistAdvantageNats).toBeCloseTo(Math.log(3), 2)
    expect(res.resistAdvantageDb).toBeCloseTo(10 * Math.log10(3), 1)
    expect(res.healToPostMitDamagePct).toBeCloseTo(90, 1) // 0.30 * 3 = 90%

    const highHsp = computeHeliaAnalysis({
      level: 15,
      preMitigationDamage: 500,
      targetResistance: 200,
      healShieldPowerPct: 50,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 6,
      abilityHaste: 20,
    })

    // Marginal log gain of +10% HSP shrinks as existing HSP increases
    expect(highHsp.hspMarginalLogGainNext10Pct).toBeLessThan(res.hspMarginalLogGainNext10Pct)
  })

  it('evaluates real DDragon champions into BUILD (Nami/Sona) vs SKIP (Jinx)', () => {
    const champsPath = champsJsonPath
    const champsData = JSON.parse(fs.readFileSync(champsPath, 'utf8')).data as Record<
      string,
      Champion
    >

    const nami = champsData['Nami']!
    const jinx = champsData['Jinx']!

    const namiProfile = extractHeliaChampionProfile(nami, 11)
    expect(namiProfile.canTriggerNatively).toBe(true)
    expect(namiProfile.procSpellKey).toBe('W')

    const namiAnalysis = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: namiProfile.estimatedCyclePreDamage,
      targetResistance: 100,
      healShieldPowerPct: 16,
      grievousWoundsPct: 0,
      preMitigationDps: namiProfile.estimatedPreMitDps,
      baseProcCooldownSec: namiProfile.baseProcCooldownSec,
      abilityHaste: 45,
    })
    const namiFit = evaluateHeliaChampionFit(namiProfile, namiAnalysis)
    expect(namiFit.verdict).toBe('BUILD')
    expect(namiFit.score).toBeGreaterThanOrEqual(68)

    const jinxProfile = extractHeliaChampionProfile(jinx, 11)
    expect(jinxProfile.canTriggerNatively).toBe(false)
    const jinxFit = evaluateHeliaChampionFit(jinxProfile, namiAnalysis)
    expect(jinxFit.verdict).toBe('SKIP')
  })

  it('applies Staff of Flowing Water, Ardent Censer, and Dawncore First Light BMR scaling', () => {
    const base = {
      level: 13,
      preMitigationDamage: 600,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 8,
      abilityHaste: 20,
    }
    // Helia (125%) + Zaz'Zak (75%) + Staff (125%) + Ardent (125%) + Dawncore (100%) = 550% BMR
    // First Light = 5.5 * 2% = +11% HSP => total HSP = 10 + 10 + 16 + 11 = 47%
    const boosted = applyHeliaSynergies(base, {
      supportQuestItem: 'zazzak',
      summonAery: false,
      moonstoneRenewer: false,
      diademOfSongs: false,
      staffOfFlowingWater: true,
      dawncore: true,
      ardentCenser: true,
    })

    expect(boosted.healShieldPowerPct).toBeCloseTo(47, 2)
    expect(boosted.abilityHaste).toBe(45) // +25 AH from Staff (10 base + 15 Rapids)
    expect(boosted.preMitigationDps).toBeGreaterThan(base.preMitigationDps)
  })

  it('classifies champions into all 9 Z-S-A-B-C-D-E-F-G tier groups', () => {
    const champsPath = champsJsonPath
    const champs = Object.values(
      JSON.parse(fs.readFileSync(champsPath, 'utf8')).data as Record<string, Champion>,
    )

    const groups = computeHeliaTierList(champs, {
      level: 11,
      preMitigationDamage: 480,
      targetResistance: 100,
      healShieldPowerPct: 16,
      grievousWoundsPct: 0,
      preMitigationDps: 185,
      baseProcCooldownSec: 10,
      abilityHaste: 45,
    })

    expect(groups.map((g) => g.tier)).toEqual([...HELIA_TIERS])
    const totalClassified = groups.reduce((acc, g) => acc + g.entries.length, 0)
    expect(totalClassified).toBe(20) // Strictly the 20 Enchanters & Supports
  })

  it('uses real level-scaled spell ranks and calculateSpellDamage for Pre-Mit DPS', () => {
    const champsPath = champsJsonPath
    const champs = JSON.parse(fs.readFileSync(champsPath, 'utf8')).data as Record<string, Champion>
    const soraka = champs['Soraka']!

    // Soraka W cooldown in DDragon is [6, 5, 4, 3, 2]: Lv 1 => 6s, Lv 11 => 2s
    const sorakaLv1 = extractHeliaChampionProfile(soraka, 1, 20)
    const sorakaLv11 = extractHeliaChampionProfile(soraka, 11, 45)
    expect(sorakaLv1.baseProcCooldownSec).toBe(6)
    expect(sorakaLv11.baseProcCooldownSec).toBe(2)
    expect(sorakaLv11.estimatedPreMitDps).toBeGreaterThan(sorakaLv1.estimatedPreMitDps)

    // Non-mana melee non-support (Lee Sin) must be penalized below enchanters like Seraphine
    const lee = champs['LeeSin']!
    const sera = champs['Seraphine']!
    const leeProf = extractHeliaChampionProfile(lee, 11, 45)
    const seraProf = extractHeliaChampionProfile(sera, 11, 45)
    const leeRes = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: leeProf.estimatedCyclePreDamage,
      targetResistance: 100,
      healShieldPowerPct: 16,
      grievousWoundsPct: 0,
      preMitigationDps: leeProf.estimatedPreMitDps,
      baseProcCooldownSec: leeProf.baseProcCooldownSec,
      abilityHaste: 45,
    })
    const seraRes = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: seraProf.estimatedCyclePreDamage,
      targetResistance: 100,
      healShieldPowerPct: 16,
      grievousWoundsPct: 0,
      preMitigationDps: seraProf.estimatedPreMitDps,
      baseProcCooldownSec: seraProf.baseProcCooldownSec,
      abilityHaste: 45,
    })
    const leeFit = evaluateHeliaChampionFit(leeProf, leeRes)
    const seraFit = evaluateHeliaChampionFit(seraProf, seraRes)
    expect(leeFit.verdict).toBe('SKIP')
    expect(seraFit.score).toBeGreaterThan(leeFit.score)

    // Summon Aery adds offensive pre-mitigation DPS; Diadem Consonance drops proc interval to 1.0s
    const seraAery = extractHeliaChampionProfile(sera, 11, 20, {
      summonAery: true,
      moonstoneRenewer: false,
      diademOfSongs: false,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    })
    const seraBase = extractHeliaChampionProfile(sera, 11, 20)
    expect(seraAery.estimatedPreMitDps).toBeGreaterThan(seraBase.estimatedPreMitDps)

    const seraComet = extractHeliaChampionProfile(sera, 11, 20, {
      summonAery: false,
      arcaneComet: true,
      moonstoneRenewer: false,
      diademOfSongs: false,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    })
    expect(seraComet.estimatedPreMitDps).toBeGreaterThan(seraBase.estimatedPreMitDps)

    const seraDiademInput = applyHeliaSynergies(
      {
        level: 11,
        preMitigationDamage: seraBase.estimatedCyclePreDamage,
        targetResistance: 100,
        healShieldPowerPct: 0,
        grievousWoundsPct: 0,
        preMitigationDps: seraBase.estimatedPreMitDps,
        baseProcCooldownSec: seraBase.baseProcCooldownSec,
        abilityHaste: 20,
      },
      {
        summonAery: false,
        moonstoneRenewer: false,
        diademOfSongs: true,
        staffOfFlowingWater: false,
        dawncore: false,
        ardentCenser: false,
      },
      false,
    )
    const seraDiademRes = computeHeliaAnalysis(seraDiademInput)
    expect(seraDiademRes.effectiveProcCooldownSec).toBeCloseTo(1.0, 2)
    expect(seraDiademRes.cycleOvercapWaste).toBe(0)

    // Diadem of Songs must NOT penalize 1s Consonance drain as "under-fill" in the tier list
    const tierWithDiadem = computeHeliaTierList(
      Object.values(champs),
      {
        level: 11,
        preMitigationDamage: 480,
        targetResistance: 100,
        healShieldPowerPct: 0,
        grievousWoundsPct: 0,
        preMitigationDps: 185,
        baseProcCooldownSec: 10,
        abilityHaste: 20,
      },
      {
        supportQuestItem: 'dream_maker',
        summonAery: false,
        arcaneComet: false,
        moonstoneRenewer: false,
        diademOfSongs: true,
        staffOfFlowingWater: false,
        dawncore: false,
        ardentCenser: false,
      },
    )
    const topTiersCount =
      (tierWithDiadem.find((g) => g.tier === 'Z')?.entries.length ?? 0) +
      (tierWithDiadem.find((g) => g.tier === 'S')?.entries.length ?? 0)
    expect(topTiersCount).toBeGreaterThan(0)

    // Full-build tier list must stay discriminative (not all 20 champions clumped into Z tier)
    const tierFullBuild = computeHeliaTierList(
      Object.values(champs),
      {
        level: 11,
        preMitigationDamage: 480,
        targetResistance: 100,
        healShieldPowerPct: 0,
        grievousWoundsPct: 0,
        preMitigationDps: 185,
        baseProcCooldownSec: 10,
        abilityHaste: 20,
      },
      {
        supportQuestItem: 'dream_maker',
        summonAery: true,
        arcaneComet: false,
        moonstoneRenewer: true,
        diademOfSongs: true,
        staffOfFlowingWater: true,
        dawncore: true,
        ardentCenser: true,
      },
    )
    const zCountFullBuild = tierFullBuild.find((g) => g.tier === 'Z')?.entries.length ?? 0
    expect(zCountFullBuild).toBeGreaterThan(0)
    expect(zCountFullBuild).toBeLessThan(12)
  })
})
