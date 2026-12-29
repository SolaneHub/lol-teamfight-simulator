import { calculateStatForLevel } from '@/engine/formulas/draftService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import type { Champion } from '@/types/champions'
import {
  computeHeliaBuildStats,
  DEFAULT_SYNERGIES,
  HELIA_FIGHT_SIZE_CONFIGS,
  HELIA_MAX_LEVEL,
  type HeliaFightSizeMode,
  type HeliaSynergies,
} from './constants'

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
  if (others[0] !== undefined) {
    ranks[others[0]] = secondaryRank
  }
  if (others[1] !== undefined) {
    ranks[others[1]] = tertiaryRank
  }

  return { q: ranks[0] ?? 0, w: ranks[1] ?? 0, e: ranks[2] ?? 0, r: rRank }
}

export interface HeliaPassiveDpsContribution {
  /** Periodic / proc-based passive pre-mitigation DPS (e.g. Milio burn, Sona Power Chord, Bard Meeps). */
  passiveDps: number
  /** Per-auto-attack on-hit magic damage from passive/empowerment (e.g. Lulu Pix, Orianna, Ivern W). */
  passiveOnHitMagicDmg: number
}

/**
 * Computes champion-specific passive & on-hit pre-mitigation damage attributed to the support
 * for Echoes of Helia Soul Charge generation.
 */
// biome-ignore lint/complexity/useMaxParams: positional API signature
export function computeChampionPassivePreMitContribution(
  championId: string,
  level: number,
  bonusAp: number,
  cdrDiv: number,
  spellRanks: { q: number; w: number; e: number; r: number },
  aaUptime: number,
): HeliaPassiveDpsContribution {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  let passiveDps = 0
  let passiveOnHitMagicDmg = 0

  switch (championId) {
    case 'Milio': {
      // Fired Up!: empowered ally deals instant bonus + burn attributed to Milio (~1 proc per 3.5s / AH)
      const procDmg = 45 + 3.0 * (statLvl - 1) + 0.2 * bonusAp
      passiveDps = procDmg / Math.max(2.0, 3.5 / cdrDiv)
      break
    }
    case 'Sona': {
      // Power Chord: bonus magic damage every 3 basic spells (~20..240 + 20% AP)
      const chordDmg = 20 + 12.94 * (statLvl - 1) + 0.2 * bonusAp
      passiveDps = chordDmg / Math.max(2.5, 6.5 / cdrDiv)
      break
    }
    case 'Lulu': {
      // Pix, Faerie Companion: 3 bolts per AA (15..117 + 15% AP), ~65% bolt hit reliability through minions
      passiveOnHitMagicDmg = (15 + 6 * (statLvl - 1) + 0.15 * bonusAp) * 0.65
      break
    }
    case 'Bard': {
      // Traveler's Call (Meeps): 35 + chime scaling + 40% AP every ~6s
      const meepDmg = 35 + Math.floor(safeLvl / 2) * 12 + 0.4 * bonusAp
      passiveDps = meepDmg / 6
      break
    }
    case 'Ivern': {
      // Brushmaker (W): 20..50 + 30% AP on-hit bonus magic damage on AAs
      if (spellRanks.w > 0) {
        passiveOnHitMagicDmg = 20 + 7.5 * (spellRanks.w - 1) + 0.3 * bonusAp
      }
      break
    }
    case 'Lux': {
      // Illumination: 30..200 + 30% AP magic damage when procced (~1 proc per 6.5s / AH)
      const markDmg = 30 + 10 * (statLvl - 1) + 0.3 * bonusAp
      passiveDps = markDmg / Math.max(3.5, 6.5 / cdrDiv)
      break
    }
    case 'Orianna': {
      // Clockwork Windup: 10..50 + 15% AP bonus magic damage on AAs (~1.2x average ramp)
      passiveOnHitMagicDmg = (10 + 2.35 * (statLvl - 1) + 0.15 * bonusAp) * 1.2
      break
    }
    case 'Renata': {
      // Leverage: mark + ally detonation (~2% + 2% per 100 AP of target max HP ~2200 every ~4s)
      const pctMaxHp = 0.02 + (bonusAp / 100) * 0.02
      passiveDps = (2200 * pctMaxHp) / 4
      break
    }
    case 'Seraphine': {
      // Stage Presence (Notes): ~2 notes per 4.5s / AH
      const noteDmg = 4 + 1.25 * (statLvl - 1) + 0.04 * bonusAp
      passiveDps = (noteDmg * 2) / Math.max(2.5, 4.5 / cdrDiv)
      break
    }
    case 'Senna': {
      // Absolution: 1%..10% current HP bonus physical damage on 2nd hit (~5.5s cadence vs 1600 avg HP)
      const pctCurHp = 0.01 + 0.0053 * (statLvl - 1)
      passiveDps = (1600 * pctCurHp) / 5.5
      break
    }
    case 'Janna': {
      // Tailwind: 30% bonus MS as bonus magic damage on AAs (~12..25 on-hit)
      passiveOnHitMagicDmg = 12 + 0.8 * (statLvl - 1)
      break
    }
    case 'Taric': {
      // Bravado: 2 empowered AAs after spell (25..93 bonus magic damage each, weighted by melee uptime)
      const bravadoHit = 25 + 4 * (statLvl - 1)
      passiveDps = ((bravadoHit * 2) / Math.max(3.0, 5.5 / cdrDiv)) * aaUptime
      break
    }
    case 'Kayle': {
      // Divine Ascent (Lv 11+): exalted fire waves on AA (15..35 + 20% AP)
      if (safeLvl >= 11) {
        passiveOnHitMagicDmg = 15 + 2.5 * (statLvl - 11) + 0.2 * bonusAp
      }
      break
    }
    case 'Mel': {
      // Searing Brilliance: 3 bonus projectiles per spell cast (up to 9) on next AA
      // ~8..33 + 5% AP per projectile, ~3 projectiles discharged per 4.5s / AH in poke/skirmish
      const boltDmg = 8 + 1.5 * (statLvl - 1) + 0.05 * bonusAp
      passiveDps = (boltDmg * 3) / Math.max(2.5, 4.5 / cdrDiv)
      break
    }
    default:
      break
  }

  return { passiveDps, passiveOnHitMagicDmg }
}

/**
 * Max targets for AoE / multi-target basic spells (0 = Q, 1 = W, 2 = E).
 * Single-target spells are omitted and stay at 1.0x regardless of fight size.
 */
const AOE_SPELL_MAX_TARGETS: Record<string, Partial<Record<0 | 1 | 2, number>>> = {
  Sona: { 0: 2 }, // Q bolts hit up to 2 champions
  Karma: { 0: 5 }, // Q / Mantra RQ explosion
  Seraphine: { 0: 5, 2: 5 }, // Q & E AoE
  Lux: { 0: 2, 2: 5 }, // Q hits up to 2, E AoE
  Milio: { 0: 5 }, // Q splash AoE
  Renata: { 2: 5 }, // E AoE
  Soraka: { 0: 5, 2: 5 }, // Q & E AoE
  Janna: { 0: 5 }, // Q tornado line AoE
  Lulu: { 0: 5 }, // Q Glitterlance pass-through
  Orianna: { 0: 5, 1: 5 }, // Q & W AoE
  Morgana: { 1: 5 }, // W pool AoE
  Rakan: { 1: 5 }, // W knockup AoE
  Senna: { 0: 5, 1: 5 }, // Q line & W AoE root
  Nami: { 0: 5 }, // Q bubble AoE
  Bard: { 0: 2 }, // Q stun hits up to 2
  Kayle: { 0: 5, 2: 5 }, // Q & E splash
  Annie: { 1: 5 }, // W Incinerate cone AoE
  Fiddlesticks: { 1: 5, 2: 5 }, // W Bountiful Harvest drain & E Reap slash AoE
  Mel: { 0: 5, 2: 5 }, // Q Radiant Barrage & E Solar Snare AoE
  Zilean: { 0: 5 }, // Q Time Bomb AoE
}

/**
 * Spell cast animation times in seconds (0 = Q, 1 = W, 2 = E).
 * Standard LoL basic spells default to 0.25s; instant-cast spells (0.0s) do not interrupt auto-attacks.
 */
const DEFAULT_SPELL_CAST_TIME_SEC = 0.25
const CURATED_SPELL_CAST_TIMES: Record<string, [number, number, number]> = {
  Sona: [0, 0, 0], // Q/W/E are instant casts
  Orianna: [0, 0, 0], // Ball commands do not interrupt AAs
  Yuumi: [0, 0, 0],
  Nami: [0.25, 0.25, 0], // E is instant
  Milio: [0.25, 0.25, 0], // E is instant
  Karma: [0.25, 0.25, 0], // E is instant
  Lulu: [0.25, 0.25, 0], // E is instant
  Janna: [0, 0.25, 0], // Q & E are instant
  Senna: [0.35, 0.25, 0], // Q has a longer windup (~0.35s avg with AS)
  Bard: [0.25, 0, 0],
  Renata: [0.25, 0, 0.25], // W is instant
  Taric: [0.25, 0.25, 0], // E casts while moving/attacking
  Rakan: [0.25, 0, 0],
  Ivern: [0.25, 0.25, 0], // E is instant
  Kayle: [0.25, 0, 0], // W is instant, E is an AA reset
  Morgana: [0.25, 0.25, 0], // E Black Shield is instant
  Soraka: [0.25, 0.25, 0.25],
  Seraphine: [0.25, 0.25, 0.25],
  Lux: [0.25, 0.25, 0.25],
  Nidalee: [0.25, 0.25, 0.25],
  Annie: [0.25, 0.25, 0], // E Molten Shield is instant
  Fiddlesticks: [0.25, 0.25, 0.25],
  Mel: [0.25, 0, 0.25], // W Rebuttal is instant
  Zilean: [0.25, 0, 0], // W Rewind & E Time Warp are instant
}

/**
 * Official League of Legends Wiki basic attack frame profiles:
 * - windupPct: base attack windup as fraction of attack cycle (0..1)
 * - windupMod: how bonus AS scales windup duration (default 1.0; Senna = 0.6, Taric = 0.25)
 * - asRatio: official Attack Speed Ratio when different from base attackspeed (Senna = 0.4, Kayle = 0.667)
 */
export interface ChampionAttackFrameProfile {
  windupPct: number
  windupMod?: number
  asRatio?: number
}

const DEFAULT_ATTACK_WINDUP_PCT = 0.2
const CURATED_ATTACK_PROFILES: Record<string, ChampionAttackFrameProfile> = {
  Sona: { windupPct: 0.17182 },
  Nami: { windupPct: 0.18 },
  Milio: { windupPct: 0.1714 },
  Karma: { windupPct: 0.1615 },
  Senna: { windupPct: 0.3125, windupMod: 0.6, asRatio: 0.4 },
  Ivern: { windupPct: 0.2 },
  Lulu: { windupPct: 0.1875 },
  Soraka: { windupPct: 0.187 },
  Janna: { windupPct: 0.2 },
  Seraphine: { windupPct: 0.187 },
  Lux: { windupPct: 0.1563 },
  Yuumi: { windupPct: 0.1563 },
  Renata: { windupPct: 0.188 },
  Taric: { windupPct: 0.18, windupMod: 0.25 },
  Rakan: { windupPct: 0.1714 },
  Bard: { windupPct: 0.1875 },
  Orianna: { windupPct: 0.17544 },
  Kayle: { windupPct: 0.19355, asRatio: 0.667 },
  Nidalee: { windupPct: 0.15 },
  Morgana: { windupPct: 0.14 },
  Annie: { windupPct: 0.1958 },
  Fiddlesticks: { windupPct: 0.3 },
  Mel: { windupPct: 0.2 },
  Zilean: { windupPct: 0.18 },
}

export interface ChampionAttackFrames {
  attackSpeed: number
  attackIntervalSec: number
  windupSec: number
  backswingSec: number
  windupPct: number
}

/**
 * Computes official LoL Attack Speed (using exact AS ratio when applicable)
 * and Attack Windup / Backswing durations in seconds at level L.
 */
export function computeChampionAttackFrames(
  champion: Champion,
  level: number,
  bonusAsPct = 0,
): ChampionAttackFrames {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  const baseAs = Math.max(0.4, champion.stats.attackspeed || 0.625)
  const profile = CURATED_ATTACK_PROFILES[champion.id]
  const asRatio = profile?.asRatio ?? champion.stats.attackspeedratio ?? baseAs
  const lvlAsBonusPct =
    champion.stats.attackspeedperlevel * (statLvl - 1) * (0.7025 + 0.0175 * (statLvl - 1))
  const totalBonusAsPct = Math.max(0, lvlAsBonusPct + bonusAsPct)
  const attackSpeed = Math.min(2.5, baseAs + asRatio * (totalBonusAsPct / 100))
  const attackIntervalSec = 1 / attackSpeed

  const windupPct = profile?.windupPct ?? DEFAULT_ATTACK_WINDUP_PCT
  const windupMod = profile?.windupMod ?? 1.0
  const baseWindupSec = windupPct / baseAs
  const windupSec = Math.min(
    attackIntervalSec,
    Math.max(0.05, baseWindupSec + (windupPct / attackSpeed - baseWindupSec) * windupMod),
  )
  const backswingSec = Math.max(0, attackIntervalSec - windupSec)

  return {
    attackSpeed,
    attackIntervalSec,
    windupSec,
    backswingSec,
    windupPct,
  }
}

/**
 * Computes maximum achievable auto-attacks per second under optimal animation-cancel weaving:
 * - Spells with cast time <= AA backswing fit cleanly between auto-attacks with zero AA loss.
 * - Spells with cast time > AA backswing spill over and delay the next AA by (castTime - backswing).
 * - Total non-overlapping lockouts (AA windups + spell cast animations) cannot exceed 100% of time.
 */
export function computeOptimalAaPerSec(
  champion: Champion,
  frames: ChampionAttackFrames,
  cdrDiv: number,
  spellRanks: { q: number; w: number; e: number; r: number },
): { aaPerSec: number; effectiveAaUptime: number; frames: ChampionAttackFrames } {
  const rankArr = [spellRanks.q, spellRanks.w, spellRanks.e]

  let castBusyFraction = 0
  let castOverflowFraction = 0
  for (let i = 0; i < 3; i++) {
    const rank = rankArr[i] ?? 0
    if (rank <= 0) {
      continue
    }
    const sp = champion.spells[i]
    if (!sp) {
      continue
    }
    const castTimeSec = getSpellCastTimeSec(champion.id, i as 0 | 1 | 2)
    if (castTimeSec <= 0) {
      continue
    }
    const cdArr = sp.cooldown ?? []
    const rawCd = cdArr[Math.min(cdArr.length - 1, Math.max(0, rank - 1))] ?? 8
    const effCd = Math.max(1.5, (rawCd > 0.5 ? rawCd : 6) / cdrDiv)
    const cycleSec = effCd + castTimeSec
    castBusyFraction += castTimeSec / cycleSec
    const overflowSec = Math.max(0, castTimeSec - frames.backswingSec)
    if (overflowSec > 0) {
      castOverflowFraction += overflowSec / cycleSec
    }
  }

  castBusyFraction = Math.min(0.6, castBusyFraction)
  castOverflowFraction = Math.min(0.6, castOverflowFraction)

  const maxAaByCooldown = frames.attackSpeed * (1 - castOverflowFraction)
  const maxAaByWindup = (1 - castBusyFraction) / frames.windupSec
  const aaPerSec = Math.max(0, Math.min(maxAaByCooldown, maxAaByWindup))
  const effectiveAaUptime = frames.attackSpeed > 0 ? aaPerSec / frames.attackSpeed : 0

  return { aaPerSec, effectiveAaUptime, frames }
}

/**
 * Returns the cast animation time in seconds for a champion's basic spell slot (0 = Q, 1 = W, 2 = E).
 */
export function getSpellCastTimeSec(championId: string, spellIdx: 0 | 1 | 2): number {
  const entry = CURATED_SPELL_CAST_TIMES[championId]
  return entry ? entry[spellIdx] : DEFAULT_SPELL_CAST_TIME_SEC
}

/**
 * Computes Sona's Accelerando bonus Basic Ability Haste at level L (0 at Lv 1, up to +60 at Lv 16+).
 */
export function computeSonaAccelerandoAh(level: number): number {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  return Math.min(60, Math.max(0, (safeLvl - 1) * 4))
}

/**
 * Computes real pre-mitigation DPS for any DDragon champion at level L using
 * `calculateSpellDamage` on unlocked Q/W/E spells (at their real level-scaled ranks),
 * kit-specific mechanics (Sona Accelerando, Senna Q AA-refund, Seraphine Echo, Karma Mantra, AoE scaling),
 * plus realistic auto-attack weaving with Echoes of Helia + active synergy item stats.
 */
// biome-ignore lint/complexity/useMaxParams: positional API signature
export function computeRealChampionPreMitDps(
  champion: Champion,
  level: number,
  abilityHaste: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  primarySpellIdx: 0 | 1 | 2 | 3 = 0,
  aaUptimeOverride?: number,
  fightSize: HeliaFightSizeMode = 'lane',
): number {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  const buildStats = computeHeliaBuildStats(synergies)
  const accelerandoAh = champion.id === 'Sona' ? computeSonaAccelerandoAh(safeLvl) : 0
  const totalAh = Math.max(0, abilityHaste + buildStats.bonusAh + accelerandoAh)
  const cdrDiv = 1 + totalAh / 100
  const avgAoeTargets = (HELIA_FIGHT_SIZE_CONFIGS[fightSize] ?? HELIA_FIGHT_SIZE_CONFIGS.lane)
    .avgAoeTargets

  const baseAd = calculateStatForLevel(
    champion.stats.attackdamage,
    champion.stats.attackdamageperlevel,
    statLvl,
  )
  const baseHp = calculateStatForLevel(champion.stats.hp, champion.stats.hpperlevel, statLvl)
  const range = champion.stats.attackrange || 125

  const spellRanks = computeSpellRanksForLevel(safeLvl, primarySpellIdx)
  const rankArr = [spellRanks.q, spellRanks.w, spellRanks.e]
  const spellKeys: Array<'Q' | 'W' | 'E'> = ['Q', 'W', 'E']

  // Optimal AA weaving baseline: fits every possible auto-attack allowed by official
  // Attack Speed (with exact AS ratio), Attack Windup, and non-instant spell cast times.
  const attackFrames = computeChampionAttackFrames(champion, safeLvl, buildStats.bonusAsPct)
  const { aaPerSec: optimalAaPerSec, effectiveAaUptime: optimalAaUptime } = computeOptimalAaPerSec(
    champion,
    attackFrames,
    cdrDiv,
    spellRanks,
  )
  const aaUptimeScale = aaUptimeOverride ?? 1.0
  const effectiveAaUptime = optimalAaUptime * aaUptimeScale
  const aaPerSec = optimalAaPerSec * aaUptimeScale

  let spellDps = 0
  for (let i = 0; i < 3; i++) {
    const rank = rankArr[i] ?? 0
    if (rank <= 0) {
      continue
    }
    const sp = champion.spells[i]
    const spellKey = spellKeys[i]
    if (!(sp && spellKey)) {
      continue
    }

    const res = calculateSpellDamage({
      champion,
      action: spellKey,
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

    const hasCustomSupportDmg =
      (champion.id === 'Annie' && i === 2) || (champion.id === 'Mel' && i === 1)
    if ((!res.isUtilityOrShield && res.rawDmg > 0) || hasCustomSupportDmg) {
      let effectiveRawDmg = res.rawDmg

      // Exact Patch 16.23.1 multi-hit & empowerment adjustments per Enchanter/Support spell:
      // - Nami W (Ebb and Flow): AP bounce scaling (+7.5% per 100 AP above 100 AP)
      if (champion.id === 'Nami' && i === 1 && buildStats.bonusAp > 100) {
        effectiveRawDmg = res.rawDmg * (1 + (buildStats.bonusAp - 100) * 0.000_75)
      }
      // - Nami E (Tidecaller's Blessing): 3 empowered hits attributed to Nami (hitcount = 3)
      if (champion.id === 'Nami' && i === 2) {
        effectiveRawDmg = res.rawDmg * 3
      }
      // - Sona Q (Hymn of Valor): bolt damage + 1 aura empowered attack (+10..30 + 10% AP)
      if (champion.id === 'Sona' && i === 0) {
        const auraBonus = 10 + 5 * (rank - 1) + 0.1 * buildStats.bonusAp
        effectiveRawDmg = res.rawDmg + auraBonus
      }
      // - Karma Q (Inner Flame + Mantra Soulflare): ~1 in 3 Q casts empowered by Mantra
      if (champion.id === 'Karma' && i === 0) {
        const mantraBonus = 40 + 60 * Math.max(0, spellRanks.r - 1) + 0.3 * buildStats.bonusAp
        effectiveRawDmg = res.rawDmg + mantraBonus / 3
      }
      // - Karma W (Focused Resolve): initial + tether tick (~1.6x average uptime)
      if (champion.id === 'Karma' && i === 1) {
        effectiveRawDmg = res.rawDmg * 1.6
      }
      // - Seraphine Echo (every 3rd basic spell casts twice => ~1.25x average Q/E output)
      if (champion.id === 'Seraphine' && (i === 0 || i === 2)) {
        effectiveRawDmg = res.rawDmg * 1.25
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
      // - Annie (DDragon effect/vars are 0): exact Q/W/E formulas
      if (champion.id === 'Annie') {
        if (i === 0) {
          // Q Disintegrate: 70..210 + 75% AP
          effectiveRawDmg = 70 + 35 * (rank - 1) + 0.75 * buildStats.bonusAp
        } else if (i === 1) {
          // W Incinerate: 70..250 + 85% AP
          effectiveRawDmg = 70 + 45 * (rank - 1) + 0.85 * buildStats.bonusAp
        } else if (i === 2) {
          // E Molten Shield: reflect damage (25..65 + 40% AP, ~1 reflect per cast)
          effectiveRawDmg = 25 + 10 * (rank - 1) + 0.4 * buildStats.bonusAp
        }
      }
      // - Fiddlesticks (DDragon effect/vars are 0): exact Q/W/E formulas
      if (champion.id === 'Fiddlesticks') {
        if (i === 0) {
          // Q Terrify: 6..10% (+2% per 100 AP) current HP (~1800 avg HP, min 40..120, ~1.25x w/ fear double)
          const pctCurHp = 0.06 + 0.01 * (rank - 1) + (buildStats.bonusAp / 100) * 0.02
          const minDmg = 40 + 20 * (rank - 1)
          effectiveRawDmg = Math.max(minDmg, 1800 * pctCurHp) * 1.25
        } else if (i === 1) {
          // W Bountiful Harvest: 120..360 + 70% AP + 12..20% missing HP (~400 missing HP), ~75% avg channel
          const drainBase = 120 + 60 * (rank - 1) + 0.7 * buildStats.bonusAp
          const executeBonus = (0.12 + 0.02 * (rank - 1)) * 400
          effectiveRawDmg = (drainBase + executeBonus) * 0.75
        } else if (i === 2) {
          // E Reap: 70..210 + 50% AP
          effectiveRawDmg = 70 + 35 * (rank - 1) + 0.5 * buildStats.bonusAp
        }
      }
      // - Mel (DDragon effect/vars are 0): exact Q/W/E formulas
      if (champion.id === 'Mel') {
        if (i === 0) {
          // Q Radiant Barrage: volley (~75% of projectiles land => 60..180 + 55% AP)
          effectiveRawDmg = 60 + 30 * (rank - 1) + 0.55 * buildStats.bonusAp
        } else if (i === 1) {
          // W Rebuttal: retaliatory magic missiles (~50% projectile block proc rate)
          effectiveRawDmg = (40 + 25 * (rank - 1) + 0.35 * buildStats.bonusAp) * 0.5
        } else if (i === 2) {
          // E Solar Snare (16.23.1): direct orb (60..240 + 70% AP) + ~1.5s DoT (16..64 + 8% AP per sec)
          const orbDmg = 60 + 45 * (rank - 1) + 0.7 * buildStats.bonusAp
          const dotDmg = (16 + 12 * (rank - 1) + 0.08 * buildStats.bonusAp) * 1.5
          effectiveRawDmg = orbDmg + dotDmg
        }
      }
      // - Zilean: Q Time Bomb (75..300 + 90% AP); W Rewind & E Time Warp are pure utility (0 direct dmg)
      if (champion.id === 'Zilean') {
        if (i === 0) {
          const qBaseArr = [75, 115, 165, 230, 300]
          effectiveRawDmg = (qBaseArr[Math.min(4, rank - 1)] ?? 75) + 0.9 * buildStats.bonusAp
        } else {
          effectiveRawDmg = 0
        }
      }

      if (effectiveRawDmg <= 0) {
        continue
      }

      // Multi-target AoE scaling (only for spells that can hit multiple enemies)
      const maxTargets = AOE_SPELL_MAX_TARGETS[champion.id]?.[i as 0 | 1 | 2] ?? 1
      if (maxTargets > 1 && avgAoeTargets > 1) {
        effectiveRawDmg *= Math.min(maxTargets, avgAoeTargets)
      }

      const cdArr = sp.cooldown ?? []
      const rawCd = cdArr[Math.min(cdArr.length - 1, Math.max(0, rank - 1))] ?? 8
      const castTimeSec = getSpellCastTimeSec(champion.id, i as 0 | 1 | 2)
      let effCd = Math.max(1.5, (rawCd > 0.5 ? rawCd : 6) / cdrDiv)
      // Senna Q (Piercing Darkness): every auto-attack refunds 1.0s of Q cooldown
      if (champion.id === 'Senna' && i === 0) {
        effCd = Math.max(1.5, effCd / (1 + aaPerSec))
      }
      // Mel Q (Radiant Barrage): hitting an enemy champion reduces Q cooldown (~25% refund)
      if (champion.id === 'Mel' && i === 0) {
        effCd = Math.max(1.5, effCd * 0.75)
      }
      // Zilean Q + W (Rewind): W resets Q cooldown by 10s every W cycle, enabling double-bomb Q-W-Q
      if (champion.id === 'Zilean' && i === 0 && spellRanks.w > 0) {
        const wCdArr = [14, 12, 10, 8, 6]
        const effWCd = Math.max(2.0, (wCdArr[Math.min(4, spellRanks.w - 1)] ?? 14) / cdrDiv)
        const baseQRate = 1 / (effCd + castTimeSec)
        const rewindBonusRate = 1 / Math.max(effCd + castTimeSec, effWCd + castTimeSec)
        spellDps += effectiveRawDmg * (baseQRate + rewindBonusRate)
        continue
      }
      spellDps += effectiveRawDmg / (effCd + castTimeSec)
    }
  }

  // Champion-specific passive / on-hit damage attributed to the support
  const { passiveDps, passiveOnHitMagicDmg } = computeChampionPassivePreMitContribution(
    champion.id,
    safeLvl,
    buildStats.bonusAp,
    cdrDiv,
    spellRanks,
    effectiveAaUptime,
  )
  spellDps += passiveDps

  const aaDps = (baseAd + buildStats.onHitMagicDmg + passiveOnHitMagicDmg) * aaPerSec

  const questItem = synergies.supportQuestItem ?? 'none'
  let questDps = 0
  let questAmp = 1.0
  if (questItem === 'zazzak') {
    // Zaz'Zak's Realmspike (Void Explosion): 10 + 20% AP + 3% target max HP (2200) on 10s CD
    questDps = (10 + 0.2 * buildStats.bonusAp + 0.03 * 2200) / 10
  } else if (questItem === 'bloodsong') {
    // Bloodsong (Spellblade): 150% base AD (~3.5s realistic weaving) + Expose Weakness (+10% melee / +8% ranged)
    questDps = (1.5 * baseAd) / 3.5
    questAmp = range < 350 ? 1.1 : 1.08
  }

  // Summon Aery offensive pre-mitigation damage (Patch 16.23.1):
  // 10 - 50 based on level + 0.05 AP (+ 0.1 bonus AD), ~3.5s return cadence in skirmish
  let keystoneDps = 0
  if (synergies.summonAery) {
    const aeryHitDmg = 10 + (40 / 17) * (statLvl - 1) + 0.05 * buildStats.bonusAp
    keystoneDps = aeryHitDmg / 3.5
  } else if (synergies.arcaneComet) {
    // Arcane Comet (8229 — Patch 16.23.1 / V26.09):
    // 15 - 100 based on level + 0.05 AP, up to +100% amp at 750 range, fixed 20 - 8s CD (hit CDR removed)
    const cometBase = 15 + (85 / 17) * (statLvl - 1) + 0.05 * buildStats.bonusAp
    const effectivePokeRange = Math.min(750, Math.max(range, range >= 500 ? range + 150 : range))
    const rangeAmp = 1 + Math.min(1, effectivePokeRange / 750)
    const cometCd = 20 - (12 / 17) * (statLvl - 1)
    keystoneDps = (cometBase * rangeAmp) / Math.max(8, cometCd)
  }

  if (synergies.imperialMandate) {
    // Official Patch 16.23.1: Imperial Mandate Command marks immobilized enemies +7% Vulnerable for 4s
    questAmp *= 1.07
  }

  return Math.max(25, Math.round((spellDps + aaDps + questDps + keystoneDps) * questAmp))
}

/**
 * Extracts a realistic Echoes of Helia combat profile for any DDragon champion
 * using real level-scaled spell ranks, real DDragon cooldowns, and engine-computed Pre-Mit DPS.
 */
