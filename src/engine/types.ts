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
