import type { Champion } from '@/types/champions'
import {
  type BloodletterInput,
  type BloodletterRecommendedItem,
  type BloodletterVerdict,
  computeBloodletterAnalysis,
  evaluateBloodletterChampionFit,
  round2,
} from './analysis'
import {
  BLOODLETTER_MAX_MR,
  BLOODLETTER_MIN_MR,
  type BloodletterSynergies,
  DEFAULT_BLOODLETTER_SYNERGIES,
  extractBloodletterChampionProfile,
  filterBloodletterChampions,
  getBloodletterChampionColor,
} from './constants'

export interface BloodletterCurveSeries {
  championId: string
  championName: string
  color: string
  verdict: BloodletterVerdict
  score: number
  currentTeamAmpPct: number
  polyline: string
  currentPt: { x: number; y: number }
}

export interface BloodletterMultiCurveResult {
  series: BloodletterCurveSeries[]
  maxY: number
}

export const BLOODLETTER_CHART_MR_POINTS = [30, 55, 80, 105, 130, 160, 190, 225, 260] as const

export function mapBloodletterMrToChartX(mr: number): number {
  const clamped = Math.max(BLOODLETTER_MIN_MR, Math.min(BLOODLETTER_MAX_MR, mr))
  return round2(
    42 + ((clamped - BLOODLETTER_MIN_MR) / (BLOODLETTER_MAX_MR - BLOODLETTER_MIN_MR)) * 404,
  )
}

export function computeBloodletterMultiChampionCurves(
  allChampions: Champion[],
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterMultiCurveResult {
  const champs = filterBloodletterChampions(allChampions)
  let peakY = 20

  interface RawRow {
    championId: string
    championName: string
    color: string
    verdict: BloodletterVerdict
    score: number
    currentTeamAmpPct: number
    points: Array<{ mr: number; ampPct: number }>
  }

  const rawRows: RawRow[] = []

  for (const champ of champs) {
    const profile = extractBloodletterChampionProfile(champ)
    const points: Array<{ mr: number; ampPct: number }> = []
    for (const mr of BLOODLETTER_CHART_MR_POINTS) {
      const res = computeBloodletterAnalysis(
        {
          ...baseInput,
          targetMr: mr,
          baseMagicDamage: profile.baseRotationMagicDmg,
          championStackRatePerSec: profile.stackRatePerSec,
        },
        synergies,
      )
      const weightedAmp = round2(res.teamDamageAmpPct * (0.65 + 0.35 * profile.aoeShredReliability))
      if (weightedAmp > peakY) {
        peakY = weightedAmp
      }
      points.push({ mr, ampPct: weightedAmp })
    }

    const curRes = computeBloodletterAnalysis(
      {
        ...baseInput,
        baseMagicDamage: profile.baseRotationMagicDmg,
        championStackRatePerSec: profile.stackRatePerSec,
      },
      synergies,
    )
    const curFit = evaluateBloodletterChampionFit(profile, curRes, baseInput.alliedApSources)
    const curWeightedAmp = round2(
      curRes.teamDamageAmpPct * (0.65 + 0.35 * profile.aoeShredReliability),
    )
    if (curWeightedAmp > peakY) {
      peakY = curWeightedAmp
    }

    rawRows.push({
      championId: champ.id,
      championName: champ.name,
      color: getBloodletterChampionColor(champ.id),
      verdict: curFit.verdict,
      score: curFit.score,
      currentTeamAmpPct: curWeightedAmp,
      points,
    })
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.12) / 5) * 5
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)

  const series: BloodletterCurveSeries[] = rawRows
    .sort((a, b) => b.currentTeamAmpPct - a.currentTeamAmpPct)
    .map((row) => ({
      championId: row.championId,
      championName: row.championName,
      color: row.color,
      verdict: row.verdict,
      score: row.score,
      currentTeamAmpPct: row.currentTeamAmpPct,
      polyline: row.points
        .map((p) => `${mapBloodletterMrToChartX(p.mr)},${mapY(p.ampPct)}`)
        .join(' '),
      currentPt: {
        x: mapBloodletterMrToChartX(baseInput.targetMr),
        y: mapY(row.currentTeamAmpPct),
      },
    }))

  return { series, maxY }
}

export const BLOODLETTER_TIERS = ['Z', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const
export type BloodletterTier = (typeof BLOODLETTER_TIERS)[number]

export interface BloodletterTierEntry {
  championId: string
  championName: string
  color: string
  tier: BloodletterTier
  score: number
  teamAmpPct: number
}

export interface BloodletterTierGroup {
  tier: BloodletterTier
  entries: BloodletterTierEntry[]
}

export function computeBloodletterTier(score: number): BloodletterTier {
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
  if (score >= 22) {
    return 'F'
  }
  return 'G'
}

export function computeBloodletterTierList(
  allChampions: Champion[],
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterTierGroup[] {
  const buckets = new Map<BloodletterTier, BloodletterTierEntry[]>(
    BLOODLETTER_TIERS.map((t) => [t, []]),
  )
  const champs = filterBloodletterChampions(allChampions)

  for (const champ of champs) {
    const profile = extractBloodletterChampionProfile(champ)
    const res = computeBloodletterAnalysis(
      {
        ...baseInput,
        baseMagicDamage: profile.baseRotationMagicDmg,
        championStackRatePerSec: profile.stackRatePerSec,
        championRole: profile.role,
      },
      synergies,
    )
    const fit = evaluateBloodletterChampionFit(profile, res, baseInput.alliedApSources)
    const tier = computeBloodletterTier(fit.score)
    buckets.get(tier)?.push({
      championId: champ.id,
      championName: champ.name,
      color: getBloodletterChampionColor(champ.id),
      tier,
      score: fit.score,
      teamAmpPct: res.teamDamageAmpPct,
    })
  }

  return BLOODLETTER_TIERS.map((tier) => ({
    tier,
    entries: (buckets.get(tier) ?? []).sort(
      (a, b) => b.score - a.score || b.teamAmpPct - a.teamAmpPct,
    ),
  }))
}

export interface PenComparisonCurves {
  bloodletterPolyline: string
  voidStaffPolyline: string
  cryptbloomPolyline: string
  bloodletterPt: { x: number; y: number }
  voidStaffPt: { x: number; y: number }
  cryptbloomPt: { x: number; y: number }
  maxY: number
}

/**
 * Generates direct 3-item Team Magic Damage curves (Bloodletter's Curse vs Void Staff vs Cryptbloom)
 * across Enemy MR 30..260 for the current champion, Allied AP count, and fight duration.
 */
export function computePenComparisonCurves(
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): PenComparisonCurves {
  const samples = BLOODLETTER_CHART_MR_POINTS.map((mr) => {
    const res = computeBloodletterAnalysis({ ...baseInput, targetMr: mr }, synergies)
    return {
      mr,
      bl: res.bloodletterTotalValue,
      vs: res.voidStaffTotalValue,
      cb: res.cryptbloomTotalValue,
    }
  })

  const cur = computeBloodletterAnalysis(baseInput, synergies)
  let peakY = Math.max(
    cur.bloodletterTotalValue,
    cur.voidStaffTotalValue,
    cur.cryptbloomTotalValue,
    200,
  )
  for (const s of samples) {
    peakY = Math.max(peakY, s.bl, s.vs, s.cb)
  }

  const plotT = 14
  const plotB = 186
  const plotH = plotB - plotT
  const maxY = Math.ceil((peakY * 1.1) / 200) * 200
  const mapY = (v: number) => round2(plotB - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH)
  const curX = mapBloodletterMrToChartX(baseInput.targetMr)

  return {
    bloodletterPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.bl)}`)
      .join(' '),
    voidStaffPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.vs)}`)
      .join(' '),
    cryptbloomPolyline: samples
      .map((s) => `${mapBloodletterMrToChartX(s.mr)},${mapY(s.cb)}`)
      .join(' '),
    bloodletterPt: { x: curX, y: mapY(cur.bloodletterTotalValue) },
    voidStaffPt: { x: curX, y: mapY(cur.voidStaffTotalValue) },
    cryptbloomPt: { x: curX, y: mapY(cur.cryptbloomTotalValue) },
    maxY,
  }
}

export interface PenDecisionMatrixCell {
  alliedApSources: number
  targetMr: number
  winner: BloodletterRecommendedItem
  marginPct: number
  bloodletterVsVoidPct: number
  cryptbloomVsVoidPct: number
}

export interface PenDecisionMatrixRow {
  alliedApSources: number
  label: string
  cells: PenDecisionMatrixCell[]
}

export const PEN_MATRIX_MR_COLUMNS = [
  { label: 'Squishy', mr: 45 },
  { label: 'Bruiser', mr: 100 },
  { label: 'Heavy MR', mr: 160 },
  { label: 'Tank', mr: 220 },
] as const

/**
 * Computes the 4×4 Magic Pen Decision Matrix (0..3 Allied AP × 45/100/160/220 Enemy MR)
 * showing which of Bloodletter's Curse, Void Staff, or Cryptbloom wins each scenario and by how much.
 */
export function computePenDecisionMatrix(
  baseInput: BloodletterInput,
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): PenDecisionMatrixRow[] {
  const allyCounts = [
    { count: 0, label: 'Solo AP (1)' },
    { count: 1, label: 'Double AP (2)' },
    { count: 2, label: 'Triple AP (3)' },
    { count: 3, label: 'Quad AP (4)' },
  ]

  return allyCounts.map(({ count, label }) => ({
    alliedApSources: count,
    label,
    cells: PEN_MATRIX_MR_COLUMNS.map(({ mr }) => {
      const res = computeBloodletterAnalysis(
        { ...baseInput, alliedApSources: count, targetMr: mr },
        synergies,
      )
      const ranked = [
        { item: 'BLOODLETTER' as const, dmg: res.bloodletterTotalValue },
        { item: 'VOID_STAFF' as const, dmg: res.voidStaffTotalValue },
        { item: 'CRYPTBLOOM' as const, dmg: res.cryptbloomTotalValue },
      ].sort((a, b) => b.dmg - a.dmg)

      const best = ranked[0] ?? { item: 'BLOODLETTER' as const, dmg: 0 }
      const second = ranked[1] ?? best
      const marginPct = second.dmg > 0 ? round2((best.dmg / second.dmg - 1) * 100) : 0

      return {
        alliedApSources: count,
        targetMr: mr,
        winner: best.item,
        marginPct,
        bloodletterVsVoidPct: res.bloodletterVsVoidTeamPct,
        cryptbloomVsVoidPct: res.cryptbloomVsVoidTeamPct,
      }
    }),
  }))
}
