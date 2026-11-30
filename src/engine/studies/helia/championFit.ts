import { calculateStatForLevel } from '@/engine/formulas/draftService'
import type { Champion } from '@/types/champions'
import { CURATED_HELIA_CHAMPIONS, HELIA_CURATED_CHAMPION_IDS } from '../heliaProfiles'
import {
  computeRealChampionPreMitDps,
  computeSonaAccelerandoAh,
  computeSpellRanksForLevel,
} from './championDps'
import {
  computeHeliaBuildStats,
  DEFAULT_SYNERGIES,
  HELIA_CONVERSION_RATE,
  HELIA_MAX_LEVEL,
  type HeliaFightSizeMode,
  type HeliaSynergies,
  round2,
  SUPPORT_QUEST_LABELS,
} from './constants'
import type { HeliaAnalysisResult, HeliaInput } from './coreMath'

export type HeliaVerdict = 'BUILD' | 'SITUATIONAL' | 'SKIP'

export interface HeliaChampionProfile {
  championId: string
  championName: string
  canTriggerNatively: boolean
  /** Whether the champion has an ally-targeted buff/shield/heal that can proc Summon Aery defensively. */
  canTriggerWithAery: boolean
  usesMana: boolean
  /** Champion's level-scaled base HP. Used by Solstice Sleigh (7% Max HP heal). */
  baseHp: number
  /** Champion's level-scaled base mana (0 for manaless champions). Used by Diadem of Songs Consonance. */
  baseMana: number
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

const ALLY_HEAL_SHIELD_REGEX =
  /(?:heal|shield|restore)s?[^.]{0,60}(?:ally|allied|allies)|(?:ally|allied|allies)[^.]{0,60}(?:heal|shield|restore)/iu

// biome-ignore lint/complexity/useMaxParams: preserves existing public API
export function extractHeliaChampionProfile(
  champion: Champion,
  level = 11,
  abilityHaste = 45,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  fightSize: HeliaFightSizeMode = 'lane',
): HeliaChampionProfile {
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  const range = champion.stats.attackrange || 125
  const usesMana = (champion.partype || '').toLowerCase() === 'mana'
  const baseHp = Math.round(
    calculateStatForLevel(champion.stats.hp, champion.stats.hpperlevel, statLvl),
  )
  const baseMana = usesMana
    ? Math.round(calculateStatForLevel(champion.stats.mp, champion.stats.mpperlevel, statLvl))
    : 0
  const tags = champion.tags ?? []
  const isEnchanterOrMage = tags.includes('Support') || tags.includes('Mage')
  const spellKeys: Array<'Q' | 'W' | 'E' | 'R'> = ['Q', 'W', 'E', 'R']
  const buildStats = computeHeliaBuildStats(synergies)
  const accelerandoAh = champion.id === 'Sona' ? computeSonaAccelerandoAh(safeLvl) : 0
  const effectiveAhDiv = 1 + Math.max(0, abilityHaste + buildStats.bonusAh + accelerandoAh) / 100

  const curated = CURATED_HELIA_CHAMPIONS[champion.id]
  if (curated) {
    const primaryIdx: 0 | 1 | 2 | 3 = curated.spellIdx ?? 0
    const spell = curated.spellIdx === null ? undefined : champion.spells[curated.spellIdx]
    const ranks = computeSpellRanksForLevel(safeLvl, primaryIdx)
    const procRank =
      curated.spellIdx === null
        ? 1
        : Math.max(1, [ranks.q, ranks.w, ranks.e, ranks.r][curated.spellIdx] || 1)
    const cdArr = spell?.cooldown ?? []
    const ddragonRankCd = cdArr[Math.min(cdArr.length - 1, procRank - 1)] ?? 12
    const overrideCd = curated.overrideRankCds?.[Math.min(4, procRank - 1)]
    let baseCd = overrideCd === undefined ? (ddragonRankCd > 0.5 ? ddragonRankCd : 12) : overrideCd
    // Kit-integrated proc cooldown reductions:
    // - Sona Accelerando: converts bonus Basic AH into equivalent base CD scaling
    if (champion.id === 'Sona' && accelerandoAh > 0) {
      const baseAhDiv = 1 + Math.max(0, abilityHaste + buildStats.bonusAh) / 100
      baseCd *= baseAhDiv / effectiveAhDiv
    }
    // - Senna Q: each auto-attack refunds 1.0s of Q cooldown
    if (champion.id === 'Senna') {
      const baseAs = Math.max(0.4, champion.stats.attackspeed || 0.625)
      const lvlAsBonusPct =
        champion.stats.attackspeedperlevel * (statLvl - 1) * (0.7025 + 0.0175 * (statLvl - 1))
      const attackSpeed = Math.min(
        2.5,
        baseAs * (1 + (lvlAsBonusPct + buildStats.bonusAsPct) / 100),
      )
      const aaPerSec = attackSpeed * (curated.aaUptime ?? 0.85)
      baseCd /= 1 + aaPerSec
    }
    // - Taric Q: Bravado empowered AAs recharge Q stacks faster in skirmishes
    if (champion.id === 'Taric') {
      baseCd *= 0.8
    }
    // - Zilean E (Time Warp) + W (Rewind): W reduces E's 15s CD by 10s every W cycle
    if (champion.id === 'Zilean' && ranks.w > 0) {
      const wCdArr = [14, 12, 10, 8, 6]
      const wBaseCd = wCdArr[Math.min(4, ranks.w - 1)] ?? 14
      baseCd = Math.max(5.0, (baseCd + wBaseCd) / 2.8)
    }
    const estDps = computeRealChampionPreMitDps(
      champion,
      safeLvl,
      abilityHaste,
      synergies,
      primaryIdx,
      curated.aaUptime,
      fightSize,
    )
    const baseAhDiv = 1 + Math.max(0, abilityHaste + buildStats.bonusAh) / 100
    const effectiveCycleSec = synergies.diademOfSongs
      ? Math.min(1.0, baseCd / baseAhDiv)
      : baseCd / baseAhDiv
    const canTriggerNatively = curated.canTriggerNatively ?? true
    const canTriggerWithAery = curated.canTriggerWithAery ?? true
    return {
      championId: champion.id,
      championName: champion.name,
      canTriggerNatively,
      canTriggerWithAery,
      usesMana,
      baseHp,
      baseMana,
      isEnchanterOrMage: true,
      procSpellKey: curated.spellIdx === null ? null : (spellKeys[curated.spellIdx] ?? null),
      procSpellName:
        curated.spellIdx === null ? null : (spell?.name ?? spellKeys[curated.spellIdx] ?? null),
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
  for (let i = 0; i < Math.min(4, champion.spells.length); i++) {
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
    undefined,
    fightSize,
  )

  const detectedSpell = detectedIdx === null ? undefined : champion.spells[detectedIdx]
  if (detectedIdx !== null && detectedSpell) {
    const spell = detectedSpell
    const ranks = computeSpellRanksForLevel(safeLvl, detectedIdx)
    const procRank = Math.max(1, [ranks.q, ranks.w, ranks.e, ranks.r][detectedIdx] || 1)
    const cdArr = spell.cooldown ?? []
    const rankCd = cdArr[Math.min(cdArr.length - 1, procRank - 1)] ?? 12
    const baseCd = rankCd > 0.5 ? rankCd : 12
    const pokeRel = range >= 500 ? 0.78 : range >= 350 ? 0.65 : isEnchanterOrMage ? 0.48 : 0.28
    return {
      championId: champion.id,
      championName: champion.name,
      canTriggerNatively: true,
      canTriggerWithAery: true,
      usesMana,
      baseHp,
      baseMana,
      isEnchanterOrMage,
      procSpellKey: spellKeys[detectedIdx] ?? null,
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
    canTriggerWithAery: false,
    usesMana,
    baseHp,
    baseMana,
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

export function applyHeliaSynergies(
  baseInput: HeliaInput,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  applyDpsMultiplierFallback = true,
): HeliaInput {
  const questItem = synergies.supportQuestItem ?? 'none'
  const buildStats = computeHeliaBuildStats(synergies)

  let dpsMult = 1.0
  if (applyDpsMultiplierFallback) {
    if (questItem === 'zazzak') {
      dpsMult += 0.1
    }
    if (questItem === 'bloodsong') {
      dpsMult += 0.12
    }
    if (synergies.staffOfFlowingWater) {
      dpsMult += 0.1
    }
    if (synergies.ardentCenser) {
      dpsMult += 0.1
    }
    if (synergies.dawncore) {
      dpsMult += 0.08
    }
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
 * Computes Diadem of Songs' Consonance passive heal per second (0.8% of Max Mana each second in combat),
 * scaled by total Heal & Shield Power, Grievous Wounds, and Moonstone bounce.
 */
// biome-ignore lint/complexity/useMaxParams: positional API signature
export function computeDiademConsonanceHps(
  level: number,
  totalHspPct: number,
  grievousWoundsPct: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  championBaseMana?: number,
): number {
  if (!synergies.diademOfSongs) {
    return 0
  }
  const safeLvl = Math.max(1, Math.min(HELIA_MAX_LEVEL, Math.round(level)))
  const statLvl = Math.min(18, safeLvl)
  const buildStats = computeHeliaBuildStats(synergies)
  const resolvedBaseMana =
    championBaseMana !== undefined && Number.isFinite(championBaseMana)
      ? Math.max(0, championBaseMana)
      : 380 + 45 * (statLvl - 1)
  const maxMana = resolvedBaseMana + buildStats.bonusMana
  const baseHealPerSec = maxMana * 0.008 // Consonance: 0.8% max mana per second
  const hspMult = 1 + Math.max(0, totalHspPct) / 100
  const gwMult = 1 - Math.max(0, Math.min(90, grievousWoundsPct)) / 100
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  return round2(baseHealPerSec * hspMult * gwMult * moonstoneMult)
}

/**
 * Computes Solstice Sleigh (3876 — Going Sledding) passive ally heal per second (7% of support Max HP / 30s CD),
 * scaled by Heal & Shield Power, Grievous Wounds, and Moonstone bounce.
 */
export function computeSolsticeSleighHps(
  totalHspPct: number,
  grievousWoundsPct: number,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  championMaxHp?: number,
): number {
  if ((synergies.supportQuestItem ?? 'none') !== 'solstice_sleigh') {
    return 0
  }
  const baseHeal =
    championMaxHp !== undefined && Number.isFinite(championMaxHp) && championMaxHp > 0
      ? championMaxHp * 0.07
      : 120
  const hspMult = 1 + Math.max(0, totalHspPct) / 100
  const gwMult = 1 - Math.max(0, Math.min(90, grievousWoundsPct)) / 100
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  return round2((baseHeal / 30) * hspMult * gwMult * moonstoneMult)
}

/**
 * Evaluates whether building Echoes of Helia is mathematically justified
 * given the champion profile, current Soul Siphon analysis, and active synergies.
 */
export function evaluateHeliaChampionFit(
  profile: HeliaChampionProfile,
  analysis: HeliaAnalysisResult,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
  grievousWoundsPct = 0,
): HeliaFitEvaluation {
  const moonstoneMult = synergies.moonstoneRenewer ? 1.3 : 1.0
  const canTrigger =
    profile.canTriggerNatively ||
    (profile.canTriggerWithAery && synergies.summonAery) ||
    synergies.diademOfSongs

  if (!canTrigger) {
    return {
      verdict: 'SKIP',
      score: 5,
      headline: `Skip on ${profile.championName} — no native ally heal/shield`,
      reasons: [
        profile.kitNote,
        profile.canTriggerWithAery
          ? 'Enable Summon Aery or Diadem of Songs (Consonance) to discharge Soul Charges.'
          : 'No ally-targeted buff for Summon Aery — enable Diadem of Songs (Consonance) to discharge Soul Charges.',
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
    profile.baseMana,
  )
  const sleighHps = computeSolsticeSleighHps(
    buildStats.bonusHsp,
    grievousWoundsPct,
    synergies,
    profile.baseHp + buildStats.bonusHp,
  )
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
  if (!profile.usesMana) {
    statPenalty += 22
  }
  if (!profile.isEnchanterOrMage && profile.attackRange <= 250) {
    statPenalty += 18
  }

  const score = Math.round(
    Math.max(0, Math.min(100, hpsScore + cadenceScore + uptimeScore + resistScore - statPenalty)),
  )

  const verdict: HeliaVerdict = score >= 68 ? 'BUILD' : score >= 45 ? 'SITUATIONAL' : 'SKIP'

  const reasons: string[] = [
    profile.canTriggerNatively
      ? profile.kitNote
      : 'Needs Summon Aery to trigger Helia heals on allies.',
  ]
  if (!profile.usesMana) {
    reasons.push(`Manaless champion — wastes Helia's Mana Regen.`)
  }
  if (!profile.isEnchanterOrMage && profile.attackRange <= 250) {
    reasons.push('Melee kit has low poke uptime and weak heal scaling.')
  }

  const synergyNotes: string[] = []
  if (questItem !== 'none') {
    synergyNotes.push(SUPPORT_QUEST_LABELS[questItem])
  }
  if (synergies.moonstoneRenewer) {
    synergyNotes.push('Moonstone +30%')
  }
  if (synergies.diademOfSongs) {
    synergyNotes.push('Diadem')
  }
  if (synergies.staffOfFlowingWater) {
    synergyNotes.push('Staff')
  }
  if (synergies.dawncore) {
    synergyNotes.push('Dawncore')
  }
  if (synergies.ardentCenser) {
    synergyNotes.push('Ardent')
  }
  if (synergies.summonAery) {
    synergyNotes.push('Aery')
  }
  if (synergies.arcaneComet) {
    synergyNotes.push('Comet')
  }
  const synergySuffix = synergyNotes.length > 0 ? ` (${synergyNotes.join(', ')})` : ''

  reasons.push(
    `Heals ~${effectiveHps.toFixed(1)} HP/s, proccing every ${analysis.effectiveProcCooldownSec.toFixed(1)}s${synergySuffix}.`,
  )

  if (analysis.cycleOvercapWaste > 25) {
    reasons.push(
      `Overcaps by ~${analysis.cycleOvercapWaste.toFixed(0)} heal per proc — more Haste lets you spend charges faster.`,
    )
  } else if (synergies.diademOfSongs) {
    reasons.push('Diadem drains Soul Charges every 1s with zero overcap waste.')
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

/**
 * Returns strictly the curated Enchanter & Support champion roster for Echoes of Helia Lab.
 */
export function filterHeliaSupportChampions(allChampions: Champion[]): Champion[] {
  const curatedSet = new Set<string>(HELIA_CURATED_CHAMPION_IDS)
  return allChampions
    .filter((champ) => curatedSet.has(champ.id))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function resolveDefaultHeliaChampions(allChampions: Champion[]): Champion[] {
  return filterHeliaSupportChampions(allChampions)
}

/**
 * Generates color-coded multi-champion Helia HPS curves across Levels 1..20
 * in both Linear (Level -> HPS) and Log-Log (log10(1 + D_cap(L)) -> log10(1 + HPS)) space.
 */
