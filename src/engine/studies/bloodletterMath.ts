import { computeEffectiveResistance } from '@/engine/mitigation'
import type { Champion } from '@/types'

/**
 * Bloodletter's Curse (Item 8010 — Patch 16.23.1 DDragon):
 * Stats: 65 Ability Power, 400 Health, 15 Ability Haste (2900g).
 * UNIQUE Passive — Vile Decay:
 * Dealing magic damage with abilities or passives to champions reduces their Magic Resist
 * by 7.5% for 6 seconds, stacking up to 4 times (30% total MR shred, team-wide).
 *
 * Compared against:
 * - Void Staff (3135): 95 AP, 40% personal Magic Penetration (3000g)
 * - Cryptbloom (3137): 75 AP, 30% personal Magic Penetration, 20 AH (3000g)
 */
export const BLOODLETTER_SHRED_PER_STACK = 0.075
export const BLOODLETTER_MAX_STACKS = 4
export const BLOODLETTER_MAX_SHRED = BLOODLETTER_SHRED_PER_STACK * BLOODLETTER_MAX_STACKS // 0.30
export const BLOODLETTER_AP = 65
export const BLOODLETTER_HP = 400
export const BLOODLETTER_AH = 15

export const VOID_STAFF_AP = 95
export const VOID_STAFF_PEN = 0.4

export const CRYPTBLOOM_AP = 75
export const CRYPTBLOOM_PEN = 0.3
export const CRYPTBLOOM_AH = 20

export const BLOODLETTER_MIN_MR = 30
export const BLOODLETTER_MAX_MR = 260

export interface BloodletterSynergies {
  liandrysTorment: boolean
  blackfireTorch: boolean
  abyssalMask: boolean
  shadowflame: boolean
  sorcerersShoes: boolean
}

export const DEFAULT_BLOODLETTER_SYNERGIES: BloodletterSynergies = {
  liandrysTorment: false,
  blackfireTorch: false,
  abyssalMask: false,
  shadowflame: false,
  sorcerersShoes: true,
}

export interface BloodletterBuildStats {
  bonusAp: number
  bonusHp: number
  bonusAh: number
  flatMagicPen: number
  abyssalAmpMult: number
  burnTickRateBonus: number
}

export function computeBloodletterBuildStats(
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterBuildStats {
  let bonusAp = BLOODLETTER_AP
  let bonusHp = BLOODLETTER_HP
  let bonusAh = BLOODLETTER_AH
  let flatMagicPen = 0
  let burnTickRateBonus = 0

  if (synergies.liandrysTorment) {
    bonusAp += 60
    bonusHp += 300
    burnTickRateBonus += 0.45 // Burn sustains Vile Decay duration & ticks
  }
  if (synergies.blackfireTorch) {
    bonusAp += 80
    bonusAh += 20
    burnTickRateBonus += 0.45
  }
  if (synergies.abyssalMask) {
    bonusHp += 350
    bonusAh += 15
  }
  if (synergies.shadowflame) {
    bonusAp += 110
    flatMagicPen += 15
  }
  if (synergies.sorcerersShoes) {
    flatMagicPen += 12
  }

  return {
    bonusAp,
    bonusHp,
    bonusAh,
    flatMagicPen,
    abyssalAmpMult: synergies.abyssalMask ? 1.12 : 1.0,
    burnTickRateBonus,
  }
}

export type BloodletterRole = 'frontline_aura' | 'backline_dot' | 'backline_burst'

export interface BloodletterRoleConfig {
  id: BloodletterRole
  label: string
  examples: string
  defaultStackRatePerSec: number
  allyShredCoverage: number // Fraction of allied magic dmg landing after your shred
  hpUtilityWeight: number // How valuable +400 HP is for this archetype
}

export const BLOODLETTER_ROLE_CONFIGS: Record<BloodletterRole, BloodletterRoleConfig> = {
  frontline_aura: {
    id: 'frontline_aura',
    label: 'Frontline / Aura',
    examples: 'Amumu, Swain, Rumble, Lillia',
    defaultStackRatePerSec: 3.5,
    allyShredCoverage: 1.0,
    hpUtilityWeight: 1.0,
  },
  backline_dot: {
    id: 'backline_dot',
    label: 'Backline DoT',
    examples: 'Brand, Zyra, Malzahar, Mel',
    defaultStackRatePerSec: 3.2,
    allyShredCoverage: 0.85,
    hpUtilityWeight: 0.6,
  },
  backline_burst: {
    id: 'backline_burst',
    label: 'Backline Burst',
    examples: 'Lux, Syndra, Ahri, Annie',
    defaultStackRatePerSec: 1.5,
    allyShredCoverage: 0.6,
    hpUtilityWeight: 0.4,
  },
}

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

const round2 = (v: number) => Math.round(v * 100) / 100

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

export interface BloodletterChampionProfile {
  championId: string
  championName: string
  role: BloodletterRole
  stackRatePerSec: number // How fast Vile Decay stacks apply (ticks/sec)
  apBruiserFit: number // 0.3..1.0 value of +400 HP & +15 AH
  aoeShredReliability: number // 0.3..1.0 ability to shred multiple targets safely
  baseRotationMagicDmg: number
  kitNote: string
}

interface CuratedBloodletterSpec {
  role: BloodletterRole
  stackRatePerSec: number
  apBruiserFit: number
  aoeShredReliability: number
  baseRotationMagicDmg: number
  kitNote: string
}

const FRONTLINE_AURA_IDS = new Set([
  'Amumu',
  'Swain',
  'Singed',
  'Mordekaiser',
  'Lillia',
  'Rumble',
  'Gwen',
  'Diana',
  'Sylas',
  'Fiddlesticks',
  'Vladimir',
])

const BACKLINE_BURST_IDS = new Set(['Annie', 'Lux', 'Syndra', 'Ahri'])

function inferCuratedRole(championId: string): BloodletterRole {
  if (FRONTLINE_AURA_IDS.has(championId)) {
    return 'frontline_aura'
  }
  if (BACKLINE_BURST_IDS.has(championId)) {
    return 'backline_burst'
  }
  return 'backline_dot'
}

const CURATED_BLOODLETTER_CHAMPIONS: Record<string, Omit<CuratedBloodletterSpec, 'role'>> = {
  Brand: {
    stackRatePerSec: 3.8,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.96,
    baseRotationMagicDmg: 1050,
    kitNote: 'Blaze passive + AoE spells stack 30% MR shred on entire enemy team almost instantly.',
  },
  Lillia: {
    stackRatePerSec: 3.5,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 950,
    kitNote: 'Dream-Laden Bough burn + Q skirmishing make Lillia a premier AP bruiser shredder.',
  },
  Mordekaiser: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.98,
    aoeShredReliability: 0.85,
    baseRotationMagicDmg: 980,
    kitNote:
      'Darkness Rise passive aura ticks rapidly while +400 HP & 15 AH synergize with W shield.',
  },
  Rumble: {
    stackRatePerSec: 4.2,
    apBruiserFit: 0.94,
    aoeShredReliability: 0.96,
    baseRotationMagicDmg: 1120,
    kitNote: 'Flamespitter (Q) hits 12 ticks in 3s — instant 4 stacks across frontline & backline.',
  },
  Swain: {
    stackRatePerSec: 3.3,
    apBruiserFit: 0.98,
    aoeShredReliability: 0.95,
    baseRotationMagicDmg: 920,
    kitNote: 'Demonic Ascension aura shreds every nearby enemy while scaling with +400 HP.',
  },
  Cassiopeia: {
    stackRatePerSec: 3.6,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 1150,
    kitNote: 'Poison DoTs + 0.75s Twin Fang (E) hit 4 stacks in ~1s with massive sustained DPS.',
  },
  Zyra: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.82,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 940,
    kitNote: 'Plant attacks rapidly apply Vile Decay from safe range across choke points.',
  },
  Malzahar: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.84,
    aoeShredReliability: 0.84,
    baseRotationMagicDmg: 980,
    kitNote: 'Malefic Visions (E) + Voidlings easily sustain 4 stacks on frontline targets.',
  },
  Singed: {
    stackRatePerSec: 3.6,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.95,
    baseRotationMagicDmg: 820,
    kitNote: 'Poison Trail blankets the entire teamfight in 30% MR shred while loving the 400 HP.',
  },
  Morgana: {
    stackRatePerSec: 3.1,
    apBruiserFit: 0.85,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 860,
    kitNote: 'Tormented Shadow (W) ticks every 0.5s, quickly shredding MR for allied AP carries.',
  },
  Amumu: {
    stackRatePerSec: 3.3,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 760,
    kitNote:
      'Despair (W) aura + Cursed Touch true-damage amp double-dip with Bloodletter MR shred.',
  },
  Gwen: {
    stackRatePerSec: 3.0,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 1100,
    kitNote:
      'Snip Snip (Q) multi-hits stack Vile Decay fast, though Riftmaker/Void compete in solo carry.',
  },
  AurelionSol: {
    stackRatePerSec: 3.8,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 1080,
    kitNote: 'Breath of Light (Q) channels rapid magic ticks, hitting 4 stacks in under 1 second.',
  },
  Karthus: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.78,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 1120,
    kitNote:
      'Defile (E) + Lay Waste (Q) shred MR rapidly, though glass-cannon builds often prefer Void Staff.',
  },
  Fiddlesticks: {
    stackRatePerSec: 3.5,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 1020,
    kitNote:
      'Crowstorm (R) + Bountiful Harvest (W) apply instant AoE shred across clustered teams.',
  },
  Mel: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.76,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 960,
    kitNote: 'Radiant Barrage (Q) volley + Solar Snare DoT rapidly apply 4 stacks from long range.',
  },
  Kayle: {
    stackRatePerSec: 2.6,
    apBruiserFit: 0.72,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 1040,
    kitNote:
      'Lv 11+ Exalted waves stack Vile Decay in AoE, though Void Staff maximizes personal hypercarry DPS.',
  },
  Azir: {
    stackRatePerSec: 2.8,
    apBruiserFit: 0.78,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 1020,
    kitNote: 'Sand Soldier AAs shred AoE targets cleanly in front-to-back teamfights.',
  },
  Diana: {
    stackRatePerSec: 2.4,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.84,
    baseRotationMagicDmg: 940,
    kitNote:
      'Bruiser Diana loves the 400 HP + 15 AH, stacking with Q/W orbs/Passive in extended skirmishes.',
  },
  Teemo: {
    stackRatePerSec: 2.9,
    apBruiserFit: 0.74,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 880,
    kitNote:
      'Toxic Shot & Noxious Trap shrooms reliably keep Vile Decay stacked on enemy frontline.',
  },
  Heimerdinger: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.8,
    aoeShredReliability: 0.86,
    baseRotationMagicDmg: 960,
    kitNote: 'Turret attacks + W rockets continuously maintain 4 stacks inside objective zones.',
  },
  Annie: {
    stackRatePerSec: 2.3,
    apBruiserFit: 0.82,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 920,
    kitNote:
      'Tibbers burn aura + Q/W combo stack Vile Decay well in skirmishes; burst builds prefer Void Staff.',
  },
  Vladimir: {
    stackRatePerSec: 2.0,
    apBruiserFit: 0.95,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 980,
    kitNote:
      'Crimson Pact converts +400 HP into extra AP, though slower spell cadence delays 4-stack ramp.',
  },
  Sylas: {
    stackRatePerSec: 2.2,
    apBruiserFit: 0.94,
    aoeShredReliability: 0.76,
    baseRotationMagicDmg: 960,
    kitNote:
      'Petricite Burst + W/E brawling fits the HP/AH profile, best when paired with another AP carry.',
  },
  Lux: {
    stackRatePerSec: 1.45,
    apBruiserFit: 0.42,
    aoeShredReliability: 0.62,
    baseRotationMagicDmg: 1080,
    kitNote:
      'Backline burst mage — dumps Q/E/R before reaching 4 stacks; Void Staff or Cryptbloom strongly outperform.',
  },
  Syndra: {
    stackRatePerSec: 1.6,
    apBruiserFit: 0.45,
    aoeShredReliability: 0.65,
    baseRotationMagicDmg: 1120,
    kitNote:
      'Backline burst carry — wants Void Staff for one-shot burst or Cryptbloom for +20 AH & utility.',
  },
  Ahri: {
    stackRatePerSec: 1.85,
    apBruiserFit: 0.55,
    aoeShredReliability: 0.68,
    baseRotationMagicDmg: 960,
    kitNote:
      'Skirmishing backline mage — Cryptbloom (+20 AH + Heal Nova) or Void Staff usually beat Bloodletter.',
  },
}

export const BLOODLETTER_CURATED_CHAMPION_IDS = Object.keys(
  CURATED_BLOODLETTER_CHAMPIONS,
) as readonly string[]

const BLOODLETTER_COLORS: Record<string, string> = {
  Brand: '#f97316',
  Lillia: '#f472b6',
  Mordekaiser: '#14b8a6',
  Rumble: '#ef4444',
  Swain: '#dc2626',
  Cassiopeia: '#22c55e',
  Zyra: '#ec4899',
  Malzahar: '#a855f7',
  Singed: '#84cc16',
  Morgana: '#8b5cf6',
  Amumu: '#10b981',
  Gwen: '#38bdf8',
  AurelionSol: '#60a5fa',
  Karthus: '#06b6d4',
  Fiddlesticks: '#d97706',
  Mel: '#eab308',
  Kayle: '#facc15',
  Azir: '#fbbf24',
  Diana: '#818cf8',
  Teemo: '#4ade80',
  Heimerdinger: '#fb923c',
  Annie: '#fb7185',
  Vladimir: '#e11d48',
  Sylas: '#6366f1',
}

export function getBloodletterChampionColor(championId: string): string {
  return BLOODLETTER_COLORS[championId] ?? '#f43f5e'
}

export function filterBloodletterChampions(allChampions: Champion[]): Champion[] {
  const set = new Set<string>(BLOODLETTER_CURATED_CHAMPION_IDS)
  return allChampions.filter((c) => set.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
}

export function extractBloodletterChampionProfile(champion: Champion): BloodletterChampionProfile {
  const curated = CURATED_BLOODLETTER_CHAMPIONS[champion.id]
  if (curated) {
    return {
      championId: champion.id,
      championName: champion.name,
      role: inferCuratedRole(champion.id),
      ...curated,
    }
  }
  return {
    championId: champion.id,
    championName: champion.name,
    role: 'backline_burst',
    stackRatePerSec: 1.7,
    apBruiserFit: 0.55,
    aoeShredReliability: 0.62,
    baseRotationMagicDmg: 850,
    kitNote:
      'Standard magic damage profile; slower Vile Decay ramp than frontline aura or DoT specialists.',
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

export interface BloodletterCurveSeries {
  championId: string
  championName: string
  color: string
  verdict: BloodletterVerdict
  score: number
  currentTeamAmpPct: number
  polyline: string
  currentPt: { x: number; y: number }
}

export interface BloodletterMultiCurveResult {
  series: BloodletterCurveSeries[]
  maxY: number
}

export const BLOODLETTER_CHART_MR_POINTS = [30, 55, 80, 105, 130, 160, 190, 225, 260] as const

export function mapBloodletterMrToChartX(mr: number): number {
  const clamped = Math.max(BLOODLETTER_MIN_MR, Math.min(BLOODLETTER_MAX_MR, mr))
  return round2(
    42 + ((clamped - BLOODLETTER_MIN_MR) / (BLOODLETTER_MAX_MR - BLOODLETTER_MIN_MR)) * 404,
  )
}

export function computeBloodletterMultiChampionCurves(
  allChampions: Champion[],
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterMultiCurveResult {
  const champs = filterBloodletterChampions(allChampions)
  let peakY = 20

  interface RawRow {
    championId: string
    championName: string
    color: string
    verdict: BloodletterVerdict
    score: number
    currentTeamAmpPct: number
    points: Array<{ mr: number; ampPct: number }>
  }

  const rawRows: RawRow[] = []

  for (const champ of champs) {
    const profile = extractBloodletterChampionProfile(champ)
    const points: Array<{ mr: number; ampPct: number }> = []
    for (const mr of BLOODLETTER_CHART_MR_POINTS) {
      const res = computeBloodletterAnalysis(
        {
          ...baseInput,
          targetMr: mr,
          baseMagicDamage: profile.baseRotationMagicDmg,
          championStackRatePerSec: profile.stackRatePerSec,
        },
        synergies,
      )
      const weightedAmp = round2(res.teamDamageAmpPct * (0.65 + 0.35 * profile.aoeShredReliability))
      if (weightedAmp > peakY) {
        peakY = weightedAmp
      }
      points.push({ mr, ampPct: weightedAmp })
    }

    const curRes = computeBloodletterAnalysis(
      {
        ...baseInput,
        baseMagicDamage: profile.baseRotationMagicDmg,
        championStackRatePerSec: profile.stackRatePerSec,
      },
      synergies,
    )
    const curFit = evaluateBloodletterChampionFit(profile, curRes, baseInput.alliedApSources)
    const curWeightedAmp = round2(
      curRes.teamDamageAmpPct * (0.65 + 0.35 * profile.aoeShredReliability),
    )
    if (curWeightedAmp > peakY) {
      peakY = curWeightedAmp
    }

    rawRows.push({
      championId: champ.id,
      championName: champ.name,
      color: getBloodletterChampionColor(champ.id),
      verdict: curFit.verdict,
      score: curFit.score,
      currentTeamAmpPct: curWeightedAmp,
      points,
    })
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.12) / 5) * 5
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)

  const series: BloodletterCurveSeries[] = rawRows
    .sort((a, b) => b.currentTeamAmpPct - a.currentTeamAmpPct)
    .map((row) => ({
      championId: row.championId,
      championName: row.championName,
      color: row.color,
      verdict: row.verdict,
      score: row.score,
      currentTeamAmpPct: row.currentTeamAmpPct,
      polyline: row.points
        .map((p) => `${mapBloodletterMrToChartX(p.mr)},${mapY(p.ampPct)}`)
        .join(' '),
      currentPt: {
        x: mapBloodletterMrToChartX(baseInput.targetMr),
        y: mapY(row.currentTeamAmpPct),
      },
    }))

  return { series, maxY }
}

export const BLOODLETTER_TIERS = ['Z', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const
export type BloodletterTier = (typeof BLOODLETTER_TIERS)[number]

export interface BloodletterTierEntry {
  championId: string
  championName: string
  color: string
  tier: BloodletterTier
  score: number
  teamAmpPct: number
}

export interface BloodletterTierGroup {
  tier: BloodletterTier
  entries: BloodletterTierEntry[]
}

export function computeBloodletterTier(score: number): BloodletterTier {
  if (score >= 88) {
    return 'Z'
  }
  if (score >= 80) {
    return 'S'
  }
  if (score >= 72) {
    return 'A'
  }
  if (score >= 64) {
    return 'B'
  }
  if (score >= 55) {
    return 'C'
  }
  if (score >= 45) {
    return 'D'
  }
  if (score >= 35) {
    return 'E'
  }
  if (score >= 22) {
    return 'F'
  }
  return 'G'
}

export function computeBloodletterTierList(
  allChampions: Champion[],
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterTierGroup[] {
  const buckets = new Map<BloodletterTier, BloodletterTierEntry[]>(
    BLOODLETTER_TIERS.map((t) => [t, []]),
  )
  const champs = filterBloodletterChampions(allChampions)

  for (const champ of champs) {
    const profile = extractBloodletterChampionProfile(champ)
    const res = computeBloodletterAnalysis(
      {
        ...baseInput,
        baseMagicDamage: profile.baseRotationMagicDmg,
        championStackRatePerSec: profile.stackRatePerSec,
        championRole: profile.role,
      },
      synergies,
    )
    const fit = evaluateBloodletterChampionFit(profile, res, baseInput.alliedApSources)
    const tier = computeBloodletterTier(fit.score)
    buckets.get(tier)?.push({
      championId: champ.id,
      championName: champ.name,
      color: getBloodletterChampionColor(champ.id),
      tier,
      score: fit.score,
      teamAmpPct: res.teamDamageAmpPct,
    })
  }

  return BLOODLETTER_TIERS.map((tier) => ({
    tier,
    entries: (buckets.get(tier) ?? []).sort(
      (a, b) => b.score - a.score || b.teamAmpPct - a.teamAmpPct,
    ),
  }))
}

export interface PenComparisonCurves {
  bloodletterPolyline: string
  voidStaffPolyline: string
  cryptbloomPolyline: string
  bloodletterPt: { x: number; y: number }
  voidStaffPt: { x: number; y: number }
  cryptbloomPt: { x: number; y: number }
  maxY: number
}

/**
 * Generates direct 3-item Team Magic Damage curves (Bloodletter's Curse vs Void Staff vs Cryptbloom)
 * across Enemy MR 30..260 for the current champion, Allied AP count, and fight duration.
 */
export function computePenComparisonCurves(
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): PenComparisonCurves {
  const samples = BLOODLETTER_CHART_MR_POINTS.map((mr) => {
    const res = computeBloodletterAnalysis({ ...baseInput, targetMr: mr }, synergies)
    return {
      mr,
      bl: res.bloodletterTotalValue,
      vs: res.voidStaffTotalValue,
      cb: res.cryptbloomTotalValue,
    }
  })

  const cur = computeBloodletterAnalysis(baseInput, synergies)
  let peakY = Math.max(
    cur.bloodletterTotalValue,
    cur.voidStaffTotalValue,
    cur.cryptbloomTotalValue,
    200,
  )
  for (const s of samples) {
    peakY = Math.max(peakY, s.bl, s.vs, s.cb)
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.1) / 200) * 200
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)
  const curX = mapBloodletterMrToChartX(baseInput.targetMr)

  return {
    bloodletterPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.bl)}`)
      .join(' '),
    voidStaffPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.vs)}`)
      .join(' '),
    cryptbloomPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.cb)}`)
      .join(' '),
    bloodletterPt: { x: curX, y: mapY(cur.bloodletterTotalValue) },
    voidStaffPt: { x: curX, y: mapY(cur.voidStaffTotalValue) },
    cryptbloomPt: { x: curX, y: mapY(cur.cryptbloomTotalValue) },
    maxY,
  }
}

export interface PenDecisionMatrixCell {
  alliedApSources: number
  targetMr: number
  winner: BloodletterRecommendedItem
  marginPct: number
  bloodletterVsVoidPct: number
  cryptbloomVsVoidPct: number
}

export interface PenDecisionMatrixRow {
  alliedApSources: number
  label: string
  cells: PenDecisionMatrixCell[]
}

export const PEN_MATRIX_MR_COLUMNS = [
  { label: 'Squishy', mr: 45 },
  { label: 'Bruiser', mr: 100 },
  { label: 'Heavy MR', mr: 160 },
  { label: 'Tank', mr: 220 },
] as const

/**
 * Computes the 4×4 Magic Pen Decision Matrix (0..3 Allied AP × 45/100/160/220 Enemy MR)
 * showing which of Bloodletter's Curse, Void Staff, or Cryptbloom wins each scenario and by how much.
 */
export function computePenDecisionMatrix(
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): PenDecisionMatrixRow[] {
  const allyCounts = [
    { count: 0, label: 'Solo AP (1)' },
    { count: 1, label: 'Double AP (2)' },
    { count: 2, label: 'Triple AP (3)' },
    { count: 3, label: 'Quad AP (4)' },
  ]

  return allyCounts.map(({ count, label }) => ({
    alliedApSources: count,
    label,
    cells: PEN_MATRIX_MR_COLUMNS.map(({ mr }) => {
      const res = computeBloodletterAnalysis(
        { ...baseInput, alliedApSources: count, targetMr: mr },
        synergies,
      )
      const ranked = [
        { item: 'BLOODLETTER' as const, dmg: res.bloodletterTotalValue },
        { item: 'VOID_STAFF' as const, dmg: res.voidStaffTotalValue },
        { item: 'CRYPTBLOOM' as const, dmg: res.cryptbloomTotalValue },
      ].sort((a, b) => b.dmg - a.dmg)

      const best = ranked[0] ?? { item: 'BLOODLETTER' as const, dmg: 0 }
      const second = ranked[1] ?? best
      const marginPct = second.dmg > 0 ? round2((best.dmg / second.dmg - 1) * 100) : 0

      return {
        alliedApSources: count,
        targetMr: mr,
        winner: best.item,
        marginPct,
        bloodletterVsVoidPct: res.bloodletterVsVoidTeamPct,
        cryptbloomVsVoidPct: res.cryptbloomVsVoidTeamPct,
      }
    }),
  }))
}
