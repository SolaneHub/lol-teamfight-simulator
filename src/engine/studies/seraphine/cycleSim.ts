import { computeDamageMultiplier } from '@/engine/mitigation'
import { HELIA_CONVERSION_RATE } from '../helia/constants'
import { computeHeliaMaxCharges } from '../helia/coreMath'
import {
  E_COOLDOWN,
  NOTES_DURATION_SEC,
  Q_COOLDOWN,
  round2,
  SERA_BASE_AD,
  type SeraphineInput,
  W_COOLDOWN,
} from './constants'
import {
  type CycleSimActionHost,
  type CycleSimActionState,
  executeAA,
  executeE,
  executeQ,
  executeR,
  executeW,
} from './cycleSimActions'
import { createProcTracker } from './cycleSimProcs'
import { buildSeraphineCycleSummary } from './cycleSimSummary'
import type {
  SeraphineCycleActionType,
  SeraphineCycleEvent,
  SeraphineCycleSummary,
  SeraphineProcBadgeKey,
} from './cycleSimTypes'
import { computeSeraphineStats } from './stats'

export type {
  SeraphineCycleActionType,
  SeraphineCycleEvent,
  SeraphineCycleSummary,
  SeraphineProcBadgeKey,
}

/**
 * Deterministic event-driven Seraphine combat cycle simulator over `durationSec`.
 * Models exact cooldowns, cast times, official Attack Speed & 18.7% Windup AA weaving,
 * Stage Presence Echo stacks (0 -> 1 -> 2 -> Double Cast), Harmony Notes (100% self / 25% allies),
 * W 2x shield stacking + missing-HP heal, Moonstone bounce, Echoes of Helia Soul Charges & overcap,
 * and Diadem of Songs 1s Consonance ticks.
 */
export function runSeraphineCycleSimulation(
  input: SeraphineInput,
  durationSec = 15,
): SeraphineCycleSummary {
  const safeDuration = Math.max(3, Math.min(60, Number.isFinite(durationSec) ? durationSec : 15))
  const stats = computeSeraphineStats(input)
  const {
    level,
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
  // Imperial Mandate (16.23.1 Control): +20 AH for immobilizing abilities (Seraphine E & R)
  const eCdrDiv = 1 + (totalAh + runeBonuses.basicAh + (input.items.imperialMandate ? 20 : 0)) / 100
  // Strip static Imperial Mandate 1.07x from dmgAmp here so Command (7% Vulnerable for 4s after E/R) is timed dynamically
  const hasMandateCc = ranks.e > 0 || (input.includeUltimate && ranks.r > 0)
  const dmgAmp =
    input.items.imperialMandate && hasMandateCc
      ? runeBonuses.damageAmpMult / 1.07
      : runeBonuses.damageAmpMult
  const targetMr = Math.max(0, Number.isFinite(input.targetMr) ? input.targetMr : 0)
  const shreddedMr = Math.max(0, targetMr * (1 - mrShredPct / 100) - mrFlatShred)
  const effectiveMr = Math.max(0, shreddedMr * (1 - magicPenPct / 100) - flatMagicPen)
  const baseMagicMult = computeDamageMultiplier(effectiveMr)
  const physMult = computeDamageMultiplier(Math.max(25, targetMr * 1.05))
  const getMagicMult = (missingPct: number) =>
    baseMagicMult * (input.items.shadowflame && missingPct >= 0.6 ? 1.2 : 1.0)
  const magicMult = getMagicMult(
    Math.max(
      0,
      Math.min(95, Number.isFinite(input.targetMissingHpPct) ? input.targetMissingHpPct : 0),
    ) / 100,
  )

  const targetMaxHp = Math.max(500, Number.isFinite(input.targetMaxHp) ? input.targetMaxHp : 2200)
  const targetMissingPct =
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

  const moonstoneShieldBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.35 : 0
  const moonstoneHealBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.3 : 0
  const moonstoneHeliaMult = input.items.moonstoneRenewer ? 1.3 : 1.0

  const qCd = ranks.q > 0 ? Math.max(1.5, (Q_COOLDOWN[ranks.q - 1] ?? 8) / basicCdrDiv) : 999
  const wCd = ranks.w > 0 ? Math.max(1.5, W_COOLDOWN / basicCdrDiv) : 999
  const eCd = ranks.e > 0 ? Math.max(1.5, E_COOLDOWN / eCdrDiv) : 999
  const aaInterval = 1 / attackSpeed

  const singleNotePreMit = (4 + (21 / 17) * (level - 1) + 0.04 * totalAp) * dmgAmp
  const maxHeliaCharges = computeHeliaMaxCharges(level)

  const preferredEchoSpell: 'Q' | 'W' | 'E' =
    input.echoChoice === 'QQ' ? 'Q' : input.echoChoice === 'WW' ? 'W' : 'E'

  // Mutable simulation state
  const state: CycleSimActionState = {
    now: 0,
    actorFreeAt: 0,
    qReadyAt: ranks.q > 0 ? 0 : 999,
    wReadyAt: ranks.w > 0 ? 0 : 999,
    eReadyAt: ranks.e > 0 ? 0 : 999,
    rReadyAt: input.includeUltimate && ranks.r > 0 ? 0 : 999,
    aaReadyAt: 0,
    echoStacks: input.echoEnabled ? 2 : 0,
    selfNotes: 0,
    allyNotesEach: 0,
    mandateVulnerableUntil: -1,
    targetMissingPct,
    lichPrimed: false,
    lichReadyAt: 0,
    totalPreMitDamage: 0,
    totalPostMitDamage: 0,
    totalTeamShield: 0,
    totalTeamHeal: 0,
  }
  let nextDiademAt = input.items.diademOfSongs ? 1.0 : 999
  let notesExpireAt = 0
  let storedHeliaCharges = 0
  let combatStartAt = -1
  let firstStrikeTrueDmg = 0
  const getCombatAmp = (t: number): number => {
    let mult = dmgAmp
    if (input.items.liandrysTorment && combatStartAt >= 0) {
      const elapsedSec = Math.max(0, t - combatStartAt)
      mult *= 1 + Math.min(0.06, Math.floor(elapsedSec) * 0.02)
    }
    // Official Patch 16.23.1: Imperial Mandate Command marks immobilized enemies 7% Vulnerable for 4s
    if (input.items.imperialMandate && t <= state.mandateVulnerableUntil + 1e-6) {
      mult *= 1.07
    }
    // Official Wiki: Coup de Grace (+8% below 40% HP) & Cut Down (+8% above 60% HP) evaluated dynamically per hit
    if (runeBonuses.hasCoupDeGrace && state.targetMissingPct >= 0.6) {
      mult *= 1.08
    }
    if (runeBonuses.hasCutDown && state.targetMissingPct <= 0.4) {
      mult *= 1.08
    }
    return mult
  }
  const markCombat = (t: number) => {
    if (combatStartAt < 0) {
      combatStartAt = t
    }
  }
  const recordFirstStrike = (t: number, postMitDmg: number) => {
    // Official Wiki: First Strike deals +7% bonus true damage (proc) ONLY during the 3.0s window after initiating combat
    if (runeBonuses.hasFirstStrike && combatStartAt >= 0 && t <= combatStartAt + 3.0 + 1e-6) {
      firstStrikeTrueDmg += postMitDmg * 0.07
    }
  }

  // Lich Bane Spellblade: 75% Base AD + 45% AP bonus magic on-hit after any ability cast (1.5s CD)
  const primeLichBane = (castTime: number) => {
    if (input.items.lichBane && castTime >= state.lichReadyAt - 1e-6) {
      state.lichPrimed = true
    }
  }

  const nonAeryRuneShieldPerW = Math.max(
    0,
    runeBonuses.runeShieldPerW - (runeBonuses.hasSummonAery ? runeBonuses.aeryShieldBase : 0),
  )
  const nonAerySustainedMagicDps = Math.max(
    0,
    runeBonuses.sustainedBonusMagicDps -
      (runeBonuses.hasSummonAery ? runeBonuses.aeryDmgBase / 3.5 : 0) -
      (runeBonuses.hasArcaneComet ? runeBonuses.cometDmgBase / runeBonuses.cometCdSec : 0) -
      (runeBonuses.hasDeathfireTouch ? runeBonuses.dftDpsBase : 0),
  )

  let totalHeliaHeal = 0
  let totalHeliaOvercap = 0
  let totalDiademConsonanceHeal = 0
  const counts = { q: 0, w: 0, e: 0, r: 0, aa: 0, echoes: 0, notesFired: 0 }
  const events: SeraphineCycleEvent[] = []

  const procs = createProcTracker({
    safeDuration,
    totalAp,
    targetMaxHp,
    allies,
    hspMult,
    moonstoneShieldBounce,
    items: input.items,
    runeBonuses,
    getCombatAmp,
    getMagicMult,
    getTargetMissingPct: () => state.targetMissingPct,
    addTargetMissingPct: (delta) => {
      state.targetMissingPct = Math.min(0.95, state.targetMissingPct + delta)
    },
    markCombat,
    recordFirstStrike,
    addDamage: (pre, post) => {
      state.totalPreMitDamage += pre
      state.totalPostMitDamage += post
    },
    addTeamShield: (shield) => {
      state.totalTeamShield += shield
    },
  })

  const addHeliaCharges = (preMitDmg: number): number => {
    if (!input.items.echoesOfHelia || preMitDmg <= 0) {
      return 0
    }
    const raw = storedHeliaCharges + preMitDmg * HELIA_CONVERSION_RATE
    const overcap = Math.max(0, raw - maxHeliaCharges)
    storedHeliaCharges = Math.min(maxHeliaCharges, raw)
    totalHeliaOvercap += overcap
    return overcap
  }

  const dischargeHelia = (): number => {
    if (!input.items.echoesOfHelia || storedHeliaCharges <= 0) {
      return 0
    }
    const heal = storedHeliaCharges * healMult * moonstoneHeliaMult
    storedHeliaCharges = 0
    totalHeliaHeal += heal
    state.totalTeamHeal += heal
    return heal
  }

  const pruneExpiredNotes = (currentTime: number) => {
    if (currentTime > notesExpireAt + 1e-6) {
      state.selfNotes = 0
      state.allyNotesEach = 0
    }
  }

  const grantNotes = (selfAmount: number, allyAmount: number, currentTime: number) => {
    pruneExpiredNotes(currentTime)
    state.selfNotes = Math.min(4, state.selfNotes + selfAmount)
    if (allies > 1) {
      state.allyNotesEach = Math.min(4, state.allyNotesEach + allyAmount)
    }
    notesExpireAt = currentTime + NOTES_DURATION_SEC
  }

  const actionHost: CycleSimActionHost = {
    state,
    input,
    totalAp,
    targetMaxHp,
    allies,
    avgAllyMissingHp,
    hspMult,
    healMult,
    moonstoneShieldBounce,
    moonstoneHealBounce,
    nonAeryRuneShieldPerW,
    runeBonuses,
    ranks,
    qCd,
    wCd,
    eCd,
    aaInterval,
    windupSec,
    dmgAmp,
    magicMult,
    physMult,
    onHitMagicDmg,
    singleNotePreMit,
    procs,
    counts,
    events,
    getCombatAmp,
    getMagicMult,
    markCombat,
    recordFirstStrike,
    primeLichBane,
    addHeliaCharges,
    dischargeHelia,
    pruneExpiredNotes,
    grantNotes,
  }

  // Deterministic event loop (cap at 2000 steps to handle 30s-60s high-AS fights without truncation)
  for (let step = 0; step < 2000; step++) {
    // 0) Process any periodic burn ticks due before or at actorFreeAt / nextDiademAt
    procs.advanceBurnsTo(Math.min(state.actorFreeAt, nextDiademAt, safeDuration))

    // 1) Process any Diadem of Songs 1.0s ticks due up to actorFreeAt
    if (nextDiademAt <= state.actorFreeAt && nextDiademAt <= safeDuration + 1e-6) {
      const consonanceHeal = maxMana * 0.008 * healMult * moonstoneHeliaMult
      const heliaDrain = dischargeHelia()
      state.totalTeamHeal += consonanceHeal
      totalDiademConsonanceHeal += consonanceHeal
      if (heliaDrain > 0) {
        events.push({
          timeSec: round2(nextDiademAt),
          action: 'DIADEM',
          isEcho: false,
          label: 'Diadem → Helia',
          preMitDamage: 0,
          postMitDamage: 0,
          teamShield: 0,
          teamHeal: round2(heliaDrain),
          notesConsumed: 0,
          heliaHeal: round2(heliaDrain),
          heliaOvercap: 0,
        })
      }
      nextDiademAt += 1.0
      continue
    }

    state.now = state.actorFreeAt
    if (state.now > safeDuration + 1e-6) {
      break
    }

    // 2) Decide next action available at `now`:
    // Priority:
    // - If AA is ready and Seraphine holds active Notes, fire the empowered AA immediately
    //   so Notes are consumed on-hit instead of overcapping on subsequent spell casts (and
    //   the next spell cancels the AA backswing right after windup).
    // - Otherwise: R opener -> preferred Echo spell at 2 stacks -> Q / E / W -> normal AA.
    pruneExpiredNotes(state.now)
    let chosen: SeraphineCycleActionType | null = null
    if (state.aaReadyAt <= state.now + 1e-6 && (state.selfNotes > 0 || state.allyNotesEach > 0)) {
      chosen = 'AA'
    } else if (state.rReadyAt <= state.now + 1e-6) {
      chosen = 'R'
    } else if (state.echoStacks === 2) {
      if (preferredEchoSpell === 'W' && state.wReadyAt <= state.now + 1e-6) {
        chosen = 'W'
      } else if (preferredEchoSpell === 'E' && state.eReadyAt <= state.now + 1e-6) {
        chosen = 'E'
      } else if (preferredEchoSpell === 'Q' && state.qReadyAt <= state.now + 1e-6) {
        chosen = 'Q'
      } else if (state.eReadyAt <= state.now + 1e-6) {
        chosen = 'E'
      } else if (state.qReadyAt <= state.now + 1e-6) {
        chosen = 'Q'
      } else if (state.wReadyAt <= state.now + 1e-6) {
        chosen = 'W'
      }
    } else {
      // Cast E before Q so Q benefits from target's lower HP (missing-HP execute up to +75%)
      if (state.eReadyAt <= state.now + 1e-6) {
        chosen = 'E'
      } else if (state.qReadyAt <= state.now + 1e-6) {
        chosen = 'Q'
      } else if (state.wReadyAt <= state.now + 1e-6) {
        chosen = 'W'
      }
    }

    if (!chosen && state.aaReadyAt <= state.now + 1e-6) {
      chosen = 'AA'
    }

    // If nothing is ready at `now`, advance time to the earliest upcoming event
    if (!chosen) {
      const nextTime = Math.min(
        state.qReadyAt,
        state.wReadyAt,
        state.eReadyAt,
        state.rReadyAt,
        state.aaReadyAt,
        nextDiademAt,
        procs.getNextBurnTickAt(),
      )
      if (nextTime > safeDuration + 1e-6) {
        break
      }
      state.actorFreeAt = nextTime
      continue
    }

    // 3) Execute chosen action
    if (chosen === 'R') {
      executeR(actionHost)
      continue
    }
    if (chosen === 'Q') {
      executeQ(actionHost)
      continue
    }
    if (chosen === 'E') {
      executeE(actionHost)
      continue
    }
    if (chosen === 'W') {
      executeW(actionHost)
      continue
    }
    executeAA(actionHost)
  }

  // Flush any remaining periodic ticks up to safeDuration
  procs.advanceBurnsTo(safeDuration)

  const pushItemProcBadge = (
    procKey: 'ludens' | 'malignance' | 'zazzak' | 'bloodsong',
    label: string,
    preMit: number,
    postMit: number,
  ) => {
    state.totalPreMitDamage += preMit
    state.totalPostMitDamage += postMit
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

  const hasDamagingSpell = counts.q > 0 || counts.e > 0 || counts.r > 0
  if (input.items.ludensEcho && hasDamagingSpell) {
    const ludenProcs = Math.max(1, Math.floor(safeDuration / 12) + 1)
    const pre = (75 + 0.1 * totalAp) * ludenProcs * dmgAmp
    pushItemProcBadge('ludens', `Luden's Echo (${ludenProcs}×)`, pre, pre * magicMult)
  }
  if (input.items.malignance && counts.r > 0) {
    const pre = (180 + 0.15 * totalAp) * dmgAmp
    pushItemProcBadge('malignance', 'Malignance Hatefog', pre, pre * magicMult)
  }
  if (input.items.zazzaksRealmspike && hasDamagingSpell) {
    const zazzakProcs = Math.max(1, Math.floor(safeDuration / 10) + 1)
    const pre = (10 + 0.2 * totalAp + targetMaxHp * 0.03) * zazzakProcs * dmgAmp
    pushItemProcBadge('zazzak', `Zaz'Zak's Void (${zazzakProcs}×)`, pre, pre * magicMult)
  }
  if (input.items.bloodsong && !input.items.lichBane && counts.aa > 0) {
    const spellbladeProcs = Math.min(counts.aa, Math.max(1, Math.floor(safeDuration / 3.5) + 1))
    const pre = SERA_BASE_AD * 1.5 * spellbladeProcs * dmgAmp
    pushItemProcBadge('bloodsong', `Bloodsong (${spellbladeProcs}×)`, pre, pre * physMult)
  }

  return buildSeraphineCycleSummary({
    safeDuration,
    level,
    bonusHp: stats.bonusHp,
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
    totalPreMitDamage: state.totalPreMitDamage,
    totalPostMitDamage: state.totalPostMitDamage,
    totalTeamShield: state.totalTeamShield,
    totalTeamHeal: state.totalTeamHeal,
    totalHeliaHeal,
    totalHeliaOvercap,
    counts,
    events,
  })
}
