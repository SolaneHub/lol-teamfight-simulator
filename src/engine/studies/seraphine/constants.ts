export type SeraphineEchoChoice = 'QQ' | 'WW' | 'EE'
export type SeraphineBootTier = 0 | 2 | 3

export interface SeraphineSpellRanks {
  q: number
  w: number
  e: number
  r: number
}

export interface SeraphineBootOption {
  id: string
  name: string
  tier: SeraphineBootTier
  gold: number
  tag: string
  moveSpeed: number
  abilityHaste?: number
  flatMagicPen?: number
  magicPenPct?: number
  attackSpeedPct?: number
  damageAmpPct?: number
  msToApRatio?: number
}

export const SERAPHINE_BOOT_OPTIONS: ReadonlyArray<SeraphineBootOption> = [
  { id: 'none', name: 'No Boots', tier: 0, gold: 0, tag: 'Empty slot', moveSpeed: 0 },
  // Tier 2
  {
    id: '3158',
    name: 'Ionian Boots of Lucidity',
    tier: 2,
    gold: 900,
    tag: '+10 AH · +45 MS',
    moveSpeed: 45,
    abilityHaste: 10,
  },
  {
    id: '3020',
    name: "Sorcerer's Shoes",
    tier: 2,
    gold: 1100,
    tag: '+12 M.Pen · +45 MS',
    moveSpeed: 45,
    flatMagicPen: 12,
  },
  {
    id: '3009',
    name: 'Boots of Swiftness',
    tier: 2,
    gold: 1000,
    tag: '+55 MS · Slow Res',
    moveSpeed: 55,
  },
  {
    id: '3006',
    name: "Berserker's Greaves",
    tier: 2,
    gold: 1100,
    tag: '+30% AS · +45 MS',
    moveSpeed: 45,
    attackSpeedPct: 30,
  },
  {
    id: '3008',
    name: 'Gluttonous Greaves',
    tier: 2,
    gold: 1100,
    tag: '+4% Vamp · +45 MS',
    moveSpeed: 45,
  },
  {
    id: '3047',
    name: 'Plated Steelcaps',
    tier: 2,
    gold: 1200,
    tag: '+25 Armor · +45 MS',
    moveSpeed: 45,
  },
  {
    id: '3111',
    name: "Mercury's Treads",
    tier: 2,
    gold: 1250,
    tag: '+20 MR · +30% Ten',
    moveSpeed: 45,
  },
  // Tier 3 (Feats of Strength / Noxian Upgrades)
  {
    id: '3171',
    name: 'Crimson Lucidity',
    tier: 3,
    gold: 900,
    tag: '+20 AH · Noxian Haste',
    moveSpeed: 45,
    abilityHaste: 20,
  },
  {
    id: '3175',
    name: "Spellslinger's Shoes",
    tier: 3,
    gold: 1100,
    tag: '+20 M.Pen · +8% M.Pen',
    moveSpeed: 45,
    flatMagicPen: 20,
    magicPenPct: 8,
  },
  {
    id: '3170',
    name: 'Swiftmarch',
    tier: 3,
    gold: 1000,
    tag: '+65 MS · 5% MS→AP',
    moveSpeed: 65,
    msToApRatio: 0.05,
  },
  {
    id: '3172',
    name: 'Gunmetal Greaves',
    tier: 3,
    gold: 1100,
    tag: '+45% AS · +5% LS',
    moveSpeed: 45,
    attackSpeedPct: 45,
  },
  {
    id: '3168',
    name: 'Immortal Path',
    tier: 3,
    gold: 1100,
    tag: '+4% Dmg · +4% Vamp',
    moveSpeed: 45,
    damageAmpPct: 4,
  },
  {
    id: '3174',
    name: 'Armored Advance',
    tier: 3,
    gold: 1200,
    tag: '+35 Armor · Shield',
    moveSpeed: 45,
  },
  {
    id: '3173',
    name: 'Chainlaced Crushers',
    tier: 3,
    gold: 1250,
    tag: '+25 MR · Magic Shield',
    moveSpeed: 45,
  },
]

const NO_BOOTS_OPTION: SeraphineBootOption = {
  id: 'none',
  name: 'No Boots',
  tier: 0,
  gold: 0,
  tag: 'Empty slot',
  moveSpeed: 0,
}

export function getSeraphineBootOption(bootId?: string): SeraphineBootOption {
  return SERAPHINE_BOOT_OPTIONS.find((b) => b.id === bootId) ?? NO_BOOTS_OPTION
}

export interface SeraphineBuildItems {
  // Enchanter
  echoesOfHelia: boolean
  moonstoneRenewer: boolean
  diademOfSongs: boolean
  staffOfFlowingWater: boolean
  dawncore: boolean
  ardentCenser: boolean
  redemption: boolean
  mikaelsBlessing: boolean
  imperialMandate: boolean
  shurelyasBattlesong: boolean
  // Support Quest Upgrades (mutually exclusive in UI)
  dreamMaker: boolean
  zazzaksRealmspike: boolean
  celestialOpposition: boolean
  solsticeSleigh: boolean
  bloodsong: boolean
  // AP / Mage
  seraphsEmbrace: boolean
  blackfireTorch: boolean
  liandrysTorment: boolean
  ludensEcho: boolean
  malignance: boolean
  rabadonsDeathcap: boolean
  voidStaff: boolean
  cryptbloom: boolean
  bloodlettersCurse: boolean
  cosmicDrive: boolean
  horizonFocus: boolean
  shadowflame: boolean
  rylaisCrystalScepter: boolean
  zhonyasHourglass: boolean
  bansheesVeil: boolean
  lichBane: boolean
}

export function createEmptySeraphineItems(): SeraphineBuildItems {
  return {
    echoesOfHelia: false,
    moonstoneRenewer: false,
    diademOfSongs: false,
    staffOfFlowingWater: false,
    dawncore: false,
    ardentCenser: false,
    redemption: false,
    mikaelsBlessing: false,
    imperialMandate: false,
    shurelyasBattlesong: false,
    dreamMaker: false,
    zazzaksRealmspike: false,
    celestialOpposition: false,
    solsticeSleigh: false,
    bloodsong: false,
    seraphsEmbrace: false,
    blackfireTorch: false,
    liandrysTorment: false,
    ludensEcho: false,
    malignance: false,
    rabadonsDeathcap: false,
    voidStaff: false,
    cryptbloom: false,
    bloodlettersCurse: false,
    cosmicDrive: false,
    horizonFocus: false,
    shadowflame: false,
    rylaisCrystalScepter: false,
    zhonyasHourglass: false,
    bansheesVeil: false,
    lichBane: false,
  }
}

export type SeraphineOffenseShard = 'none' | 'ap' | 'as' | 'ah'
export type SeraphineFlexShard = 'none' | 'ap' | 'ms' | 'hp_scale'
export type SeraphineDefenseShard = 'none' | 'hp_flat' | 'tenacity' | 'hp_scale'

export interface SeraphineRunePage {
  primaryTreeId: number
  keystoneId: number
  primarySlot1Id: number
  primarySlot2Id: number
  primarySlot3Id: number
  secondaryTreeId: number
  secondaryRune1Id: number
  secondaryRune2Id: number
  shardOffense: SeraphineOffenseShard
  shardFlex: SeraphineFlexShard
  shardDefense: SeraphineDefenseShard
  /** Manual Gathering Storm stacks (0..6 => 0 / 8 / 24 / 48 / 80 / 120 / 168 AP). */
  gatheringStormStacks?: number
}

export interface SeraphineInput {
  /** Optional explicit level override (used by Lv 1–18 curve sweep); otherwise derived from Q+W+E+R sum. */
  level?: number
  spellRanks: SeraphineSpellRanks
  echoEnabled: boolean
  echoChoice: SeraphineEchoChoice
  includeUltimate: boolean
  alreadyShielded: boolean
  targetMr: number
  targetMaxHp: number
  targetMissingHpPct: number
  alliesInAura: number
  /** Average missing HP per ally in W aura (default 1000 HP). */
  avgAllyMissingHp: number
  /** Whether allies are below 40% HP (triggers Revitalize extra +10% HSP). */
  alliesLowHp: boolean
  grievousWoundsPct: number
  bonusAbilityHaste: number
  /** Number of enemy champions simultaneously burning with Blackfire Torch (1..5, default 1). */
  blackfireBurningTargets?: number
  items: SeraphineBuildItems
  bootId?: string
  runes?: SeraphineRunePage
}

export function createDefaultSeraphineRunePage(): SeraphineRunePage {
  return {
    primaryTreeId: 0,
    keystoneId: 0,
    primarySlot1Id: 0,
    primarySlot2Id: 0,
    primarySlot3Id: 0,
    secondaryTreeId: 0,
    secondaryRune1Id: 0,
    secondaryRune2Id: 0,
    shardOffense: 'none',
    shardFlex: 'none',
    shardDefense: 'none',
    gatheringStormStacks: 0,
  }
}

export function createDefaultSeraphineInput(): SeraphineInput {
  return {
    spellRanks: { q: 1, w: 0, e: 0, r: 0 },
    echoEnabled: true,
    echoChoice: 'QQ',
    includeUltimate: false,
    alreadyShielded: false,
    targetMr: 70,
    targetMaxHp: 2200,
    targetMissingHpPct: 35,
    alliesInAura: 3,
    avgAllyMissingHp: 1000,
    alliesLowHp: false,
    grievousWoundsPct: 0,
    bonusAbilityHaste: 0,
    blackfireBurningTargets: 1,
    bootId: 'none',
    items: createEmptySeraphineItems(),
    runes: createDefaultSeraphineRunePage(),
  }
}

export function clampSeraphineRanks(ranks: SeraphineSpellRanks): SeraphineSpellRanks {
  const clamp = (v: number, max: number) =>
    Math.max(0, Math.min(max, Math.round(Number.isFinite(v) ? v : 0)))
  return {
    q: clamp(ranks.q, 5),
    w: clamp(ranks.w, 5),
    e: clamp(ranks.e, 5),
    r: clamp(ranks.r, 3),
  }
}

export function deriveSeraphineLevel(ranks: SeraphineSpellRanks): number {
  const clamped = clampSeraphineRanks(ranks)
  return Math.max(1, Math.min(18, clamped.q + clamped.w + clamped.e + clamped.r))
}

export const SERA_BASE_AD = 50
export const SERA_BASE_AS = 0.669
export const SERA_AS_PER_LEVEL = 2.0
export const SERA_WINDUP_PCT = 0.187
export const SERA_BASE_MANA = 360
export const SERA_MANA_PER_LEVEL = 40
export const Q_BASE = [60, 85, 110, 135, 160] as const
export const Q_AP_RATIO = 0.4
export const Q_COOLDOWN = [8, 7.5, 7, 6.5, 6] as const
export const Q_MAX_EXECUTE_AMP = 0.75
export const Q_EXECUTE_THRESHOLD = 0.75

export const W_SHIELD_BASE = [60, 80, 100, 120, 140] as const
export const W_SHIELD_AP_RATIO = 0.2
export const W_MISSING_HP_HEAL_PCT = [0.08, 0.1, 0.12, 0.14, 0.16] as const
export const W_COOLDOWN = 22

export const E_BASE = [70, 100, 130, 160, 190] as const
export const E_AP_RATIO = 0.5
export const E_COOLDOWN = 11

export const R_BASE = [150, 200, 250] as const
export const R_AP_RATIO = 0.4

export const SPELL_CAST_TIME = 0.25
export const ECHO_DELAY_SEC = 0.033 // Official Wiki: Echoed ability casts after 0.033s delay (0.25 + 0.033 + 0.25 = 0.533s)
export const ECHO_TOTAL_CAST_TIME = SPELL_CAST_TIME * 2 + ECHO_DELAY_SEC
export const R_CAST_TIME = 0.5
export const NOTES_DURATION_SEC = 6.0 // Official Wiki: Notes last 6s, refreshed on subsequent Notes

export function computeQExecuteMult(missingHpPct01: number): number {
  const clamped = Math.max(0, Math.min(1, missingHpPct01))
  const progress = Math.min(1, clamped / Q_EXECUTE_THRESHOLD)
  return 1 + Q_MAX_EXECUTE_AMP * progress
}

export function resolveSeraphineLevel(input: SeraphineInput): number {
  if (input.level !== undefined) {
    return Math.max(1, Math.min(20, Math.round(input.level)))
  }
  return deriveSeraphineLevel(input.spellRanks)
}

export const round2 = (v: number): number => Math.round(v * 100) / 100
