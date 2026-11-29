import { computeEffectiveResistance } from '@/engine/mitigation'

/**
 * Patch 16.23.1 DDragon Exact Stats:
 * - Lord Dominik's Regards (3036 — 3300g): 35 AD, 35% Armor Pen, 25% Crit, Giant Slayer (up to +15% dmg at 1500 bonus HP)
 * - The Collector (6676 — 3000g): 50 AD, 10 Lethality, 25% Crit, Death (5% max HP execute), Taxes (+25g/kill)
 * - Mortal Reminder (3033 — 3000g): 35 AD, 30% Armor Pen, 25% Crit, Grievous Wounds (40% anti-heal for 3s)
 *
 * Gold equalization:
 * LDR costs 300g more than Collector & Mortal Reminder (3300g vs 3000g).
 * At Long Sword efficiency (350g = 10 AD => 35g/AD), 300g = ~8.57 AD equivalent.
 */
export const LDR_AD = 35
export const LDR_ARMOR_PEN = 0.35
export const LDR_GIANT_SLAYER_MAX_AMP = 0.15
export const LDR_GIANT_SLAYER_MAX_BONUS_HP = 1500
export const LDR_GOLD = 3300

export const COLLECTOR_AD = 50
export const COLLECTOR_LETHALITY = 10
export const COLLECTOR_EXECUTE_PCT = 0.05
export const COLLECTOR_GOLD = 3000

export const MORTAL_AD = 35
export const MORTAL_ARMOR_PEN = 0.3
export const MORTAL_GW_REDUCTION = 0.4
export const MORTAL_GOLD = 3000

export const GOLD_DIFF_AD_EQUIV = (LDR_GOLD - MORTAL_GOLD) / 35 // 300g / 35g per AD ≈ 8.57 AD
/**
 * Practical break-even threshold (HP): if Mortal Reminder needs ≤ 350 HP of enemy healing
 * to overtake LDR/Collector, a single lifesteal/Triumph/enchanter proc in a fight is enough,
 * making Mortal Reminder the practical winner (unless an ally already applies Grievous Wounds).
 */
export const MORTAL_PRACTICAL_BREAKEVEN_HP = 350

export const ARMOR_PEN_MIN_ARMOR = 40
export const ARMOR_PEN_MAX_ARMOR = 300

export type ArmorPenRecommendedItem = 'LDR' | 'COLLECTOR' | 'MORTAL_REMINDER'

export interface ArmorPenInput {
  /** Current total AD BEFORE buying LDR / Collector / Mortal Reminder (100..450). */
  currentAd: number
  /** Existing Crit Chance % BEFORE buying this item (0, 25, 50, 75). All 3 items add +25% Crit. */
  existingCritPct: number
  /** Whether you have Infinity Edge (+40% Crit Damage => 2.15x instead of 1.75x). */
  hasInfinityEdge: boolean
  /** Enemy total Armor (40..300). */
  targetArmor: number
  /** Enemy bonus Health (0..2000) — drives LDR Giant Slayer (up to +15% at 1500 bonus HP). */
  targetBonusHp: number
  /** Number of auto-attacks / physical spell equivalents in the fight window (default 6). */
  attackCount: number
  /** Account for the 300g cost advantage of Collector & Mortal Reminder (+8.57 AD equivalent at 3300g). */
  equalizeGold: boolean
  /** Whether an ally ALREADY applies 40% Grievous Wounds (GW does NOT stack!). */
  allyHasGrievousWounds: boolean
  /** Include Collector 5% Max HP execute in damage comparison (default true). */
  includeCollectorExecute: boolean
}

export interface ArmorPenAnalysisResult {
  targetArmor: number
  targetBonusHp: number
  targetEstimatedMaxHp: number
  giantSlayerAmpPct: number
  goldBonusAdApplied: number

  ldrEffectiveArmor: number
  collectorEffectiveArmor: number
  mortalEffectiveArmor: number

  ldrDamage: number
  collectorDamage: number
  mortalDamage: number
  collectorExecuteBonusDmg: number

  /** Pure damage gap between the stronger of (LDR, Collector) and Mortal Reminder. */
  mortalDamageDeficit: number
  /**
   * Exact Break-Even Enemy Healing (HP) needed for Mortal Reminder's 40% Grievous Wounds
   * to match/beat the best pure-damage item (null if an ally already applies 40% GW).
   * Lower = Mortal Reminder is much easier to justify!
   */
  mortalBreakEvenHealHp: number | null
  mortalBreakEvenLabel: string

  ldrVsCollectorPct: number
  mortalVsLdrRawPct: number
  pureDamageWinner: 'LDR' | 'COLLECTOR' | 'MORTAL_REMINDER'
  /**
   * Practical winner factoring in Mortal Reminder's 300g cost advantage + 40% GW:
   * picks MORTAL_REMINDER when no ally has GW and break-even healing is trivially low (≤ 350 HP).
   */
  recommendedItem: ArmorPenRecommendedItem
}

const round2 = (v: number) => Math.round(v * 100) / 100

/**
 * Computes average critical strike multiplier given total crit chance (0..1) and Infinity Edge.
 */
export function computeAvgCritMultiplier(
  totalCritChance: number,
  hasInfinityEdge: boolean,
): number {
  const crit = Math.max(0, Math.min(1, totalCritChance))
  const critDmgMult = hasInfinityEdge ? 2.15 : 1.75
  return 1 + crit * (critDmgMult - 1)
}

/**
 * Translates a break-even enemy healing threshold (HP) into a practical in-game benchmark.
 */
export function describeBreakEvenHeal(breakEvenHp: number | null): string {
  if (breakEvenHp === null) {
    return 'Ally already has Anti-Heal'
  }
  if (breakEvenHp <= 0) {
    return 'Wins even at 0 enemy heal'
  }
  if (breakEvenHp <= 250) {
    return '≈ 1 Lifesteal / Triumph proc'
  }
  if (breakEvenHp <= 550) {
    return '≈ 1–2 Enchanter heals'
  }
  if (breakEvenHp <= 1000) {
    return '≈ Bruiser / Drain sustain'
  }
  return 'Only vs heavy healers (Soraka/Mundo)'
}

/**
 * Computes full mathematical comparison of Lord Dominik's Regards vs The Collector vs Mortal Reminder
 * with 300g gold equalization and exact Break-Even Enemy Healing threshold for Mortal Reminder.
 */
export function computeArmorPenAnalysis(input: ArmorPenInput): ArmorPenAnalysisResult {
  const currentAd = Math.max(
    60,
    Math.min(600, Number.isFinite(input.currentAd) ? input.currentAd : 220),
  )
  const existingCrit =
    Math.max(
      0,
      Math.min(100, Number.isFinite(input.existingCritPct) ? input.existingCritPct : 50),
    ) / 100
  const targetArmor = Math.max(
    0,
    Math.min(500, Number.isFinite(input.targetArmor) ? input.targetArmor : 120),
  )
  const targetBonusHp = Math.max(
    0,
    Math.min(4000, Number.isFinite(input.targetBonusHp) ? input.targetBonusHp : 600),
  )
  const attacks = Math.max(
    2,
    Math.min(20, Number.isFinite(input.attackCount) ? input.attackCount : 6),
  )

  const totalCrit = Math.min(1, existingCrit + 0.25)
  const avgCritMult = computeAvgCritMultiplier(totalCrit, Boolean(input.hasInfinityEdge))
  const targetEstimatedMaxHp = 1900 + targetBonusHp

  // Giant Slayer (LDR): linear up to +15% at 1500 bonus HP
  const giantSlayerAmp = Math.min(
    LDR_GIANT_SLAYER_MAX_AMP,
    (targetBonusHp / LDR_GIANT_SLAYER_MAX_BONUS_HP) * LDR_GIANT_SLAYER_MAX_AMP,
  )

  // 300g gold advantage for Collector & Mortal Reminder (3000g vs LDR 3300g => +8.57 AD equiv.)
  const goldBonusAd = input.equalizeGold ? GOLD_DIFF_AD_EQUIV : 0

  // Riot 4-step Armor Mitigation
  const ldrMit = computeEffectiveResistance(targetArmor, {
    percentPens: [LDR_ARMOR_PEN],
  })
  const collectorMit = computeEffectiveResistance(targetArmor, {
    flatPen: COLLECTOR_LETHALITY,
  })
  const mortalMit = computeEffectiveResistance(targetArmor, {
    percentPens: [MORTAL_ARMOR_PEN],
  })

  const effectiveSwings = attacks * 1.15
  const ldrDamage =
    (currentAd + LDR_AD) *
    avgCritMult *
    effectiveSwings *
    ldrMit.damageMultiplier *
    (1 + giantSlayerAmp)
  const collectorRaw =
    (currentAd + COLLECTOR_AD + goldBonusAd) *
    avgCritMult *
    effectiveSwings *
    collectorMit.damageMultiplier
  const collectorExecuteBonusDmg = input.includeCollectorExecute
    ? targetEstimatedMaxHp * COLLECTOR_EXECUTE_PCT * 0.85
    : 0
  const collectorDamage = collectorRaw + collectorExecuteBonusDmg

  const mortalDamage =
    (currentAd + MORTAL_AD + goldBonusAd) *
    avgCritMult *
    effectiveSwings *
    mortalMit.damageMultiplier

  // Pure damage winner (before enemy healing)
  let pureDamageWinner: 'LDR' | 'COLLECTOR' | 'MORTAL_REMINDER' = 'LDR'
  if (collectorDamage >= ldrDamage && collectorDamage >= mortalDamage) {
    pureDamageWinner = 'COLLECTOR'
  } else if (mortalDamage >= ldrDamage) {
    pureDamageWinner = 'MORTAL_REMINDER'
  }

  // Exact Break-Even Enemy Healing needed for Mortal Reminder's 40% GW to overtake LDR (and Collector)
  const bestNonMortalDmg = Math.max(ldrDamage, collectorDamage)
  const mortalDamageDeficit = Math.max(0, bestNonMortalDmg - mortalDamage)
  const mortalBreakEvenHealHp = input.allyHasGrievousWounds
    ? null
    : mortalDamageDeficit <= 0
      ? 0
      : Math.round(mortalDamageDeficit / MORTAL_GW_REDUCTION)

  const ldrVsCollectorPct = collectorDamage > 0 ? (ldrDamage / collectorDamage - 1) * 100 : 0
  const mortalVsLdrRawPct = ldrDamage > 0 ? (mortalDamage / ldrDamage - 1) * 100 : 0

  const practicalThreshold = pureDamageWinner === 'COLLECTOR' ? 150 : MORTAL_PRACTICAL_BREAKEVEN_HP
  const recommendedItem: ArmorPenRecommendedItem =
    mortalBreakEvenHealHp !== null && mortalBreakEvenHealHp <= practicalThreshold
      ? 'MORTAL_REMINDER'
      : pureDamageWinner

  return {
    targetArmor: round2(targetArmor),
    targetBonusHp: round2(targetBonusHp),
    targetEstimatedMaxHp: round2(targetEstimatedMaxHp),
    giantSlayerAmpPct: round2(giantSlayerAmp * 100),
    goldBonusAdApplied: round2(goldBonusAd),

    ldrEffectiveArmor: round2(ldrMit.effectiveResistance),
    collectorEffectiveArmor: round2(collectorMit.effectiveResistance),
    mortalEffectiveArmor: round2(mortalMit.effectiveResistance),

    ldrDamage: round2(ldrDamage),
    collectorDamage: round2(collectorDamage),
    mortalDamage: round2(mortalDamage),
    collectorExecuteBonusDmg: round2(collectorExecuteBonusDmg),

    mortalDamageDeficit: round2(mortalDamageDeficit),
    mortalBreakEvenHealHp,
    mortalBreakEvenLabel: describeBreakEvenHeal(mortalBreakEvenHealHp),

    ldrVsCollectorPct: round2(ldrVsCollectorPct),
    mortalVsLdrRawPct: round2(mortalVsLdrRawPct),
    pureDamageWinner,
    recommendedItem,
  }
}

export const ARMOR_PEN_CHART_POINTS = [40, 70, 100, 130, 165, 200, 235, 270, 300] as const

export function mapArmorToChartX(armor: number): number {
  const clamped = Math.max(ARMOR_PEN_MIN_ARMOR, Math.min(ARMOR_PEN_MAX_ARMOR, armor))
  return round2(
    42 + ((clamped - ARMOR_PEN_MIN_ARMOR) / (ARMOR_PEN_MAX_ARMOR - ARMOR_PEN_MIN_ARMOR)) * 404,
  )
}

export interface ArmorPenComparisonCurves {
  ldrPolyline: string
  collectorPolyline: string
  mortalPolyline: string
  ldrPt: { x: number; y: number }
  collectorPt: { x: number; y: number }
  mortalPt: { x: number; y: number }
  maxY: number
}

export function computeArmorPenComparisonCurves(
  baseInput: ArmorPenInput,
): ArmorPenComparisonCurves {
  const samples = ARMOR_PEN_CHART_POINTS.map((armor) => {
    const res = computeArmorPenAnalysis({ ...baseInput, targetArmor: armor })
    return {
      armor,
      ldr: res.ldrDamage,
      col: res.collectorDamage,
      mr: res.mortalDamage,
    }
  })

  const cur = computeArmorPenAnalysis(baseInput)
  let peakY = Math.max(cur.ldrDamage, cur.collectorDamage, cur.mortalDamage, 400)
  for (const s of samples) {
    peakY = Math.max(peakY, s.ldr, s.col, s.mr)
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.1) / 200) * 200
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)
  const curX = mapArmorToChartX(baseInput.targetArmor)

  return {
    ldrPolyline: samples.map((s) => `${mapArmorToChartX(s.armor)},${mapY(s.ldr)}`).join(' '),
    collectorPolyline: samples.map((s) => `${mapArmorToChartX(s.armor)},${mapY(s.col)}`).join(' '),
    mortalPolyline: samples.map((s) => `${mapArmorToChartX(s.armor)},${mapY(s.mr)}`).join(' '),
    ldrPt: { x: curX, y: mapY(cur.ldrDamage) },
    collectorPt: { x: curX, y: mapY(cur.collectorDamage) },
    mortalPt: { x: curX, y: mapY(cur.mortalDamage) },
    maxY,
  }
}

export const ARMOR_MATRIX_COLUMNS = [
  { label: 'Squishy', armor: 60 },
  { label: 'Bruiser', armor: 120 },
  { label: 'Heavy', armor: 180 },
  { label: 'Tank', armor: 260 },
] as const

export const ARMOR_MATRIX_BONUS_HP_ROWS = [
  { label: '+0 Bonus HP (0% GS)', bonusHp: 0 },
  { label: '+500 Bonus HP (5% GS)', bonusHp: 500 },
  { label: '+1000 Bonus HP (10% GS)', bonusHp: 1000 },
  { label: '+1500 Bonus HP (15% GS)', bonusHp: 1500 },
] as const

export interface ArmorPenMatrixCell {
  targetBonusHp: number
  targetArmor: number
  pureDamageWinner: 'LDR' | 'COLLECTOR' | 'MORTAL_REMINDER'
  recommendedItem: ArmorPenRecommendedItem
  mortalBreakEvenHealHp: number | null
}

export interface ArmorPenMatrixRow {
  targetBonusHp: number
  label: string
  cells: ArmorPenMatrixCell[]
}

/**
 * Computes the 4×4 Armor Pen Matrix (Enemy Bonus HP × Enemy Armor):
 * For every cell, shows the Pure Damage Winner (Collector vs LDR) AND the exact
 * Break-Even Enemy Healing (HP) at which Mortal Reminder overtakes it!
 */
export function computeArmorPenDecisionMatrix(baseInput: ArmorPenInput): ArmorPenMatrixRow[] {
  return ARMOR_MATRIX_BONUS_HP_ROWS.map(({ label, bonusHp }) => ({
    targetBonusHp: bonusHp,
    label,
    cells: ARMOR_MATRIX_COLUMNS.map(({ armor }) => {
      const res = computeArmorPenAnalysis({
        ...baseInput,
        targetBonusHp: bonusHp,
        targetArmor: armor,
      })
      return {
        targetBonusHp: bonusHp,
        targetArmor: armor,
        pureDamageWinner: res.pureDamageWinner,
        recommendedItem: res.recommendedItem,
        mortalBreakEvenHealHp: res.mortalBreakEvenHealHp,
      }
    }),
  }))
}
