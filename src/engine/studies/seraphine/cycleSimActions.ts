import {
  computeQExecuteMult,
  E_AP_RATIO,
  E_BASE,
  ECHO_DELAY_SEC,
  ECHO_TOTAL_CAST_TIME,
  Q_AP_RATIO,
  Q_BASE,
  R_AP_RATIO,
  R_BASE,
  R_CAST_TIME,
  round2,
  SERA_BASE_AD,
  type SeraphineInput,
  SPELL_CAST_TIME,
  W_MISSING_HP_HEAL_PCT,
  W_SHIELD_AP_RATIO,
  W_SHIELD_BASE,
} from './constants'
import { AERY_RETURN_AA_SEC, AERY_RETURN_SPELL_SEC, type ProcTracker } from './cycleSimProcs'
import type { SeraphineCycleEvent, SeraphineCycleSummary } from './cycleSimTypes'
import type { SeraphineRuneBonusSummary } from './stats'

export interface CycleSimActionState {
  now: number
  actorFreeAt: number
  qReadyAt: number
  wReadyAt: number
  eReadyAt: number
  rReadyAt: number
  aaReadyAt: number
  echoStacks: number
  selfNotes: number
  allyNotesEach: number
  mandateVulnerableUntil: number
  targetMissingPct: number
  lichPrimed: boolean
  lichReadyAt: number
  totalPreMitDamage: number
  totalPostMitDamage: number
  totalTeamShield: number
  totalTeamHeal: number
}

export interface CycleSimActionHost {
  state: CycleSimActionState
  input: SeraphineInput
  totalAp: number
  targetMaxHp: number
  allies: number
  avgAllyMissingHp: number
  hspMult: number
  healMult: number
  moonstoneShieldBounce: number
  moonstoneHealBounce: number
  nonAeryRuneShieldPerW: number
  runeBonuses: SeraphineRuneBonusSummary
  ranks: { q: number; w: number; e: number; r: number }
  qCd: number
  wCd: number
  eCd: number
  aaInterval: number
  windupSec: number
  dmgAmp: number
  magicMult: number
  physMult: number
  onHitMagicDmg: number
  singleNotePreMit: number
  procs: ProcTracker
  counts: SeraphineCycleSummary['counts']
  events: SeraphineCycleEvent[]
  getCombatAmp: (t: number) => number
  getMagicMult: (missingPct: number) => number
  markCombat: (t: number) => void
  recordFirstStrike: (t: number, postMitDmg: number) => void
  primeLichBane: (castTime: number) => void
  addHeliaCharges: (preMitDmg: number) => number
  dischargeHelia: () => number
  pruneExpiredNotes: (currentTime: number) => void
  grantNotes: (selfAmount: number, allyAmount: number, currentTime: number) => void
}

export function executeR(host: CycleSimActionHost): void {
  const { state, ranks, totalAp, magicMult, targetMaxHp, procs, counts, events } = host
  const { now } = state
  host.markCombat(now)
  if (host.input.items.imperialMandate) {
    state.mandateVulnerableUntil = Math.max(state.mandateVulnerableUntil, now + 4.0)
  }
  const rBase = (R_BASE[ranks.r - 1] ?? 150) + R_AP_RATIO * totalAp
  const pre = rBase * host.getCombatAmp(now)
  const post = pre * magicMult
  const overcap = host.addHeliaCharges(pre)
  state.totalPreMitDamage += pre
  state.totalPostMitDamage += post
  host.recordFirstStrike(now, post)
  state.targetMissingPct = Math.min(0.95, state.targetMissingPct + post / targetMaxHp)
  procs.applySpellBurns(now)
  host.primeLichBane(now)
  procs.tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)
  if (host.input.echoEnabled && state.echoStacks < 2) {
    state.echoStacks += 1
  }
  counts.r += 1
  host.grantNotes(1, 1, now)
  state.rReadyAt = 999
  state.actorFreeAt = now + R_CAST_TIME
  events.push({
    timeSec: round2(now),
    action: 'R',
    isEcho: false,
    label: 'R Encore',
    preMitDamage: round2(pre),
    postMitDamage: round2(post),
    teamShield: 0,
    teamHeal: 0,
    notesConsumed: 0,
    heliaHeal: 0,
    heliaOvercap: round2(overcap),
  })
}

export function executeQ(host: CycleSimActionHost): void {
  const { state, ranks, totalAp, magicMult, targetMaxHp, procs, counts, events } = host
  const { now } = state
  host.markCombat(now)
  const isEcho = state.echoStacks === 2
  const qBase = (Q_BASE[ranks.q - 1] ?? 60) + Q_AP_RATIO * totalAp
  const pre1 = qBase * computeQExecuteMult(state.targetMissingPct) * host.getCombatAmp(now)
  const post1 = pre1 * magicMult
  let pre = pre1
  let post = post1
  state.targetMissingPct = Math.min(0.95, state.targetMissingPct + post1 / targetMaxHp)
  procs.applySpellBurns(now)
  host.primeLichBane(now)
  procs.tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)

  if (isEcho) {
    const echoHitTime = now + SPELL_CAST_TIME + ECHO_DELAY_SEC
    const pre2 =
      qBase * computeQExecuteMult(state.targetMissingPct) * host.getCombatAmp(echoHitTime)
    const post2 = pre2 * magicMult
    pre += pre2
    post += post2
    state.targetMissingPct = Math.min(0.95, state.targetMissingPct + post2 / targetMaxHp)
    procs.applySpellBurns(echoHitTime)
    procs.tryTriggerAeryDamage(echoHitTime, AERY_RETURN_SPELL_SEC)
    state.echoStacks = 0
    counts.echoes += 1
    counts.q += 2
    host.grantNotes(2, 2, now)
  } else {
    state.echoStacks += 1
    counts.q += 1
    host.grantNotes(1, 1, now)
  }

  const overcap = host.addHeliaCharges(pre)
  state.totalPreMitDamage += pre
  state.totalPostMitDamage += post
  host.recordFirstStrike(now, post)
  state.qReadyAt = now + host.qCd
  state.actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
  events.push({
    timeSec: round2(now),
    action: 'Q',
    isEcho,
    label: isEcho ? 'Echo QQ' : 'Q High Note',
    preMitDamage: round2(pre),
    postMitDamage: round2(post),
    teamShield: 0,
    teamHeal: 0,
    notesConsumed: 0,
    heliaHeal: 0,
    heliaOvercap: round2(overcap),
  })
}

export function executeE(host: CycleSimActionHost): void {
  const { state, ranks, totalAp, magicMult, targetMaxHp, procs, counts, events } = host
  const { now } = state
  host.markCombat(now)
  if (host.input.items.imperialMandate) {
    state.mandateVulnerableUntil = Math.max(state.mandateVulnerableUntil, now + 4.0)
  }
  const isEcho = state.echoStacks === 2
  const eSingle = ((E_BASE[ranks.e - 1] ?? 70) + E_AP_RATIO * totalAp) * host.getCombatAmp(now)
  const pre = isEcho ? eSingle * 2 : eSingle
  const post = pre * magicMult
  const overcap = host.addHeliaCharges(pre)

  if (isEcho) {
    state.echoStacks = 0
    counts.echoes += 1
    counts.e += 2
    host.grantNotes(2, 2, now)
  } else {
    state.echoStacks += 1
    counts.e += 1
    host.grantNotes(1, 1, now)
  }

  state.totalPreMitDamage += pre
  state.totalPostMitDamage += post
  host.recordFirstStrike(now, post)
  state.targetMissingPct = Math.min(0.95, state.targetMissingPct + post / targetMaxHp)
  procs.applySpellBurns(now)
  host.primeLichBane(now)
  procs.tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)
  if (isEcho) {
    procs.applySpellBurns(now + SPELL_CAST_TIME + ECHO_DELAY_SEC)
    procs.tryTriggerAeryDamage(now + SPELL_CAST_TIME + ECHO_DELAY_SEC, AERY_RETURN_SPELL_SEC)
  }
  state.eReadyAt = now + host.eCd
  state.actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
  events.push({
    timeSec: round2(now),
    action: 'E',
    isEcho,
    label: isEcho ? 'Echo EE' : 'E Beat Drop',
    preMitDamage: round2(pre),
    postMitDamage: round2(post),
    teamShield: 0,
    teamHeal: 0,
    notesConsumed: 0,
    heliaHeal: 0,
    heliaOvercap: round2(overcap),
  })
}

export function executeW(host: CycleSimActionHost): void {
  const { state, ranks, totalAp, allies, hspMult, healMult, procs, counts, events } = host
  const { now } = state
  const isEcho = state.echoStacks === 2
  const wSingleShield = ((W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp) * hspMult
  const shieldPerAlly = isEcho ? wSingleShield * 2 : wSingleShield
  const teamShield =
    shieldPerAlly * allies +
    wSingleShield * host.moonstoneShieldBounce +
    host.nonAeryRuneShieldPerW * hspMult * (1 + host.moonstoneShieldBounce)
  procs.tryTriggerAeryShield(now)

  const triggersHeal = isEcho || host.input.alreadyShielded
  const wHealPct = W_MISSING_HP_HEAL_PCT[ranks.w - 1] ?? 0.08
  const healPerAlly = triggersHeal ? host.avgAllyMissingHp * wHealPct * healMult : 0
  const wTeamHeal =
    healPerAlly * allies +
    healPerAlly * host.moonstoneHealBounce +
    host.runeBonuses.runeHealPerW * healMult * (1 + host.moonstoneHealBounce)

  const heliaHeal = host.dischargeHelia()

  if (isEcho) {
    state.echoStacks = 0
    counts.echoes += 1
    counts.w += 2
    host.grantNotes(2, 2, now)
  } else {
    state.echoStacks += 1
    counts.w += 1
    host.grantNotes(1, 1, now)
  }

  state.totalTeamShield += teamShield
  state.totalTeamHeal += wTeamHeal
  host.primeLichBane(now)
  state.wReadyAt = now + host.wCd
  state.actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
  events.push({
    timeSec: round2(now),
    action: 'W',
    isEcho,
    label: isEcho ? 'Echo WW' : 'W Surround Sound',
    preMitDamage: 0,
    postMitDamage: 0,
    teamShield: round2(teamShield),
    teamHeal: round2(wTeamHeal + heliaHeal),
    notesConsumed: 0,
    heliaHeal: round2(heliaHeal),
    heliaOvercap: 0,
  })
}

export function executeAA(host: CycleSimActionHost): void {
  const { state, totalAp, allies, targetMaxHp, procs, counts, events } = host
  const { now } = state
  host.markCombat(now)
  host.pruneExpiredNotes(now)
  const curAmp = host.getCombatAmp(now)
  const ampScale = curAmp / host.dmgAmp
  const totalNotes = state.selfNotes + state.allyNotesEach * Math.max(0, allies - 1)
  const effectiveNotesMult = state.selfNotes + state.allyNotesEach * Math.max(0, allies - 1) * 0.25
  const notesPre = host.singleNotePreMit * effectiveNotesMult * ampScale
  const aaPre = SERA_BASE_AD * curAmp
  const lichTriggered = host.input.items.lichBane && state.lichPrimed
  const lichPre = lichTriggered ? (SERA_BASE_AD * 0.75 + totalAp * 0.45) * curAmp : 0
  if (lichTriggered) {
    state.lichPrimed = false
    state.lichReadyAt = now + 1.5
  }
  const onHitPre = host.onHitMagicDmg * curAmp + lichPre
  const pre = aaPre + notesPre + onHitPre
  const post =
    aaPre * host.physMult + (notesPre + onHitPre) * host.getMagicMult(state.targetMissingPct)
  const overcap = host.addHeliaCharges(pre)

  state.totalPreMitDamage += pre
  state.totalPostMitDamage += post
  host.recordFirstStrike(now, post)
  procs.tryTriggerAeryDamage(now, AERY_RETURN_AA_SEC)
  state.targetMissingPct = Math.min(0.95, state.targetMissingPct + post / targetMaxHp)
  counts.aa += 1
  counts.notesFired += totalNotes
  state.selfNotes = 0
  state.allyNotesEach = 0

  state.aaReadyAt = now + host.aaInterval
  state.actorFreeAt = now + host.windupSec

  const aaLabel =
    totalNotes > 0
      ? lichTriggered
        ? `AA + ${totalNotes} Notes + Lich`
        : `AA + ${totalNotes} Notes`
      : lichTriggered
        ? 'AA + Lich Bane'
        : 'Auto-Attack'

  events.push({
    timeSec: round2(now),
    action: 'AA',
    isEcho: false,
    label: aaLabel,
    preMitDamage: round2(pre),
    postMitDamage: round2(post),
    teamShield: 0,
    teamHeal: 0,
    notesConsumed: totalNotes,
    heliaHeal: 0,
    heliaOvercap: round2(overcap),
  })
}
