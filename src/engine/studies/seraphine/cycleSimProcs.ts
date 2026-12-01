import type { SeraphineInput } from './constants'
import type { SeraphineCycleEvent, SeraphineProcBadgeKey } from './cycleSimTypes'
import type { SeraphineRuneBonusSummary } from './stats'

const BURN_TICK_INTERVAL = 0.5
const BURN_DURATION_SEC = 3.0
const BURN_REMAINING_SPAN = 2.5
const DFT_AOE_DURATION_SEC = 2.0
export const AERY_RETURN_AA_SEC = 3.2
export const AERY_RETURN_SPELL_SEC = 3.6
const AERY_RETURN_ALLY_SEC = 2.5

export interface ProcTrackerHost {
  safeDuration: number
  totalAp: number
  targetMaxHp: number
  allies: number
  hspMult: number
  moonstoneShieldBounce: number
  items: SeraphineInput['items']
  runeBonuses: SeraphineRuneBonusSummary
  getCombatAmp: (t: number) => number
  getMagicMult: (missingPct: number) => number
  getTargetMissingPct: () => number
  addTargetMissingPct: (delta: number) => void
  markCombat: (t: number) => void
  recordFirstStrike: (t: number, postMitDmg: number) => void
  addDamage: (pre: number, post: number) => void
  addTeamShield: (shield: number) => void
}

export interface ProcTracker {
  applySpellBurns: (hitTime: number) => void
  tryTriggerAeryDamage: (hitTime: number, returnSec: number) => void
  tryTriggerAeryShield: (castTime: number) => void
  advanceBurnsTo: (targetTime: number) => void
  flushEndOfSimEvents: (
    events: SeraphineCycleEvent[],
    round2: (n: number) => number,
    pushProcBadge: (
      procKey: SeraphineProcBadgeKey,
      label: string,
      preMit: number,
      postMit: number,
    ) => void,
  ) => void
  getNextBurnTickAt: () => number
}

export function createProcTracker(host: ProcTrackerHost): ProcTracker {
  let bfBurnExpiresAt = -1
  let bfLastTickAt = -1
  let bfNextTickAt = Number.POSITIVE_INFINITY
  let bfTicks = 0
  let bfTotalPre = 0
  let bfTotalPost = 0

  let ltBurnExpiresAt = -1
  let ltLastTickAt = -1
  let ltNextTickAt = Number.POSITIVE_INFINITY
  let ltTicks = 0
  let ltTotalPre = 0
  let ltTotalPost = 0

  let aeryReadyAt = 0
  let aeryDmgProcs = 0
  let aeryShieldProcs = 0
  let aeryTotalPre = 0
  let aeryTotalPost = 0
  let aeryTotalShield = 0

  let cometReadyAt = 0
  let cometProcs = 0
  let cometTotalPre = 0
  let cometTotalPost = 0

  let dftBurnStartedAt = -1
  let dftBurnExpiresAt = -1
  let dftLastTickAt = -1
  let dftNextTickAt = Number.POSITIVE_INFINITY
  let dftTicks = 0
  let dftRampedTicks = 0
  let dftTotalPre = 0
  let dftTotalPost = 0

  const fireBlackfireTick = (tickTime: number) => {
    const tickPre = (10 + 0.01 * host.totalAp) * host.getCombatAmp(tickTime)
    const tickPost = tickPre * host.getMagicMult(host.getTargetMissingPct())
    bfTicks += 1
    bfTotalPre += tickPre
    bfTotalPost += tickPost
    host.addDamage(tickPre, tickPost)
    host.recordFirstStrike(tickTime, tickPost)
    host.addTargetMissingPct(tickPost / host.targetMaxHp)
  }

  const fireLiandryTick = (tickTime: number) => {
    const tickPre = host.targetMaxHp * 0.01 * host.getCombatAmp(tickTime)
    const tickPost = tickPre * host.getMagicMult(host.getTargetMissingPct())
    ltTicks += 1
    ltTotalPre += tickPre
    ltTotalPost += tickPost
    host.addDamage(tickPre, tickPost)
    host.recordFirstStrike(tickTime, tickPost)
    host.addTargetMissingPct(tickPost / host.targetMaxHp)
  }

  const fireDftTick = (tickTime: number) => {
    const isRamped = tickTime - dftBurnStartedAt > 3.0 + 1e-6
    const tickPre =
      host.runeBonuses.dftDpsBase *
      BURN_TICK_INTERVAL *
      (isRamped ? 1.75 : 1.0) *
      host.getCombatAmp(tickTime)
    const tickPost = tickPre * host.getMagicMult(host.getTargetMissingPct())
    dftTicks += 1
    if (isRamped) {
      dftRampedTicks += 1
    }
    dftTotalPre += tickPre
    dftTotalPost += tickPost
    host.addDamage(tickPre, tickPost)
    host.recordFirstStrike(tickTime, tickPost)
    host.addTargetMissingPct(tickPost / host.targetMaxHp)
  }

  const applySpellBurns = (hitTime: number) => {
    if (hitTime > host.safeDuration + 1e-6) {
      return
    }
    host.markCombat(hitTime)
    if (host.runeBonuses.hasArcaneComet && hitTime >= cometReadyAt - 1e-6) {
      const pre = host.runeBonuses.cometDmgBase * host.getCombatAmp(hitTime)
      const post = pre * host.getMagicMult(host.getTargetMissingPct())
      cometProcs += 1
      cometTotalPre += pre
      cometTotalPost += post
      host.addDamage(pre, post)
      host.recordFirstStrike(hitTime, post)
      host.addTargetMissingPct(post / host.targetMaxHp)
      cometReadyAt = hitTime + host.runeBonuses.cometCdSec
    }
    if (host.runeBonuses.hasDeathfireTouch) {
      if (hitTime > dftBurnExpiresAt + 1e-6) {
        dftBurnStartedAt = hitTime
        dftBurnExpiresAt = hitTime + DFT_AOE_DURATION_SEC
        dftLastTickAt = hitTime + DFT_AOE_DURATION_SEC
        dftNextTickAt = hitTime + BURN_TICK_INTERVAL
      } else {
        dftBurnExpiresAt = Math.max(dftBurnExpiresAt, hitTime + DFT_AOE_DURATION_SEC)
        dftLastTickAt = Math.max(dftLastTickAt, hitTime + DFT_AOE_DURATION_SEC)
        if (!Number.isFinite(dftNextTickAt)) {
          dftNextTickAt = hitTime + BURN_TICK_INTERVAL
        }
      }
    }
    if (host.items.blackfireTorch) {
      if (hitTime > bfBurnExpiresAt + 1e-6) {
        fireBlackfireTick(hitTime)
        bfBurnExpiresAt = hitTime + BURN_DURATION_SEC
        bfLastTickAt = hitTime + BURN_REMAINING_SPAN
        bfNextTickAt = hitTime + BURN_TICK_INTERVAL
      } else {
        bfBurnExpiresAt = Math.max(bfBurnExpiresAt, hitTime + BURN_DURATION_SEC)
        bfLastTickAt = Math.max(bfLastTickAt, hitTime + BURN_REMAINING_SPAN)
        if (!Number.isFinite(bfNextTickAt)) {
          bfNextTickAt = hitTime + BURN_TICK_INTERVAL
        }
      }
    }
    if (host.items.liandrysTorment) {
      if (hitTime > ltBurnExpiresAt + 1e-6) {
        ltBurnExpiresAt = hitTime + BURN_DURATION_SEC
        ltLastTickAt = hitTime + BURN_DURATION_SEC
        ltNextTickAt = hitTime + BURN_TICK_INTERVAL
      } else {
        ltBurnExpiresAt = Math.max(ltBurnExpiresAt, hitTime + BURN_DURATION_SEC)
        ltLastTickAt = Math.max(ltLastTickAt, hitTime + BURN_DURATION_SEC)
        if (!Number.isFinite(ltNextTickAt)) {
          ltNextTickAt = hitTime + BURN_TICK_INTERVAL
        }
      }
    }
  }

  const tryTriggerAeryDamage = (hitTime: number, returnSec: number) => {
    if (
      !host.runeBonuses.hasSummonAery ||
      hitTime < aeryReadyAt - 1e-6 ||
      hitTime > host.safeDuration + 1e-6
    ) {
      return
    }
    const pre = host.runeBonuses.aeryDmgBase * host.getCombatAmp(hitTime)
    const post = pre * host.getMagicMult(host.getTargetMissingPct())
    aeryDmgProcs += 1
    aeryTotalPre += pre
    aeryTotalPost += post
    host.addDamage(pre, post)
    host.recordFirstStrike(hitTime, post)
    host.addTargetMissingPct(post / host.targetMaxHp)
    aeryReadyAt = hitTime + returnSec
  }

  const tryTriggerAeryShield = (castTime: number) => {
    if (!host.runeBonuses.hasSummonAery || host.allies <= 1 || castTime < aeryReadyAt - 1e-6) {
      return
    }
    const shield = host.runeBonuses.aeryShieldBase * host.hspMult * (1 + host.moonstoneShieldBounce)
    aeryShieldProcs += 1
    aeryTotalShield += shield
    host.addTeamShield(shield)
    aeryReadyAt = castTime + AERY_RETURN_ALLY_SEC
  }

  const advanceBurnsTo = (targetTime: number) => {
    while (bfNextTickAt <= targetTime + 1e-6) {
      fireBlackfireTick(bfNextTickAt)
      bfNextTickAt =
        bfNextTickAt + BURN_TICK_INTERVAL <= bfLastTickAt + 1e-6
          ? bfNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
    }
    while (ltNextTickAt <= targetTime + 1e-6) {
      fireLiandryTick(ltNextTickAt)
      ltNextTickAt =
        ltNextTickAt + BURN_TICK_INTERVAL <= ltLastTickAt + 1e-6
          ? ltNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
    }
    while (dftNextTickAt <= targetTime + 1e-6) {
      fireDftTick(dftNextTickAt)
      dftNextTickAt =
        dftNextTickAt + BURN_TICK_INTERVAL <= dftLastTickAt + 1e-6
          ? dftNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
    }
  }

  const flushEndOfSimEvents = (
    events: SeraphineCycleEvent[],
    round2: (n: number) => number,
    pushProcBadge: (
      procKey: SeraphineProcBadgeKey,
      label: string,
      preMit: number,
      postMit: number,
    ) => void,
  ) => {
    if (bfTicks > 0) {
      pushProcBadge('blackfire', `Baleful Blaze (${bfTicks} ticks)`, bfTotalPre, bfTotalPost)
    }
    if (ltTicks > 0) {
      pushProcBadge('liandry', `Liandry's Torment (${ltTicks} ticks)`, ltTotalPre, ltTotalPost)
    }
    if (aeryDmgProcs > 0) {
      pushProcBadge('aery', `Aery Damage (${aeryDmgProcs}×)`, aeryTotalPre, aeryTotalPost)
    }
    if (aeryShieldProcs > 0) {
      events.push({
        timeSec: round2(host.safeDuration),
        action: 'PROC',
        procKey: 'aery_shield',
        isEcho: false,
        label: `Aery Shield (${aeryShieldProcs}×)`,
        preMitDamage: 0,
        postMitDamage: 0,
        teamShield: round2(aeryTotalShield),
        teamHeal: 0,
        notesConsumed: 0,
        heliaHeal: 0,
        heliaOvercap: 0,
      })
    }
    if (cometProcs > 0) {
      pushProcBadge('comet', `Arcane Comet (${cometProcs}×)`, cometTotalPre, cometTotalPost)
    }
    if (dftTicks > 0) {
      pushProcBadge(
        'dft',
        dftRampedTicks > 0
          ? `Deathfire Touch (${dftTicks}t · ${dftRampedTicks}⚡)`
          : `Deathfire Touch (${dftTicks} ticks)`,
        dftTotalPre,
        dftTotalPost,
      )
    }
  }

  return {
    applySpellBurns,
    tryTriggerAeryDamage,
    tryTriggerAeryShield,
    advanceBurnsTo,
    flushEndOfSimEvents,
    getNextBurnTickAt: () => Math.min(bfNextTickAt, ltNextTickAt, dftNextTickAt),
  }
}
