import { computeEffectiveResistance } from '@/engine/mitigation'
import {
  BLOODLETTER_AH,
  BLOODLETTER_AP,
  BLOODLETTER_MAX_SHRED,
  BLOODLETTER_MAX_STACKS,
  BLOODLETTER_ROLE_CONFIGS,
  BLOODLETTER_SHRED_PER_STACK,
  type BloodletterChampionProfile,
  type BloodletterRole,
  type BloodletterSynergies,
  CRYPTBLOOM_AH,
  CRYPTBLOOM_AP,
  CRYPTBLOOM_PEN,
  computeBloodletterBuildStats,
  DEFAULT_BLOODLETTER_SYNERGIES,
  VOID_STAFF_AP,
  VOID_STAFF_PEN,
} from './constants'

export interface BloodletterInput {
  targetMr: number
  /** Current AP BEFORE buying the Magic Pen item (100..700). When set, scales rotation damage & Cryptbloom Heal Nova. */
  currentAp?: number
  /** Optional explicit pre-mitigation base rotation magic damage (used when currentAp is omitted). */
  baseMagicDamage: number
  vileDecayStacks: number
  alliedApSources: number // 0..3 allied magic damage dealers benefitting from shred
  fightDurationSec: number
  spellHitRatePct: number // 20..100
  /** Existing Ability Haste before choosing Bloodletter (+15), Cryptbloom (+20), or Void Staff (0). Default 30. */
  baseAbilityHaste?: number
  /** Explicit flat magic penetration (e.g. 0, 12 Sorc Shoes, 27 Sorc + Shadowflame). Overrides synergies flat pen if set. */
  flatMagicPen?: number
  /** Whether allied AP teammates already have % Magic Pen (e.g. Void Staff 40%). Default false (0%). */
  alliesHavePctPen?: boolean
  /** Whether an ally ALREADY built Bloodletter's Curse (Vile Decay is capped at 30% team-wide and does NOT stack!). */
  allyHasBloodletter?: boolean
  /** Champion archetype controlling stack rate, ally pre-shred coverage, and +400 HP value. Default 'frontline_aura'. */
  championRole?: BloodletterRole
  /** When true, includes Cryptbloom's Life from Death Heal Nova & Bloodletter's +400 HP combat value. */
  includeUtilityValue?: boolean
  championStackRatePerSec?: number
}

export type BloodletterRecommendedItem = 'BLOODLETTER' | 'VOID_STAFF' | 'CRYPTBLOOM'
export type BloodletterVerdict = 'BUILD' | 'SITUATIONAL' | 'SKIP'

export interface BloodletterAnalysisResult {
  targetMr: number
  vileDecayStacks: number
  shredPct: number
  mrRemoved: number
  effectiveMrAfterShred: number
  baselineDamageMult: number
  bloodletterDamageMult: number
  personalDamageAmpPct: number
  teamDamageAmpPct: number
  timeToFullStacksSec: number
  avgStacksOverFight: number
  effectiveAvgShredPct: number

  // Direct comparison vs Void Staff & Cryptbloom (single rotation + allied team contribution)
  bloodletterPersonalDmg: number
  voidStaffPersonalDmg: number
  cryptbloomPersonalDmg: number
  allyBaselineDmg: number
  allyBloodletterBonusDmg: number
  bloodletterTeamDmg: number
  voidStaffTeamDmg: number
  cryptbloomTeamDmg: number
  bloodletterUtilityValue: number
  cryptbloomUtilityValue: number
  bloodletterTotalValue: number
  voidStaffTotalValue: number
  cryptbloomTotalValue: number
  bloodletterVsVoidTeamPct: number
  bloodletterVsCryptbloomTeamPct: number
  cryptbloomVsVoidTeamPct: number
  hasteWeightUsed: number
  recommendedItem: BloodletterRecommendedItem
}

export const round2 = (v: number) => Math.round(v * 100) / 100

/**
 * Integrates average Vile Decay stacks BENEFITING damage hits over a fight of duration T
 * given magic-damage tick rate r (ticks/sec).
 *
 * Exact LoL Wiki rule:
 * "The damage dealt is calculated first, and then the magic reduction debuff is applied afterwards.
 * This means that every instance of magic damage dealt benefits only from the previous stacks."
 * - Hit 1 benefits from 0 stacks -> applies stack 1
 * - Hit 2 benefits from 1 stack  -> applies stack 2
 * - Hit 3 benefits from 2 stacks -> applies stack 3
 * - Hit 4 benefits from 3 stacks -> applies stack 4
 * - Hit 5+ benefits from 4 stacks (30% MR shred)
 */
export function computeAverageStacksOverFight(
  stackRatePerSec: number,
  fightDurationSec: number,
  targetStacks: number = BLOODLETTER_MAX_STACKS,
): { timeToFullSec: number; avgStacks: number } {
  const maxS = Math.max(0, Math.min(BLOODLETTER_MAX_STACKS, targetStacks))
  const dur = Math.max(0.5, fightDurationSec)
  const rate = Math.max(0.15, stackRatePerSec)
  if (maxS <= 0) {
    return { timeToFullSec: 0, avgStacks: 0 }
  }

  // `maxS` hits are required before subsequent hits benefit from full `maxS` stacks
  const timeToFullSec = maxS / rate
  const totalHits = rate * dur

  if (dur <= timeToFullSec) {
    // Hits 1..k benefit from 0, 1, ..., k-1 stacks => exact mean = max(0, (k - 1) / 2)
    return {
      timeToFullSec: round2(timeToFullSec),
      avgStacks: round2(Math.max(0, (totalHits - 1) / 2)),
    }
  }

  // First `maxS` hits average (0 + 1 + ... + (maxS - 1)) / maxS = (maxS - 1) / 2 stacks;
  // remaining time (dur - timeToFullSec) benefits from full `maxS` stacks.
  const rampAvg = (maxS - 1) / 2
  const avgStacks = (rampAvg * timeToFullSec + maxS * (dur - timeToFullSec)) / dur
  return {
    timeToFullSec: round2(timeToFullSec),
    avgStacks: round2(avgStacks),
  }
}

/**
 * Computes full mathematical comparison of Bloodletter's Curse vs Void Staff & Cryptbloom
 * using exact Riot 4-step Magic Resist mitigation order (MR Shred -> % Pen -> Flat Pen).
 */
export function computeBloodletterAnalysis(
  input: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterAnalysisResult {
  const targetMr = Math.max(
    0,
    Math.min(400, Number.isFinite(input.targetMr) ? input.targetMr : 100),
  )
  const baseMagicDmg = Math.max(
    50,
    Number.isFinite(input.baseMagicDamage) ? input.baseMagicDamage : 900,
  )
  const stacks = Math.max(
    0,
    Math.min(
      BLOODLETTER_MAX_STACKS,
      Math.round(Number.isFinite(input.vileDecayStacks) ? input.vileDecayStacks : 4),
    ),
  )
  const alliedAp = Math.max(
    0,
    Math.min(4, Math.round(Number.isFinite(input.alliedApSources) ? input.alliedApSources : 1)),
  )
  const fightDur = Math.max(
    2,
    Math.min(20, Number.isFinite(input.fightDurationSec) ? input.fightDurationSec : 6),
  )
  const hitRate =
    Math.max(
      20,
      Math.min(100, Number.isFinite(input.spellHitRatePct) ? input.spellHitRatePct : 80),
    ) / 100

  const buildStats = computeBloodletterBuildStats(synergies)
  const roleCfg =
    BLOODLETTER_ROLE_CONFIGS[input.championRole ?? 'frontline_aura'] ??
    BLOODLETTER_ROLE_CONFIGS.frontline_aura
  const flatMagicPen =
    input.flatMagicPen !== undefined && Number.isFinite(input.flatMagicPen)
      ? Math.max(0, input.flatMagicPen)
      : buildStats.flatMagicPen
  const baseStackRate =
    (input.championStackRatePerSec ?? roleCfg.defaultStackRatePerSec) + buildStats.burnTickRateBonus
  const effectiveStackRate = baseStackRate * hitRate
  const { timeToFullSec, avgStacks } = computeAverageStacksOverFight(
    effectiveStackRate,
    fightDur,
    stacks,
  )

  const instantShred = stacks * BLOODLETTER_SHRED_PER_STACK
  const avgShred = avgStacks * BLOODLETTER_SHRED_PER_STACK
  // If an ally ALREADY has Bloodletter's Curse, the target is ALREADY shredded by ~27% avg MR
  // for everyone — buying a 2nd Bloodletter adds ZERO extra MR shred (Vile Decay caps at 4 stacks = 30%)!
  const existingAllyShred = input.allyHasBloodletter ? Math.min(BLOODLETTER_MAX_SHRED, 0.27) : 0
  const effectiveShredWithYourBl = Math.max(avgShred, existingAllyShred)

  // Baseline (no shred from you, only existing ally shred if any + flat pen)
  const baselineMit = computeEffectiveResistance(targetMr, {
    percentShreds: existingAllyShred > 0 ? [existingAllyShred] : [],
    flatPen: flatMagicPen,
  })

  // Bloodletter's Curse (at chosen stack count & at fight-averaged ramp stacks)
  const blInstantMit = computeEffectiveResistance(targetMr, {
    percentShreds:
      Math.max(instantShred, existingAllyShred) > 0
        ? [Math.max(instantShred, existingAllyShred)]
        : [],
    flatPen: flatMagicPen,
  })
  const blAvgMit = computeEffectiveResistance(targetMr, {
    percentShreds: effectiveShredWithYourBl > 0 ? [effectiveShredWithYourBl] : [],
    flatPen: flatMagicPen,
  })

  // Void Staff & Cryptbloom (personal % pen stacks MULTIPLICATIVELY on top of an ally's Bloodletter shred!)
  const voidMit = computeEffectiveResistance(targetMr, {
    percentShreds: existingAllyShred > 0 ? [existingAllyShred] : [],
    percentPens: [VOID_STAFF_PEN],
    flatPen: flatMagicPen,
  })
  const cryptMit = computeEffectiveResistance(targetMr, {
    percentShreds: existingAllyShred > 0 ? [existingAllyShred] : [],
    percentPens: [CRYPTBLOOM_PEN],
    flatPen: flatMagicPen,
  })

  // AP difference + Ability Haste sustained-fight scaling:
  // - In short burst (<= 3s), AH adds 0 extra spell casts (weight = 0).
  // - In sustained fights (6s..12s), Cryptbloom (+20 AH) and Bloodletter (+15 AH) increase spell cadence.
  const baseAh = Math.max(
    0,
    input.baseAbilityHaste !== undefined && Number.isFinite(input.baseAbilityHaste)
      ? input.baseAbilityHaste
      : 30,
  )
  const hasteWeight = Math.max(0, Math.min(0.85, (fightDur - 3) / 9))
  const baseCdrDiv = 1 + baseAh / 100
  const blHasteMult = 1 + ((1 + (baseAh + BLOODLETTER_AH) / 100) / baseCdrDiv - 1) * hasteWeight
  const cryptHasteMult = 1 + ((1 + (baseAh + CRYPTBLOOM_AH) / 100) / baseCdrDiv - 1) * hasteWeight

  // Rotation AP ratio scales with fight duration (1.5 in quick burst -> 2.4 in extended 10s fight).
  // When `currentAp` is provided, derive rotation pre-mit damage directly from base spell dmg (~480) + AP scaling
  // so higher existing AP naturally reduces the relative impact of Void Staff's +30 AP advantage.
  const rotationApRatio = 1.5 + Math.min(1.0, (fightDur - 2) / 10) * 0.9
  const resolvedCurrentAp =
    input.currentAp !== undefined && Number.isFinite(input.currentAp)
      ? Math.max(0, input.currentAp)
      : null
  const resolvedBaseDmg =
    resolvedCurrentAp === null
      ? baseMagicDmg
      : 480 + (resolvedCurrentAp + BLOODLETTER_AP) * rotationApRatio
  const effectivePreBase = resolvedBaseDmg * hitRate
  const blPersonalRaw = effectivePreBase * blHasteMult
  const voidPersonalRaw =
    effectivePreBase + (VOID_STAFF_AP - BLOODLETTER_AP) * rotationApRatio * hitRate
  const cryptPersonalRaw =
    (effectivePreBase + (CRYPTBLOOM_AP - BLOODLETTER_AP) * rotationApRatio * hitRate) *
    cryptHasteMult

  const amp = buildStats.abyssalAmpMult
  const bloodletterPersonalDmg = blPersonalRaw * blAvgMit.damageMultiplier * amp
  const voidStaffPersonalDmg = voidPersonalRaw * voidMit.damageMultiplier * amp
  const cryptbloomPersonalDmg = cryptPersonalRaw * cryptMit.damageMultiplier * amp

  // Allied magic damage dealers: each allied AP source contributes ~85% of your base rotation
  // and benefits from Bloodletter's MR shred scaled by champion role's pre-shred coverage
  // (frontline aura = 100%, backline DoT = 85%, backline burst = 60%).
  const allyRawTotal = alliedAp * effectivePreBase * 0.85
  const allyPctPen = input.alliesHavePctPen ? [VOID_STAFF_PEN] : []
  const allyBaselineMit = computeEffectiveResistance(targetMr, {
    percentShreds: existingAllyShred > 0 ? [existingAllyShred] : [],
    percentPens: allyPctPen,
    flatPen: 12,
  })
  const allyShredMit = computeEffectiveResistance(targetMr, {
    percentShreds: effectiveShredWithYourBl > 0 ? [effectiveShredWithYourBl] : [],
    percentPens: allyPctPen,
    flatPen: 12,
  })

  const allyBaselineDmg = allyRawTotal * allyBaselineMit.damageMultiplier * amp
  const allyFullShredDmg = allyRawTotal * allyShredMit.damageMultiplier * amp
  const allyBloodletterBonusDmg =
    Math.max(0, allyFullShredDmg - allyBaselineDmg) * roleCfg.allyShredCoverage
  const allyBloodletterDmg = allyBaselineDmg + allyBloodletterBonusDmg

  const bloodletterTeamDmg = bloodletterPersonalDmg + allyBloodletterDmg
  const voidStaffTeamDmg = voidStaffPersonalDmg + allyBaselineDmg
  const cryptbloomTeamDmg = cryptbloomPersonalDmg + allyBaselineDmg

  // Optional Teamfight Utility Value:
  // - Bloodletter +400 HP: weighted by role (Frontline 100%, Backline DoT 60%, Backline Burst 40%)
  // - Cryptbloom Life from Death Heal Nova: (100 + 20% AP) * ~2.1 allies in skirmish/teamfight
  const estimatedCryptTotalAp =
    resolvedCurrentAp === null ? buildStats.bonusAp + 140 : resolvedCurrentAp + CRYPTBLOOM_AP
  const bloodletterUtilityValue = input.includeUtilityValue
    ? 400 * roleCfg.hpUtilityWeight * 0.42
    : 0
  const cryptbloomUtilityValue = input.includeUtilityValue
    ? (100 + 0.2 * estimatedCryptTotalAp) * 2.1 * (fightDur <= 3 ? 0.5 : 0.72)
    : 0

  const bloodletterTotalValue = bloodletterTeamDmg + bloodletterUtilityValue
  const voidStaffTotalValue = voidStaffTeamDmg
  const cryptbloomTotalValue = cryptbloomTeamDmg + cryptbloomUtilityValue

  const personalDamageAmpPct =
    baselineMit.damageMultiplier > 0
      ? (blInstantMit.damageMultiplier / baselineMit.damageMultiplier - 1) * 100
      : 0
  const baselineTeamDmg = blPersonalRaw * baselineMit.damageMultiplier * amp + allyBaselineDmg
  const teamDamageAmpPct =
    baselineTeamDmg > 0 ? (bloodletterTeamDmg / baselineTeamDmg - 1) * 100 : 0

  const bloodletterVsVoidTeamPct =
    voidStaffTotalValue > 0 ? (bloodletterTotalValue / voidStaffTotalValue - 1) * 100 : 0
  const bloodletterVsCryptbloomTeamPct =
    cryptbloomTotalValue > 0 ? (bloodletterTotalValue / cryptbloomTotalValue - 1) * 100 : 0
  const cryptbloomVsVoidTeamPct =
    voidStaffTotalValue > 0 ? (cryptbloomTotalValue / voidStaffTotalValue - 1) * 100 : 0

  let recommendedItem: BloodletterRecommendedItem = 'VOID_STAFF'
  if (
    bloodletterTotalValue >= voidStaffTotalValue &&
    bloodletterTotalValue >= cryptbloomTotalValue
  ) {
    recommendedItem = 'BLOODLETTER'
  } else if (cryptbloomTotalValue >= voidStaffTotalValue) {
    recommendedItem = 'CRYPTBLOOM'
  }

  return {
    targetMr: round2(targetMr),
    vileDecayStacks: stacks,
    shredPct: round2(instantShred * 100),
    mrRemoved: round2(targetMr * instantShred),
    effectiveMrAfterShred: round2(blInstantMit.effectiveResistance),
    baselineDamageMult: round2(baselineMit.damageMultiplier),
    bloodletterDamageMult: round2(blInstantMit.damageMultiplier),
    personalDamageAmpPct: round2(personalDamageAmpPct),
    teamDamageAmpPct: round2(teamDamageAmpPct),
    timeToFullStacksSec: timeToFullSec,
    avgStacksOverFight: avgStacks,
    effectiveAvgShredPct: round2(avgShred * 100),

    bloodletterPersonalDmg: round2(bloodletterPersonalDmg),
    voidStaffPersonalDmg: round2(voidStaffPersonalDmg),
    cryptbloomPersonalDmg: round2(cryptbloomPersonalDmg),
    allyBaselineDmg: round2(allyBaselineDmg),
    allyBloodletterBonusDmg: round2(allyBloodletterBonusDmg),
    bloodletterTeamDmg: round2(bloodletterTeamDmg),
    voidStaffTeamDmg: round2(voidStaffTeamDmg),
    cryptbloomTeamDmg: round2(cryptbloomTeamDmg),
    bloodletterUtilityValue: round2(bloodletterUtilityValue),
    cryptbloomUtilityValue: round2(cryptbloomUtilityValue),
    bloodletterTotalValue: round2(bloodletterTotalValue),
    voidStaffTotalValue: round2(voidStaffTotalValue),
    cryptbloomTotalValue: round2(cryptbloomTotalValue),
    bloodletterVsVoidTeamPct: round2(bloodletterVsVoidTeamPct),
    bloodletterVsCryptbloomTeamPct: round2(bloodletterVsCryptbloomTeamPct),
    cryptbloomVsVoidTeamPct: round2(cryptbloomVsVoidTeamPct),
    hasteWeightUsed: round2(hasteWeight),
    recommendedItem,
  }
}

export interface BloodletterFitEvaluation {
  verdict: BloodletterVerdict
  score: number
  headline: string
  reasons: string[]
}

export function evaluateBloodletterChampionFit(
  profile: BloodletterChampionProfile,
  analysis: BloodletterAnalysisResult,
  alliedApSources: number,
): BloodletterFitEvaluation {
  // 1) Ramp speed & average stack uptime (0..30 pts)
  const rampScore = Math.min(30, (analysis.avgStacksOverFight / BLOODLETTER_MAX_STACKS) * 30)
  // 2) Team magic amp value vs Void Staff (0..35 pts)
  const vsVoidScore = Math.max(0, Math.min(35, 20 + analysis.bloodletterVsVoidTeamPct * 2.2))
  // 3) AP Bruiser stat synergy (+400 HP & +15 AH) (0..20 pts)
  const bruiserScore = profile.apBruiserFit * 20
  // 4) Multi-target AoE shred reliability & MR threshold (0..15 pts)
  const mrFactor = Math.min(1, analysis.targetMr / 140)
  const aoeMrScore = profile.aoeShredReliability * 10 + mrFactor * 5

  const score = Math.round(
    Math.max(0, Math.min(100, rampScore + vsVoidScore + bruiserScore + aoeMrScore)),
  )
  const verdict: BloodletterVerdict = score >= 70 ? 'BUILD' : score >= 48 ? 'SITUATIONAL' : 'SKIP'

  const reasons: string[] = [profile.kitNote]
  reasons.push(
    `Hits 4 stacks in ~${analysis.timeToFullStacksSec.toFixed(1)}s (${analysis.avgStacksOverFight.toFixed(1)} avg stacks → ${analysis.effectiveAvgShredPct.toFixed(1)}% avg shred).`,
  )
  if (alliedApSources === 0) {
    reasons.push(
      `Solo AP (${analysis.bloodletterVsVoidTeamPct >= 0 ? '+' : ''}${analysis.bloodletterVsVoidTeamPct.toFixed(1)}% vs Void Staff) — Void Staff deals more solo burst unless you need +400 HP.`,
    )
  } else {
    reasons.push(
      `With ${alliedApSources} allied AP ${alliedApSources === 1 ? 'carry' : 'carries'}: ${analysis.bloodletterVsVoidTeamPct >= 0 ? '+' : ''}${analysis.bloodletterVsVoidTeamPct.toFixed(1)}% team magic damage vs Void Staff.`,
    )
  }

  const headline =
    verdict === 'BUILD'
      ? `Build on ${profile.championName} (${score}/100)`
      : verdict === 'SITUATIONAL'
        ? `Situational on ${profile.championName} (${score}/100)`
        : `Skip on ${profile.championName} (${score}/100)`

  return { verdict, score, headline, reasons }
}
