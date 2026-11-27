import type { Champion, Item } from '@/types'

export type Milestone = 1 | 2 | 3 | 4

export type CompPresetId =
  | 'squishy'
  | 'bruiser'
  | 'front_to_back'
  | 'drain'
  | 'soloq_chaos'
  | 'full_tank'

export type EnemyArchetype =
  | 'tank'
  | 'bruiser'
  | 'drain_fighter'
  | 'assassin'
  | 'mage'
  | 'marksman'
  | 'enchanter'

export type HealingLevelPreset = 'low' | 'medium' | 'high'
export type BurstThreatPreset = 'low' | 'medium' | 'high'

export type ChampionBuildClass =
  | 'adc_crit'
  | 'adc_onhit'
  | 'mage_burst'
  | 'mage_burn'
  | 'fighter_ad'
  | 'assassin_ad'
  | 'tank_support'

export interface DamageMix {
  physical: number
  magic: number
  true: number
}

export interface DamageSplitDisplay {
  fp: number
  fm: number
  ft: number
  physicalPct: number
  magicPct: number
  truePct: number
}

export interface SoloQScenarioWeights {
  squishy: number
  bruiser: number
  fullTank: number
}

export interface ResistanceModifiers {
  /** Flat resistance reduction (e.g. Corki E, Nasus E). Only shred can push resistance below 0. */
  flatShred?: number
  /** Percentage resistance reductions in [0..1] (e.g. Black Cleaver 0.30). Multiplicative. */
  percentShreds?: number[]
  /** Percentage penetrations in [0..1] (e.g. LDR 0.35, Void Staff 0.40). Multiplicative. */
  percentPens?: number[]
  /** Flat penetration / Lethality (1:1 in Patch 14+/16+). Cannot reduce below 0. */
  flatPen?: number
}

export interface MitigationResult {
  baseResistance: number
  afterFlatShred: number
  afterPercentShred: number
  afterPercentPen: number
  effectiveResistance: number
  damageMultiplier: number
}

export interface HybridPenGainInput {
  /** Post-shred resistance of the target. */
  resistance: number
  /** Candidate % penetration in [0..1]. */
  percentPen: number
  /** Fraction of attacker damage subject to this resistance, f_p (or f_m) in [0..1]. */
  damageShare: number
  /** Optional flat penetration on top of % pen. */
  flatPen?: number
}

export interface EnemyTargetProfile {
  slotIndex: number
  label: string
  archetype: EnemyArchetype
  /** Normalized exposure weight w_i in [0..1], sum(w_i) = 1. */
  weight: number
  /** Debuff/passive uptime u_i in [0..1] on target i. */
  uptime?: number
  /** Optional per-target player damage share phi_i in [0..1]. */
  phiShare?: number
  /** Base HP + level growth ONLY. Never used for Giant Slayer! */
  baseHp: number
  /** Real Bonus HP from items, runes, and stacks ONLY. Used for Giant Slayer. */
  bonusHp: number
  armor: number
  mr: number
  /** Effective combat healing rate H_i in HP/s. */
  healingPerSec: number
}

export interface TeamContext {
  /** Player's baseline damage share on priority targets (phi in [0.15..0.60]). */
  playerDamageSharePhi: number
  /** Ally debuff redundancy (rho_team in [0..1], e.g. 0.85 if anti-heal already covered). */
  allyDebuffRedundancyRho: number
  /** Incoming threat DPS suffered by the player (HP/s) for EDOL. */
  incomingBurstDps: number
  /** Incoming enemy damage profile (physical / magic / true, sums to 1). */
  incomingDamageMix: DamageMix
  /** Fight duration window T in seconds (default 7.0s). */
  fightDurationSec?: number
}

export interface IndividualSpellCastProfile {
  key: 'Q' | 'W' | 'E' | 'R'
  rawDamage: number
  dmgType: 'physical' | 'magic' | 'true'
  baseCooldown: number
}

export interface SpellRotationProfile {
  spells: IndividualSpellCastProfile[]
  passiveDamagePerCycle: number
  passiveDmgType: 'physical' | 'magic' | 'true'
  passiveCycleCooldown: number
  onHitPhysical: number
  onHitMagic: number
  onHitTrue: number
}

export interface AttackerCombatProfile {
  level: number
  ad: number
  baseAd: number
  ap: number
  attackSpeed: number
  critChance: number // [0..1]
  critDamageMultiplier: number // 1.75 base, 2.15 with Infinity Edge
  abilityHaste: number
  armorPenPercent: number // [0..1]
  lethality: number
  magicPenPercent: number // [0..1]
  magicPenFlat: number
  armorShredPercent: number // [0..1] e.g. Black Cleaver
  mrShredPercent: number // [0..1] e.g. Abyssal / Bloodletter
  damageMix: DamageMix
  spellRotation: SpellRotationProfile
  /** Defensive stats + shields + sustain for EHP & EDOL */
  hp: number
  baseHp: number
  bonusHp: number
  armor: number
  mr: number
  effectiveShield: number
  lifeStealPct: number
  omnivampPct: number
  stasisOrReviveBonusSec: number
  /** AoE uptime factor u_AoE in [0..1] for applying debuffs like Grievous Wounds */
  aoeUptime: number
  /** Giant Slayer passive present (Lord Dominik's Regards 3036) */
  hasGiantSlayer: boolean
  /** Grievous Wounds passive present */
  hasGrievousWounds: boolean
  /** Liandry % max HP burn */
  hasLiandryBurn: boolean
  /** BotRK % current HP on-hit */
  hasBorkOnHit: boolean
  isRanged: boolean
}

export interface CombatWindowMetrics {
  windowSeconds: number
  totalDamageInWindow: number
  stepwiseDps: number
  averageHitDamage: number
  shotsToKill: number
  overkillDamage: number
  overkillPct: number
  soloTtkSeconds: number
  ehpPhysical: number
  ehpMagic: number
  ehpMixed: number
  expectedLifetimeSeconds: number
  edol: number
  realizedSplit: DamageSplitDisplay
}

export interface StatGoldPrices {
  ad: number
  ap: number
  asPercent: number
  hp: number
  armor: number
  mr: number
  critPercent: number
  ah: number
  lethality: number
  magicPenFlat: number
  percentArmorPen: number
  percentMagicPen: number
  msFlat: number
  msPercent: number
  lifeStealPercent: number
}

export interface PassiveEfficiencyResult {
  itemId: string
  itemName: string
  cost: number
  statGoldValue: number
  passiveGoldValue: number
  giantSlayerWeightedAmp: number
  grievousWoundsNetTrueDps: number
  realEfficiency: number
}

export interface BinarySwitchResult {
  id: 'survival_edol' | 'antiheal_gw' | 'penetration_frontline'
  label: string
  keyMetricTag: 'EDOL' | 'H*' | 'ΔTTK%'
  active: boolean
  slotNumber: number
  recommendedItem: Item | null
  replacesItem: Item | null
  metricSummary: string
  thresholdExplanation: string
  breakpoints: {
    currentValue: number
    thresholdValue: number
    unit: string
  }
}

export interface SoloQDecisionInput {
  champion: Champion
  milestone: Milestone
  enemyComp: EnemyTargetProfile[]
  teamContext: TeamContext
  allItems: Item[]
  scenarioWeights?: SoloQScenarioWeights
}

export interface ScenarioMatrixRow {
  buildId: string
  buildName: string
  itemNames: string[]
  expectedUtility: number
  maxRegret: number
  euBarWidthPct: number
  regretBarWidthPct: number
  scenarioPayoffs: {
    squishy: number
    bruiser: number
    fullTank: number
  }
}

export interface ElasticityEntry {
  stat: string
  label: string
  elasticity: number
  barWidthPct: number
  valuePer100g: number
}

export interface TargetBreakdownRow {
  slotIndex: number
  label: string
  archetype: EnemyArchetype
  weightPct: number
  uptimePct: number
  baseHp: number
  bonusHp: number
  totalHp: number
  armor: number
  mr: number
  healingPerSec: number
  shotsToKill: number
  damagePerHit: number
  overkillPct: number
  isOverkillWarning: boolean
  soloTtkSec: number
  teamTtkSec: number
  penSavedTeamTtkSec: number
}

export interface PersonalVsDebuffComparison {
  personalItemName: string
  personalEfficiencyPct: number
  personalTeamTtkSavedSec: number
  debuffItemName: string
  debuffEfficiencyPct: number
  debuffGwTrueDps: number
  efficiencyDeltaPct: number
  criticalHealingHStar: number
  minBonusHpThreshold: number
  recommendedChoice: 'personal' | 'debuff' | 'baseline'
  verdictOneLiner: string
}

export interface BreakpointCurvePoint {
  resist: number
  baselineDps: number
  penDps: number
  debuffDps: number
}

export interface BreakpointChartModel {
  axisLabel: string
  minResist: number
  maxResist: number
  minDps: number
  maxDps: number
  currentResist: number
  criticalResistRStar: number
  currentResistX: number
  rStarX: number
  baselinePolyline: string
  penPolyline: string
  debuffPolyline: string
  points: BreakpointCurvePoint[]
}

export interface SoloQDecisionReport {
  championId: string
  championName: string
  buildClass: ChampionBuildClass
  milestone: Milestone
  assumedLevel: number
  baseline: {
    buildName: string
    items: Item[]
    boots: Item | null
    expectedUtility: number
    minimaxRegret: number
    weightedEdol: number
    weightedDps: number
    averageStk: number
    damageSplit: DamageSplitDisplay
  }
  switches: [BinarySwitchResult, BinarySwitchResult, BinarySwitchResult]
  headToHead: PersonalVsDebuffComparison
  visuals: {
    breakpointChart: BreakpointChartModel
    targetBreakdowns: TargetBreakdownRow[]
  }
  diagnostics: {
    scenarioWeightsNormalized: SoloQScenarioWeights
    scenarioMatrix: ScenarioMatrixRow[]
    elasticities: ElasticityEntry[]
    weightedTargetSummary: {
      avgArmor: number
      avgMr: number
      avgBaseHp: number
      avgBonusHp: number
      avgHealingPerSec: number
      frontlineCount: number
    }
    exposureVector: {
      label: string
      archetype: EnemyArchetype
      weight: number
      weightPct: number
      uptimePct: number
      baseHp: number
      bonusHp: number
      armor: number
      mr: number
      healingPerSec: number
    }[]
  }
}
