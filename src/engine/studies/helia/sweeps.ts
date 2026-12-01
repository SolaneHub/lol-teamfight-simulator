import type { Champion } from '@/types/champions'
import {
  applyHeliaSynergies,
  computeDiademConsonanceHps,
  computeSolsticeSleighHps,
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
  type HeliaChampionCurveSeries,
  type HeliaMultiCurveResult,
  type HeliaVerdict,
  resolveDefaultHeliaChampions,
} from './championFit'
import {
  computeHeliaBuildStats,
  DEFAULT_SYNERGIES,
  HELIA_CONVERSION_RATE,
  HELIA_MAX_LEVEL,
  HELIA_TIERS,
  type HeliaSynergies,
  type HeliaTier,
  round2,
} from './constants'
import { computeHeliaAnalysis, computeHeliaMaxCharges, type HeliaInput } from './coreMath'
import { getHeliaChampionColor } from './profiles'

export function computeHeliaMultiChampionCurves(
  allChampions: Champion[],
  _selectedChampionId: string,
  baseInput: HeliaInput,
  synergies: HeliaSynergies = DEFAULT_SYNERGIES,
): HeliaMultiCurveResult {
  const targetChamps = resolveDefaultHeliaChampions(allChampions)

  const hasHelia = synergies.echoesOfHelia ?? true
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
      const prof = extractHeliaChampionProfile(
        champ,
        lvl,
        baseInput.abilityHaste,
        synergies,
        baseInput.fightSize,
      )
      const synInput = applyHeliaSynergies(
        {
          ...baseInput,
          level: lvl,
          baseProcCooldownSec: prof.baseProcCooldownSec,
          preMitigationDps: prof.estimatedPreMitDps,
          preMitigationDamage: prof.estimatedCyclePreDamage,
          attackRange: prof.attackRange,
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
        prof.baseMana,
      )
      const sleighHps = computeSolsticeSleighHps(
        synInput.healShieldPowerPct,
        synInput.grievousWoundsPct,
        synergies,
        prof.baseHp + computeHeliaBuildStats(synergies).bonusHp,
      )
      const canTrig =
        prof.canTriggerNatively ||
        (prof.canTriggerWithAery && synergies.summonAery) ||
        synergies.diademOfSongs
      const heliaHps = hasHelia && canTrig ? res.sustainedHps * moonstoneMult * uptime : 0
      const hps = round2(heliaHps + (canTrig || !hasHelia ? consHps + sleighHps : 0))
      if (hps > peakHps) {
        peakHps = hps
      }
      points.push({ level: lvl, dCap: res.damageCapThreshold, hps })
    }

    const curProf = extractHeliaChampionProfile(
      champ,
      baseInput.level,
      baseInput.abilityHaste,
      synergies,
      baseInput.fightSize,
    )
    const curSynInput = applyHeliaSynergies(
      {
        ...baseInput,
        baseProcCooldownSec: curProf.baseProcCooldownSec,
        preMitigationDps: curProf.estimatedPreMitDps,
        preMitigationDamage: curProf.estimatedCyclePreDamage,
        attackRange: curProf.attackRange,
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
    const curCanTrig =
      curProf.canTriggerNatively ||
      (curProf.canTriggerWithAery && synergies.summonAery) ||
      synergies.diademOfSongs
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
      curProf.baseMana,
    )
    const curSleighHps = computeSolsticeSleighHps(
      curSynInput.healShieldPowerPct,
      curSynInput.grievousWoundsPct,
      synergies,
      curProf.baseHp + computeHeliaBuildStats(synergies).bonusHp,
    )
    const curHeliaHps = curCanTrig && hasHelia ? curRes.sustainedHps * moonstoneMult * curUptime : 0
    const curHps = round2(curHeliaHps + (curCanTrig || !hasHelia ? curConsHps + curSleighHps : 0))
    if (curHps > peakHps) {
      peakHps = curHps
    }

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
  if (!canTrigger || score < 20) {
    return 'G'
  }
  if (score >= 88) {
    return 'Z'
  }
  if (score >= 80) {
    return 'S'
  }
  if (score >= 72) {
    return 'A'
  }
  if (score >= 64) {
    return 'B'
  }
  if (score >= 55) {
    return 'C'
  }
  if (score >= 45) {
    return 'D'
  }
  if (score >= 35) {
    return 'E'
  }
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
  // Helia Fit Tier List always evaluates who uses Echoes of Helia best, regardless of the Heal Calculator item toggle
  const tierSynergies: HeliaSynergies = { ...synergies, echoesOfHelia: true }
  const moonstoneMult = tierSynergies.moonstoneRenewer ? 1.3 : 1.0
  const questItem = tierSynergies.supportQuestItem ?? 'none'
  const buckets = new Map<HeliaTier, HeliaTierEntry[]>(HELIA_TIERS.map((t) => [t, []]))
  const targetChamps = resolveDefaultHeliaChampions(allChampions)

  for (const champ of targetChamps) {
    const profile = extractHeliaChampionProfile(
      champ,
      baseInput.level,
      Math.max(20, baseInput.abilityHaste),
      tierSynergies,
      baseInput.fightSize,
    )

    const synInput = applyHeliaSynergies(
      {
        ...baseInput,
        abilityHaste: Math.max(20, baseInput.abilityHaste),
        baseProcCooldownSec: profile.baseProcCooldownSec,
        preMitigationDps: profile.estimatedPreMitDps,
        preMitigationDamage: profile.estimatedCyclePreDamage,
        attackRange: profile.attackRange,
      },
      tierSynergies,
      false,
    )
    const analysis = computeHeliaAnalysis(synInput)
    const fit = evaluateHeliaChampionFit(
      profile,
      analysis,
      tierSynergies,
      synInput.grievousWoundsPct,
    )
    const canTrigger =
      profile.canTriggerNatively ||
      (profile.canTriggerWithAery && tierSynergies.summonAery) ||
      tierSynergies.diademOfSongs
    const baseUptime = profile.canTriggerNatively
      ? profile.pokeReliability
      : Math.min(0.65, profile.pokeReliability)
    const uptime =
      questItem === 'celestial_opposition' ? Math.min(1, baseUptime + 0.05) : baseUptime
    const consHps = computeDiademConsonanceHps(
      baseInput.level,
      synInput.healShieldPowerPct,
      synInput.grievousWoundsPct,
      tierSynergies,
      profile.baseMana,
    )
    const sleighHps = computeSolsticeSleighHps(
      synInput.healShieldPowerPct,
      synInput.grievousWoundsPct,
      tierSynergies,
      profile.baseHp + computeHeliaBuildStats(tierSynergies).bonusHp,
    )
    const effectiveHps = canTrigger
      ? round2(analysis.sustainedHps * moonstoneMult * uptime + consHps + sleighHps)
      : 0

    const tier = computeHeliaTier(fit.score, canTrigger)
    buckets.get(tier)?.push({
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
    entries: (buckets.get(tier) ?? []).sort(
      (a, b) => b.score - a.score || b.effectiveHps - a.effectiveHps,
    ),
  }))
}
