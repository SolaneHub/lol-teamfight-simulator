import { round2, type SeraphineInput } from './constants'
import type { ProcTracker } from './cycleSimProcs'
import type {
  SeraphineCycleEvent,
  SeraphineCycleSummary,
  SeraphineProcBadgeKey,
} from './cycleSimTypes'
import type { SeraphineRuneBonusSummary } from './stats'

export interface CycleSummaryInput {
  safeDuration: number
  level: number
  bonusHp: number
  allies: number
  healMult: number
  moonstoneHeliaMult: number
  magicMult: number
  input: SeraphineInput
  runeBonuses: SeraphineRuneBonusSummary
  procs: ProcTracker
  firstStrikeTrueDmg: number
  nonAerySustainedMagicDps: number
  totalDiademConsonanceHeal: number
  totalPreMitDamage: number
  totalPostMitDamage: number
  totalTeamShield: number
  totalTeamHeal: number
  totalHeliaHeal: number
  totalHeliaOvercap: number
  counts: SeraphineCycleSummary['counts']
  events: SeraphineCycleEvent[]
}

export function buildSeraphineCycleSummary(data: CycleSummaryInput): SeraphineCycleSummary {
  const {
    safeDuration,
    level,
    bonusHp,
    allies,
    healMult,
    moonstoneHeliaMult,
    magicMult,
    input,
    runeBonuses,
    procs,
    firstStrikeTrueDmg,
    nonAerySustainedMagicDps,
    totalDiademConsonanceHeal,
    totalPreMitDamage,
    totalPostMitDamage,
    totalTeamShield,
    totalHeliaHeal,
    totalHeliaOvercap,
    counts,
    events,
  } = data
  let { totalTeamHeal } = data

  const pushProcBadge = (
    procKey: SeraphineProcBadgeKey,
    label: string,
    preMit: number,
    postMit: number,
  ) => {
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey,
      isEcho: false,
      label,
      preMitDamage: round2(preMit),
      postMitDamage: round2(postMit),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  procs.flushEndOfSimEvents(events, round2, pushProcBadge)

  if (firstStrikeTrueDmg > 0) {
    pushProcBadge('runes', 'First Strike (3s)', firstStrikeTrueDmg, firstStrikeTrueDmg)
  }
  const runeMagicPre = nonAerySustainedMagicDps * safeDuration
  const runeTruePre = runeBonuses.sustainedBonusTrueDps * safeDuration
  if (runeMagicPre + runeTruePre > 0) {
    pushProcBadge(
      'runes',
      'Rune Procs',
      runeMagicPre + runeTruePre,
      runeMagicPre * magicMult + runeTruePre,
    )
  }

  if (totalDiademConsonanceHeal > 0) {
    events.push({
      timeSec: round2(safeDuration),
      action: 'DIADEM',
      isEcho: false,
      label: `Diadem Consonance (${safeDuration}s)`,
      preMitDamage: 0,
      postMitDamage: 0,
      teamShield: 0,
      teamHeal: round2(totalDiademConsonanceHeal),
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  // Official Patch 16.23.1: Solstice Sleigh (Going Sledding) triggers near allies (allies >= 2)
  // on E/R CC (30s CD), healing BOTH Seraphine and 1 nearby ally (2x) for 7% of Seraphine's Max HP.
  if (input.items.solsticeSleigh && allies >= 2 && (counts.e > 0 || counts.r > 0)) {
    const seraMaxHp = 570 + 95 * (level - 1) * (0.7025 + 0.0175 * (level - 1)) + bonusHp
    const sleighProcs = Math.max(1, Math.floor(safeDuration / 30) + 1)
    const sleighHeal = seraMaxHp * 0.07 * 2 * healMult * moonstoneHeliaMult * sleighProcs
    totalTeamHeal += sleighHeal
    events.push({
      timeSec: round2(safeDuration),
      action: 'DIADEM',
      isEcho: false,
      label: 'Solstice Sleigh',
      preMitDamage: 0,
      postMitDamage: 0,
      teamShield: 0,
      teamHeal: round2(sleighHeal),
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  let qDamage = 0
  let eDamage = 0
  let rDamage = 0
  let aaNotesAndProcsDamage = 0
  for (const ev of events) {
    if (ev.action === 'Q') {
      qDamage += ev.postMitDamage
    } else if (ev.action === 'E') {
      eDamage += ev.postMitDamage
    } else if (ev.action === 'R') {
      rDamage += ev.postMitDamage
    } else if (ev.action === 'AA' || ev.action === 'PROC') {
      aaNotesAndProcsDamage += ev.postMitDamage
    }
  }

  const totalTeamSustain = totalTeamShield + totalTeamHeal

  return {
    durationSec: safeDuration,
    totalPreMitDamage: round2(totalPreMitDamage),
    totalPostMitDamage: round2(totalPostMitDamage),
    dps: round2(totalPostMitDamage / safeDuration),
    totalTeamShield: round2(totalTeamShield),
    totalTeamHeal: round2(totalTeamHeal),
    totalHeliaHeal: round2(totalHeliaHeal),
    totalHeliaOvercap: round2(totalHeliaOvercap),
    totalTeamSustain: round2(totalTeamSustain),
    shieldPerSec: round2(totalTeamShield / safeDuration),
    healPerSec: round2(totalTeamHeal / safeDuration),
    sustainPerSec: round2(totalTeamSustain / safeDuration),
    breakdown: {
      qDamage: round2(qDamage),
      eDamage: round2(eDamage),
      rDamage: round2(rDamage),
      aaNotesAndProcsDamage: round2(aaNotesAndProcsDamage),
    },
    counts,
    events,
  }
}
