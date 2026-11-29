import type {
  DamageSplitDisplay,
  HybridPenGainInput,
  MitigationResult,
  ResistanceModifiers,
} from './types'

/**
 * Computes effective resistance using Riot's exact 4-step order:
 * 1. Flat resistance reduction (flat shred) — CAN reduce below 0.
 * 2. Percentage resistance reduction (% shred) — multiplicative, only applies if R > 0.
 * 3. Percentage penetration (% pen) — multiplicative, only applies if R > 0.
 * 4. Flat penetration / Lethality — only applies if R > 0, NEVER reduces below 0.
 */
export function computeEffectiveResistance(
  baseResistance: number,
  modifiers: ResistanceModifiers = {},
): MitigationResult {
  const safeBase = Number.isFinite(baseResistance) ? baseResistance : 0
  const flatShred = Math.max(0, modifiers.flatShred ?? 0)

  // Step 1: Flat shred (may go negative)
  const afterFlatShred = safeBase - flatShred

  // Step 2: % shred (multiplicative, ignored if resistance <= 0)
  let afterPercentShred = afterFlatShred
  if (afterPercentShred > 0 && modifiers.percentShreds && modifiers.percentShreds.length > 0) {
    let mult = 1
    for (const s of modifiers.percentShreds) {
      const clamped = Math.max(0, Math.min(1, s))
      mult *= 1 - clamped
    }
    afterPercentShred = afterFlatShred * mult
  }

  // Step 3: % penetration (multiplicative, ignored if resistance <= 0)
  let afterPercentPen = afterPercentShred
  if (afterPercentPen > 0 && modifiers.percentPens && modifiers.percentPens.length > 0) {
    let mult = 1
    for (const p of modifiers.percentPens) {
      const clamped = Math.max(0, Math.min(1, p))
      mult *= 1 - clamped
    }
    afterPercentPen = afterPercentShred * mult
  }

  // Step 4: Flat penetration / Lethality (ignored if <= 0, clamped at 0)
  const flatPen = Math.max(0, modifiers.flatPen ?? 0)
  let effectiveResistance = afterPercentPen
  if (effectiveResistance > 0 && flatPen > 0) {
    effectiveResistance = Math.max(0, effectiveResistance - flatPen)
  }

  const damageMultiplier = computeDamageMultiplier(effectiveResistance)

  return {
    baseResistance: safeBase,
    afterFlatShred,
    afterPercentShred,
    afterPercentPen,
    effectiveResistance,
    damageMultiplier,
  }
}

/**
 * Riot damage multiplier for any effective resistance R_eff:
 * - R_eff >= 0: 100 / (100 + R_eff)
 * - R_eff <  0: 2 - 100 / (100 - R_eff)
 */
export function computeDamageMultiplier(effectiveResistance: number): number {
  if (!Number.isFinite(effectiveResistance)) {
    return 1
  }
  if (effectiveResistance >= 0) {
    return 100 / (100 + effectiveResistance)
  }
  return 2 - 100 / (100 - effectiveResistance)
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function computeEffectiveResistanceValue(
  baseResistance: number,
  flatShred = 0,
  percentShred = 0,
  percentPen = 0,
  flatPen = 0,
): number {
  return computeEffectiveResistance(baseResistance, {
    flatShred,
    ...(percentShred > 0 ? { percentShreds: [percentShred] } : {}),
    ...(percentPen > 0 ? { percentPens: [percentPen] } : {}),
    flatPen,
  }).effectiveResistance
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function computeMitigationMultiplier(
  baseResistance: number,
  flatShred = 0,
  percentShred = 0,
  percentPen = 0,
  flatPen = 0,
): number {
  return computeEffectiveResistance(baseResistance, {
    flatShred,
    ...(percentShred > 0 ? { percentShreds: [percentShred] } : {}),
    ...(percentPen > 0 ? { percentPens: [percentPen] } : {}),
    flatPen,
  }).damageMultiplier
}

/**
 * Computes exact normalized physical, magic, and true damage fractions (f_p, f_m, f_t)
 * and display percentages summing to 100%.
 */
export function computeDamageSplit(
  physicalAmount: number,
  magicAmount: number,
  trueAmount: number,
): DamageSplitDisplay {
  const p = Math.max(0, physicalAmount)
  const m = Math.max(0, magicAmount)
  const t = Math.max(0, trueAmount)
  const sum = p + m + t

  if (sum <= 0) {
    return { fp: 1, fm: 0, ft: 0, physicalPct: 100, magicPct: 0, truePct: 0 }
  }

  const fp = p / sum
  const fm = m / sum
  const ft = t / sum
  const physicalPct = Math.round(fp * 1000) / 10
  const magicPct = Math.round(fm * 1000) / 10
  const truePct = Math.max(0, Math.round((100 - physicalPct - magicPct) * 10) / 10)

  return { fp, fm, ft, physicalPct, magicPct, truePct }
}

/**
 * Hybrid damage profile penetration gain:
 * G(p%) = f_p * (100 + R) / (100 + R * (1 - p%)) + (1 - f_p)
 *
 * When flatPen > 0 is also provided, the penetrated resistance is max(0, R * (1 - p%) - flatPen).
 * When R <= 0, penetration does not apply so G(p%) = 1.
 */
export function computeHybridPenGain(input: HybridPenGainInput): number {
  const R = input.resistance
  const p = Math.max(0, Math.min(1, input.percentPen))
  const fp = Math.max(0, Math.min(1, input.damageShare))
  const flatPen = Math.max(0, input.flatPen ?? 0)

  if (R <= 0 || fp === 0 || (p === 0 && flatPen === 0)) {
    return 1
  }

  const penetratedR = Math.max(0, R * (1 - p) - flatPen)
  const ratio = (100 + R) / (100 + penetratedR)
  return fp * ratio + (1 - fp)
}

/**
 * Solves analytically for the critical resistance R* where a %pen item with
 * penetration p% and hybrid share f_p achieves a target multiplicative gain `targetGain`:
 *
 *   f_p * (100 + R*) / (100 + R*(1 - p%)) + (1 - f_p) = targetGain
 */
export function solveCriticalResistance(
  percentPen: number,
  damageShare: number,
  targetGain: number,
): number {
  const p = Math.max(0, Math.min(0.99, percentPen))
  const fp = Math.max(0.01, Math.min(1, damageShare))
  if (targetGain <= 1 || p <= 0) {
    return 0
  }

  const k = (targetGain - (1 - fp)) / fp
  if (k <= 1) {
    return 0
  }
  const maxPossibleK = 1 / (1 - p)
  if (k >= maxPossibleK) {
    return Number.POSITIVE_INFINITY
  }

  return (100 * (k - 1)) / (1 - k * (1 - p))
}
