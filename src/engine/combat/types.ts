import type { calculateStats } from '@/engine/formulas/draftService'
import type { detectItemPassives } from '@/engine/formulas/itemPassiveService'
import type { calculateMonsterBuffStats, SideBuffs } from '@/engine/formulas/monsterService'
import type { DraftSlot } from '@/types/draft'

export interface CombatAction {
  id: string
  actorSlotId: number
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'
  targetSlotIds: number[]
  timestamp?: number // Scheduled time in seconds (e.g. 0.0, 1.0, etc.)
}

export type DoTType =
  | 'liandrys'
  | 'blackfire'
  | 'malignance'
  | 'deathfire_touch'
  | 'red_buff'
  | 'elder_buff'
  | 'sunfire'
  | 'hollow_radiance'
  | 'darius_bleed'
  | 'brand_blaze'
  | 'teemo_poison'
  | 'teemo_shroom'
  | 'cassiopeia_poison'
  | 'twitch_venom'
  | 'malzahar_visions'
  | 'malzahar_null_zone'
  | 'yun_tal'
  | 'zekes'

export interface ActiveDoT {
  id: string
  sourceSlotId: number
  sourceName: string
  sourceSide: 'blue' | 'red'
  type: DoTType
  name: string
  dmgType: 'physical' | 'magic' | 'true'
  remainingDuration: number
  tickInterval: number
  nextTickTime: number
  rawDamagePerTick: number
  stacks: number
  maxStacks: number
  continuousBurnTime?: number
}

export interface CombatLogEvent {
  timestamp: number
  actorSlotId: number
  actorName: string
  actorSide: 'blue' | 'red'
  action: string
  targetSlotId: number
  targetName: string
  targetSide: 'blue' | 'red'
  amount: number
  dmgType: 'physical' | 'magic' | 'true' | 'shield' | 'heal'
  shieldAmount?: number
  healAmount?: number
  isDot: boolean
  remainingHp: number
  remainingShield?: number
  isKo: boolean
  badges?: string[]
}

export interface ChampionCombatResult {
  slotId: number
  championName: string
  side: 'blue' | 'red'
  role: string
  initialHp: number
  currentHp: number
  currentShield: number
  maxHp: number
  hpPct: number
  isKo: boolean
  totalDamageDealt: number
  dps: number
  damageDealtByType: {
    physical: number
    magic: number
    true: number
    dot: number
  }
  damageTaken: number
  activeDoTs: ActiveDoT[]
  effectiveArmor: number
  effectiveMr: number
  blackCleaverStacks: number
  vileDecayStacks: number
  conquerorStacks: number
  lethalTempoStacks: number
}

export interface CombatSimulationInput {
  allSlots: DraftSlot[]
  activeBlueSlotIds: number[]
  activeRedSlotIds: number[]
  actions: CombatAction[]
  duration: number // Combat duration in seconds (e.g. 1 to 20)
  enableAutoAttacks?: boolean
  autoCastSpells?: boolean
  enforceCooldowns?: boolean
  attackerBuffs?: SideBuffs
  defenderBuffs?: SideBuffs
}

export interface CombatSimulationResult {
  duration: number
  timeToKill?: number | null
  terminationReason?: 'ko' | 'combo_complete' | 'timeout'
  blueTeamTotalDamage: number
  blueTeamDps: number
  redTeamTotalDamage: number
  redTeamDps: number
  championResults: Record<number, ChampionCombatResult>
  events: CombatLogEvent[]
}

export interface ZedDeathMarkState {
  sourceSlotId: number
  expiresAt: number
  storedDamage: number
  storePct: number
}

export interface InternalParticipantState {
  slot: DraftSlot
  side: 'blue' | 'red'
  slotId: number
  championName: string
  level: number
  role: string
  maxHp: number
  currentHp: number
  currentShield: number
  baseArmor: number
  baseMr: number
  blackCleaverStacks: number
  vileDecayStacks: number
  malignanceShredDuration: number
  conquerorStacks: number
  lethalTempoStacks: number
  hobAttacksLeft: number
  ptaStates: Record<number, { stacks: number; exposed: boolean }>
  electrocuteStates: Record<number, { hits: number; procced: boolean }>
  darkHarvestProcced: Record<number, boolean>
  activeDoTs: ActiveDoT[]
  nextAutoAttackTime: number
  nextSunfireTickTime: number
  sunfireRamp: number
  totalDamageDealt: number
  damageDealtByType: {
    physical: number
    magic: number
    true: number
    dot: number
  }
  damageTaken: number
  isKo: boolean
  aatroxQSeq: number
  aatroxPassiveCooldown: number
  worldEnderEndTime?: number
  worldEnderAdPct?: number
  worldEnderHealAmpPct?: number
  garenArmorShredEndTime?: number
  garenArmorShredPct?: number
  malphiteWEndTime?: number
  malphiteGraniteShieldActive?: boolean
  threshShieldAmount?: number
  threshShieldEndTime?: number
  threshFlayLastAaTime?: number
  rivenQSeq?: number
  rivenUltEndTime?: number
  rivenPassiveStacks?: number
  rivenShieldAmount?: number
  rivenShieldEndTime?: number
  akaliPassiveReady?: boolean
  akaliE2Ready?: boolean
  zedShadowEndTime?: number
  jinxFishbonesActive?: boolean
  twitchUltEndTime?: number
  twitchUltBonusAd?: number
  vayneSilverBoltsTargetId?: number
  vayneSilverBoltsStacks?: number
  vayneTumbleReady?: boolean
  vayneUltEndTime?: number
  vayneUltBonusAd?: number
  kogMawWEndTime?: number
  kogMawWMaxHpPct?: number
  kogMawShredEndTime?: number
  kogMawShredPct?: number
  kaisaPlasmaStacks?: Record<number, number>
  kaisaShieldAmount?: number
  kaisaShieldEndTime?: number
  syndraSphereCount?: number
  fioraGrandChallengeTargetId?: number
  fioraGrandChallengeEndTime?: number
  fioraGrandChallengeVitalsLeft?: number
  zedPassiveCooldowns?: Record<number, number>
  zedDeathMark?: ZedDeathMarkState | undefined
  jarvanPassiveCooldowns: Record<number, number>
  seraphineCastCounter: number
  seraphineNotes: number
  castCounter: number
  noxianMight: boolean
  spellCooldowns: Record<'Q' | 'W' | 'E' | 'R', number>
  lastSpellCastTime: number
  lifelineTriggered?: boolean
  bansheesActive?: boolean
  edgeOfNightActive?: boolean
  celestialOppositionActive?: boolean
  celestialOppositionEndTime?: number
  forceOfNatureStacks?: number
  hullbreakerHitCount?: Record<number, number>
  hexplateBuffEndTime?: number
  deathsDanceBleedPool?: number
  deadMansDischarged?: boolean
  stormrazorDischarged?: boolean
  alternatorDischarged?: boolean
  stridebreakerUsed?: boolean
  redemptionUsed?: boolean
  mikaelsUsed?: boolean
  grievousWoundsDuration?: number
  baseHp: number
  baseBonusArmor: number
  baseBonusMr: number
  /** Item passives detected once per simulation run (never cached across runs). */
  itemPassives: ReturnType<typeof detectItemPassives>
  dynamicStatsCache: Map<string, ReturnType<typeof calculateStats>>
  sunderedSkyCooldowns: Record<number, number>
  eclipseHitCount: Record<number, { count: number; windowEndTime: number; cooldownEndTime: number }>
  bloodsongActiveTargets: Record<number, number>
  bloodsongReady: boolean
  heartsteelReady: Record<number, boolean>
  nextUnendingDespairTime: number
  guardianAngelUsed: boolean
  // Runes and Keystones state tracking
  cometCooldown: number
  aeryAvailable: boolean
  aeryReturnTime: number
  phaseRushHits: number
  phaseRushCooldown: number
  fleetFootworkReady: boolean
  fleetFootworkCooldown: number
  graspReadyTime: number
  aftershockReady: boolean
  aftershockActiveEndTime: number
  aftershockCooldown: number
  aftershockExplosionTime: number
  guardianReady: boolean
  guardianCooldown: number
  glacialCooldown: number
  cheapShotCooldown: number
  tasteOfBloodCooldown: number
  suddenImpactCooldown: number
  scorchCooldown: number
  shieldBashReady: boolean
  bonePlatingHitsLeft: number
  isMelee: boolean
  runeFlags: Record<string, boolean>
  bonePlatingWindowEndTime: number
  bonePlatingCooldown: number
  secondWindNextReady: number
  biscuitUsed: boolean
}

export interface LiveParticipantStats {
  ad: number
  bonusAd: number
  ap: number
  armor: number
  mr: number
  attackSpeed: number
  abilityHaste: number
  lethality: number
  armorPenPct: number
  magicPenFlat: number
  magicPenPct: number
  critChance: number
  critDamage: number
  healShieldPower: number
  lifesteal: number
  omnivamp: number
  abilityPowerPct: number
}

export interface SimulationContext {
  participants: Record<number, InternalParticipantState>
  blueTeamIds: number[]
  redTeamIds: number[]
  attackerBuffs: SideBuffs
  defenderBuffs: SideBuffs
  /** Monster buff stats computed once per simulation run. */
  attackerMonsterStats: ReturnType<typeof calculateMonsterBuffStats>
  defenderMonsterStats: ReturnType<typeof calculateMonsterBuffStats>
  /** Stable participant iteration order, built once per run. */
  participantList: InternalParticipantState[]
  events: CombatLogEvent[]
  currentTime: number
  enforceCooldowns: boolean
  blueTeamTotalDamage: number
  redTeamTotalDamage: number
  firstKoTime: number | null
  lastDamageTime: number
  actions: CombatAction[]
}
