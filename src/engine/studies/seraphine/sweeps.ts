import { computeSeraphineAnalysis } from './analysis'
import { resolveSeraphineLevel, round2, type SeraphineInput } from './constants'
import { runSeraphineCycleSimulation, type SeraphineCycleSummary } from './cycleSim'
import { computeSeraphineStats } from './stats'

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

export interface SeraphineBlackfireTargetRow {
  targets: number
  apBonusPct: number
  totalAp: number
  totalDamage: number
  deltaDamage: number
  totalTeamShield: number
  deltaShield: number
  dps: number
  shieldPerSec: number
  damagePolyline: string
  sustainPolyline: string
  dpsPolyline: string
  hpsPolyline: string
}

export interface SeraphineCycleCurveResult {
  points: Array<{
    level: number
    comboDamage: number
    teamSustain: number
    sustainedDps: number
    sustainedHps: number
  }>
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
  blackfireRows: SeraphineBlackfireTargetRow[]
}

export function computeSeraphineCycleCurves(
  input: SeraphineInput,
  durationSec = 15,
): SeraphineCycleCurveResult {
  const levels = [1, 3, 5, 6, 8, 9, 11, 13, 15, 16, 18]
  const points: Array<{
    level: number
    comboDamage: number
    teamSustain: number
    sustainedDps: number
    sustainedHps: number
  }> = []
  let peakTotal = 400
  let peakRate = 100

  for (const lvl of levels) {
    const sim = runSeraphineCycleSimulation({ ...input, level: lvl }, durationSec)
    const pt = {
      level: lvl,
      comboDamage: sim.totalPostMitDamage,
      teamSustain: sim.totalTeamSustain,
      sustainedDps: sim.dps,
      sustainedHps: sim.sustainPerSec,
    }
    peakTotal = Math.max(peakTotal, pt.comboDamage, pt.teamSustain)
    peakRate = Math.max(peakRate, pt.sustainedDps, pt.sustainedHps)
    points.push(pt)
  }

  // If Blackfire Torch is equipped, pre-sweep 1..5 burning targets so Y-axis fits all 5 alternative curves
  const bfRawSeries: Array<{
    targets: number
    pts: Array<{ level: number; dmg: number; sustain: number; dps: number; hps: number }>
    curSim: SeraphineCycleSummary
    curAp: number
  }> = []
  if (input.items.blackfireTorch) {
    for (let targets = 1; targets <= 5; targets++) {
      const bfInput: SeraphineInput = { ...input, blackfireBurningTargets: targets }
      const pts: Array<{ level: number; dmg: number; sustain: number; dps: number; hps: number }> =
        []
      for (const lvl of levels) {
        const sim = runSeraphineCycleSimulation({ ...bfInput, level: lvl }, durationSec)
        peakTotal = Math.max(peakTotal, sim.totalPostMitDamage, sim.totalTeamSustain)
        peakRate = Math.max(peakRate, sim.dps, sim.sustainPerSec)
        pts.push({
          level: lvl,
          dmg: sim.totalPostMitDamage,
          sustain: sim.totalTeamSustain,
          dps: sim.dps,
          hps: sim.sustainPerSec,
        })
      }
      const curSim = runSeraphineCycleSimulation(bfInput, durationSec)
      const curAp = computeSeraphineStats(bfInput).totalAp
      bfRawSeries.push({ targets, pts, curSim, curAp })
    }
  }

  const current = runSeraphineCycleSimulation(input, durationSec)
  const curStats = computeSeraphineStats(input)
  peakTotal = Math.max(peakTotal, current.totalPostMitDamage, current.totalTeamSustain)
  peakRate = Math.max(peakRate, current.dps, current.sustainPerSec)

  const plotL = 44
  const plotR = 446
  const plotT = 14
  const plotB = 180
  const plotW = plotR - plotL
  const plotH = plotB - plotT

  const comboMaxY = Math.ceil((peakTotal * 1.12) / 100) * 100
  const rateMaxY = Math.ceil((peakRate * 1.12) / 25) * 25

  const mapX = (lvl: number) => round2(plotL + ((lvl - 1) / 17) * plotW)
  const mapTotalY = (v: number) =>
    round2(plotB - (Math.min(comboMaxY, Math.max(0, v)) / comboMaxY) * plotH)
  const mapRateY = (v: number) =>
    round2(plotB - (Math.min(rateMaxY, Math.max(0, v)) / rateMaxY) * plotH)

  const curLvl = curStats.level
  const baseBfDmg = bfRawSeries[0]?.curSim.totalPostMitDamage ?? 0
  const baseBfShield = bfRawSeries[0]?.curSim.totalTeamShield ?? 0

  const blackfireRows: SeraphineBlackfireTargetRow[] = bfRawSeries.map((entry) => ({
    targets: entry.targets,
    apBonusPct: entry.targets * 4,
    totalAp: entry.curAp,
    totalDamage: entry.curSim.totalPostMitDamage,
    deltaDamage: round2(entry.curSim.totalPostMitDamage - baseBfDmg),
    totalTeamShield: entry.curSim.totalTeamShield,
    deltaShield: round2(entry.curSim.totalTeamShield - baseBfShield),
    dps: entry.curSim.dps,
    shieldPerSec: entry.curSim.shieldPerSec,
    damagePolyline: entry.pts.map((p) => `${mapX(p.level)},${mapTotalY(p.dmg)}`).join(' '),
    sustainPolyline: entry.pts.map((p) => `${mapX(p.level)},${mapTotalY(p.sustain)}`).join(' '),
    dpsPolyline: entry.pts.map((p) => `${mapX(p.level)},${mapRateY(p.dps)}`).join(' '),
    hpsPolyline: entry.pts.map((p) => `${mapX(p.level)},${mapRateY(p.hps)}`).join(' '),
  }))

  return {
    points,
    damagePolyline: points.map((p) => `${mapX(p.level)},${mapTotalY(p.comboDamage)}`).join(' '),
    sustainPolyline: points.map((p) => `${mapX(p.level)},${mapTotalY(p.teamSustain)}`).join(' '),
    dpsPolyline: points.map((p) => `${mapX(p.level)},${mapRateY(p.sustainedDps)}`).join(' '),
    hpsPolyline: points.map((p) => `${mapX(p.level)},${mapRateY(p.sustainedHps)}`).join(' '),
    currentDamagePt: { x: mapX(curLvl), y: mapTotalY(current.totalPostMitDamage) },
    currentSustainPt: { x: mapX(curLvl), y: mapTotalY(current.totalTeamSustain) },
    currentDpsPt: { x: mapX(curLvl), y: mapRateY(current.dps) },
    currentHpsPt: { x: mapX(curLvl), y: mapRateY(current.sustainPerSec) },
    comboMaxY,
    rateMaxY,
    blackfireRows,
  }
}
