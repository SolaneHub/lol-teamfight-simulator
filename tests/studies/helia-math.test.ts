import { describe, expect, it } from 'vitest'
import { computeEffectiveResistance } from '@/engine/mitigation'
import {
  computeChampionAttackFrames,
  computeChampionPassivePreMitContribution,
  computeOptimalAaPerSec,
  computeSonaAccelerandoAh,
  getSpellCastTimeSec,
} from '@/engine/studies/helia/championDps'
import {
  applyHeliaSynergies,
  computeDiademConsonanceHps,
  computeSolsticeSleighHps,
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
} from '@/engine/studies/helia/championFit'
import {
  computeHeliaBuildStats,
  HELIA_CONVERSION_RATE,
  HELIA_TIERS,
  resolvePositioningUptimeMult,
} from '@/engine/studies/helia/constants'
import { computeHeliaAnalysis, computeHeliaMaxCharges } from '@/engine/studies/helia/coreMath'
import { computeHeliaTierList } from '@/engine/studies/helia/sweeps'
import { loadChampionsData } from '../helpers/ddragonFixture'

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
    const champsData = loadChampionsData()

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
    const champs = Object.values(loadChampionsData())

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
    expect(totalClassified).toBe(24) // Strictly the 24 curated Enchanters & Supports
  })

  it('uses real level-scaled spell ranks and calculateSpellDamage for Pre-Mit DPS', () => {
    const champs = loadChampionsData()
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

  it('applies spellHitRatePct and positioning BEFORE the Soul Charges cap (absorbing overcap waste first)', () => {
    // Lv 11 => maxSoulCharges = 180 => damageCapThreshold = 600 pre-mitigation damage
    // With 1000 raw pre-mit damage:
    // - At 100% hit rate / free_poke: 1000 eff dmg -> 300 raw charges -> capped at 180 (120 wasted)
    // - At 60% hit rate / free_poke: 600 eff dmg -> 180 raw charges -> STILL 180 stored, 0 wasted!
    const fullHit = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: 1000,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
      spellHitRatePct: 100,
      positioning: 'free_poke',
    })
    const sixtyPctHit = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: 1000,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 200,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
      spellHitRatePct: 60,
      positioning: 'free_poke',
    })

    expect(fullHit.storedSoulCharges).toBe(180)
    expect(fullHit.overcapWasteCharges).toBe(120)
    expect(sixtyPctHit.effectivePreMitigationDamage).toBe(600)
    expect(sixtyPctHit.storedSoulCharges).toBe(180)
    expect(sixtyPctHit.overcapWasteCharges).toBe(0)
    expect(sixtyPctHit.effectiveHeal).toBe(fullHit.effectiveHeal)
    expect(sixtyPctHit.logEfficiencyPct).toBe(100)

    // Below cap, lowering hit rate or switching to heavy_dive reduces stored charges and slows proc cadence
    const diveRanged = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: 500,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 150,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
      spellHitRatePct: 80,
      positioning: 'heavy_dive',
      attackRange: 550,
    })
    const diveMelee = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: 500,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: 150,
      baseProcCooldownSec: 6,
      abilityHaste: 0,
      spellHitRatePct: 80,
      positioning: 'heavy_dive',
      attackRange: 150,
    })

    expect(resolvePositioningUptimeMult('heavy_dive', 550)).toBe(0.6)
    expect(resolvePositioningUptimeMult('heavy_dive', 150)).toBe(0.48)
    expect(diveRanged.combatReliabilityPct).toBeCloseTo(48, 1) // 0.8 * 0.6 = 48%
    expect(diveMelee.combatReliabilityPct).toBeCloseTo(38.4, 1) // 0.8 * 0.48 = 38.4%
    expect(diveRanged.effectiveProcCooldownSec).toBeCloseTo(7.2, 2) // 6s * 1.2
    expect(diveMelee.effectiveHeal).toBeLessThan(diveRanged.effectiveHeal)
  })

  it('includes offensive support passives (Milio, Lulu, Sona, Lux, Renata, Orianna, Kayle Lv 11+)', () => {
    const ranks = { q: 5, w: 3, e: 1, r: 2 }

    const milio = computeChampionPassivePreMitContribution('Milio', 11, 35, 1.2, ranks, 0.55)
    expect(milio.passiveDps).toBeGreaterThan(20)
    expect(milio.passiveOnHitMagicDmg).toBe(0)

    const lulu = computeChampionPassivePreMitContribution('Lulu', 11, 35, 1.2, ranks, 0.55)
    expect(lulu.passiveOnHitMagicDmg).toBeGreaterThan(40)

    const sona = computeChampionPassivePreMitContribution('Sona', 11, 35, 1.2, ranks, 0.55)
    expect(sona.passiveDps).toBeGreaterThan(20)

    const lux = computeChampionPassivePreMitContribution('Lux', 11, 35, 1.2, ranks, 0.55)
    expect(lux.passiveDps).toBeGreaterThan(15)

    const renata = computeChampionPassivePreMitContribution('Renata', 11, 35, 1.2, ranks, 0.55)
    expect(renata.passiveDps).toBeGreaterThan(10)

    const orianna = computeChampionPassivePreMitContribution('Orianna', 11, 35, 1.2, ranks, 0.55)
    expect(orianna.passiveOnHitMagicDmg).toBeGreaterThan(30)

    const kayleLv6 = computeChampionPassivePreMitContribution('Kayle', 6, 35, 1.2, ranks, 0.7)
    const kayleLv11 = computeChampionPassivePreMitContribution('Kayle', 11, 35, 1.2, ranks, 0.7)
    expect(kayleLv6.passiveOnHitMagicDmg).toBe(0)
    expect(kayleLv11.passiveOnHitMagicDmg).toBeGreaterThan(15)

    // Utility-only passives contribute 0 offensive passive DPS
    const soraka = computeChampionPassivePreMitContribution('Soraka', 11, 35, 1.2, ranks, 0.55)
    expect(soraka.passiveDps).toBe(0)
    expect(soraka.passiveOnHitMagicDmg).toBe(0)
  })

  it('models AoE multi-target scaling, Sona Accelerando AH, and Senna Q AA cooldown refund', () => {
    const champs = loadChampionsData()

    // Sona Accelerando scales Basic AH from 0 (Lv 1) up to +60 (Lv 16+)
    expect(computeSonaAccelerandoAh(1)).toBe(0)
    expect(computeSonaAccelerandoAh(11)).toBe(40)
    expect(computeSonaAccelerandoAh(16)).toBe(60)
    expect(computeSonaAccelerandoAh(20)).toBe(60)

    // Sona W proc CD at Lv 11 should be noticeably faster than raw Rank 5 W (6.2s) due to Accelerando
    const sonaLv11 = extractHeliaChampionProfile(champs['Sona']!, 11, 20)
    expect(sonaLv11.baseProcCooldownSec).toBeLessThan(6.2)

    // Senna Q proc CD should be noticeably faster than raw Rank 5 Q (7.5s) due to AA CD refund
    const sennaLv11 = extractHeliaChampionProfile(champs['Senna']!, 11, 20)
    expect(sennaLv11.baseProcCooldownSec).toBeLessThan(5.5)

    // Teamfight AoE scaling increases DPS for AoE supports (Seraphine/Karma) but not single-target Yuumi
    const seraLane = extractHeliaChampionProfile(champs['Seraphine']!, 11, 20, undefined, 'lane')
    const seraTf = extractHeliaChampionProfile(champs['Seraphine']!, 11, 20, undefined, 'teamfight')
    expect(seraTf.estimatedPreMitDps).toBeGreaterThan(seraLane.estimatedPreMitDps)

    const yuumiLane = extractHeliaChampionProfile(champs['Yuumi']!, 11, 20, undefined, 'lane')
    const yuumiTf = extractHeliaChampionProfile(champs['Yuumi']!, 11, 20, undefined, 'teamfight')
    expect(yuumiTf.estimatedPreMitDps).toBe(yuumiLane.estimatedPreMitDps)

    // Spell cast times: instant-cast kits (Sona, Orianna) = 0s; standard casters = 0.25s; Senna Q = 0.35s
    expect(getSpellCastTimeSec('Sona', 0)).toBe(0)
    expect(getSpellCastTimeSec('Sona', 1)).toBe(0)
    expect(getSpellCastTimeSec('Orianna', 0)).toBe(0)
    expect(getSpellCastTimeSec('Karma', 2)).toBe(0)
    expect(getSpellCastTimeSec('Soraka', 1)).toBe(0.25)
    expect(getSpellCastTimeSec('Senna', 0)).toBe(0.35)
    expect(getSpellCastTimeSec('UnknownChamp', 0)).toBe(0.25)
  })

  it('accurately models Annie, Fiddlesticks, Mel, and Zilean kits and Helia trigger rules', () => {
    const champs = loadChampionsData()

    // Annie: native E ally shield (10s CD), Q/W/E reflect poke DPS, instant E cast, AoE W scaling
    const annie = extractHeliaChampionProfile(champs['Annie']!, 11, 20, undefined, 'lane')
    const annieTf = extractHeliaChampionProfile(champs['Annie']!, 11, 20, undefined, 'teamfight')
    expect(annie.canTriggerNatively).toBe(true)
    expect(annie.procSpellKey).toBe('E')
    expect(annie.baseProcCooldownSec).toBe(10)
    expect(annie.estimatedPreMitDps).toBeGreaterThan(75)
    expect(annieTf.estimatedPreMitDps).toBeGreaterThan(annie.estimatedPreMitDps)
    expect(getSpellCastTimeSec('Annie', 2)).toBe(0)

    // Mel: native W ally shield (Rebuttal), Searing Brilliance passive, AoE Q/E scaling
    const melLane = extractHeliaChampionProfile(champs['Mel']!, 11, 20, undefined, 'lane')
    const melTf = extractHeliaChampionProfile(champs['Mel']!, 11, 20, undefined, 'teamfight')
    expect(melLane.canTriggerNatively).toBe(true)
    expect(melLane.procSpellKey).toBe('W')
    expect(melTf.estimatedPreMitDps).toBeGreaterThan(melLane.estimatedPreMitDps)
    expect(
      computeChampionPassivePreMitContribution('Mel', 11, 35, 1.2, { q: 5, w: 3, e: 1, r: 2 }, 0.55)
        .passiveDps,
    ).toBeGreaterThan(15)

    // Fiddlesticks: no native heal/shield and no ally buff for Aery -> SKIP even with Aery, active with Diadem
    const fiddle = extractHeliaChampionProfile(champs['Fiddlesticks']!, 11, 20)
    expect(fiddle.canTriggerNatively).toBe(false)
    expect(fiddle.canTriggerWithAery).toBe(false)
    const fiddleAnalysis = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: fiddle.estimatedCyclePreDamage,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: fiddle.estimatedPreMitDps,
      baseProcCooldownSec: fiddle.baseProcCooldownSec,
      abilityHaste: 20,
    })
    const fiddleWithAery = evaluateHeliaChampionFit(fiddle, fiddleAnalysis, {
      summonAery: true,
      moonstoneRenewer: false,
      diademOfSongs: false,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    })
    const fiddleWithDiadem = evaluateHeliaChampionFit(fiddle, fiddleAnalysis, {
      summonAery: false,
      moonstoneRenewer: false,
      diademOfSongs: true,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    })
    expect(fiddleWithAery.verdict).toBe('SKIP')
    expect(fiddleWithDiadem.score).toBeGreaterThan(fiddleWithAery.score)

    // Zilean: no native heal/shield, but E triggers Summon Aery and W Rewind lowers E proc CD below 15s
    const zilean = extractHeliaChampionProfile(champs['Zilean']!, 11, 20)
    expect(zilean.canTriggerNatively).toBe(false)
    expect(zilean.canTriggerWithAery).toBe(true)
    expect(zilean.baseProcCooldownSec).toBeLessThan(12)
    const zileanAnalysis = computeHeliaAnalysis({
      level: 11,
      preMitigationDamage: zilean.estimatedCyclePreDamage,
      targetResistance: 100,
      healShieldPowerPct: 0,
      grievousWoundsPct: 0,
      preMitigationDps: zilean.estimatedPreMitDps,
      baseProcCooldownSec: zilean.baseProcCooldownSec,
      abilityHaste: 20,
    })
    const zileanNoAery = evaluateHeliaChampionFit(zilean, zileanAnalysis)
    const zileanWithAery = evaluateHeliaChampionFit(zilean, zileanAnalysis, {
      summonAery: true,
      moonstoneRenewer: false,
      diademOfSongs: false,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    })
    expect(zileanNoAery.verdict).toBe('SKIP')
    expect(zileanWithAery.score).toBeGreaterThan(45)
  })

  it('computes Diadem of Songs Harmony (0.5% bonus mana) and Consonance (0.8% max mana) dynamically', () => {
    const diademSyn = {
      supportQuestItem: 'none' as const,
      summonAery: false,
      moonstoneRenewer: false,
      diademOfSongs: true,
      staffOfFlowingWater: false,
      dawncore: false,
      ardentCenser: false,
    }
    // Diadem alone: +1000 bonus mana => Harmony = 0.5% * 1000 = +5% HSP => 8% + 5% = 13% HSP
    const statsBase = computeHeliaBuildStats(diademSyn)
    expect(statsBase.bonusMana).toBe(1000)
    expect(statsBase.diademHarmonyHsp).toBe(5)
    expect(statsBase.bonusHsp).toBe(13)

    // With +250 extra bonus mana (e.g. Manaflow Band): 1250 bonus mana => Harmony = +6.25% => 14.25% HSP
    const statsExtra = computeHeliaBuildStats(diademSyn, 250)
    expect(statsExtra.bonusMana).toBe(1250)
    expect(statsExtra.diademHarmonyHsp).toBeCloseTo(6.25, 2)
    expect(statsExtra.bonusHsp).toBeCloseTo(14.25, 2)

    // Consonance: 0.8% of max mana (e.g. 1000 base + 1000 Diadem = 2000 max mana => 16 HP/s base * 1.13 HSP = 18.08 HP/s)
    const consHps = computeDiademConsonanceHps(11, 13, 0, diademSyn, 1000)
    expect(consHps).toBeCloseTo(2000 * 0.008 * 1.13, 2)

    // Solstice Sleigh: 2x 7% of support Max HP / 30s CD (heals both support + 1 nearby ally), scaled by HSP
    const sleighSyn = {
      ...diademSyn,
      supportQuestItem: 'solstice_sleigh' as const,
      diademOfSongs: false,
    }
    expect(computeSolsticeSleighHps(0, 0, sleighSyn, 2000)).toBeCloseTo((2000 * 0.07 * 2) / 30, 2)
    expect(computeSolsticeSleighHps(20, 0, sleighSyn, 2500)).toBeCloseTo(
      ((2500 * 0.07 * 2) / 30) * 1.2,
      2,
    )
  })

  it('maintains monotonicity below cap, plateau above cap, and consistency with computeEffectiveResistance', () => {
    const base = {
      level: 18,
      targetResistance: 120,
      healShieldPowerPct: 10,
      grievousWoundsPct: 0,
      preMitigationDps: 150,
      baseProcCooldownSec: 6,
      abilityHaste: 30,
    }

    const dmgSweep = [100, 300, 600, 833.33, 1000, 1400]
    const results = dmgSweep.map((preMitigationDamage) =>
      computeHeliaAnalysis({ ...base, preMitigationDamage }),
    )

    // Strictly increasing below cap (indices 0..3)
    for (let i = 1; i <= 3; i++) {
      expect(results[i]!.effectiveHeal).toBeGreaterThan(results[i - 1]!.effectiveHeal)
      expect(results[i]!.overcapWasteCharges).toBe(0)
    }

    // Plateau above cap (indices 4..5)
    expect(results[4]!.isSaturated).toBe(true)
    expect(results[5]!.isSaturated).toBe(true)
    expect(results[5]!.effectiveHeal).toBeCloseTo(results[4]!.effectiveHeal, 4)
    expect(results[5]!.overcapWasteCharges).toBeGreaterThan(results[4]!.overcapWasteCharges)

    // Consistency with computeEffectiveResistance
    const expectedMit = computeEffectiveResistance(base.targetResistance)
    expect(results[0]!.postMitDamageAtCap).toBeCloseTo(
      results[0]!.damageCapThreshold * expectedMit.damageMultiplier,
      2,
    )
  })

  it('computes official Attack Speed ratio, Attack Windup, and optimal AA weaving baseline', () => {
    const champs = loadChampionsData()
    const senna = champs['Senna']!
    const nami = champs['Nami']!
    const sona = champs['Sona']!

    // Senna uses 0.400 AS ratio and 31.25% windup with 0.6 windup modifier
    const sennaLv1 = computeChampionAttackFrames(senna, 1, 0)
    const sennaLv18 = computeChampionAttackFrames(senna, 18, 25)
    expect(sennaLv1.attackSpeed).toBeCloseTo(0.625, 3)
    expect(sennaLv1.windupSec).toBeCloseTo(0.3125 / 0.625, 3) // 0.50s
    // At Lv 18 + 25% bonus AS, Senna's 0.4 AS ratio keeps her AS lower than standard 0.625 ratio
    expect(sennaLv18.attackSpeed).toBeLessThan(0.625 * (1 + (2.6 * 17 + 25) / 100))
    // Windup shrinks with AS (scaled by 0.6 mod) and stays strictly below attack interval
    expect(sennaLv18.windupSec).toBeLessThan(sennaLv1.windupSec)
    expect(sennaLv18.windupSec + sennaLv18.backswingSec).toBeCloseTo(sennaLv18.attackIntervalSec, 4)

    // Optimal weaving: when spell cast times fit inside AA backswing, 100% of AS is achieved (no arbitrary 0.55 penalty)
    const ranks = { q: 5, w: 3, e: 1, r: 2 }
    const namiOpt = computeOptimalAaPerSec(
      nami,
      computeChampionAttackFrames(nami, 11, 0),
      1.45,
      ranks,
    )
    expect(namiOpt.aaPerSec).toBeCloseTo(namiOpt.frames.attackSpeed, 4)
    expect(namiOpt.effectiveAaUptime).toBeCloseTo(1.0, 4)

    // Instant-cast Sona also achieves 100% of her Attack Speed
    const sonaOpt = computeOptimalAaPerSec(
      sona,
      computeChampionAttackFrames(sona, 11, 0),
      1.85,
      ranks,
    )
    expect(sonaOpt.aaPerSec).toBeCloseTo(sonaOpt.frames.attackSpeed, 4)

    // At high AS, Senna's slow windup (31.25%, 0.6 mod) leaves a short backswing (< 0.35s Q cast),
    // so spell casts overflow the backswing and reduce effective AA uptime below 1.0
    const sennaHyperAs = computeOptimalAaPerSec(
      senna,
      computeChampionAttackFrames(senna, 18, 400),
      2.0,
      ranks,
    )
    expect(sennaHyperAs.frames.attackSpeed).toBeGreaterThan(2.0)
    expect(sennaHyperAs.frames.backswingSec).toBeLessThan(getSpellCastTimeSec('Senna', 0))
    expect(sennaHyperAs.effectiveAaUptime).toBeLessThan(1.0)
    expect(sennaHyperAs.aaPerSec).toBeGreaterThan(0)
  })
})
