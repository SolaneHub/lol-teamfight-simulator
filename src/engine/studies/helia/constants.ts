export const round2 = (v: number) => Math.round(v * 100) / 100

export const HELIA_CONVERSION_RATE = 0.3
export const HELIA_MIN_CAP = 80
export const HELIA_MAX_CAP = 270
export const HELIA_MAX_LEVEL = 20

export type HeliaPositioningMode = 'free_poke' | 'front_to_back' | 'heavy_dive'
export type HeliaFightSizeMode = 'lane' | 'skirmish' | 'teamfight'

export interface HeliaFightSizeConfig {
  id: HeliaFightSizeMode
  label: string
  avgAoeTargets: number
}

export const HELIA_FIGHT_SIZE_CONFIGS: Record<HeliaFightSizeMode, HeliaFightSizeConfig> = {
  lane: {
    id: 'lane',
    label: '1v1 / Lane',
    avgAoeTargets: 1.0,
  },
  skirmish: {
    id: 'skirmish',
    label: 'Skirmish',
    avgAoeTargets: 1.4,
  },
  teamfight: {
    id: 'teamfight',
    label: 'Teamfight',
    avgAoeTargets: 1.85,
  },
}

export interface HeliaPositioningConfig {
  id: HeliaPositioningMode
  label: string
  shortDesc: string
  uptimeMult: number
  procCadenceDelayMult: number
}

export const HELIA_POSITIONING_CONFIGS: Record<HeliaPositioningMode, HeliaPositioningConfig> = {
  free_poke: {
    id: 'free_poke',
    label: 'Free Poke',
    shortDesc: '100% uptime',
    uptimeMult: 1.0,
    procCadenceDelayMult: 1.0,
  },
  front_to_back: {
    id: 'front_to_back',
    label: 'Front-to-Back',
    shortDesc: '85% uptime',
    uptimeMult: 0.85,
    procCadenceDelayMult: 1.05,
  },
  heavy_dive: {
    id: 'heavy_dive',
    label: 'Zoned / Dive',
    shortDesc: '60% uptime',
    uptimeMult: 0.6,
    procCadenceDelayMult: 1.2,
  },
}

/**
 * Resolves positioning uptime multiplier, applying extra zoning penalty
 * to short-range / melee supports under contested or heavy-dive fights.
 */
export function resolvePositioningUptimeMult(
  positioning: HeliaPositioningMode = 'free_poke',
  attackRange?: number,
): number {
  const cfg = HELIA_POSITIONING_CONFIGS[positioning] ?? HELIA_POSITIONING_CONFIGS.free_poke
  if (attackRange !== undefined && attackRange < 350) {
    if (positioning === 'heavy_dive') {
      return 0.48
    }
    if (positioning === 'front_to_back') {
      return 0.78
    }
  }
  return cfg.uptimeMult
}

export const HELIA_TIERS = ['Z', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const
export type HeliaTier = (typeof HELIA_TIERS)[number]

export type HeliaSupportQuestItem =
  | 'none'
  | 'dream_maker'
  | 'zazzak'
  | 'bloodsong'
  | 'solstice_sleigh'
  | 'celestial_opposition'

export interface HeliaSynergies {
  echoesOfHelia?: boolean
  supportQuestItem?: HeliaSupportQuestItem
  summonAery: boolean
  arcaneComet?: boolean
  moonstoneRenewer: boolean
  diademOfSongs: boolean
  staffOfFlowingWater: boolean
  dawncore: boolean
  ardentCenser: boolean
  redemption?: boolean
  mikaelsBlessing?: boolean
  imperialMandate?: boolean
  shurelyasBattlesong?: boolean
}

export const DEFAULT_SYNERGIES: HeliaSynergies = {
  echoesOfHelia: true,
  supportQuestItem: 'none',
  summonAery: false,
  arcaneComet: false,
  moonstoneRenewer: false,
  diademOfSongs: false,
  staffOfFlowingWater: false,
  dawncore: false,
  ardentCenser: false,
  redemption: false,
  mikaelsBlessing: false,
  imperialMandate: false,
  shurelyasBattlesong: false,
}

export const SUPPORT_QUEST_LABELS: Record<HeliaSupportQuestItem, string> = {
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

export interface HeliaBuildBonusStats {
  bonusAp: number
  bonusHsp: number
  bonusAh: number
  bonusHp: number
  bonusMana: number
  diademHarmonyHsp: number
  bonusAsPct: number
  onHitMagicDmg: number
  totalBmrPct: number
  moonstoneMult: number
}

export interface HeliaSynergyItemSpec {
  id: string
  name: string
  synergyKey?: Exclude<keyof HeliaSynergies, 'supportQuestItem'>
  isSupportQuest?: boolean
  bmrPct?: number
  hp?: number
  mana?: number
  ap?: number
  hsp?: number
  ah?: number
  asPct?: number
  onHitMagicDmg?: number
  moonstoneMult?: number
}

export const HELIA_SYNERGY_ITEMS: Record<string, HeliaSynergyItemSpec> = {
  '6620': {
    id: '6620',
    name: 'Echoes of Helia',
    synergyKey: 'echoesOfHelia',
    bmrPct: 125,
    hp: 200,
    ap: 35,
  },
  '3869': { id: '3869', name: 'Celestial Opposition', isSupportQuest: true, bmrPct: 75, hp: 200 },
  '3870': { id: '3870', name: 'Dream Maker', isSupportQuest: true, bmrPct: 75, hp: 200 },
  '3871': { id: '3871', name: "Zaz'Zak's Realmspike", isSupportQuest: true, bmrPct: 75, hp: 200 },
  '3876': { id: '3876', name: 'Solstice Sleigh', isSupportQuest: true, bmrPct: 75, hp: 200 },
  '3877': { id: '3877', name: 'Bloodsong', isSupportQuest: true, bmrPct: 75, hp: 200 },
  '6617': {
    id: '6617',
    name: 'Moonstone Renewer',
    synergyKey: 'moonstoneRenewer',
    bmrPct: 125,
    hp: 200,
    ap: 25,
    ah: 20,
    moonstoneMult: 1.3,
  },
  '2530': {
    id: '2530',
    name: 'Diadem of Songs',
    synergyKey: 'diademOfSongs',
    bmrPct: 100,
    hp: 200,
    mana: 1000,
    hsp: 8,
  },
  '6616': {
    id: '6616',
    name: 'Staff of Flowing Water',
    synergyKey: 'staffOfFlowingWater',
    bmrPct: 125,
    ap: 75,
    hsp: 10,
    ah: 25,
  },
  '3504': {
    id: '3504',
    name: 'Ardent Censer',
    synergyKey: 'ardentCenser',
    bmrPct: 125,
    ap: 45,
    hsp: 10,
    asPct: 25,
    onHitMagicDmg: 20,
  },
  '6621': { id: '6621', name: 'Dawncore', synergyKey: 'dawncore', bmrPct: 100, ap: 45, hsp: 16 },
  '3107': {
    id: '3107',
    name: 'Redemption',
    synergyKey: 'redemption',
    bmrPct: 100,
    ap: 30,
    hsp: 10,
    ah: 15,
  },
  '3222': {
    id: '3222',
    name: "Mikael's Blessing",
    synergyKey: 'mikaelsBlessing',
    bmrPct: 100,
    hp: 250,
    hsp: 12,
    ah: 15,
  },
  '4005': {
    id: '4005',
    name: 'Imperial Mandate',
    synergyKey: 'imperialMandate',
    bmrPct: 150,
    ap: 60,
    ah: 15,
  },
  '2065': {
    id: '2065',
    name: "Shurelya's Battlesong",
    synergyKey: 'shurelyasBattlesong',
    bmrPct: 125,
    ap: 50,
    ah: 15,
  },
}

const HELIA_SYNERGY_ITEM_LIST = Object.values(HELIA_SYNERGY_ITEMS)

/**
 * Computes exact Patch 16.23.1 stats contributed by Echoes of Helia + selected support items.
 * - Diadem of Songs (2530): +1000 Bonus Mana, +8% base HSP, Harmony (+0.5% HSP per 100 Bonus Mana = +5% from Diadem alone).
 */
export function computeHeliaBuildStats(
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  extraBonusMana = 0,
): HeliaBuildBonusStats {
  const hasHelia = synergies.echoesOfHelia ?? true
  const questItem = synergies.supportQuestItem ?? 'none'
  let totalBmrPct = 0
  let bonusHp = 0
  let bonusMana = Math.max(0, Number.isFinite(extraBonusMana) ? extraBonusMana : 0)
  let bonusAp = 0
  let bonusHsp = 0
  let bonusAh = 0
  let bonusAsPct = 0
  let onHitMagicDmg = 0
  let moonstoneMult = 1.0
  let questApplied = false

  for (const item of HELIA_SYNERGY_ITEM_LIST) {
    let active = false
    if (item.isSupportQuest) {
      if (questItem !== 'none' && !questApplied) {
        active = true
        questApplied = true
      }
    } else if (item.synergyKey === 'echoesOfHelia') {
      active = hasHelia
    } else if (item.synergyKey) {
      active = Boolean(synergies[item.synergyKey])
    }
    if (!active) {
      continue
    }
    totalBmrPct += item.bmrPct ?? 0
    bonusHp += item.hp ?? 0
    bonusMana += item.mana ?? 0
    bonusAp += item.ap ?? 0
    bonusHsp += item.hsp ?? 0
    bonusAh += item.ah ?? 0
    bonusAsPct += item.asPct ?? 0
    onHitMagicDmg += item.onHitMagicDmg ?? 0
    if (item.moonstoneMult !== undefined) {
      moonstoneMult = item.moonstoneMult
    }
  }

  // Dawncore — First Light (16.23.1): +15 AP & +2% HSP per 100% total BMR
  if (synergies.dawncore) {
    bonusAp += (totalBmrPct / 100) * 15
    bonusHsp += (totalBmrPct / 100) * 2
  }

  // Diadem of Songs — Harmony: +0.5% Heal & Shield Power per 100 Bonus Mana (0.005 * bonusMana)
  const diademHarmonyHsp = synergies.diademOfSongs ? (bonusMana / 100) * 0.5 : 0
  if (synergies.diademOfSongs) {
    bonusHsp += diademHarmonyHsp
  }

  return {
    bonusAp: round2(bonusAp),
    bonusHsp: round2(bonusHsp),
    bonusAh,
    bonusHp,
    bonusMana: Math.round(bonusMana),
    diademHarmonyHsp: round2(diademHarmonyHsp),
    bonusAsPct,
    onHitMagicDmg,
    totalBmrPct,
    moonstoneMult,
  }
}
