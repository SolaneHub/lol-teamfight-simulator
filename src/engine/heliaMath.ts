import type { Champion } from '@/types'
import { calculateStatForLevel } from '@/services/draft/draftService'
import { calculateSpellDamage } from '@/services/champions/spellCalculatorService'
import { computeDamageMultiplier } from './mitigation'

/**
 * Echoes of Helia (Item 6620 — Patch 16.18.1 DDragon):
 * UNIQUE Passive — Soul Siphon:
 * Gain 30% of pre-mitigation damage dealt to champions as Soul Charges
 * (cap C_max(L) = 70 + 10 * L for L in [1, 20]: 80 at Lv 1 up to 270 at Lv 20,
 * requiring (70 + 10 * L) / 0.30 = 266.67 – 900 pre-mitigation damage for full charges).
 * Healing or Shielding an ally consumes all Soul Charges to restore Health
 * (amplified by Heal & Shield Power and reduced by Grievous Wounds).
 */
export const HELIA_CONVERSION_RATE = 0.3
export const HELIA_MIN_CAP = 80
export const HELIA_MAX_CAP = 270
export const HELIA_MAX_LEVEL = 20

export interface HeliaInput {
  level: number
  preMitigationDamage: number
  targetResistance: number
  healShieldPowerPct: number
  grievousWoundsPct: number
  preMitigationDps: number
  baseProcCooldownSec: number
  abilityHaste: number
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

  const maxSoulCharges = computeHeliaMaxCharges(level)
  const damageCapThreshold = maxSoulCharges / HELIA_CONVERSION_RATE
  const healMult = (1 + hsp) * (1 - gw)

  const rawSoulCharges = preDmg * HELIA_CONVERSION_RATE
  const storedSoulCharges = Math.min(maxSoulCharges, rawSoulCharges)
  const overcapWasteCharges = Math.max(0, rawSoulCharges - maxSoulCharges)
  const capUtilizationPct = maxSoulCharges > 0 ? (storedSoulCharges / maxSoulCharges) * 100 : 0
  const isSaturated = rawSoulCharges >= maxSoulCharges

  const effectiveHeal = storedSoulCharges * healMult
  const uncappedEffectiveHeal = rawSoulCharges * healMult

  const resistMult = computeDamageMultiplier(targetRes)
  const postMitigationDamage = preDmg * resistMult
  const damageRemainingToCap = Math.max(0, damageCapThreshold - preDmg)
  const postMitDamageAtCap = damageCapThreshold * resistMult
  const healToPostMitDamagePct =
    postMitigationDamage > 0 ? (effectiveHeal / postMitigationDamage) * 100 : 0

  // Logarithmic metrics
  const lnEffectiveHeal = Math.log(1 + effectiveHeal)
  const log10EffectiveHeal = Math.log10(1 + effectiveHeal)
  const log10PreDamage = Math.log10(1 + preDmg)
  const log10DamageCap = Math.log10(1 + damageCapThreshold)

  // Elasticity: d(ln H) / d(ln D_pre) = 1 below cap, 0 at/above cap (and 0 if D_pre = 0)
  const damageElasticity = preDmg > 0 && rawSoulCharges < maxSoulCharges ? 1.0 : 0.0

  // Diminishing log-return of adding +10% Heal & Shield Power
  const hspMarginalLogGainNext10Pct = Math.log((1 + hsp + 0.1) / (1 + hsp))
  const hspMarginalRelGainNext10Pct = ((1 + hsp + 0.1) / (1 + hsp) - 1) * 100

  // Pre-mitigation immunity advantage over target resistance R_eff:
  // H_eff / D_post scales by (1 + R_eff / 100) for R_eff >= 0
  const invResistFactor = resistMult > 0 ? 1 / resistMult : 1
  const resistAdvantageNats = Math.log(Math.max(0.01, invResistFactor))
  const resistAdvantageDb = 10 * Math.log10(Math.max(0.01, invResistFactor))

  // Saturation ratio rho = (0.30 * D_pre) / C_max(L)
  const saturationRatioRho = maxSoulCharges > 0 ? rawSoulCharges / maxSoulCharges : 0
  const logSaturationIndex = Math.log(1 + saturationRatioRho)
  const logEfficiencyPct =
    uncappedEffectiveHeal > 0
      ? (Math.log(1 + effectiveHeal) / Math.log(1 + uncappedEffectiveHeal)) * 100
      : 100

  // Sustained cadence / Ability Haste breakpoint
  const effectiveProcCooldownSec = baseCd / (1 + ah / 100)
  const cyclePreDamage = preDps * effectiveProcCooldownSec
  const cycleRawCharges = cyclePreDamage * HELIA_CONVERSION_RATE
  const cycleStoredCharges = Math.min(maxSoulCharges, cycleRawCharges)
  const cycleOvercapWaste = Math.max(0, cycleRawCharges - maxSoulCharges)
  const cycleEffectiveHeal = cycleStoredCharges * healMult
  const sustainedHps =
    effectiveProcCooldownSec > 0 ? cycleEffectiveHeal / effectiveProcCooldownSec : 0

  const maxNoWasteIntervalSec = damageCapThreshold / preDps
  // Solve baseCd / (1 + AH/100) <= maxNoWasteIntervalSec  =>  AH >= (baseCd / maxNoWasteIntervalSec - 1) * 100
  const recommendedMinAhForNoWaste = Math.max(
    0,
    Math.ceil((baseCd / Math.max(0.05, maxNoWasteIntervalSec) - 1) * 100),
  )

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

  const linearCurrentPt = { x: mapLinX(preDmg), y: mapLinY(effectiveHeal) }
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
    const d = Math.pow(10, lx) - 1
    const h = Math.min(maxSoulCharges, d * HELIA_CONVERSION_RATE) * healMult
    logPts.push(`${mapLogX(d)},${mapLogY(h)}`)
  }
  const logLogPolyline = logPts.join(' ')
  const logLogCurrentPt = { x: mapLogX(preDmg), y: mapLogY(effectiveHeal) }
  const logLogCapPt = { x: mapLogX(damageCapThreshold), y: mapLogY(maxPossibleHeal) }

  return {
    level,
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
    maxNoWasteIntervalSec: round2(maxNoWasteIntervalSec),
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

export type HeliaVerdict = 'BUILD' | 'SITUATIONAL' | 'SKIP'

export interface HeliaChampionProfile {
  championId: string
  championName: string
  canTriggerNatively: boolean
  usesMana: boolean
  isEnchanterOrMage: boolean
  procSpellKey: 'Q' | 'W' | 'E' | 'R' | null
  procSpellName: string | null
  baseProcCooldownSec: number
  estimatedPreMitDps: number
  estimatedCyclePreDamage: number
  attackRange: number
  pokeReliability: number // 0.25..1.0 safe damage uptime factor
  kitNote: string
}

export interface HeliaFitEvaluation {
  verdict: HeliaVerdict
  score: number // 0..100
  headline: string
  reasons: string[]
}

interface CuratedHeliaSpec {
  spellIdx: 0 | 1 | 2 | 3
  overrideRankCds?: [number, number, number, number, number]
  aaUptime?: number
  pokeReliability: number
  kitNote: string
}

const CURATED_HELIA_CHAMPIONS: Record<string, CuratedHeliaSpec> = {
  Sona: {
    spellIdx: 1,
    overrideRankCds: [10, 9, 8, 7, 6.2],
    pokeReliability: 0.95,
    kitNote: 'Auto-targeted Q + frequent W aura shields make Sona a premier Helia user.',
  },
  Nami: {
    spellIdx: 1,
    pokeReliability: 0.95,
    kitNote:
      'W bounces deal damage and heal in one cast; E procs on allies also grant Soul Charges.',
  },
  Milio: {
    spellIdx: 2,
    overrideRankCds: [9, 8, 7, 6.5, 6],
    pokeReliability: 0.92,
    kitNote: 'Passive burn on shielded/empowered allies generates safe pre-mitigation damage.',
  },
  Karma: {
    spellIdx: 2,
    pokeReliability: 0.9,
    kitNote: 'High Q/RQ poke DPS paired with low-CD E shield produces strong early/mid HPS.',
  },
  Senna: {
    spellIdx: 0,
    overrideRankCds: [11, 10, 9, 8, 7.5],
    aaUptime: 0.85,
    pokeReliability: 0.9,
    kitNote:
      '600+ range AAs rapidly stack Soul Charges and reduce Q cooldown for high-value procs.',
  },
  Ivern: {
    spellIdx: 2,
    pokeReliability: 0.85,
    kitNote: 'Low-CD E shield + Daisy/W on-hit damage cycles Soul Charges reliably.',
  },
  Lulu: {
    spellIdx: 2,
    pokeReliability: 0.8,
    kitNote: 'Reliable E shield cadence, though E is often held defensively rather than poked.',
  },
  Soraka: {
    spellIdx: 1,
    pokeReliability: 0.7,
    kitNote: 'W scales from 6s (Rank 1) down to 2s (Rank 5), rewarding Q poke uptime.',
  },
  Janna: {
    spellIdx: 2,
    pokeReliability: 0.65,
    kitNote:
      'Moderate W poke and longer E cooldown (16s→12s); often prefers Moonstone or Redemption.',
  },
  Seraphine: {
    spellIdx: 1,
    pokeReliability: 0.88,
    kitNote: 'High Q/E poke DPS, but 22s base W cooldown causes heavy Soul Charge overcap.',
  },
  Lux: {
    spellIdx: 1,
    pokeReliability: 0.85,
    kitNote: 'High burst/poke easily overcaps charges before W can discharge them.',
  },
  Yuumi: {
    spellIdx: 2,
    pokeReliability: 0.72,
    kitNote: 'Safe Q poke while attached, but lower pre-mitigation DPS limits charge fill.',
  },
  Renata: {
    spellIdx: 2,
    pokeReliability: 0.72,
    kitNote: 'E shields allies while poking, but moderate cooldowns limit sustained HPS.',
  },
  Taric: {
    spellIdx: 0,
    overrideRankCds: [4.5, 4, 3.5, 3, 3],
    pokeReliability: 0.52,
    kitNote: 'Spammable Q heal in melee skirmishes, but 150 range severely limits poke uptime.',
  },
  Rakan: {
    spellIdx: 2,
    overrideRankCds: [16, 14.5, 13, 12, 11],
    pokeReliability: 0.55,
    kitNote: 'Short 300 range and engage-focused kit make consistent poke cycling difficult.',
  },
  Bard: {
    spellIdx: 1,
    overrideRankCds: [16, 15, 14, 13, 12],
    aaUptime: 0.65,
    pokeReliability: 0.8,
    kitNote: 'Strong meep poke damage, but slow W shrine charge rate limits proc frequency.',
  },
  Orianna: {
    spellIdx: 2,
    pokeReliability: 0.88,
    kitNote: 'High Q/W poke DPS with E shield; viable in support setups but competes with full AP.',
  },
  Kayle: {
    spellIdx: 1,
    aaUptime: 0.7,
    pokeReliability: 0.75,
    kitNote: 'Long W cooldown (15s) causes overcap; scales far better with carry items.',
  },
  Nidalee: {
    spellIdx: 2,
    pokeReliability: 0.75,
    kitNote: 'Long-range spear poke + E heal, but 12s E cooldown limits fight HPS.',
  },
  Morgana: {
    spellIdx: 2,
    pokeReliability: 0.78,
    kitNote: 'Black Shield has a very long cooldown (26s→16s), severely throttling Helia procs.',
  },
}

const ALLY_HEAL_SHIELD_REGEX =
  /(?:heal|shield|restore)s?[^.]{0,60}(?:ally|allied|allies)|(?:ally|allied|allies)[^.]{0,60}(?:heal|shield|restore)/i

export interface HeliaBuildBonusStats {
  bonusAp: number
  bonusHsp: number
  bonusAh: number
  bonusAsPct: number
  onHitMagicDmg: number
  totalBmrPct: number
  moonstoneMult: number
}

/**
 * Computes exact Patch 16.18.1 stats contributed by Echoes of Helia + selected support items.
 */
export function computeHeliaBuildStats(
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): HeliaBuildBonusStats {
  const questItem = synergies.supportQuestItem ?? 'none'
  let totalBmrPct = 125 // Echoes of Helia (6620)
  if (questItem !== 'none') totalBmrPct += 75
  if (synergies.moonstoneRenewer) totalBmrPct += 125
  if (synergies.diademOfSongs) totalBmrPct += 100
  if (synergies.staffOfFlowingWater) totalBmrPct += 125
  if (synergies.ardentCenser) totalBmrPct += 125
  if (synergies.dawncore) totalBmrPct += 100

  let bonusAp = 35 // Echoes of Helia (6620)
  if (synergies.moonstoneRenewer) bonusAp += 25
  if (synergies.staffOfFlowingWater) bonusAp += 75 // 35 base + 40 Rapids
  if (synergies.ardentCenser) bonusAp += 45
  if (synergies.dawncore) bonusAp += 45 + (totalBmrPct / 100) * 15 // First Light (16.23.1): +15 AP / 100% BMR

  let bonusHsp = 0
  if (synergies.diademOfSongs) bonusHsp += 16 // 8% base + ~8% Harmony
  if (synergies.staffOfFlowingWater) bonusHsp += 10
  if (synergies.ardentCenser) bonusHsp += 10
  if (synergies.dawncore) bonusHsp += 16 + (totalBmrPct / 100) * 2 // First Light: +2% HSP / 100% BMR

  let bonusAh = 0
  if (synergies.moonstoneRenewer) bonusAh += 20
  if (synergies.staffOfFlowingWater) bonusAh += 25 // 10 base + 15 Rapids

  const bonusAsPct = synergies.ardentCenser ? 25 : 0
  const onHitMagicDmg = synergies.ardentCenser ? 20 : 0
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0

  return {
    bonusAp: round2(bonusAp),
    bonusHsp: round2(bonusHsp),
    bonusAh,
    bonusAsPct,
    onHitMagicDmg,
    totalBmrPct,
    moonstoneMult,
  }
}

/**
 * Computes realistic Q/W/E/R spell ranks for a champion at level L (1..20),
 * prioritizing the champion's primary slot (e.g., their ally-proc spell or Q).
 */
export function computeSpellRanksForLevel(
  level: number,
  primaryIdx: 0 | 1 | 2 | 3 = 0,
): { q: number; w: number; e: number; r: number } {
  const lvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const primaryRank = lvl <= 3 ? 1 : lvl === 4 ? 2 : lvl <= 6 ? 3 : lvl <= 8 ? 4 : 5
  const secondaryRank = lvl < 2 ? 0 : lvl < 8 ? 1 : lvl < 10 ? 2 : lvl < 12 ? 3 : lvl === 12 ? 4 : 5
  const tertiaryRank = lvl < 3 ? 0 : lvl < 14 ? 1 : lvl < 15 ? 2 : lvl < 17 ? 3 : lvl === 17 ? 4 : 5
  const rRank = lvl < 6 ? 0 : lvl < 11 ? 1 : lvl < 16 ? 2 : 3

  const ranks = [0, 0, 0]
  const p = primaryIdx < 3 ? primaryIdx : 0
  const others = [0, 1, 2].filter((i) => i !== p)
  ranks[p] = primaryRank
  ranks[others[0]!] = secondaryRank
  ranks[others[1]!] = tertiaryRank

  return { q: ranks[0]!, w: ranks[1]!, e: ranks[2]!, r: rRank }
}

/**
 * Computes real pre-mitigation DPS for any DDragon champion at level L using
 * `calculateSpellDamage` on unlocked Q/W/E spells (at their real level-scaled ranks)
 * plus realistic auto-attack weaving with Echoes of Helia + active synergy item stats.
 */
export function computeRealChampionPreMitDps(
  champion: Champion,
  level: number,
  abilityHaste: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  primarySpellIdx: 0 | 1 | 2 | 3 = 0,
  aaUptimeOverride?: number,
): number {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  const buildStats = computeHeliaBuildStats(synergies)
  const totalAh = Math.max(0, abilityHaste + buildStats.bonusAh)
  const cdrDiv = 1 + totalAh / 100

  const baseAd = calculateStatForLevel(
    champion.stats.attackdamage,
    champion.stats.attackdamageperlevel,
    statLvl,
  )
  const baseHp = calculateStatForLevel(champion.stats.hp, champion.stats.hpperlevel, statLvl)
  const baseAs = Math.max(0.4, champion.stats.attackspeed || 0.625)
  const lvlAsBonusPct =
    champion.stats.attackspeedperlevel * (statLvl - 1) * (0.7025 + 0.0175 * (statLvl - 1))
  const attackSpeed = Math.min(2.5, baseAs * (1 + (lvlAsBonusPct + buildStats.bonusAsPct) / 100))

  const spellRanks = computeSpellRanksForLevel(safeLvl, primarySpellIdx)
  const rankArr = [spellRanks.q, spellRanks.w, spellRanks.e]
  const spellKeys: Array<'Q' | 'W' | 'E'> = ['Q', 'W', 'E']

  let spellDps = 0
  for (let i = 0; i < 3; i++) {
    const rank = rankArr[i]!
    if (rank <= 0) continue
    const sp = champion.spells?.[i]
    if (!sp) continue

    const res = calculateSpellDamage({
      champion,
      action: spellKeys[i]!,
      spellRanks: {
        q: Math.max(1, spellRanks.q),
        w: Math.max(1, spellRanks.w),
        e: Math.max(1, spellRanks.e),
        r: Math.max(1, spellRanks.r),
      },
      attacker: {
        ad: baseAd,
        baseAd,
        ap: buildStats.bonusAp,
        crit: 0,
        level: statLvl,
        hp: baseHp + 400,
        maxHp: baseHp + 400,
        mana: 500,
        armorPen: 0,
        lethality: 0,
        magicPenPercent: 0,
        magicPenFlat: 0,
        adaptiveType: buildStats.bonusAp > baseAd ? 'AP' : 'AD',
      },
      defender: {
        currentHp: 1800,
        maxHp: 2200,
        armor: 80,
        mr: 60,
        blackCleaverStacks: 0,
        vileDecayStacks: 0,
      },
    })

    if (!res.isUtilityOrShield && res.rawDmg > 0) {
      let effectiveRawDmg = res.rawDmg

      // Exact Patch 16.23.1 multi-hit & empowerment adjustments per Enchanter/Support spell:
      // - Nami E (Tidecaller's Blessing): 3 empowered hits attributed to Nami (hitcount = 3)
      if (champion.id === 'Nami' && i === 2) {
        effectiveRawDmg = res.rawDmg * 3
      }
      // - Sona Q (Hymn of Valor): bolt damage + 1 aura empowered attack (+10..30 + 10% AP)
      if (champion.id === 'Sona' && i === 0) {
        const auraBonus = 10 + 5 * (rank - 1) + 0.1 * buildStats.bonusAp
        effectiveRawDmg = res.rawDmg + auraBonus
      }
      // - Karma W (Focused Resolve): initial + tether tick (~1.6x average uptime)
      if (champion.id === 'Karma' && i === 1) {
        effectiveRawDmg = res.rawDmg * 1.6
      }
      // - Morgana W (Tormented Shadow): per-second DoT (~2.5s realistic standing duration)
      if (champion.id === 'Morgana' && i === 1) {
        effectiveRawDmg = res.rawDmg * 2.5
      }
      // - Yuumi Q (Prowling Projectile): empowered missile (+35% over unempowered)
      if (champion.id === 'Yuumi' && i === 0) {
        effectiveRawDmg = res.rawDmg * 1.35
      }
      // - Nidalee Q (Javelin Toss): realistic mid-range spear (~1.8x min damage)
      if (champion.id === 'Nidalee' && i === 0) {
        effectiveRawDmg = res.rawDmg * 1.8
      }

      const cdArr = sp.cooldown ?? []
      const rawCd = cdArr.length > 0 ? cdArr[Math.min(cdArr.length - 1, Math.max(0, rank - 1))]! : 8
      const effCd = Math.max(1.5, (rawCd > 0.5 ? rawCd : 6) / cdrDiv)
      spellDps += effectiveRawDmg / effCd
    }
  }

  // Champion-specific passive / on-hit damage attributed to the support:
  // - Bard Meeps: 35 + chime scaling + 40% AP every ~6s
  if (champion.id === 'Bard') {
    const meepDmg = 35 + Math.floor(safeLvl / 2) * 12 + 0.4 * buildStats.bonusAp
    spellDps += meepDmg / 6
  }
  // - Ivern W (Brushmaker): 20..50 + 30% AP on-hit bonus magic damage on AAs
  const ivernBrushOnHit =
    champion.id === 'Ivern' && spellRanks.w > 0
      ? 20 + 7.5 * (spellRanks.w - 1) + 0.3 * buildStats.bonusAp
      : 0

  const range = champion.stats.attackrange || 125
  const aaUptime = aaUptimeOverride ?? (range >= 450 ? 0.55 : range >= 300 ? 0.42 : 0.35)
  const aaDps = (baseAd + buildStats.onHitMagicDmg + ivernBrushOnHit) * attackSpeed * aaUptime

  const questItem = synergies.supportQuestItem ?? 'none'
  let questDps = 0
  let questAmp = 1.0
  if (questItem === 'zazzak') {
    questDps = (50 + 4 * safeLvl) / 10
  } else if (questItem === 'bloodsong') {
    questDps = (1.5 * baseAd) / 3.5
    questAmp = 1.08
  }

  // Summon Aery offensive pre-mitigation damage (Patch 16.23.1):
  // 10 - 50 based on level + 0.05 AP (+ 0.1 bonus AD), ~3.5s return cadence in skirmish
  let keystoneDps = 0
  if (synergies.summonAery) {
    const aeryHitDmg = 10 + (40 / 17) * (statLvl - 1) + 0.05 * buildStats.bonusAp
    keystoneDps = aeryHitDmg / 3.5
  } else if (synergies.arcaneComet) {
    // Arcane Comet (8229 — Patch 16.23.1):
    // 15 - 100 based on level + 0.05 AP, up to +100% amp at 750 range, CD 20 - 8s (~0.8x with spell hit CDR)
    const cometBase = 15 + (85 / 17) * (statLvl - 1) + 0.05 * buildStats.bonusAp
    const effectivePokeRange = Math.min(750, Math.max(range, range >= 500 ? range + 150 : range))
    const rangeAmp = 1 + Math.min(1, effectivePokeRange / 750)
    const cometCd = (20 - (12 / 17) * (statLvl - 1)) * 0.8
    keystoneDps = (cometBase * rangeAmp) / Math.max(4, cometCd)
  }

  return Math.max(25, Math.round((spellDps + aaDps + questDps + keystoneDps) * questAmp))
}

/**
 * Extracts a realistic Echoes of Helia combat profile for any DDragon champion
 * using real level-scaled spell ranks, real DDragon cooldowns, and engine-computed Pre-Mit DPS.
 */
export function extractHeliaChampionProfile(
  champion: Champion,
  level: number = 11,
  abilityHaste: number = 45,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): HeliaChampionProfile {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const range = champion.stats.attackrange || 125
  const usesMana = (champion.partype || '').toLowerCase() === 'mana'
  const tags = champion.tags ?? []
  const isEnchanterOrMage = tags.includes('Support') || tags.includes('Mage')
  const spellKeys: Array<'Q' | 'W' | 'E' | 'R'> = ['Q', 'W', 'E', 'R']
  const buildStats = computeHeliaBuildStats(synergies)
  const effectiveAhDiv = 1 + Math.max(0, abilityHaste + buildStats.bonusAh) / 100

  const curated = CURATED_HELIA_CHAMPIONS[champion.id]
  if (curated) {
    const spell = champion.spells?.[curated.spellIdx]
    const ranks = computeSpellRanksForLevel(safeLvl, curated.spellIdx)
    const procRank = Math.max(1, [ranks.q, ranks.w, ranks.e, ranks.r][curated.spellIdx] || 1)
    const cdArr = spell?.cooldown ?? []
    const ddragonRankCd = cdArr.length > 0 ? cdArr[Math.min(cdArr.length - 1, procRank - 1)]! : 10
    const baseCd = curated.overrideRankCds
      ? curated.overrideRankCds[Math.min(4, procRank - 1)]!
      : ddragonRankCd > 0.5
        ? ddragonRankCd
        : 10
    const estDps = computeRealChampionPreMitDps(
      champion,
      safeLvl,
      abilityHaste,
      synergies,
      curated.spellIdx,
      curated.aaUptime,
    )
    const effectiveCycleSec = synergies.diademOfSongs
      ? Math.min(1.0, baseCd / effectiveAhDiv)
      : baseCd / effectiveAhDiv
    return {
      championId: champion.id,
      championName: champion.name,
      canTriggerNatively: true,
      usesMana,
      isEnchanterOrMage: true,
      procSpellKey: spellKeys[curated.spellIdx]!,
      procSpellName: spell?.name ?? spellKeys[curated.spellIdx]!,
      baseProcCooldownSec: round2(baseCd),
      estimatedPreMitDps: estDps,
      estimatedCyclePreDamage: Math.round(estDps * effectiveCycleSec),
      attackRange: range,
      pokeReliability: curated.pokeReliability,
      kitNote: curated.kitNote,
    }
  }

  // Fallback: inspect DDragon spell tooltips/descriptions for ally heal/shield mechanics
  let detectedIdx: 0 | 1 | 2 | 3 | null = null
  for (let i = 0; i < Math.min(4, champion.spells?.length ?? 0); i++) {
    const sp = champion.spells[i]
    const text = `${sp?.description ?? ''} ${sp?.tooltip ?? ''}`
    if (ALLY_HEAL_SHIELD_REGEX.test(text)) {
      detectedIdx = i as 0 | 1 | 2 | 3
      break
    }
  }

  const estDps = computeRealChampionPreMitDps(
    champion,
    safeLvl,
    abilityHaste,
    synergies,
    detectedIdx ?? 0,
  )

  if (detectedIdx !== null) {
    const spell = champion.spells[detectedIdx]!
    const ranks = computeSpellRanksForLevel(safeLvl, detectedIdx)
    const procRank = Math.max(1, [ranks.q, ranks.w, ranks.e, ranks.r][detectedIdx] || 1)
    const cdArr = spell.cooldown ?? []
    const rankCd = cdArr.length > 0 ? cdArr[Math.min(cdArr.length - 1, procRank - 1)]! : 12
    const baseCd = rankCd > 0.5 ? rankCd : 12
    const pokeRel = range >= 500 ? 0.78 : range >= 350 ? 0.65 : isEnchanterOrMage ? 0.48 : 0.28
    return {
      championId: champion.id,
      championName: champion.name,
      canTriggerNatively: true,
      usesMana,
      isEnchanterOrMage,
      procSpellKey: spellKeys[detectedIdx]!,
      procSpellName: spell.name,
      baseProcCooldownSec: round2(baseCd),
      estimatedPreMitDps: estDps,
      estimatedCyclePreDamage: Math.round(estDps * (baseCd / effectiveAhDiv)),
      attackRange: range,
      pokeReliability: pokeRel,
      kitNote: `Detected ally heal/shield on ${spellKeys[detectedIdx]} (${spell.name}).`,
    }
  }

  return {
    championId: champion.id,
    championName: champion.name,
    canTriggerNatively: false,
    usesMana,
    isEnchanterOrMage,
    procSpellKey: null,
    procSpellName: null,
    baseProcCooldownSec: 12,
    estimatedPreMitDps: estDps,
    estimatedCyclePreDamage: Math.round(estDps * (12 / effectiveAhDiv)),
    attackRange: range,
    pokeReliability: range >= 500 ? 0.75 : isEnchanterOrMage ? 0.45 : 0.3,
    kitNote:
      'No native ally heal or shield detected in kit (cannot discharge Soul Charges natively).',
  }
}

export type HeliaSupportQuestItem =
  | 'none'
  | 'dream_maker'
  | 'zazzak'
  | 'bloodsong'
  | 'solstice_sleigh'
  | 'celestial_opposition'

export interface HeliaSynergies {
  supportQuestItem?: HeliaSupportQuestItem
  summonAery: boolean
  arcaneComet?: boolean
  moonstoneRenewer: boolean
  diademOfSongs: boolean
  staffOfFlowingWater: boolean
  dawncore: boolean
  ardentCenser: boolean
}

export interface HeliaChampionCurveSeries {
  championId: string
  championName: string
  color: string
  verdict: HeliaVerdict
  score: number
  currentHps: number
  linearPolyline: string
  logPolyline: string
  currentLinPt: { x: number; y: number }
  currentLogPt: { x: number; y: number }
}

export interface HeliaMultiCurveResult {
  series: HeliaChampionCurveSeries[]
  linearMaxY: number
  logMaxX: number
  logMaxY: number
}

export const HELIA_CURATED_CHAMPION_IDS = [
  'Sona',
  'Nami',
  'Milio',
  'Karma',
  'Senna',
  'Ivern',
  'Lulu',
  'Soraka',
  'Janna',
  'Seraphine',
  'Lux',
  'Yuumi',
  'Renata',
  'Taric',
  'Rakan',
  'Bard',
  'Orianna',
  'Kayle',
  'Nidalee',
  'Morgana',
] as const

const CHAMPION_CURVE_COLORS: Record<string, string> = {
  Sona: '#38bdf8',
  Nami: '#2dd4bf',
  Milio: '#fb923c',
  Karma: '#34d399',
  Senna: '#a78bfa',
  Ivern: '#4ade80',
  Lulu: '#e879f9',
  Soraka: '#facc15',
  Janna: '#67e8f9',
  Seraphine: '#f472b6',
  Lux: '#fde047',
  Yuumi: '#c084fc',
  Renata: '#fb7185',
  Taric: '#60a5fa',
  Rakan: '#f97316',
  Bard: '#fbbf24',
  Orianna: '#818cf8',
  Kayle: '#fcd34d',
  Nidalee: '#a3e635',
  Morgana: '#a855f7',
}

const DEFAULT_SYNERGIES: HeliaSynergies = {
  supportQuestItem: 'none',
  summonAery: false,
  arcaneComet: false,
  moonstoneRenewer: false,
  diademOfSongs: false,
  staffOfFlowingWater: false,
  dawncore: false,
  ardentCenser: false,
}

const SUPPORT_QUEST_LABELS: Record<HeliaSupportQuestItem, string> = {
  none: 'None',
  dream_maker: 'Dream Maker',
  zazzak: "Zaz'Zak's",
  bloodsong: 'Bloodsong',
  solstice_sleigh: 'Solstice Sleigh',
  celestial_opposition: 'Celestial Opp.',
}

/**
 * Applies active support item & rune synergies (Patch 16.18.1 DDragon stats):
 * - Support Quest Upgrades (3869/3870/3871/3876/3877): +75% BMR; Zaz'Zak (+10% pre-mit DPS), Bloodsong (+12% pre-mit DPS)
 * - Summon Aery: enables ally-buff triggers & reduces effective proc CD by 10%
 * - Moonstone Renewer (6617): +20 AH, +125% BMR, +30% heal bounce (applied in fit/display)
 * - Diadem of Songs (2530): +16% HSP (8% base + Harmony), +100% BMR
 * - Staff of Flowing Water (6616): +10% HSP, +25 AH (10 base + 15 Rapids), +125% BMR, +10% pre-mit DPS
 * - Ardent Censer (3504): +10% HSP, +125% BMR, +10% pre-mit DPS (45 AP + 20 on-hit Sanctify)
 * - Dawncore (6621): +16% HSP + First Light (+2% HSP per 100% total BMR incl. Helia 125%), +8% pre-mit DPS
 */
export function applyHeliaSynergies(
  baseInput: HeliaInput,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  applyDpsMultiplierFallback: boolean = true,
): HeliaInput {
  const questItem = synergies.supportQuestItem ?? 'none'
  const buildStats = computeHeliaBuildStats(synergies)

  let dpsMult = 1.0
  if (applyDpsMultiplierFallback) {
    if (questItem === 'zazzak') dpsMult += 0.1
    if (questItem === 'bloodsong') dpsMult += 0.12
    if (synergies.staffOfFlowingWater) dpsMult += 0.1
    if (synergies.ardentCenser) dpsMult += 0.1
    if (synergies.dawncore) dpsMult += 0.08
  }

  const cdFactor = synergies.summonAery ? 0.9 : 1.0
  const ahDiv = 1 + (baseInput.abilityHaste + buildStats.bonusAh) / 100
  // Solstice Sleigh (3876 — Going Sledding): heals a nearby ally on slow/CC (~30s CD), adding extra proc frequency
  const baseWithSleigh =
    questItem === 'solstice_sleigh'
      ? 1 / (1 / Math.max(1.5, baseInput.baseProcCooldownSec * cdFactor) + 1 / (30 * ahDiv))
      : Math.max(1.5, baseInput.baseProcCooldownSec * cdFactor)
  // Diadem of Songs (Consonance): passively heals lowest-HP nearby ally every 1.0s while in combat
  const effectiveBaseCd = synergies.diademOfSongs
    ? Math.min(1.0 * ahDiv, baseWithSleigh)
    : baseWithSleigh

  return {
    ...baseInput,
    healShieldPowerPct: round2(baseInput.healShieldPowerPct + buildStats.bonusHsp),
    abilityHaste: baseInput.abilityHaste + buildStats.bonusAh,
    preMitigationDps: Math.round(baseInput.preMitigationDps * dpsMult),
    baseProcCooldownSec: round2(effectiveBaseCd),
  }
}

/**
 * Computes Diadem of Songs' Consonance passive heal per second (each second in combat),
 * scaled by total Heal & Shield Power, Grievous Wounds, and Moonstone bounce.
 */
export function computeDiademConsonanceHps(
  level: number,
  totalHspPct: number,
  grievousWoundsPct: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): number {
  if (!synergies.diademOfSongs) return 0
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const baseHealPerSec = 10 + 1.2 * (safeLvl - 1)
  const hspMult = 1 + Math.max(0, totalHspPct) / 100
  const gwMult = 1 - Math.max(0, Math.min(90, grievousWoundsPct)) / 100
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  return round2(baseHealPerSec * hspMult * gwMult * moonstoneMult)
}

/**
 * Computes Solstice Sleigh (3876 — Going Sledding) passive ally heal per second (~120 HP / 30s CD),
 * scaled by Heal & Shield Power, Grievous Wounds, and Moonstone bounce.
 */
export function computeSolsticeSleighHps(
  totalHspPct: number,
  grievousWoundsPct: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): number {
  if ((synergies.supportQuestItem ?? 'none') !== 'solstice_sleigh') return 0
  const hspMult = 1 + Math.max(0, totalHspPct) / 100
  const gwMult = 1 - Math.max(0, Math.min(90, grievousWoundsPct)) / 100
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  return round2((120 / 30) * hspMult * gwMult * moonstoneMult)
}

/**
 * Evaluates whether building Echoes of Helia is mathematically justified
 * given the champion profile, current Soul Siphon analysis, and active synergies.
 */
export function evaluateHeliaChampionFit(
  profile: HeliaChampionProfile,
  analysis: HeliaAnalysisResult,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  grievousWoundsPct: number = 0,
): HeliaFitEvaluation {
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  const canTrigger = profile.canTriggerNatively || synergies.summonAery || synergies.diademOfSongs

  if (!canTrigger) {
    return {
      verdict: 'SKIP',
      score: 5,
      headline: `Skip on ${profile.championName} — no native ally heal/shield`,
      reasons: [
        profile.kitNote,
        'Enable Summon Aery or Diadem of Songs (Consonance) to discharge Soul Charges without a native ally heal/shield.',
      ],
    }
  }

  const questItem = synergies.supportQuestItem ?? 'none'
  const baseUptime = profile.canTriggerNatively
    ? profile.pokeReliability
    : Math.min(0.65, profile.pokeReliability)
  const uptimeFactor =
    questItem === 'celestial_opposition' ? Math.min(1, baseUptime + 0.05) : baseUptime
  const buildStats = computeHeliaBuildStats(synergies)
  const consonanceHps = computeDiademConsonanceHps(
    analysis.level,
    buildStats.bonusHsp,
    grievousWoundsPct,
    synergies,
  )
  const sleighHps = computeSolsticeSleighHps(buildStats.bonusHsp, grievousWoundsPct, synergies)
  const effectiveHps =
    analysis.sustainedHps * moonstoneMult * uptimeFactor + consonanceHps + sleighHps
  const cycleRho =
    analysis.maxSoulCharges > 0
      ? (analysis.cyclePreDamage * HELIA_CONVERSION_RATE) / analysis.maxSoulCharges
      : 0

  // Score components (0..100):
  // 1) Effective HPS (0..45 pts), scaled to the active build's item power (1-item Helia baseline = 26 HP/s)
  // so multi-item / full-build tier lists stay discriminative across Z–G instead of clumping everyone into Z.
  const itemPowerScale =
    (1 + buildStats.bonusHsp / 100) *
    moonstoneMult *
    (1 + Math.max(0, buildStats.bonusAp - 35) / 220) *
    (synergies.diademOfSongs ? 1.55 : 1 + buildStats.bonusAh / 120)
  const hpsBenchmark = 26 * itemPowerScale + consonanceHps + sleighHps
  const hpsScore = Math.min(45, (effectiveHps / hpsBenchmark) * 45)
  // 2) Cadence / fill efficiency (0..25 pts: penalizes severe under-fill or heavy >1.5x overcap).
  // With Diadem of Songs (1s Consonance drain), low per-second cycleRho means zero overcap waste,
  // so evaluate damage throughput over a 4-second combat window instead of penalizing fast 1s drains.
  const fillEvalRho =
    synergies.diademOfSongs && cycleRho <= 1.0 ? Math.min(1.0, cycleRho * 4) : cycleRho
  const cadenceScore =
    fillEvalRho < 0.35
      ? 12 * (fillEvalRho / 0.35)
      : fillEvalRho <= 1.5
        ? 25 - Math.max(0, fillEvalRho - 1.0) * 6
        : Math.max(5, 22 - (fillEvalRho - 1.5) * 10)
  // 3) Safe poke uptime & range (0..20 pts)
  const uptimeScore = uptimeFactor * 20
  // 4) Pre-mitigation resistance bonus (0..10 pts)
  const resistScore = Math.min(10, (analysis.resistAdvantageNats / Math.log(3)) * 10)

  // 5) Resource & stat-synergy penalties (non-mana / melee non-support champions waste Helia stats)
  let statPenalty = 0
  if (!profile.usesMana) statPenalty += 22
  if (!profile.isEnchanterOrMage && profile.attackRange <= 250) statPenalty += 18

  const score = Math.round(
    Math.max(0, Math.min(100, hpsScore + cadenceScore + uptimeScore + resistScore - statPenalty)),
  )

  const verdict: HeliaVerdict = score >= 68 ? 'BUILD' : score >= 45 ? 'SITUATIONAL' : 'SKIP'

  const reasons: string[] = [
    profile.canTriggerNatively
      ? profile.kitNote
      : `Needs Summon Aery to trigger Helia heals on allies.`,
  ]
  if (!profile.usesMana) {
    reasons.push(`Manaless champion — wastes Helia's Mana Regen.`)
  }
  if (!profile.isEnchanterOrMage && profile.attackRange <= 250) {
    reasons.push(`Melee kit has low poke uptime and weak heal scaling.`)
  }

  const synergyNotes: string[] = []
  if (questItem !== 'none') synergyNotes.push(SUPPORT_QUEST_LABELS[questItem])
  if (synergies.moonstoneRenewer) synergyNotes.push('Moonstone +30%')
  if (synergies.diademOfSongs) synergyNotes.push('Diadem')
  if (synergies.staffOfFlowingWater) synergyNotes.push('Staff')
  if (synergies.dawncore) synergyNotes.push('Dawncore')
  if (synergies.ardentCenser) synergyNotes.push('Ardent')
  if (synergies.summonAery) synergyNotes.push('Aery')
  if (synergies.arcaneComet) synergyNotes.push('Comet')
  const synergySuffix = synergyNotes.length > 0 ? ` (${synergyNotes.join(', ')})` : ''

  reasons.push(
    `Heals ~${effectiveHps.toFixed(1)} HP/s, proccing every ${analysis.effectiveProcCooldownSec.toFixed(1)}s${synergySuffix}.`,
  )

  if (analysis.cycleOvercapWaste > 25) {
    reasons.push(
      `Overcaps by ~${analysis.cycleOvercapWaste.toFixed(0)} heal per proc — more Haste lets you spend charges faster.`,
    )
  } else if (synergies.diademOfSongs) {
    reasons.push(`Diadem drains Soul Charges every 1s with zero overcap waste.`)
  } else if (cycleRho < 0.45) {
    reasons.push(
      `Only fills ${Math.round(cycleRho * 100)}% of the heal cap — Moonstone or flat Heal Power may be stronger.`,
    )
  } else {
    reasons.push(
      `Fills ${Math.round(Math.min(100, cycleRho * 100))}% of the heal cap with almost no waste.`,
    )
  }

  const headline =
    verdict === 'BUILD'
      ? `Build on ${profile.championName} (${score}/100)`
      : verdict === 'SITUATIONAL'
        ? `Situational on ${profile.championName} (${score}/100)`
        : `Skip on ${profile.championName} (${score}/100)`

  return {
    verdict,
    score,
    headline,
    reasons,
  }
}

const FALLBACK_CURVE_PALETTE = [
  '#22d3ee',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
  '#60a5fa',
  '#fb923c',
  '#4ade80',
  '#e879f9',
  '#38bdf8',
  '#facc15',
]

export function getHeliaChampionColor(championId: string): string {
  if (CHAMPION_CURVE_COLORS[championId]) return CHAMPION_CURVE_COLORS[championId]!
  let hash = 0
  for (let i = 0; i < championId.length; i++) {
    hash = (hash * 31 + championId.charCodeAt(i)) >>> 0
  }
  return FALLBACK_CURVE_PALETTE[hash % FALLBACK_CURVE_PALETTE.length]!
}

/**
 * Returns strictly the curated Enchanter & Support champion roster for Echoes of Helia Lab.
 */
export function filterHeliaSupportChampions(allChampions: Champion[]): Champion[] {
  const curatedSet = new Set<string>(HELIA_CURATED_CHAMPION_IDS)
  return allChampions
    .filter((champ) => curatedSet.has(champ.id))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function resolveDefaultHeliaChampions(allChampions: Champion[]): Champion[] {
  return filterHeliaSupportChampions(allChampions)
}

/**
 * Generates color-coded multi-champion Helia HPS curves across Levels 1..20
 * in both Linear (Level -> HPS) and Log-Log (log10(1 + D_cap(L)) -> log10(1 + HPS)) space.
 */
export function computeHeliaMultiChampionCurves(
  allChampions: Champion[],
  _selectedChampionId: string,
  baseInput: HeliaInput,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): HeliaMultiCurveResult {
  const targetChamps = resolveDefaultHeliaChampions(allChampions)

  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  const questItem = synergies.supportQuestItem ?? 'none'
  const levels = [1, 3, 5, 7, 9, 11, 13, 15, 18, 20]

  interface RawSeries {
    championId: string
    championName: string
    color: string
    verdict: HeliaVerdict
    score: number
    currentHps: number
    points: Array<{ level: number; dCap: number; hps: number }>
  }

  const rawList: RawSeries[] = []
  let peakHps = 40

  for (const champ of targetChamps) {
    const points: Array<{ level: number; dCap: number; hps: number }> = []
    for (const lvl of levels) {
      const prof = extractHeliaChampionProfile(champ, lvl, baseInput.abilityHaste, synergies)
      const synInput = applyHeliaSynergies(
        {
          ...baseInput,
          level: lvl,
          baseProcCooldownSec: prof.baseProcCooldownSec,
          preMitigationDps: prof.estimatedPreMitDps,
          preMitigationDamage: prof.estimatedCyclePreDamage,
        },
        synergies,
        false,
      )
      const res = computeHeliaAnalysis(synInput)
      const baseUptime = prof.canTriggerNatively
        ? prof.pokeReliability
        : Math.min(0.65, prof.pokeReliability)
      const uptime =
        questItem === 'celestial_opposition' ? Math.min(1, baseUptime + 0.05) : baseUptime
      const consHps = computeDiademConsonanceHps(
        lvl,
        synInput.healShieldPowerPct,
        synInput.grievousWoundsPct,
        synergies,
      )
      const sleighHps = computeSolsticeSleighHps(
        synInput.healShieldPowerPct,
        synInput.grievousWoundsPct,
        synergies,
      )
      const canTrig = prof.canTriggerNatively || synergies.summonAery || synergies.diademOfSongs
      const hps = canTrig
        ? round2(res.sustainedHps * moonstoneMult * uptime + consHps + sleighHps)
        : 0
      if (hps > peakHps) peakHps = hps
      points.push({ level: lvl, dCap: res.damageCapThreshold, hps })
    }

    const curProf = extractHeliaChampionProfile(
      champ,
      baseInput.level,
      baseInput.abilityHaste,
      synergies,
    )
    const curSynInput = applyHeliaSynergies(
      {
        ...baseInput,
        baseProcCooldownSec: curProf.baseProcCooldownSec,
        preMitigationDps: curProf.estimatedPreMitDps,
        preMitigationDamage: curProf.estimatedCyclePreDamage,
      },
      synergies,
      false,
    )
    const curRes = computeHeliaAnalysis(curSynInput)
    const curFit = evaluateHeliaChampionFit(
      curProf,
      curRes,
      synergies,
      curSynInput.grievousWoundsPct,
    )
    const curCanTrig = curProf.canTriggerNatively || synergies.summonAery || synergies.diademOfSongs
    const curBaseUptime = curProf.canTriggerNatively
      ? curProf.pokeReliability
      : Math.min(0.65, curProf.pokeReliability)
    const curUptime =
      questItem === 'celestial_opposition' ? Math.min(1, curBaseUptime + 0.05) : curBaseUptime
    const curConsHps = computeDiademConsonanceHps(
      baseInput.level,
      curSynInput.healShieldPowerPct,
      curSynInput.grievousWoundsPct,
      synergies,
    )
    const curSleighHps = computeSolsticeSleighHps(
      curSynInput.healShieldPowerPct,
      curSynInput.grievousWoundsPct,
      synergies,
    )
    const curHps = curCanTrig
      ? round2(curRes.sustainedHps * moonstoneMult * curUptime + curConsHps + curSleighHps)
      : 0
    if (curHps > peakHps) peakHps = curHps

    rawList.push({
      championId: champ.id,
      championName: champ.name,
      color: getHeliaChampionColor(champ.id),
      verdict: curFit.verdict,
      score: curFit.score,
      currentHps: curHps,
      points,
    })
  }

  const plotL = 42
  const plotR = 446
  const plotT = 14
  const plotB = 186
  const plotW = plotR - plotL
  const plotH = plotB - plotT

  const linearMaxY = Math.ceil((peakHps * 1.12) / 10) * 10
  const logMinX = Math.log10(1 + 266.67) // Lv 1 D_cap
  const logMaxX = Math.log10(1 + 900) // Lv 20 D_cap
  const logMaxY = Math.max(1.8, Math.ceil(Math.log10(1 + linearMaxY) * 10) / 10)

  const mapLinX = (lvl: number) => round2(plotL + ((lvl - 1) / (HELIA_MAX_LEVEL - 1)) * plotW)
  const mapLinY = (hps: number) =>
    round2(plotB - (Math.min(linearMaxY, Math.max(0, hps)) / linearMaxY) * plotH)

  const mapLogX = (dCap: number) =>
    round2(plotL + ((Math.log10(1 + dCap) - logMinX) / Math.max(0.01, logMaxX - logMinX)) * plotW)
  const mapLogY = (hps: number) =>
    round2(plotB - (Math.min(logMaxY, Math.log10(1 + Math.max(0, hps))) / logMaxY) * plotH)

  const curDCap = computeHeliaMaxCharges(baseInput.level) / HELIA_CONVERSION_RATE

  const series: HeliaChampionCurveSeries[] = rawList
    .sort((a, b) => b.currentHps - a.currentHps)
    .map((item) => ({
      championId: item.championId,
      championName: item.championName,
      color: item.color,
      verdict: item.verdict,
      score: item.score,
      currentHps: item.currentHps,
      linearPolyline: item.points.map((p) => `${mapLinX(p.level)},${mapLinY(p.hps)}`).join(' '),
      logPolyline: item.points.map((p) => `${mapLogX(p.dCap)},${mapLogY(p.hps)}`).join(' '),
      currentLinPt: { x: mapLinX(baseInput.level), y: mapLinY(item.currentHps) },
      currentLogPt: { x: mapLogX(curDCap), y: mapLogY(item.currentHps) },
    }))

  return {
    series,
    linearMaxY,
    logMaxX: round2(logMaxX),
    logMaxY: round2(logMaxY),
  }
}

export const HELIA_TIERS = ['Z', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const
export type HeliaTier = (typeof HELIA_TIERS)[number]

export interface HeliaTierEntry {
  championId: string
  championName: string
  color: string
  tier: HeliaTier
  score: number
  effectiveHps: number
  canTriggerNatively: boolean
}

export interface HeliaTierGroup {
  tier: HeliaTier
  entries: HeliaTierEntry[]
}

/**
 * Maps a 0..100 Helia Fit Score to the Z-S-A-B-C-D-E-F-G tier scale.
 */
export function computeHeliaTier(score: number, canTrigger: boolean): HeliaTier {
  if (!canTrigger || score < 20) return 'G'
  if (score >= 88) return 'Z'
  if (score >= 80) return 'S'
  if (score >= 72) return 'A'
  if (score >= 64) return 'B'
  if (score >= 55) return 'C'
  if (score >= 45) return 'D'
  if (score >= 35) return 'E'
  return 'F'
}

/**
 * Classifies champions into Z-S-A-B-C-D-E-F-G tiers dynamically based on current
 * Level, Target Resistance, Ability Haste, Grievous Wounds, and Support Synergies.
 */
export function computeHeliaTierList(
  allChampions: Champion[],
  baseInput: HeliaInput,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): HeliaTierGroup[] {
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  const questItem = synergies.supportQuestItem ?? 'none'
  const buckets = new Map<HeliaTier, HeliaTierEntry[]>(HELIA_TIERS.map((t) => [t, []]))
  const targetChamps = resolveDefaultHeliaChampions(allChampions)

  for (const champ of targetChamps) {
    const profile = extractHeliaChampionProfile(
      champ,
      baseInput.level,
      baseInput.abilityHaste,
      synergies,
    )

    const synInput = applyHeliaSynergies(
      {
        ...baseInput,
        baseProcCooldownSec: profile.baseProcCooldownSec,
        preMitigationDps: profile.estimatedPreMitDps,
        preMitigationDamage: profile.estimatedCyclePreDamage,
      },
      synergies,
      false,
    )
    const analysis = computeHeliaAnalysis(synInput)
    const fit = evaluateHeliaChampionFit(profile, analysis, synergies, synInput.grievousWoundsPct)
    const canTrigger = profile.canTriggerNatively || synergies.summonAery || synergies.diademOfSongs
    const baseUptime = profile.canTriggerNatively
      ? profile.pokeReliability
      : Math.min(0.65, profile.pokeReliability)
    const uptime =
      questItem === 'celestial_opposition' ? Math.min(1, baseUptime + 0.05) : baseUptime
    const consHps = computeDiademConsonanceHps(
      baseInput.level,
      synInput.healShieldPowerPct,
      synInput.grievousWoundsPct,
      synergies,
    )
    const sleighHps = computeSolsticeSleighHps(
      synInput.healShieldPowerPct,
      synInput.grievousWoundsPct,
      synergies,
    )
    const effectiveHps = canTrigger
      ? round2(analysis.sustainedHps * moonstoneMult * uptime + consHps + sleighHps)
      : 0

    const tier = computeHeliaTier(fit.score, canTrigger)
    buckets.get(tier)!.push({
      championId: champ.id,
      championName: champ.name,
      color: getHeliaChampionColor(champ.id),
      tier,
      score: fit.score,
      effectiveHps,
      canTriggerNatively: profile.canTriggerNatively,
    })
  }

  return HELIA_TIERS.map((tier) => ({
    tier,
    entries: buckets
      .get(tier)!
      .sort((a, b) => b.score - a.score || b.effectiveHps - a.effectiveHps),
  }))
}
