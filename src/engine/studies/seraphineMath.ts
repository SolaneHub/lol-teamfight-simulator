import { computeDamageMultiplier } from '@/engine/mitigation'
import { HELIA_CONVERSION_RATE, round2 } from './helia/constants'
import { computeHeliaMaxCharges } from './helia/coreMath'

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

export interface SeraphineRuneBonusSummary {
  bonusAp: number
  bonusAh: number
  basicAh: number
  bonusAsPct: number
  bonusHp: number
  bonusMana: number
  bonusHspPct: number
  damageAmpMult: number
  ultDamageAmpMult: number
  revitalizeLowHp: boolean
  hasCoupDeGrace: boolean
  hasCutDown: boolean
  hasFirstStrike: boolean
  hasSummonAery: boolean
  aeryDmgBase: number
  aeryShieldBase: number
  hasArcaneComet: boolean
  cometDmgBase: number
  cometCdSec: number
  hasDeathfireTouch: boolean
  dftDpsBase: number
  comboBonusMagicDmg: number
  comboBonusTrueDmg: number
  sustainedBonusMagicDps: number
  sustainedBonusTrueDps: number
  runeShieldPerW: number
  runeHealPerW: number
}

export interface SeraphineComputedStats {
  level: number
  totalAp: number
  totalAh: number
  totalHspPct: number
  flatMagicPen: number
  magicPenPct: number
  mrShredPct: number
  mrFlatShred: number
  onHitMagicDmg: number
  moveSpeed: number
  bonusHp: number
  maxMana: number
  totalBmrPct: number
  attackSpeed: number
  windupSec: number
  totalGold: number
  ranks: { q: number; w: number; e: number; r: number }
  runeBonuses: SeraphineRuneBonusSummary
}

export interface SeraphineDamageBreakdown {
  qFirstPostMit: number
  qEchoPostMit: number
  ePostMit: number
  rPostMit: number
  notesAaPostMit: number
  itemBurnPostMit: number
  runeDamagePostMit: number
  totalComboPreMit: number
  totalComboPostMit: number
  sustainedPreMitDps: number
  sustainedPostMitDps: number
  notesCount: number
}

export interface SeraphineHealingBreakdown {
  wCooldownSec: number
  wShieldPerAlly: number
  wTeamShieldTotal: number
  wEffectiveMissingHpHealPct: number
  wHealPer1000MissingHp: number
  wHealPerAlly: number
  wTeamHealTotal: number
  heliaHealPerW: number
  runeSustainPerW: number
  diademConsonanceHps: number
  totalTeamSustainPerW: number
  sustainedShieldPerSec: number
  sustainedHealPerSec: number
  sustainedTotalSustainPerSec: number
}

export interface SeraphineAnalysisResult {
  stats: SeraphineComputedStats
  damage: SeraphineDamageBreakdown
  healing: SeraphineHealingBreakdown
  combinedCombatValue: number
}

export interface SeraphineLevelCurvePoint {
  level: number
  comboDamage: number
  teamSustain: number
  sustainedDps: number
  sustainedHps: number
}

export interface SeraphineLevelCurveResult {
  points: SeraphineLevelCurvePoint[]
  damagePolyline: string
  sustainPolyline: string
  dpsPolyline: string
  hpsPolyline: string
  currentDamagePt: { x: number; y: number }
  currentSustainPt: { x: number; y: number }
  currentDpsPt: { x: number; y: number }
  currentHpsPt: { x: number; y: number }
  comboMaxY: number
  rateMaxY: number
}

// Official Patch 16.23.1 Seraphine stats & spell formulas (verified against public/data/spellFormulas.json)
const SERA_BASE_AD = 50
const SERA_BASE_AS = 0.669
const SERA_AS_PER_LEVEL = 2.0
const SERA_WINDUP_PCT = 0.187
const SERA_BASE_MANA = 360
const SERA_MANA_PER_LEVEL = 40

const Q_BASE = [60, 85, 110, 135, 160] as const
const Q_AP_RATIO = 0.4
const Q_COOLDOWN = [8, 7.5, 7, 6.5, 6] as const
const Q_MAX_EXECUTE_AMP = 0.75 // Official Wiki: +7.5% per 7.5% missing HP, up to +75% at 75% missing HP (25% HP)
const Q_EXECUTE_THRESHOLD = 0.75 // 75% missing HP = 25% remaining HP

const W_SHIELD_BASE = [60, 80, 100, 120, 140] as const
const W_SHIELD_AP_RATIO = 0.2
const W_MISSING_HP_HEAL_PCT = [0.08, 0.1, 0.12, 0.14, 0.16] as const
const W_COOLDOWN = 22

const E_BASE = [70, 100, 130, 160, 190] as const
const E_AP_RATIO = 0.5
const E_COOLDOWN = 11

const R_BASE = [150, 200, 250] as const
const R_AP_RATIO = 0.4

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

function resolveSeraphineLevel(input: SeraphineInput): number {
  if (input.level !== undefined && Number.isFinite(input.level)) {
    return Math.max(1, Math.min(18, Math.round(input.level)))
  }
  return deriveSeraphineLevel(input.spellRanks)
}

function hasRune(runes: SeraphineRunePage, id: number): boolean {
  return (
    runes.keystoneId === id ||
    runes.primarySlot1Id === id ||
    runes.primarySlot2Id === id ||
    runes.primarySlot3Id === id ||
    runes.secondaryRune1Id === id ||
    runes.secondaryRune2Id === id
  )
}

function countJackOfAllTradesStacks(items: SeraphineBuildItems, boot: SeraphineBootOption): number {
  const stats = new Set<string>()
  if (boot.moveSpeed > 0) {
    stats.add('flatMs')
  }
  if (boot.abilityHaste) {
    stats.add('ah')
  }
  if (boot.flatMagicPen) {
    stats.add('flatMpen')
  }
  if (boot.magicPenPct) {
    stats.add('pctMpen')
  }
  if (boot.attackSpeedPct) {
    stats.add('as')
  }
  if (boot.id === '3047' || boot.id === '3174') {
    stats.add('armor')
  }
  if (boot.id === '3111' || boot.id === '3173') {
    stats.add('mr')
    stats.add('tenacity')
  }
  if (boot.id === '3008' || boot.id === '3168') {
    stats.add('omnivamp')
  }
  if (boot.id === '3172') {
    stats.add('lifesteal')
  }
  const hasApItem =
    items.echoesOfHelia ||
    items.moonstoneRenewer ||
    items.staffOfFlowingWater ||
    items.ardentCenser ||
    items.redemption ||
    items.imperialMandate ||
    items.shurelyasBattlesong ||
    items.dawncore ||
    items.seraphsEmbrace ||
    items.blackfireTorch ||
    items.liandrysTorment ||
    items.ludensEcho ||
    items.malignance ||
    items.rabadonsDeathcap ||
    items.voidStaff ||
    items.cryptbloom ||
    items.bloodlettersCurse ||
    items.cosmicDrive ||
    items.horizonFocus ||
    items.shadowflame ||
    items.rylaisCrystalScepter ||
    items.zhonyasHourglass ||
    items.bansheesVeil ||
    items.lichBane
  if (hasApItem) {
    stats.add('ap')
  }
  const hasAhItem =
    items.echoesOfHelia ||
    items.moonstoneRenewer ||
    items.staffOfFlowingWater ||
    items.redemption ||
    items.mikaelsBlessing ||
    items.imperialMandate ||
    items.shurelyasBattlesong ||
    items.seraphsEmbrace ||
    items.blackfireTorch ||
    items.ludensEcho ||
    items.malignance ||
    items.cryptbloom ||
    items.bloodlettersCurse ||
    items.cosmicDrive ||
    items.horizonFocus ||
    items.lichBane
  if (hasAhItem) {
    stats.add('ah')
  }
  const hasHpItem =
    items.echoesOfHelia ||
    items.moonstoneRenewer ||
    items.diademOfSongs ||
    items.mikaelsBlessing ||
    items.dreamMaker ||
    items.zazzaksRealmspike ||
    items.celestialOpposition ||
    items.solsticeSleigh ||
    items.bloodsong ||
    items.liandrysTorment ||
    items.bloodlettersCurse ||
    items.cosmicDrive ||
    items.rylaisCrystalScepter
  if (hasHpItem) {
    stats.add('hp')
  }
  const hasManaItem =
    items.diademOfSongs ||
    items.seraphsEmbrace ||
    items.blackfireTorch ||
    items.ludensEcho ||
    items.malignance
  if (hasManaItem) {
    stats.add('mana')
  }
  const hasBmrItem =
    items.echoesOfHelia ||
    items.moonstoneRenewer ||
    items.diademOfSongs ||
    items.staffOfFlowingWater ||
    items.ardentCenser ||
    items.redemption ||
    items.mikaelsBlessing ||
    items.imperialMandate ||
    items.shurelyasBattlesong ||
    items.dreamMaker ||
    items.zazzaksRealmspike ||
    items.celestialOpposition ||
    items.solsticeSleigh ||
    items.bloodsong ||
    items.dawncore
  if (hasBmrItem) {
    stats.add('bmr')
  }
  const hasHspItem =
    items.diademOfSongs ||
    items.staffOfFlowingWater ||
    items.ardentCenser ||
    items.redemption ||
    items.mikaelsBlessing ||
    items.dawncore
  if (hasHspItem) {
    stats.add('hsp')
  }
  if (
    items.dreamMaker ||
    items.zazzaksRealmspike ||
    items.celestialOpposition ||
    items.solsticeSleigh ||
    items.bloodsong
  ) {
    stats.add('goldGen')
    stats.add('hreg')
  }
  if (items.ardentCenser || items.shurelyasBattlesong || items.cosmicDrive || items.lichBane) {
    stats.add('pctMs')
  }
  if (items.shadowflame) {
    stats.add('flatMpen')
  }
  if (items.voidStaff || items.cryptbloom) {
    stats.add('pctMpen')
  }
  if (items.zhonyasHourglass) {
    stats.add('armor')
  }
  if (items.bansheesVeil) {
    stats.add('mr')
  }
  return stats.size
}

function computeRuneStatBonuses(
  runes: SeraphineRunePage,
  lvl: number,
  alliesLowHp: boolean,
  jackStacks: number,
): {
  bonusAp: number
  bonusAh: number
  basicAh: number
  bonusAsPct: number
  bonusHp: number
  bonusMana: number
  bonusHspPct: number
  damageAmpMult: number
  ultDamageAmpMult: number
  revitalizeLowHp: boolean
  hasCoupDeGrace: boolean
  hasCutDown: boolean
  hasFirstStrike: boolean
} {
  let bonusAp = 0
  let bonusAh = 0
  let basicAh = 0
  let bonusAsPct = 0
  let bonusHp = 0
  let bonusMana = 0
  let bonusHspPct = 0
  let damageAmpMult = 1.0
  let ultDamageAmpMult = 1.0

  // Stat Shards (Offense / Flex / Defense)
  const scalingHpShard = Math.round(10 + ((180 - 10) / 17) * (lvl - 1))
  if (runes.shardOffense === 'ap') {
    bonusAp += 9
  } else if (runes.shardOffense === 'as') {
    bonusAsPct += 10
  } else if (runes.shardOffense === 'ah') {
    bonusAh += 8
  }

  if (runes.shardFlex === 'ap') {
    bonusAp += 9
  } else if (runes.shardFlex === 'hp_scale') {
    bonusHp += scalingHpShard
  }

  if (runes.shardDefense === 'hp_flat') {
    bonusHp += 65
  } else if (runes.shardDefense === 'hp_scale') {
    bonusHp += scalingHpShard
  }

  // Keystones (stat/amp portion)
  if (hasRune(runes, 8010)) {
    // Conqueror (12 stacks): 21.6..48 AP
    bonusAp += 21.6 + ((48 - 21.6) / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8008)) {
    // Lethal Tempo (ranged, 6 stacks): +24% AS
    bonusAsPct += 24
  }
  if (hasRune(runes, 8005)) {
    // Press the Attack: +8% damage amp until leaving combat
    damageAmpMult *= 1.08
  }
  const hasFirstStrike = hasRune(runes, 8369)

  // Sorcery minor runes
  if (hasRune(runes, 8224)) {
    // Official Wiki V25.05: Axiom Arcanist grants +8% for AoE ultimates (Seraphine R Encore is AoE; +12% is single-target)
    ultDamageAmpMult *= 1.08
  }
  if (hasRune(runes, 8226)) {
    // Manaflow Band: +250 bonus mana
    bonusMana += 250
  }
  if (hasRune(runes, 8210)) {
    // Transcendence: +5 AH at Lv 5+, +10 AH at Lv 8+
    if (lvl >= 8) {
      bonusAh += 10
    } else if (lvl >= 5) {
      bonusAh += 5
    }
  }
  if (hasRune(runes, 8233)) {
    // Absolute Focus: +3..30 AP
    bonusAp += 3 + (27 / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8232)) {
    // Waterwalking: +13..30 AP in river
    bonusAp += 13 + (17 / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8236)) {
    // Gathering Storm: 4 * n * (n + 1) AP for n stacks (0m: 0, 10m: 8, 20m: 24, 30m: 48, 40m: 80, 50m: 120, 60m: 168)
    const n = Math.max(0, Math.min(6, Math.round(runes.gatheringStormStacks ?? 0)))
    bonusAp += 4 * n * (n + 1)
  }

  // Resolve minor runes
  const hasRevitalize = hasRune(runes, 8453)
  if (hasRevitalize) {
    // Official Wiki: +5% base HSP; the +10% below 40% HP stacks multiplicatively on heals
    // and recursively on shields (handled via revitalizeLowHp flag)
    bonusHspPct += 5
  }
  if (hasRune(runes, 8451)) {
    // Overgrowth: ~+120 bonus HP
    bonusHp += 120
  }

  // Precision minor runes
  if (hasRune(runes, 9105)) {
    // Legend: Haste: +15 Basic Ability Haste
    basicAh += 15
  }
  if (hasRune(runes, 9104)) {
    // Legend: Alacrity: +18% AS
    bonusAsPct += 18
  }
  const hasCoupDeGrace = hasRune(runes, 8014)
  const hasCutDown = hasRune(runes, 8017)
  if (hasRune(runes, 8299)) {
    // Last Stand: ~+5% average amp
    damageAmpMult *= 1.05
  }

  // Inspiration minor runes
  if (hasRune(runes, 8316)) {
    // Official Wiki: Jack Of All Trades grants +1 AH per unique innate item/boot stat,
    // +10 AP at 5+ stacks, and +25 AP at 10+ stacks.
    bonusAh += jackStacks
    if (jackStacks >= 10) {
      bonusAp += 25
    } else if (jackStacks >= 5) {
      bonusAp += 10
    }
  }
  if (hasRune(runes, 8345)) {
    // Biscuit Delivery: +90 bonus HP
    bonusHp += 90
  }

  return {
    bonusAp: round2(bonusAp),
    bonusAh,
    basicAh,
    bonusAsPct,
    bonusHp,
    bonusMana,
    bonusHspPct,
    damageAmpMult,
    ultDamageAmpMult,
    revitalizeLowHp: hasRevitalize && alliesLowHp,
    hasCoupDeGrace,
    hasCutDown,
    hasFirstStrike,
  }
}

export function computeSeraphineStats(input: SeraphineInput): SeraphineComputedStats {
  const lvl = resolveSeraphineLevel(input)
  const items = input.items
  const ranks = clampSeraphineRanks(input.spellRanks)
  const runes = input.runes ?? createDefaultSeraphineRunePage()
  const boot = getSeraphineBootOption(input.bootId)
  const jackStacks = hasRune(runes, 8316) ? countJackOfAllTradesStacks(items, boot) : 0
  const runeStats = computeRuneStatBonuses(runes, lvl, input.alliesLowHp, jackStacks)
  let msPctBonus = runes.shardFlex === 'ms' ? 2 : 0
  let itemBonusAsPct = boot.attackSpeedPct ?? 0
  let onHitMagicDmg = 0
  let flatMagicPen = boot.flatMagicPen ?? 0
  let magicPenPct = boot.magicPenPct ?? 0
  let mrShredPct = 0
  let mrFlatShred = 0

  let rawAp = runeStats.bonusAp
  let totalAh =
    Math.max(0, Number.isFinite(input.bonusAbilityHaste) ? input.bonusAbilityHaste : 0) +
    runeStats.bonusAh +
    (boot.abilityHaste ?? 0)
  let totalBmrPct = 0
  let bonusHp = runeStats.bonusHp
  let bonusMana = runeStats.bonusMana
  let totalGold = boot.gold
  let totalHspPct = runeStats.bonusHspPct

  // Support / Enchanter items (exact Patch 16.23.1 stats)
  if (items.echoesOfHelia) {
    rawAp += 35
    totalAh += 20
    bonusHp += 200
    totalBmrPct += 125
    totalGold += 2200
  }
  if (items.moonstoneRenewer) {
    rawAp += 25
    totalAh += 20
    bonusHp += 200
    totalBmrPct += 125
    totalGold += 2200
  }
  if (items.diademOfSongs) {
    bonusHp += 200
    bonusMana += 1000
    totalBmrPct += 100
    totalHspPct += 8 // Harmony added below after all bonusMana is summed
    totalGold += 2250
  }
  if (items.staffOfFlowingWater) {
    rawAp += 75 // 35 base + 40 Rapids
    totalAh += 25 // 10 base + 15 Rapids
    totalBmrPct += 125
    totalHspPct += 10
    totalGold += 2250
  }
  if (items.ardentCenser) {
    rawAp += 45
    totalHspPct += 10
    totalBmrPct += 125
    msPctBonus += 4
    itemBonusAsPct += 25 // Sanctify
    onHitMagicDmg += 20 // Sanctify on-hit
    totalGold += 2200
  }
  if (items.redemption) {
    rawAp += 30
    totalAh += 15
    totalHspPct += 10
    totalBmrPct += 100
    totalGold += 2300
  }
  if (items.mikaelsBlessing) {
    bonusHp += 250
    totalAh += 15
    totalHspPct += 12
    totalBmrPct += 100
    totalGold += 2300
  }
  if (items.imperialMandate) {
    rawAp += 60
    totalAh += 15
    totalBmrPct += 150
    totalGold += 2400
  }
  if (items.shurelyasBattlesong) {
    rawAp += 50
    totalAh += 15
    totalBmrPct += 125
    msPctBonus += 4
    totalGold += 2200
  }
  if (items.dreamMaker) {
    bonusHp += 200
    totalBmrPct += 75
    totalGold += 400
  }
  if (items.zazzaksRealmspike) {
    bonusHp += 200
    totalBmrPct += 75
    totalGold += 400
  }
  if (items.celestialOpposition) {
    bonusHp += 200
    totalBmrPct += 75
    totalGold += 400
  }
  if (items.solsticeSleigh) {
    bonusHp += 200
    totalBmrPct += 75
    totalGold += 400
  }
  if (items.bloodsong) {
    bonusHp += 200
    totalBmrPct += 75
    totalGold += 400
  }
  if (items.dawncore) {
    totalBmrPct += 100
    totalHspPct += 16
    rawAp += 45
    totalGold += 2500
  }

  // AP / Mage items (exact Patch 16.23.1 stats)
  if (items.seraphsEmbrace) {
    rawAp += 70
    bonusMana += 1000
    totalAh += 25
    totalGold += 2900
  }
  if (items.blackfireTorch) {
    rawAp += 80
    totalAh += 20
    bonusMana += 600
    totalGold += 2800
  }
  if (items.liandrysTorment) {
    rawAp += 60
    bonusHp += 300
    totalGold += 3000
  }
  if (items.ludensEcho) {
    rawAp += 100
    bonusMana += 600
    totalAh += 10
    totalGold += 2750
  }
  if (items.malignance) {
    rawAp += 90
    bonusMana += 600
    totalAh += 15
    if (input.includeUltimate && ranks.r > 0) {
      mrFlatShred += 10 // Hatefog MR shred
    }
    totalGold += 2700
  }
  if (items.rabadonsDeathcap) {
    rawAp += 130
    totalGold += 3500
  }
  if (items.voidStaff) {
    rawAp += 95
    magicPenPct = round2((1 - (1 - magicPenPct / 100) * (1 - 0.4)) * 100)
    totalGold += 3000
  }
  if (items.cryptbloom) {
    rawAp += 75
    totalAh += 20
    magicPenPct = round2((1 - (1 - magicPenPct / 100) * (1 - 0.3)) * 100)
    totalGold += 3000
  }
  if (items.bloodlettersCurse) {
    rawAp += 65
    bonusHp += 400
    totalAh += 15
    mrShredPct = 30 // Vile Decay (4 stacks × 7.5%)
    totalGold += 2900
  }
  if (items.cosmicDrive) {
    rawAp += 70
    bonusHp += 350
    totalAh += 25
    msPctBonus += 4
    totalGold += 3000
  }
  if (items.horizonFocus) {
    rawAp += 75
    totalAh += 25
    totalGold += 2700
  }
  if (items.shadowflame) {
    rawAp += 110
    flatMagicPen += 15
    totalGold += 3200
  }
  if (items.rylaisCrystalScepter) {
    rawAp += 65
    bonusHp += 400
    totalGold += 2600
  }
  if (items.zhonyasHourglass) {
    rawAp += 105
    totalGold += 3250
  }
  if (items.bansheesVeil) {
    rawAp += 105
    totalGold += 3000
  }
  if (items.lichBane) {
    rawAp += 100
    totalAh += 10
    msPctBonus += 6
    totalGold += 2900
  }

  // Cross-item passive scalings (evaluated after all bonusMana, totalBmrPct, and MS are summed)
  // Official Wiki: Celerity grants +1% MS, +7% flat bonus MS, and +7% additive MS% when other additive MS% > 5%
  const hasCelerity = hasRune(runes, 8234)
  const flatBonusMs = boot.moveSpeed * (hasCelerity ? 1.07 : 1)
  const effectiveMsPct = hasCelerity
    ? msPctBonus > 5
      ? (msPctBonus + 1) * 1.07
      : msPctBonus + 1
    : msPctBonus
  const moveSpeed = Math.round((330 + flatBonusMs) * (1 + effectiveMsPct / 100))
  if (boot.msToApRatio) {
    rawAp += moveSpeed * boot.msToApRatio
  }
  if (items.seraphsEmbrace) {
    // Awe: +2% bonus Mana as AP
    rawAp += bonusMana * 0.02
  }
  if (items.diademOfSongs) {
    // Harmony: +0.5% HSP per 100 bonus Mana (stacks with Seraph's, Blackfire, Luden's, Manaflow)
    totalHspPct += (bonusMana / 100) * 0.5
  }
  if (items.dawncore) {
    // First Light: +15 AP and +2% HSP per 100% total BMR
    rawAp += (totalBmrPct / 100) * 15
    totalHspPct += (totalBmrPct / 100) * 2
  }

  // Official Wiki: Blackfire Torch (+4% AP per burning champion, 1..5) stacks ADDITIVELY
  // with other % AP multipliers such as Rabadon's Deathcap Magical Opus (+30% AP).
  const bfTargets = Math.max(1, Math.min(5, Math.round(input.blackfireBurningTargets ?? 1)))
  const pctApBonus =
    (items.blackfireTorch ? 0.04 * bfTargets : 0) + (items.rabadonsDeathcap ? 0.3 : 0)
  const totalAp = rawAp * (1 + pctApBonus)

  const baseMana = SERA_BASE_MANA + SERA_MANA_PER_LEVEL * (lvl - 1) * (0.7025 + 0.0175 * (lvl - 1))
  const maxMana = Math.round(baseMana + bonusMana)

  const lvlAsBonusPct = SERA_AS_PER_LEVEL * (lvl - 1) * (0.7025 + 0.0175 * (lvl - 1))
  const attackSpeed = Math.min(
    2.5,
    SERA_BASE_AS * (1 + (lvlAsBonusPct + runeStats.bonusAsPct + itemBonusAsPct) / 100),
  )
  const windupSec = SERA_WINDUP_PCT / attackSpeed

  // Proc-based keystone & minor rune outputs (computed using final totalAp & bonusHp)
  let comboBonusMagicDmg = 0
  let comboBonusTrueDmg = 0
  let sustainedBonusMagicDps = 0
  let sustainedBonusTrueDps = 0
  let runeShieldPerW = 0
  let runeHealPerW = 0

  const hasCc = ranks.e > 0 || (input.includeUltimate && ranks.r > 0) || items.rylaisCrystalScepter

  const hasSummonAery = hasRune(runes, 8214)
  const hasArcaneComet = hasRune(runes, 8229)
  const hasDeathfireTouch = hasRune(runes, 8992)
  let aeryDmgBase = 0
  let aeryShieldBase = 0
  let cometDmgBase = 0
  let cometCdSec = 20
  let dftDpsBase = 0

  if (hasSummonAery) {
    // Official Wiki V26.11: Summon Aery: 10..50 + 5% AP offensive; 20..100 + 22.5% AP ally shield
    aeryDmgBase = 10 + (40 / 17) * (lvl - 1) + 0.05 * totalAp
    aeryShieldBase = 20 + (80 / 17) * (lvl - 1) + 0.225 * totalAp
    comboBonusMagicDmg += aeryDmgBase
    sustainedBonusMagicDps += aeryDmgBase / 3.5
    runeShieldPerW += aeryShieldBase
  } else if (hasArcaneComet) {
    // Official Patch 16.23.1 (V26.09): 15..100 + 5% AP, up to +100% (2x) at >= 750 range; 20..8s CD (hit CDR removed)
    cometDmgBase = (15 + (85 / 17) * (lvl - 1) + 0.05 * totalAp) * 2
    cometCdSec = 20 - (12 / 17) * (lvl - 1)
    comboBonusMagicDmg += cometDmgBase
    sustainedBonusMagicDps += cometDmgBase / cometCdSec
  } else if (hasDeathfireTouch) {
    // Official Patch 16.23.1: 3..12 + 2.5% AP magic DPS; 2s duration on AoE (Q/E/R), +75% after 3s continuous burn
    dftDpsBase = 3 + (9 / 17) * (lvl - 1) + 0.025 * totalAp
    comboBonusMagicDmg += dftDpsBase * 2
    sustainedBonusMagicDps += dftDpsBase
  } else if (hasRune(runes, 8112)) {
    // Electrocute: 70..240 + 5% AP
    const elecDmg = 70 + (170 / 17) * (lvl - 1) + 0.05 * totalAp
    comboBonusMagicDmg += elecDmg
    sustainedBonusMagicDps += elecDmg / 20
  } else if (hasRune(runes, 8128)) {
    // Dark Harvest: 30 + 11 * ~8 stacks + 10% AP
    const dhDmg = 30 + 88 + 0.1 * totalAp
    comboBonusMagicDmg += dhDmg
    sustainedBonusMagicDps += dhDmg / 35
  } else if (hasRune(runes, 8465)) {
    // Guardian: 45..150 + 15% AP + 5% bonus HP on Seraphine + 1 ally (2x)
    const guardShield = 45 + (105 / 17) * (lvl - 1) + 0.15 * totalAp + 0.05 * bonusHp
    runeShieldPerW += guardShield * 2
  } else if (hasRune(runes, 8005)) {
    // Press the Attack proc: 40..160
    const ptaDmg = 40 + (120 / 17) * (lvl - 1)
    comboBonusMagicDmg += ptaDmg
    sustainedBonusMagicDps += ptaDmg / 8
  }

  if (hasRune(runes, 8237)) {
    // Scorch: 20..40 magic damage on 10s CD
    const scorchDmg = 20 + (20 / 17) * (lvl - 1)
    comboBonusMagicDmg += scorchDmg
    sustainedBonusMagicDps += scorchDmg / 10
  }
  if (hasRune(runes, 8126) && hasCc) {
    // Official Wiki: Cheap Shot (10..45 true damage, 4s CD) requires impaired movement/actions (E/R/Rylai's)
    const cheapDmg = 10 + (35 / 17) * (lvl - 1)
    comboBonusTrueDmg += cheapDmg
    sustainedBonusTrueDps += cheapDmg / 4
  }
  // Sudden Impact (8143): requires dash/leap/blink/teleport/stealth — Seraphine has none in her kit (0 bonus)
  if (hasRune(runes, 8463) && hasCc) {
    // Official Wiki: Font of Life (ranged 70% = 7..35 heal to user + 1 ally, 20s CD) triggers on slow/immobilize
    const folSingle = (10 + (40 / 17) * (lvl - 1)) * 0.7
    runeHealPerW += input.alliesInAura > 1 ? folSingle * 2 : folSingle
  }
  if (hasRune(runes, 8401) && (ranks.w > 0 || hasRune(runes, 8465))) {
    // Official Wiki: Shield Bash triggers only when gaining a shield (W or Guardian)
    const estShield =
      ranks.w > 0 ? (W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp : 0
    const sbDmg = 5 + (25 / 17) * (lvl - 1) + 0.015 * bonusHp + 0.085 * estShield
    comboBonusMagicDmg += sbDmg
  }

  return {
    level: lvl,
    totalAp: round2(totalAp),
    totalAh: Math.round(totalAh),
    totalHspPct: round2(totalHspPct),
    flatMagicPen,
    magicPenPct,
    mrShredPct,
    mrFlatShred,
    onHitMagicDmg,
    moveSpeed,
    bonusHp,
    maxMana,
    totalBmrPct,
    attackSpeed: round2(attackSpeed),
    windupSec: round2(windupSec),
    totalGold,
    ranks,
    runeBonuses: {
      ...runeStats,
      damageAmpMult:
        runeStats.damageAmpMult *
        (1 + (boot.damageAmpPct ?? 0) / 100) *
        (items.bloodsong ? 1.08 : 1.0) *
        (items.imperialMandate && (ranks.e > 0 || (input.includeUltimate && ranks.r > 0))
          ? 1.07
          : 1.0),
      hasSummonAery,
      aeryDmgBase: round2(aeryDmgBase),
      aeryShieldBase: round2(aeryShieldBase),
      hasArcaneComet,
      cometDmgBase: round2(cometDmgBase),
      cometCdSec: round2(cometCdSec),
      hasDeathfireTouch,
      dftDpsBase: round2(dftDpsBase),
      comboBonusMagicDmg: round2(comboBonusMagicDmg),
      comboBonusTrueDmg: round2(comboBonusTrueDmg),
      sustainedBonusMagicDps: round2(sustainedBonusMagicDps),
      sustainedBonusTrueDps: round2(sustainedBonusTrueDps),
      runeShieldPerW: round2(runeShieldPerW),
      runeHealPerW: round2(runeHealPerW),
    },
  }
}

function computeQExecuteMultiplier(missingHpPct01: number): number {
  const clamped = Math.max(0, Math.min(1, missingHpPct01))
  const progress = Math.min(1, clamped / Q_EXECUTE_THRESHOLD)
  return 1 + Q_MAX_EXECUTE_AMP * progress
}

export function computeSeraphineAnalysis(input: SeraphineInput): SeraphineAnalysisResult {
  const lvl = resolveSeraphineLevel(input)
  const stats = computeSeraphineStats(input)
  const {
    totalAp,
    totalAh,
    totalHspPct,
    flatMagicPen,
    magicPenPct,
    mrShredPct,
    mrFlatShred,
    onHitMagicDmg,
    maxMana,
    attackSpeed,
    windupSec,
    ranks,
    runeBonuses,
  } = stats
  const basicCdrDiv = 1 + (totalAh + runeBonuses.basicAh) / 100
  const dmgAmp = runeBonuses.damageAmpMult

  const targetMr = Math.max(0, Number.isFinite(input.targetMr) ? input.targetMr : 0)
  const shreddedMr = Math.max(0, targetMr * (1 - mrShredPct / 100) - mrFlatShred)
  const effectiveMr = Math.max(0, shreddedMr * (1 - magicPenPct / 100) - flatMagicPen)
  const shadowflameMult = input.items.shadowflame && input.targetMissingHpPct >= 60 ? 1.2 : 1.0
  const magicMult = computeDamageMultiplier(effectiveMr) * shadowflameMult
  const physMult = computeDamageMultiplier(Math.max(25, targetMr * 1.05))

  const targetMaxHp = Math.max(500, Number.isFinite(input.targetMaxHp) ? input.targetMaxHp : 2200)
  const startMissingPct =
    Math.max(
      0,
      Math.min(95, Number.isFinite(input.targetMissingHpPct) ? input.targetMissingHpPct : 0),
    ) / 100

  const allies = Math.max(1, Math.min(5, Math.round(input.alliesInAura || 1)))
  const avgAllyMissingHp = Math.max(
    0,
    Number.isFinite(input.avgAllyMissingHp) ? input.avgAllyMissingHp : 1000,
  )
  const gw = Math.max(0, Math.min(0.9, (input.grievousWoundsPct || 0) / 100))
  // Official Wiki: Revitalize's +10% below 40% HP stacks multiplicatively with Heal Power
  // and recursively with Shield Power: (1 + H) * (1 + 0.1 * (1 + H)) -> +16.025% alone.
  const baseHspMult = 1 + totalHspPct / 100
  const hspMult = runeBonuses.revitalizeLowHp ? baseHspMult * (1 + 0.1 * baseHspMult) : baseHspMult
  const healMult = baseHspMult * (runeBonuses.revitalizeLowHp ? 1.1 : 1) * (1 - gw)

  // --- DAMAGE CALCULATION (Optimal order: R -> E -> Q to maximize Q missing-HP execute) ---
  const isEchoQ = input.echoEnabled && input.echoChoice === 'QQ'
  const isEchoE = input.echoEnabled && input.echoChoice === 'EE'
  const isEchoW = input.echoEnabled && input.echoChoice === 'WW'

  // R — Encore (amplified by Axiom Arcanist when equipped)
  const rPreMit =
    input.includeUltimate && ranks.r > 0
      ? ((R_BASE[ranks.r - 1] ?? 150) + R_AP_RATIO * totalAp) *
        dmgAmp *
        runeBonuses.ultDamageAmpMult
      : 0
  const rPostMit = rPreMit * magicMult

  // E — Beat Drop (Double E if Echo EE enabled)
  const eSinglePreMit =
    ranks.e > 0 ? ((E_BASE[ranks.e - 1] ?? 70) + E_AP_RATIO * totalAp) * dmgAmp : 0
  const ePreMit = isEchoE ? eSinglePreMit * 2 : eSinglePreMit
  const ePostMit = ePreMit * magicMult

  // Q — High Note (cast last among damage spells so R + E lower target HP before Q execute)
  const preQMissingPct = Math.min(1, startMissingPct + (rPostMit + ePostMit) / targetMaxHp)
  const qBase = ranks.q > 0 ? (Q_BASE[ranks.q - 1] ?? 60) + Q_AP_RATIO * totalAp : 0
  const qFirstPreMit = qBase * computeQExecuteMultiplier(preQMissingPct) * dmgAmp
  const qFirstPostMit = qFirstPreMit * magicMult

  let qEchoPreMit = 0
  let qEchoPostMit = 0
  if (isEchoQ && ranks.q > 0) {
    const newMissingPct = Math.min(1, preQMissingPct + qFirstPostMit / targetMaxHp)
    qEchoPreMit = qBase * computeQExecuteMultiplier(newMissingPct) * dmgAmp
    qEchoPostMit = qEchoPreMit * magicMult
  }

  // Passive — Stage Presence (Notes) + 1 woven AA
  // Official Wiki: each ability cast grants +1 Note (max 4 per unit), R grants 4 Notes to allies hit;
  // Seraphine's own Notes deal 100% damage, while Notes from allies are reduced by 75% (deal 25% damage).
  const basicCastsInCombo =
    (ranks.q > 0 ? (isEchoQ ? 2 : 1) : 0) +
    (ranks.e > 0 ? (isEchoE ? 2 : 1) : 0) +
    (ranks.w > 0 ? (isEchoW ? 2 : 1) : 0)
  const rCastCount = input.includeUltimate && ranks.r > 0 ? 1 : 0
  const selfNotes = Math.min(4, basicCastsInCombo + rCastCount)
  const allyNotesEach = allies > 1 ? Math.min(4, basicCastsInCombo + (rCastCount > 0 ? 4 : 0)) : 0
  const notesCount = selfNotes + allyNotesEach * Math.max(0, allies - 1)
  const effectiveNotesMult = selfNotes + allyNotesEach * Math.max(0, allies - 1) * 0.25
  const singleNotePreMit = (4 + (21 / 17) * (lvl - 1) + 0.04 * totalAp) * dmgAmp
  const notesPreMit = singleNotePreMit * effectiveNotesMult
  const notesAaPreMit = SERA_BASE_AD * dmgAmp + notesPreMit + onHitMagicDmg * dmgAmp
  const notesAaPostMit =
    SERA_BASE_AD * dmgAmp * physMult + (notesPreMit + onHitMagicDmg * dmgAmp) * magicMult

  // Item burns & procs (Blackfire, Liandry, Luden, Malignance, Zaz'Zak, Imperial Mandate, Lich Bane)
  // Triggered strictly by damaging abilities (Q/E/R — not W or basic attacks)
  const hasDamagingSpell = ranks.q > 0 || ranks.e > 0 || (input.includeUltimate && ranks.r > 0)
  let blackfireBurnPreMit = 0
  let liandryBurnPreMit = 0
  let otherItemBurnPreMit = 0
  if (input.items.blackfireTorch && hasDamagingSpell) {
    // 6 periodic proc ticks of (10 + 1% AP) over 3s (1st tick on hit + 5 ticks every 0.5s)
    blackfireBurnPreMit = (60 + 0.06 * totalAp) * dmgAmp
  }
  if (input.items.liandrysTorment && hasDamagingSpell) {
    // Torment: 2% max HP/s for 3s (6% max HP over 6 ticks)
    liandryBurnPreMit = targetMaxHp * 0.06 * dmgAmp
  }
  if (input.items.ludensEcho && hasDamagingSpell) {
    otherItemBurnPreMit += 75 + 0.1 * totalAp
  }
  if (input.items.malignance && input.includeUltimate && ranks.r > 0) {
    otherItemBurnPreMit += 180 + 0.15 * totalAp
  }
  if (input.items.zazzaksRealmspike && hasDamagingSpell) {
    otherItemBurnPreMit += 10 + 0.2 * totalAp + targetMaxHp * 0.03
  }
  if (input.items.lichBane && (hasDamagingSpell || ranks.w > 0)) {
    // Lich Bane Spellblade: 75% Base AD + 45% AP bonus magic damage on-hit (1.5s CD)
    otherItemBurnPreMit += SERA_BASE_AD * 0.75 + totalAp * 0.45
  }
  otherItemBurnPreMit *= dmgAmp
  const itemBurnPreMit = blackfireBurnPreMit + liandryBurnPreMit + otherItemBurnPreMit
  const itemBurnPostMit = itemBurnPreMit * magicMult

  // Keystone & Minor Rune proc damage
  const runeComboPreMit = runeBonuses.comboBonusMagicDmg + runeBonuses.comboBonusTrueDmg
  const runeDamagePostMit =
    runeBonuses.comboBonusMagicDmg * magicMult + runeBonuses.comboBonusTrueDmg

  const totalComboPreMit =
    qFirstPreMit +
    qEchoPreMit +
    ePreMit +
    rPreMit +
    notesAaPreMit +
    itemBurnPreMit +
    runeComboPreMit
  const totalComboPostMit =
    qFirstPostMit +
    qEchoPostMit +
    ePostMit +
    rPostMit +
    notesAaPostMit +
    itemBurnPostMit +
    runeDamagePostMit

  // Sustained DPS (optimal AA weaving with Seraphine's 18.7% windup + 0.25s cast times)
  // Imperial Mandate (16.23.1 Control): +20 AH for immobilizing abilities (Seraphine E & R)
  const eCdrDiv = 1 + (totalAh + runeBonuses.basicAh + (input.items.imperialMandate ? 20 : 0)) / 100
  const qCd = ranks.q > 0 ? Math.max(1.5, (Q_COOLDOWN[ranks.q - 1] ?? 8) / basicCdrDiv) : 99
  const eCd = ranks.e > 0 ? Math.max(1.5, E_COOLDOWN / eCdrDiv) : 99
  const wCd = Math.max(1.5, W_COOLDOWN / basicCdrDiv)

  const castTime = 0.25
  const backswing = Math.max(0, 1 / attackSpeed - windupSec)
  const activeCds = [ranks.q > 0 ? qCd : 0, ranks.e > 0 ? eCd : 0, ranks.w > 0 ? wCd : 0].filter(
    (c) => c > 0,
  )
  let castBusy = 0
  let castOverflow = 0
  for (const cd of activeCds) {
    castBusy += castTime / (cd + castTime)
    if (castTime > backswing) {
      castOverflow += (castTime - backswing) / (cd + castTime)
    }
  }
  const optimalAaPerSec = Math.min(
    attackSpeed * (1 - Math.min(0.6, castOverflow)),
    (1 - Math.min(0.6, castBusy)) / windupSec,
  )

  const qEchoMult = isEchoQ ? 1.33 : 1.0
  const eEchoMult = isEchoE ? 1.33 : 1.0
  const qSustainedPreDps = ranks.q > 0 ? (qFirstPreMit * qEchoMult) / (qCd + castTime) : 0
  const eSustainedPreDps = ranks.e > 0 ? (eSinglePreMit * eEchoMult) / (eCd + castTime) : 0
  const effectiveNotesPerCast = 1 + Math.max(0, allies - 1) * 0.25
  const notesPerSec = effectiveNotesPerCast * (1 / (qCd + castTime) + 1 / (eCd + castTime)) * 0.75
  const notesSustainedPreDps = singleNotePreMit * notesPerSec
  const aaSustainedPreDps = SERA_BASE_AD * dmgAmp * optimalAaPerSec
  const fastestDamagingCd = Math.min(qCd, eCd)
  const burnUptime = hasDamagingSpell ? Math.min(1, 3 / Math.max(0.5, fastestDamagingCd)) : 0
  const sufferingMult = input.items.liandrysTorment ? 1.06 : 1.0
  const burnSustainedPreDps =
    ((blackfireBurnPreMit + liandryBurnPreMit) / 3) * burnUptime + otherItemBurnPreMit / 3.5

  const sustainedPreMitDps =
    (qSustainedPreDps +
      eSustainedPreDps +
      notesSustainedPreDps +
      aaSustainedPreDps +
      burnSustainedPreDps) *
      sufferingMult +
    runeBonuses.sustainedBonusMagicDps +
    runeBonuses.sustainedBonusTrueDps
  const sustainedPostMitDps =
    ((qSustainedPreDps + eSustainedPreDps + notesSustainedPreDps + burnSustainedPreDps) *
      sufferingMult +
      runeBonuses.sustainedBonusMagicDps) *
      magicMult +
    aaSustainedPreDps * sufferingMult * physMult +
    runeBonuses.sustainedBonusTrueDps

  // --- HEALING & SHIELDING CALCULATION ---
  const moonstoneShieldBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.35 : 0
  const moonstoneHealBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.3 : 0

  const wSingleShieldBase =
    ranks.w > 0 ? ((W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp) * hspMult : 0
  // Official Wiki: Surround Sound's shield stacks up to 2 times on Echo WW
  const wShieldPerAlly = isEchoW ? wSingleShieldBase * 2 : wSingleShieldBase
  const wTeamShieldTotal = wShieldPerAlly * allies + wSingleShieldBase * moonstoneShieldBounce

  const triggersWHeal = ranks.w > 0 && (isEchoW || input.alreadyShielded)
  const wMissingHealPct = ranks.w > 0 ? (W_MISSING_HP_HEAL_PCT[ranks.w - 1] ?? 0.08) : 0
  const wEffectiveMissingHpHealPct = triggersWHeal ? wMissingHealPct * healMult * 100 : 0
  const wHealPer1000MissingHp = triggersWHeal ? 1000 * wMissingHealPct * healMult : 0
  const wHealPerAlly = triggersWHeal ? avgAllyMissingHp * wMissingHealPct * healMult : 0
  const wTeamHealTotal = wHealPerAlly * allies + wHealPerAlly * moonstoneHealBounce

  // Keystone & Minor Rune Shields/Heals (Aery shield, Guardian shield, Font of Life heal)
  const runeShieldEffective = runeBonuses.runeShieldPerW * hspMult * (1 + moonstoneShieldBounce)
  const runeHealEffective = runeBonuses.runeHealPerW * healMult * (1 + moonstoneHealBounce)
  const runeSustainPerW = runeShieldEffective + runeHealEffective

  // Echoes of Helia Soul Charges discharged on W (or every 1s with Diadem of Songs)
  let heliaHealPerW = 0
  if (input.items.echoesOfHelia) {
    const maxCharges = computeHeliaMaxCharges(lvl)
    const moonstoneHeliaMult = input.items.moonstoneRenewer ? 1.3 : 1.0
    if (input.items.diademOfSongs) {
      // Diadem drains Soul Charges every 1.0s with zero overcap
      const chargesPerSec = Math.min(maxCharges, sustainedPreMitDps * HELIA_CONVERSION_RATE)
      heliaHealPerW = chargesPerSec * healMult * moonstoneHeliaMult * wCd
    } else {
      const cycleCharges = Math.min(maxCharges, sustainedPreMitDps * wCd * HELIA_CONVERSION_RATE)
      heliaHealPerW = cycleCharges * healMult * moonstoneHeliaMult
    }
  }

  // Diadem of Songs Consonance passive HPS (0.8% max mana / sec)
  const diademConsonanceHps = input.items.diademOfSongs
    ? maxMana * 0.008 * healMult * (input.items.moonstoneRenewer ? 1.3 : 1.0)
    : 0

  const totalTeamSustainPerW = wTeamShieldTotal + wTeamHealTotal + heliaHealPerW + runeSustainPerW
  const sustainedShieldPerSec = (wTeamShieldTotal + runeShieldEffective) / wCd
  const sustainedHealPerSec =
    (wTeamHealTotal + heliaHealPerW + runeHealEffective) / wCd + diademConsonanceHps
  const sustainedTotalSustainPerSec = sustainedShieldPerSec + sustainedHealPerSec

  return {
    stats,
    damage: {
      qFirstPostMit: round2(qFirstPostMit),
      qEchoPostMit: round2(qEchoPostMit),
      ePostMit: round2(ePostMit),
      rPostMit: round2(rPostMit),
      notesAaPostMit: round2(notesAaPostMit),
      itemBurnPostMit: round2(itemBurnPostMit),
      runeDamagePostMit: round2(runeDamagePostMit),
      totalComboPreMit: round2(totalComboPreMit),
      totalComboPostMit: round2(totalComboPostMit),
      sustainedPreMitDps: round2(sustainedPreMitDps),
      sustainedPostMitDps: round2(sustainedPostMitDps),
      notesCount,
    },
    healing: {
      wCooldownSec: round2(wCd),
      wShieldPerAlly: round2(wShieldPerAlly),
      wTeamShieldTotal: round2(wTeamShieldTotal),
      wEffectiveMissingHpHealPct: round2(wEffectiveMissingHpHealPct),
      wHealPer1000MissingHp: round2(wHealPer1000MissingHp),
      wHealPerAlly: round2(wHealPerAlly),
      wTeamHealTotal: round2(wTeamHealTotal),
      heliaHealPerW: round2(heliaHealPerW),
      runeSustainPerW: round2(runeSustainPerW),
      diademConsonanceHps: round2(diademConsonanceHps),
      totalTeamSustainPerW: round2(totalTeamSustainPerW),
      sustainedShieldPerSec: round2(sustainedShieldPerSec),
      sustainedHealPerSec: round2(sustainedHealPerSec),
      sustainedTotalSustainPerSec: round2(sustainedTotalSustainPerSec),
    },
    combinedCombatValue: round2(totalComboPostMit + totalTeamSustainPerW),
  }
}

export function computeSeraphineLevelCurves(input: SeraphineInput): SeraphineLevelCurveResult {
  const levels = [1, 3, 5, 6, 8, 9, 11, 13, 15, 16, 18]
  const points: SeraphineLevelCurvePoint[] = []
  let peakCombo = 400
  let peakRate = 100

  for (const lvl of levels) {
    const res = computeSeraphineAnalysis({ ...input, level: lvl })
    const pt: SeraphineLevelCurvePoint = {
      level: lvl,
      comboDamage: res.damage.totalComboPostMit,
      teamSustain: res.healing.totalTeamSustainPerW,
      sustainedDps: res.damage.sustainedPostMitDps,
      sustainedHps: res.healing.sustainedTotalSustainPerSec,
    }
    peakCombo = Math.max(peakCombo, pt.comboDamage, pt.teamSustain)
    peakRate = Math.max(peakRate, pt.sustainedDps, pt.sustainedHps)
    points.push(pt)
  }

  const current = computeSeraphineAnalysis(input)
  peakCombo = Math.max(
    peakCombo,
    current.damage.totalComboPostMit,
    current.healing.totalTeamSustainPerW,
  )
  peakRate = Math.max(
    peakRate,
    current.damage.sustainedPostMitDps,
    current.healing.sustainedTotalSustainPerSec,
  )

  const plotL = 44
  const plotR = 446
  const plotT = 14
  const plotB = 180
  const plotW = plotR - plotL
  const plotH = plotB - plotT

  const comboMaxY = Math.ceil((peakCombo * 1.12) / 100) * 100
  const rateMaxY = Math.ceil((peakRate * 1.12) / 25) * 25

  const mapX = (lvl: number) => round2(plotL + ((lvl - 1) / 17) * plotW)
  const mapComboY = (v: number) =>
    round2(plotB - (Math.min(comboMaxY, Math.max(0, v)) / comboMaxY) * plotH)
  const mapRateY = (v: number) =>
    round2(plotB - (Math.min(rateMaxY, Math.max(0, v)) / rateMaxY) * plotH)

  const curLvl = resolveSeraphineLevel(input)

  return {
    points,
    damagePolyline: points.map((p) => `${mapX(p.level)},${mapComboY(p.comboDamage)}`).join(' '),
    sustainPolyline: points.map((p) => `${mapX(p.level)},${mapComboY(p.teamSustain)}`).join(' '),
    dpsPolyline: points.map((p) => `${mapX(p.level)},${mapRateY(p.sustainedDps)}`).join(' '),
    hpsPolyline: points.map((p) => `${mapX(p.level)},${mapRateY(p.sustainedHps)}`).join(' '),
    currentDamagePt: { x: mapX(curLvl), y: mapComboY(current.damage.totalComboPostMit) },
    currentSustainPt: { x: mapX(curLvl), y: mapComboY(current.healing.totalTeamSustainPerW) },
    currentDpsPt: { x: mapX(curLvl), y: mapRateY(current.damage.sustainedPostMitDps) },
    currentHpsPt: { x: mapX(curLvl), y: mapRateY(current.healing.sustainedTotalSustainPerSec) },
    comboMaxY,
    rateMaxY,
  }
}

export interface SeraphineWAuraRow {
  allies: number
  label: string
  shieldPerAlly: number
  teamShieldTotal: number
  healPerAlly: number
  teamHealTotal: number
  heliaAndRuneSustain: number
  totalTeamSustain: number
  sustainPerSec: number
}

export function computeSeraphineWAuraTable(input: SeraphineInput): SeraphineWAuraRow[] {
  const labels = ['Solo Sera', 'Sera + 1', 'Sera + 2', 'Sera + 3', 'Sera + 4']
  return [1, 2, 3, 4, 5].map((allies, idx) => {
    const res = computeSeraphineAnalysis({ ...input, alliesInAura: allies })
    return {
      allies,
      label: labels[idx] ?? `${allies} Allies`,
      shieldPerAlly: res.healing.wShieldPerAlly,
      teamShieldTotal: res.healing.wTeamShieldTotal,
      healPerAlly: res.healing.wHealPerAlly,
      teamHealTotal: res.healing.wTeamHealTotal,
      heliaAndRuneSustain: round2(res.healing.heliaHealPerW + res.healing.runeSustainPerW),
      totalTeamSustain: res.healing.totalTeamSustainPerW,
      sustainPerSec: res.healing.sustainedTotalSustainPerSec,
    }
  })
}
