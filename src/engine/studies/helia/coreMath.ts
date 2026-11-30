import { computeDamageMultiplier } from '@/engine/mitigation'
import {
  HELIA_CONVERSION_RATE,
  HELIA_MAX_LEVEL,
  HELIA_POSITIONING_CONFIGS,
  type HeliaFightSizeMode,
  type HeliaPositioningMode,
  resolvePositioningUptimeMult,
} from './constants'

export interface HeliaInput {
  level: number
  preMitigationDamage: number
  targetResistance: number
  healShieldPowerPct: number
  grievousWoundsPct: number
  preMitigationDps: number
  baseProcCooldownSec: number
  abilityHaste: number
  /** Percentage of spells/poke that land on enemy champions (0..100, default 100). Applied before Soul Charges cap. */
  spellHitRatePct?: number
  /** High-level teamfight positioning pressure preset (default 'free_poke' = 100% uptime). */
  positioning?: HeliaPositioningMode
  /** Fight size preset controlling average enemies hit by AoE / multi-target spells (default 'lane' = 1.0x). */
  fightSize?: HeliaFightSizeMode
  /** Optional champion attack range used to scale positioning zoning penalty for short-range supports. */
  attackRange?: number
}

export interface HeliaCurvePoint {
  preDamage: number
  effectiveHeal: number
  x: number
  y: number
}

export interface HeliaAnalysisResult {
  // Core parameters & linear values
  level: number
  spellHitRatePct: number
  positioning: HeliaPositioningMode
  combatReliabilityPct: number
  effectivePreMitigationDamage: number
  effectivePreMitigationDps: number
  maxSoulCharges: number
  damageCapThreshold: number
  damageRemainingToCap: number
  postMitDamageAtCap: number
  rawSoulCharges: number
  storedSoulCharges: number
  overcapWasteCharges: number
  capUtilizationPct: number
  isSaturated: boolean
  effectiveHeal: number
  uncappedEffectiveHeal: number
  postMitigationDamage: number
  healToPostMitDamagePct: number

  // Logarithmic analysis
  lnEffectiveHeal: number
  log10EffectiveHeal: number
  log10PreDamage: number
  log10DamageCap: number
  damageElasticity: number
  hspMarginalLogGainNext10Pct: number
  hspMarginalRelGainNext10Pct: number
  resistAdvantageNats: number
  resistAdvantageDb: number
  saturationRatioRho: number
  logSaturationIndex: number
  logEfficiencyPct: number

  // Sustained fight cadence & Ability Haste breakpoint
  effectiveProcCooldownSec: number
  cyclePreDamage: number
  cycleStoredCharges: number
  cycleOvercapWaste: number
  cycleEffectiveHeal: number
  sustainedHps: number
  maxNoWasteIntervalSec: number
  recommendedMinAhForNoWaste: number

  // Pre-computed SVG polylines (viewBox 0 0 460 180)
  linearPolyline: string
  logLogPolyline: string
  linearCurrentPt: { x: number; y: number }
  linearCapPt: { x: number; y: number }
  logLogCurrentPt: { x: number; y: number }
  logLogCapPt: { x: number; y: number }
  linearMaxX: number
  linearMaxY: number
  logMaxX: number
  logMaxY: number
}

const round2 = (v: number) => Math.round(v * 100) / 100
const round3 = (v: number) => Math.round(v * 1000) / 1000

/**
 * Exact Soul Charges cap by champion level (1..20):
 * C_max(L) = 70 + 10 * L  =>  80 at Lv 1 (266.67 D_pre), 250 at Lv 18 (833.33 D_pre), 270 at Lv 20 (900 D_pre).
 */
export function computeHeliaMaxCharges(level: number): number {
  const lvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(Number.isFinite(level) ? level : 1)))
  return 70 + 10 * lvl
}

/**
 * Full mathematical & logarithmic analysis of Echoes of Helia's Soul Siphon passive.
 */
export function computeHeliaAnalysis(input: HeliaInput): HeliaAnalysisResult {
  const level = Math.max(
    1,
    Math.min(HELIA_MAX_LEVEL, Math.round(Number.isFinite(input.level) ? input.level : 1)),
  )
  const preDmg = Math.max(
    0,
    Number.isFinite(input.preMitigationDamage) ? input.preMitigationDamage : 0,
  )
  const targetRes = Math.max(
    -50,
    Number.isFinite(input.targetResistance) ? input.targetResistance : 0,
  )
  const hsp =
    Math.max(0, Number.isFinite(input.healShieldPowerPct) ? input.healShieldPowerPct : 0) / 100
  const gw = Math.max(
    0,
    Math.min(0.9, (Number.isFinite(input.grievousWoundsPct) ? input.grievousWoundsPct : 0) / 100),
  )
  const preDps = Math.max(1, Number.isFinite(input.preMitigationDps) ? input.preMitigationDps : 1)
  const baseCd = Math.max(
    0.5,
    Number.isFinite(input.baseProcCooldownSec) ? input.baseProcCooldownSec : 6,
  )
  const ah = Math.max(0, Number.isFinite(input.abilityHaste) ? input.abilityHaste : 0)

  const spellHitRatePct = Math.max(
    0,
    Math.min(
      100,
      input.spellHitRatePct !== undefined && Number.isFinite(input.spellHitRatePct)
        ? input.spellHitRatePct
        : 100,
    ),
  )
  const positioning: HeliaPositioningMode =
    input.positioning && input.positioning in HELIA_POSITIONING_CONFIGS
      ? input.positioning
      : 'free_poke'
  const posCfg = HELIA_POSITIONING_CONFIGS[positioning]
  const posUptimeMult = resolvePositioningUptimeMult(positioning, input.attackRange)
  const combatReliabilityFactor = (spellHitRatePct / 100) * posUptimeMult

  // Apply hit rate & positioning uptime BEFORE the Soul Charges cap so missed spells
  // accurately absorb overcap waste first rather than linearly scaling post-cap healing.
  const effectivePreDmg = preDmg * combatReliabilityFactor
  const effectivePreDps = preDps * combatReliabilityFactor

  const maxSoulCharges = computeHeliaMaxCharges(level)
  const damageCapThreshold = maxSoulCharges / HELIA_CONVERSION_RATE
  const healMult = (1 + hsp) * (1 - gw)

  const rawSoulCharges = effectivePreDmg * HELIA_CONVERSION_RATE
  const storedSoulCharges = Math.min(maxSoulCharges, rawSoulCharges)
  const overcapWasteCharges = Math.max(0, rawSoulCharges - maxSoulCharges)
  const capUtilizationPct = maxSoulCharges > 0 ? (storedSoulCharges / maxSoulCharges) * 100 : 0
  const isSaturated = rawSoulCharges >= maxSoulCharges

  const effectiveHeal = storedSoulCharges * healMult
  const uncappedEffectiveHeal = rawSoulCharges * healMult

  const resistMult = computeDamageMultiplier(targetRes)
  const postMitigationDamage = effectivePreDmg * resistMult
  const damageRemainingToCap = Math.max(0, damageCapThreshold - effectivePreDmg)
  const postMitDamageAtCap = damageCapThreshold * resistMult
  const healToPostMitDamagePct =
    postMitigationDamage > 0 ? (effectiveHeal / postMitigationDamage) * 100 : 0

  // Logarithmic metrics
  const lnEffectiveHeal = Math.log(1 + effectiveHeal)
  const log10EffectiveHeal = Math.log10(1 + effectiveHeal)
  const log10PreDamage = Math.log10(1 + effectivePreDmg)
  const log10DamageCap = Math.log10(1 + damageCapThreshold)

  // Elasticity: d(ln H) / d(ln D_pre) = 1 below cap, 0 at/above cap (and 0 if D_pre = 0)
  const damageElasticity = effectivePreDmg > 0 && rawSoulCharges < maxSoulCharges ? 1.0 : 0.0

  // Diminishing log-return of adding +10% Heal & Shield Power
  const hspMarginalLogGainNext10Pct = Math.log((1 + hsp + 0.1) / (1 + hsp))
  const hspMarginalRelGainNext10Pct = ((1 + hsp + 0.1) / (1 + hsp) - 1) * 100

  // Pre-mitigation immunity advantage over target resistance R_eff:
  // H_eff / D_post scales by (1 + R_eff / 100) for R_eff >= 0
  const invResistFactor = resistMult > 0 ? 1 / resistMult : 1
  const resistAdvantageNats = Math.log(Math.max(0.01, invResistFactor))
  const resistAdvantageDb = 10 * Math.log10(Math.max(0.01, invResistFactor))

  // Saturation ratio rho = (0.30 * D_pre_eff) / C_max(L)
  const saturationRatioRho = maxSoulCharges > 0 ? rawSoulCharges / maxSoulCharges : 0
  const logSaturationIndex = Math.log(1 + saturationRatioRho)
  const logEfficiencyPct =
    uncappedEffectiveHeal > 0
      ? (Math.log(1 + effectiveHeal) / Math.log(1 + uncappedEffectiveHeal)) * 100
      : 100

  // Sustained cadence / Ability Haste breakpoint
  const effectiveProcCooldownSec = (baseCd / (1 + ah / 100)) * posCfg.procCadenceDelayMult
  const cyclePreDamage = effectivePreDps * effectiveProcCooldownSec
  const cycleRawCharges = cyclePreDamage * HELIA_CONVERSION_RATE
  const cycleStoredCharges = Math.min(maxSoulCharges, cycleRawCharges)
  const cycleOvercapWaste = Math.max(0, cycleRawCharges - maxSoulCharges)
  const cycleEffectiveHeal = cycleStoredCharges * healMult
  const sustainedHps =
    effectiveProcCooldownSec > 0 ? cycleEffectiveHeal / effectiveProcCooldownSec : 0

  const maxNoWasteIntervalSec =
    effectivePreDps > 0 ? damageCapThreshold / effectivePreDps : Number.POSITIVE_INFINITY
  // Solve (baseCd / (1 + AH/100)) * procDelay <= maxNoWasteIntervalSec
  const recommendedMinAhForNoWaste = Number.isFinite(maxNoWasteIntervalSec)
    ? Math.max(
        0,
        Math.ceil(
          ((baseCd * posCfg.procCadenceDelayMult) / Math.max(0.05, maxNoWasteIntervalSec) - 1) *
            100,
        ),
      )
    : 0

  // SVG chart geometry (viewBox 0 0 460 180)
  const plotL = 42
  const plotR = 446
  const plotT = 14
  const plotB = 152
  const plotW = plotR - plotL
  const plotH = plotB - plotT

  const linearMaxX = Math.max(
    1200,
    Math.ceil(Math.max(preDmg, damageCapThreshold * 1.4) / 200) * 200,
  )
  const maxPossibleHeal = maxSoulCharges * healMult
  const linearMaxY = Math.max(100, Math.ceil((maxPossibleHeal * 1.15) / 25) * 25)

  const mapLinX = (d: number) =>
    round2(plotL + (Math.min(linearMaxX, Math.max(0, d)) / linearMaxX) * plotW)
  const mapLinY = (h: number) =>
    round2(plotB - (Math.min(linearMaxY, Math.max(0, h)) / linearMaxY) * plotH)

  const linSamples = [
    0,
    damageCapThreshold * 0.25,
    damageCapThreshold * 0.5,
    damageCapThreshold * 0.75,
    damageCapThreshold,
    linearMaxX,
  ]
  const linearPolyline = linSamples
    .map((d) => {
      const h = Math.min(maxSoulCharges, d * HELIA_CONVERSION_RATE) * healMult
      return `${mapLinX(d)},${mapLinY(h)}`
    })
    .join(' ')

  const linearCurrentPt = { x: mapLinX(effectivePreDmg), y: mapLinY(effectiveHeal) }
  const linearCapPt = { x: mapLinX(damageCapThreshold), y: mapLinY(maxPossibleHeal) }

  // Log-Log chart: X = log10(1 + D_pre) from 0..logMaxX, Y = log10(1 + H_eff) from 0..logMaxY
  const logMaxX = Math.max(3.3, Math.ceil(Math.log10(1 + linearMaxX) * 10) / 10)
  const logMaxY = Math.max(2.6, Math.ceil(Math.log10(1 + linearMaxY) * 10) / 10)

  const mapLogX = (d: number) =>
    round2(plotL + (Math.min(logMaxX, Math.log10(1 + Math.max(0, d))) / logMaxX) * plotW)
  const mapLogY = (h: number) =>
    round2(plotB - (Math.min(logMaxY, Math.log10(1 + Math.max(0, h))) / logMaxY) * plotH)

  const logSteps = 32
  const logPts: string[] = []
  for (let i = 0; i <= logSteps; i++) {
    const lx = (i / logSteps) * logMaxX
    const d = 10 ** lx - 1
    const h = Math.min(maxSoulCharges, d * HELIA_CONVERSION_RATE) * healMult
    logPts.push(`${mapLogX(d)},${mapLogY(h)}`)
  }
  const logLogPolyline = logPts.join(' ')
  const logLogCurrentPt = { x: mapLogX(effectivePreDmg), y: mapLogY(effectiveHeal) }
  const logLogCapPt = { x: mapLogX(damageCapThreshold), y: mapLogY(maxPossibleHeal) }

  return {
    level,
    spellHitRatePct: round2(spellHitRatePct),
    positioning,
    combatReliabilityPct: round2(combatReliabilityFactor * 100),
    effectivePreMitigationDamage: round2(effectivePreDmg),
    effectivePreMitigationDps: round2(effectivePreDps),
    maxSoulCharges: round2(maxSoulCharges),
    damageCapThreshold: round2(damageCapThreshold),
    damageRemainingToCap: round2(damageRemainingToCap),
    postMitDamageAtCap: round2(postMitDamageAtCap),
    rawSoulCharges: round2(rawSoulCharges),
    storedSoulCharges: round2(storedSoulCharges),
    overcapWasteCharges: round2(overcapWasteCharges),
    capUtilizationPct: round2(capUtilizationPct),
    isSaturated,
    effectiveHeal: round2(effectiveHeal),
    uncappedEffectiveHeal: round2(uncappedEffectiveHeal),
    postMitigationDamage: round2(postMitigationDamage),
    healToPostMitDamagePct: round2(healToPostMitDamagePct),

    lnEffectiveHeal: round3(lnEffectiveHeal),
    log10EffectiveHeal: round3(log10EffectiveHeal),
    log10PreDamage: round3(log10PreDamage),
    log10DamageCap: round3(log10DamageCap),
    damageElasticity,
    hspMarginalLogGainNext10Pct: round3(hspMarginalLogGainNext10Pct),
    hspMarginalRelGainNext10Pct: round2(hspMarginalRelGainNext10Pct),
    resistAdvantageNats: round3(resistAdvantageNats),
    resistAdvantageDb: round2(resistAdvantageDb),
    saturationRatioRho: round3(saturationRatioRho),
    logSaturationIndex: round3(logSaturationIndex),
    logEfficiencyPct: round2(logEfficiencyPct),

    effectiveProcCooldownSec: round2(effectiveProcCooldownSec),
    cyclePreDamage: round2(cyclePreDamage),
    cycleStoredCharges: round2(cycleStoredCharges),
    cycleOvercapWaste: round2(cycleOvercapWaste),
    cycleEffectiveHeal: round2(cycleEffectiveHeal),
    sustainedHps: round2(sustainedHps),
    maxNoWasteIntervalSec: Number.isFinite(maxNoWasteIntervalSec)
      ? round2(maxNoWasteIntervalSec)
      : 999,
    recommendedMinAhForNoWaste,

    linearPolyline,
    logLogPolyline,
    linearCurrentPt,
    linearCapPt,
    logLogCurrentPt,
    logLogCapPt,
    linearMaxX,
    linearMaxY,
    logMaxX,
    logMaxY,
  }
}
