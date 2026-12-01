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
  let totalBmrPct = hasHelia ? 125 : 0 // Echoes of Helia (6620)
  if (questItem !== 'none') {
    totalBmrPct += 75
  }
  if (synergies.moonstoneRenewer) {
    totalBmrPct += 125
  }
  if (synergies.diademOfSongs) {
    totalBmrPct += 100
  }
  if (synergies.staffOfFlowingWater) {
    totalBmrPct += 125
  }
  if (synergies.ardentCenser) {
    totalBmrPct += 125
  }
  if (synergies.dawncore) {
    totalBmrPct += 100
  }
  if (synergies.redemption) {
    totalBmrPct += 100
  }
  if (synergies.mikaelsBlessing) {
    totalBmrPct += 100
  }
  if (synergies.imperialMandate) {
    totalBmrPct += 150
  }
  if (synergies.shurelyasBattlesong) {
    totalBmrPct += 125
  }

  let bonusHp = hasHelia ? 200 : 0 // Echoes of Helia (6620)
  if (questItem !== 'none') {
    bonusHp += 200
  }
  if (synergies.moonstoneRenewer) {
    bonusHp += 200
  }
  if (synergies.diademOfSongs) {
    bonusHp += 200
  }
  if (synergies.mikaelsBlessing) {
    bonusHp += 250
  }

  let bonusMana = Math.max(0, Number.isFinite(extraBonusMana) ? extraBonusMana : 0)
  if (synergies.diademOfSongs) {
    bonusMana += 1000 // Diadem of Songs (2530)
  }

  let bonusAp = hasHelia ? 35 : 0 // Echoes of Helia (6620)
  if (synergies.moonstoneRenewer) {
    bonusAp += 25
  }
  if (synergies.staffOfFlowingWater) {
    bonusAp += 75 // 35 base + 40 Rapids
  }
  if (synergies.ardentCenser) {
    bonusAp += 45
  }
  if (synergies.redemption) {
    bonusAp += 30
  }
  if (synergies.imperialMandate) {
    bonusAp += 60
  }
  if (synergies.shurelyasBattlesong) {
    bonusAp += 50
  }
  if (synergies.dawncore) {
    bonusAp += 45 + (totalBmrPct / 100) * 15 // First Light (16.23.1): +15 AP / 100% BMR
  }

  // Diadem of Songs — Harmony: +0.5% Heal & Shield Power per 100 Bonus Mana (0.005 * bonusMana)
  const diademHarmonyHsp = synergies.diademOfSongs ? (bonusMana / 100) * 0.5 : 0

  let bonusHsp = 0
  if (synergies.diademOfSongs) {
    bonusHsp += 8 + diademHarmonyHsp // 8% base + 0.5% per 100 Bonus Mana
  }
  if (synergies.staffOfFlowingWater) {
    bonusHsp += 10
  }
  if (synergies.ardentCenser) {
    bonusHsp += 10
  }
  if (synergies.redemption) {
    bonusHsp += 10
  }
  if (synergies.mikaelsBlessing) {
    bonusHsp += 12
  }
  if (synergies.dawncore) {
    bonusHsp += 16 + (totalBmrPct / 100) * 2 // First Light: +2% HSP / 100% BMR
  }

  let bonusAh = 0
  if (synergies.moonstoneRenewer) {
    bonusAh += 20
  }
  if (synergies.staffOfFlowingWater) {
    bonusAh += 25 // 10 base + 15 Rapids
  }
  if (synergies.redemption) {
    bonusAh += 15
  }
  if (synergies.mikaelsBlessing) {
    bonusAh += 15
  }
  if (synergies.imperialMandate) {
    bonusAh += 15
  }
  if (synergies.shurelyasBattlesong) {
    bonusAh += 15
  }

  const bonusAsPct = synergies.ardentCenser ? 25 : 0
  const onHitMagicDmg = synergies.ardentCenser ? 20 : 0
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0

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

/**
 * Computes realistic Q/W/E/R spell ranks for a champion at level L (1..20),
 * prioritizing the champion's primary slot (e.g., their ally-proc spell or Q).
 */
