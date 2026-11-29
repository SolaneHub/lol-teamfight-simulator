import { computeEffectiveResistance } from '@/engine/mitigation'

/**
 * Patch 16.23.1 DDragon Exact Stats — Kraken & BotRK Study:
 * - Yun Tal Wildarrows (3032 — 3000g): 50 AD, 45% AS, up to 25% Crit (Practice Makes Lethal),
 *   Flurry: +30% AS for 6s on attacking an enemy champion.
 * - Kraken Slayer (6672 — 3000g): 45 AD, 40% AS, 4% MS,
 *   Bring It Down: every 3rd attack deals bonus physical damage on-hit, scaling up to +50% with target missing HP.
 * - Blade of the Ruined King (3153 — 3200g): 40 AD, 25% AS, 10% Lifesteal,
 *   Mist's Edge: attacks deal % of target's current HP as bonus physical damage on-hit (5% ranged / 8% melee).
 * - Infinity Edge (3031 — 3500g): 75 AD, 25% Crit, +30% Crit Damage (2.05x total crit multiplier).
 */
export const YUNTAL_AD = 50
export const YUNTAL_AS = 0.45
export const YUNTAL_FLURRY_AS = 0.3
export const YUNTAL_MAX_CRIT = 0.25
export const YUNTAL_GOLD = 3000

export const KRAKEN_AD = 45
export const KRAKEN_AS = 0.4
export const KRAKEN_GOLD = 3000

export const BOTRK_AD = 40
export const BOTRK_AS = 0.25
export const BOTRK_RANGED_CURRENT_HP_PCT = 0.05
export const BOTRK_MELEE_CURRENT_HP_PCT = 0.08
export const BOTRK_GOLD = 3200

export const IE_AD = 75
export const IE_CRIT = 0.25
export const IE_GOLD = 3500

/** Yun Tal & Kraken cost 3000g vs BotRK 3200g => +5.71 AD equivalent at Long Sword (35g/AD). */
export const GOLD_DIFF_AD_EQUIV = (BOTRK_GOLD - KRAKEN_GOLD) / 35
/** Kraken + BotRK (6200g) vs Yun Tal + IE (6500g) => +8.57 AD equivalent at Long Sword (35g/AD). */
export const DUAL_CORE_GOLD_AD_EQUIV = (YUNTAL_GOLD + IE_GOLD - (KRAKEN_GOLD + BOTRK_GOLD)) / 35

export const ADC_STUDY_MIN_HP = 1600
export const ADC_STUDY_MAX_HP = 5000

export type AdcStudyMode = 'single_item' | 'two_item_core'
export type AdcFirstItemId = 'YUN_TAL' | 'KRAKEN' | 'BOTRK'

export interface AdcFirstItemInput {
  /** Compare 1st items (Yun Tal vs Kraken vs BotRK) or 2-item cores (Yun Tal+IE vs Kraken+BotRK vs BotRK+IE). */
  mode?: AdcStudyMode
  /** Champion level (9..18) — scales Kraken base proc damage. */
  championLevel: number
  /** Current total AD BEFORE buying the compared item(s) (70..300). */
  baseAd: number
  /** Existing bonus Attack Speed % BEFORE buying the compared item(s) (0..120, e.g. Berserker's + runes). */
  existingBonusAsPct: number
  /** Existing Crit Chance % BEFORE buying the compared item(s) (0, 25, 50, 75). */
  existingCritPct: number
  /** Whether you have Infinity Edge (used in single_item mode; two_item_core adds IE to Yun Tal & BotRK+IE). */
  hasInfinityEdge: boolean
  /** Paired % Armor Pen (0%, 30% Mortal Reminder, 35% LDR). */
  armorPenPct: number
  /** Whether Yun Tal's Practice Makes Lethal is fully stacked (25% Crit) vs fresh (0% Crit). */
  yunTalStacked: boolean
  /** Ranged ADC (true) vs Melee carry (false — affects BotRK % current HP & Kraken ranged penalty). */
  isRanged: boolean
  /** Enemy Max Health (1600..5000). */
  targetMaxHp: number
  /** Enemy total Armor (40..300). */
  targetArmor: number
  /** Combat window duration in seconds (default 6s). */
  fightDurationSec: number
}

export interface AdcItemSimResult {
  attacksPerSec: number
  attacksLanded: number
  totalDamage: number
  dps: number
  passiveDamage: number
  killTimeSec: number | null
}

export interface AdcFirstItemAnalysisResult {
  mode: AdcStudyMode
  targetMaxHp: number
  targetArmor: number
  effectiveArmor: number
  physicalDamageMultiplier: number
  /** In single_item: Yun Tal. In two_item_core: Yun Tal + Infinity Edge (Crit Core). */
  yunTal: AdcItemSimResult
  /** In single_item: Kraken Slayer. In two_item_core: Kraken + BotRK (Dual On-Hit Core). */
  kraken: AdcItemSimResult
  /** In single_item: BotRK. In two_item_core: BotRK + Infinity Edge (Hybrid Core). */
  botrk: AdcItemSimResult
  winner: AdcFirstItemId
  runnerUp: AdcFirstItemId
  leadPct: number
}

const round2 = (v: number) => Math.round(v * 100) / 100

/**
 * Kraken Slayer base on-hit proc damage (level 8..18 linear 150..200, 80% effectiveness for ranged).
 */
export function computeKrakenBaseProc(level: number, isRanged: boolean): number {
  const clampedLvl = Math.max(1, Math.min(18, level))
  const meleeBase = clampedLvl <= 8 ? 150 : 150 + ((clampedLvl - 8) / 10) * 50
  return isRanged ? meleeBase * 0.8 : meleeBase
}

function simulateHitByHit(params: {
  totalAd: number
  totalCrit: number
  hasInfinityEdge: boolean
  attacksPerSec: number
  fightDurationSec: number
  targetMaxHp: number
  physMult: number
  krakenProcBase: number
  botrkCurrentHpPct: number
}): AdcItemSimResult {
  const {
    totalAd,
    totalCrit,
    hasInfinityEdge,
    attacksPerSec,
    fightDurationSec,
    targetMaxHp,
    physMult,
    krakenProcBase,
    botrkCurrentHpPct,
  } = params

  const critDmgMult = hasInfinityEdge ? 2.05 : 1.75
  const avgCritMult = 1 + Math.max(0, Math.min(1, totalCrit)) * (critDmgMult - 1)
  const rawAttacks = Math.max(1, attacksPerSec * fightDurationSec)
  const wholeAttacks = Math.floor(rawAttacks)
  const partialAttack = rawAttacks - wholeAttacks

  let currentHp = targetMaxHp
  let totalDamage = 0
  let passiveDamage = 0
  let killTimeSec: number | null = null

  const applyHit = (weight: number, hitIndex: number) => {
    const aaPreMit = totalAd * avgCritMult * weight
    let passivePreMit = 0

    if (krakenProcBase > 0) {
      const missingHpFrac = Math.max(0, Math.min(1, (targetMaxHp - currentHp) / targetMaxHp))
      if (weight === 1 && hitIndex % 3 === 0) {
        passivePreMit += krakenProcBase * (1 + 0.5 * missingHpFrac)
      } else if (weight < 1) {
        passivePreMit += (krakenProcBase * (1 + 0.5 * missingHpFrac) * weight) / 3
      }
    }

    if (botrkCurrentHpPct > 0) {
      passivePreMit += Math.max(15, currentHp * botrkCurrentHpPct) * weight
    }

    const hitDamage = (aaPreMit + passivePreMit) * physMult
    const hitPassivePostMit = passivePreMit * physMult

    if (killTimeSec === null && currentHp > 0 && currentHp - hitDamage <= 0) {
      const fracToKill = currentHp / Math.max(1e-6, hitDamage)
      killTimeSec = (hitIndex - 1 + fracToKill * weight) / attacksPerSec
    }

    totalDamage += hitDamage
    passiveDamage += hitPassivePostMit
    currentHp = Math.max(0, currentHp - hitDamage)
  }

  for (let i = 1; i <= wholeAttacks; i++) {
    applyHit(1, i)
  }
  if (partialAttack > 0.01) {
    applyHit(partialAttack, wholeAttacks + 1)
  }

  return {
    attacksPerSec: round2(attacksPerSec),
    attacksLanded: round2(rawAttacks),
    totalDamage: round2(totalDamage),
    dps: round2(totalDamage / fightDurationSec),
    passiveDamage: round2(passiveDamage),
    killTimeSec: killTimeSec === null ? null : round2(killTimeSec),
  }
}

/**
 * Simulates either:
 * - `single_item`: Yun Tal Wildarrows vs Kraken Slayer vs BotRK (1st item comparison)
 * - `two_item_core`: Yun Tal + IE (Crit Core) vs Kraken + BotRK (Dual On-Hit) vs BotRK + IE (Hybrid)
 */
export function computeAdcFirstItemAnalysis(input: AdcFirstItemInput): AdcFirstItemAnalysisResult {
  const mode: AdcStudyMode = input.mode ?? 'single_item'
  const level = Math.max(
    1,
    Math.min(18, Number.isFinite(input.championLevel) ? input.championLevel : 11),
  )
  const baseAd = Math.max(60, Math.min(400, Number.isFinite(input.baseAd) ? input.baseAd : 115))
  const existingBonusAs =
    Math.max(
      0,
      Math.min(200, Number.isFinite(input.existingBonusAsPct) ? input.existingBonusAsPct : 45),
    ) / 100
  const existingCrit =
    Math.max(0, Math.min(100, Number.isFinite(input.existingCritPct) ? input.existingCritPct : 0)) /
    100
  const armorPen =
    Math.max(0, Math.min(60, Number.isFinite(input.armorPenPct) ? input.armorPenPct : 0)) / 100
  const targetMaxHp = Math.max(
    1000,
    Math.min(7000, Number.isFinite(input.targetMaxHp) ? input.targetMaxHp : 2600),
  )
  const targetArmor = Math.max(
    0,
    Math.min(500, Number.isFinite(input.targetArmor) ? input.targetArmor : 120),
  )
  const fightDurationSec = Math.max(
    2,
    Math.min(15, Number.isFinite(input.fightDurationSec) ? input.fightDurationSec : 6),
  )

  const baseAttackSpeed = 0.658
  const mit = computeEffectiveResistance(targetArmor, {
    percentPens: armorPen > 0 ? [armorPen] : [],
  })
  const physMult = mit.damageMultiplier
  const flurryUptime = Math.min(1, 6 / fightDurationSec)
  const krakenProc = computeKrakenBaseProc(level, input.isRanged)
  const botrkPct = input.isRanged ? BOTRK_RANGED_CURRENT_HP_PCT : BOTRK_MELEE_CURRENT_HP_PCT

  let yunTal: AdcItemSimResult
  let kraken: AdcItemSimResult
  let botrk: AdcItemSimResult

  if (mode === 'two_item_core') {
    // 1. Crit Core: Yun Tal + Infinity Edge (6500g)
    const ytAs = Math.min(
      2.5,
      baseAttackSpeed * (1 + existingBonusAs + YUNTAL_AS + YUNTAL_FLURRY_AS * flurryUptime),
    )
    const ytCrit = Math.min(1, existingCrit + (input.yunTalStacked ? YUNTAL_MAX_CRIT : 0) + IE_CRIT)
    yunTal = simulateHitByHit({
      totalAd: baseAd + YUNTAL_AD + IE_AD,
      totalCrit: ytCrit,
      hasInfinityEdge: true,
      attacksPerSec: ytAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: 0,
      botrkCurrentHpPct: 0,
    })

    // 2. Dual On-Hit: Kraken Slayer + BotRK (6200g => +300g saved = +8.57 AD equiv vs 6500g Crit Core)
    const dualAs = Math.min(2.5, baseAttackSpeed * (1 + existingBonusAs + KRAKEN_AS + BOTRK_AS))
    kraken = simulateHitByHit({
      totalAd: baseAd + KRAKEN_AD + BOTRK_AD + DUAL_CORE_GOLD_AD_EQUIV,
      totalCrit: existingCrit,
      hasInfinityEdge: false,
      attacksPerSec: dualAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: krakenProc,
      botrkCurrentHpPct: botrkPct,
    })

    // 3. Hybrid Core: BotRK + Infinity Edge (6700g)
    const hybridAs = Math.min(2.5, baseAttackSpeed * (1 + existingBonusAs + BOTRK_AS))
    const hybridCrit = Math.min(1, existingCrit + IE_CRIT)
    botrk = simulateHitByHit({
      totalAd: baseAd + BOTRK_AD + IE_AD,
      totalCrit: hybridCrit,
      hasInfinityEdge: true,
      attacksPerSec: hybridAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: 0,
      botrkCurrentHpPct: botrkPct,
    })
  } else {
    // Single 1st-item comparison (3000g items get +5.71 AD equiv vs 3200g BotRK)
    const yunTalAs = Math.min(
      2.5,
      baseAttackSpeed * (1 + existingBonusAs + YUNTAL_AS + YUNTAL_FLURRY_AS * flurryUptime),
    )
    const yunTalCrit = Math.min(1, existingCrit + (input.yunTalStacked ? YUNTAL_MAX_CRIT : 0))
    yunTal = simulateHitByHit({
      totalAd: baseAd + YUNTAL_AD + GOLD_DIFF_AD_EQUIV,
      totalCrit: yunTalCrit,
      hasInfinityEdge: input.hasInfinityEdge,
      attacksPerSec: yunTalAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: 0,
      botrkCurrentHpPct: 0,
    })

    const krakenAs = Math.min(2.5, baseAttackSpeed * (1 + existingBonusAs + KRAKEN_AS))
    kraken = simulateHitByHit({
      totalAd: baseAd + KRAKEN_AD + GOLD_DIFF_AD_EQUIV,
      totalCrit: existingCrit,
      hasInfinityEdge: input.hasInfinityEdge,
      attacksPerSec: krakenAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: krakenProc,
      botrkCurrentHpPct: 0,
    })

    const botrkAs = Math.min(2.5, baseAttackSpeed * (1 + existingBonusAs + BOTRK_AS))
    botrk = simulateHitByHit({
      totalAd: baseAd + BOTRK_AD,
      totalCrit: existingCrit,
      hasInfinityEdge: input.hasInfinityEdge,
      attacksPerSec: botrkAs,
      fightDurationSec,
      targetMaxHp,
      physMult,
      krakenProcBase: 0,
      botrkCurrentHpPct: botrkPct,
    })
  }

  const ranked: Array<{ id: AdcFirstItemId; dmg: number }> = [
    { id: 'YUN_TAL', dmg: yunTal.totalDamage },
    { id: 'KRAKEN', dmg: kraken.totalDamage },
    { id: 'BOTRK', dmg: botrk.totalDamage },
  ]
  ranked.sort((a, b) => b.dmg - a.dmg)

  const first = ranked[0]
  const second = ranked[1]
  const winner: AdcFirstItemId = first ? first.id : 'YUN_TAL'
  const runnerUp: AdcFirstItemId = second ? second.id : 'KRAKEN'
  const leadPct = first && second && second.dmg > 0 ? (first.dmg / second.dmg - 1) * 100 : 0

  return {
    mode,
    targetMaxHp: round2(targetMaxHp),
    targetArmor: round2(targetArmor),
    effectiveArmor: round2(mit.effectiveResistance),
    physicalDamageMultiplier: round2(physMult),
    yunTal,
    kraken,
    botrk,
    winner,
    runnerUp,
    leadPct: round2(leadPct),
  }
}

export const ADC_HP_CHART_POINTS = [1600, 2000, 2400, 2850, 3300, 3750, 4200, 4600, 5000] as const

export function mapHpToChartX(hp: number): number {
  const clamped = Math.max(ADC_STUDY_MIN_HP, Math.min(ADC_STUDY_MAX_HP, hp))
  return round2(42 + ((clamped - ADC_STUDY_MIN_HP) / (ADC_STUDY_MAX_HP - ADC_STUDY_MIN_HP)) * 404)
}

export interface AdcFirstItemCurves {
  yunTalPolyline: string
  krakenPolyline: string
  botrkPolyline: string
  yunTalPt: { x: number; y: number }
  krakenPt: { x: number; y: number }
  botrkPt: { x: number; y: number }
  maxY: number
}

export function computeAdcFirstItemCurves(baseInput: AdcFirstItemInput): AdcFirstItemCurves {
  const samples = ADC_HP_CHART_POINTS.map((hp) => {
    const res = computeAdcFirstItemAnalysis({ ...baseInput, targetMaxHp: hp })
    return {
      hp,
      yt: res.yunTal.dps,
      kr: res.kraken.dps,
      br: res.botrk.dps,
    }
  })

  const cur = computeAdcFirstItemAnalysis(baseInput)
  let peakY = Math.max(cur.yunTal.dps, cur.kraken.dps, cur.botrk.dps, 150)
  for (const s of samples) {
    peakY = Math.max(peakY, s.yt, s.kr, s.br)
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.12) / 50) * 50
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)
  const curX = mapHpToChartX(baseInput.targetMaxHp)

  return {
    yunTalPolyline: samples.map((s) => `${mapHpToChartX(s.hp)},${mapY(s.yt)}`).join(' '),
    krakenPolyline: samples.map((s) => `${mapHpToChartX(s.hp)},${mapY(s.kr)}`).join(' '),
    botrkPolyline: samples.map((s) => `${mapHpToChartX(s.hp)},${mapY(s.br)}`).join(' '),
    yunTalPt: { x: curX, y: mapY(cur.yunTal.dps) },
    krakenPt: { x: curX, y: mapY(cur.kraken.dps) },
    botrkPt: { x: curX, y: mapY(cur.botrk.dps) },
    maxY,
  }
}

export const ADC_MATRIX_ARMOR_COLUMNS = [
  { label: 'Squishy', armor: 60 },
  { label: 'Bruiser', armor: 120 },
  { label: 'Heavy', armor: 180 },
  { label: 'Tank', armor: 250 },
] as const

export const ADC_MATRIX_HP_ROWS = [
  { label: 'Squishy (1800 HP)', maxHp: 1800 },
  { label: 'Fighter (2600 HP)', maxHp: 2600 },
  { label: 'Bruiser (3500 HP)', maxHp: 3500 },
  { label: 'HP Tank (4600 HP)', maxHp: 4600 },
] as const

export interface AdcFirstItemMatrixCell {
  targetMaxHp: number
  targetArmor: number
  winner: AdcFirstItemId
  leadPct: number
}

export interface AdcFirstItemMatrixRow {
  targetMaxHp: number
  label: string
  cells: AdcFirstItemMatrixCell[]
}

export function computeAdcFirstItemDecisionMatrix(
  baseInput: AdcFirstItemInput,
): AdcFirstItemMatrixRow[] {
  return ADC_MATRIX_HP_ROWS.map(({ label, maxHp }) => ({
    targetMaxHp: maxHp,
    label,
    cells: ADC_MATRIX_ARMOR_COLUMNS.map(({ armor }) => {
      const res = computeAdcFirstItemAnalysis({
        ...baseInput,
        targetMaxHp: maxHp,
        targetArmor: armor,
      })
      return {
        targetMaxHp: maxHp,
        targetArmor: armor,
        winner: res.winner,
        leadPct: res.leadPct,
      }
    }),
  }))
}
