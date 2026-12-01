import { computeDamageMultiplier } from '@/engine/mitigation'
import { HELIA_CONVERSION_RATE, round2 } from './helia/constants'
import { computeHeliaMaxCharges } from './helia/coreMath'
import { computeSeraphineStats, type SeraphineInput } from './seraphineMath'

export type SeraphineCycleActionType = 'R' | 'Q' | 'W' | 'E' | 'AA' | 'DIADEM' | 'PROC'

export type SeraphineProcBadgeKey =
  | 'aery'
  | 'aery_shield'
  | 'comet'
  | 'dft'
  | 'blackfire'
  | 'liandry'
  | 'ludens'
  | 'malignance'
  | 'zazzak'
  | 'bloodsong'
  | 'mandate'
  | 'runes'

export interface SeraphineCycleEvent {
  timeSec: number
  action: SeraphineCycleActionType
  procKey?: SeraphineProcBadgeKey
  isEcho: boolean
  label: string
  preMitDamage: number
  postMitDamage: number
  teamShield: number
  teamHeal: number
  notesConsumed: number
  heliaHeal: number
  heliaOvercap: number
}

export interface SeraphineCycleSummary {
  durationSec: number
  totalPreMitDamage: number
  totalPostMitDamage: number
  dps: number
  totalTeamShield: number
  totalTeamHeal: number
  totalHeliaHeal: number
  totalHeliaOvercap: number
  totalTeamSustain: number
  shieldPerSec: number
  healPerSec: number
  sustainPerSec: number
  breakdown: {
    qDamage: number
    eDamage: number
    rDamage: number
    aaNotesAndProcsDamage: number
  }
  counts: {
    q: number
    w: number
    e: number
    r: number
    aa: number
    echoes: number
    notesFired: number
  }
  events: SeraphineCycleEvent[]
}

const SERA_BASE_AD = 50
const Q_BASE = [60, 85, 110, 135, 160] as const
const Q_AP_RATIO = 0.4
const Q_COOLDOWN = [8, 7.5, 7, 6.5, 6] as const
const Q_MAX_EXECUTE_AMP = 0.75
const Q_EXECUTE_THRESHOLD = 0.75

const W_SHIELD_BASE = [60, 80, 100, 120, 140] as const
const W_SHIELD_AP_RATIO = 0.2
const W_MISSING_HP_HEAL_PCT = [0.08, 0.1, 0.12, 0.14, 0.16] as const
const W_COOLDOWN = 22

const E_BASE = [70, 100, 130, 160, 190] as const
const E_AP_RATIO = 0.5
const E_COOLDOWN = 11

const R_BASE = [150, 200, 250] as const
const R_AP_RATIO = 0.4

const SPELL_CAST_TIME = 0.25
const ECHO_DELAY_SEC = 0.033 // Official Wiki: Echoed ability casts after 0.033s delay (0.25 + 0.033 + 0.25 = 0.533s)
const ECHO_TOTAL_CAST_TIME = SPELL_CAST_TIME * 2 + ECHO_DELAY_SEC
const R_CAST_TIME = 0.5
const NOTES_DURATION_SEC = 6.0 // Official Wiki: Notes last 6s, refreshed on subsequent Notes

function computeQExecuteMult(missingHpPct01: number): number {
  const clamped = Math.max(0, Math.min(1, missingHpPct01))
  const progress = Math.min(1, clamped / Q_EXECUTE_THRESHOLD)
  return 1 + Q_MAX_EXECUTE_AMP * progress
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
  let targetMissingPct =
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
  let now = 0
  let actorFreeAt = 0
  let qReadyAt = ranks.q > 0 ? 0 : 999
  let wReadyAt = ranks.w > 0 ? 0 : 999
  let eReadyAt = ranks.e > 0 ? 0 : 999
  let rReadyAt = input.includeUltimate && ranks.r > 0 ? 0 : 999
  let aaReadyAt = 0
  let nextDiademAt = input.items.diademOfSongs ? 1.0 : 999

  let echoStacks = input.echoEnabled ? 2 : 0
  let selfNotes = 0
  let allyNotesEach = 0
  let notesExpireAt = 0
  let storedHeliaCharges = 0

  // Blackfire Torch (Baleful Blaze): proc periodic magic damage (10 + 1% AP per tick, 6 ticks:
  // tick 1 on ability hit + 5 remaining ticks every 0.5s over 2.5s; 3.0s debuff refresh window,
  // no spell effects, not blocked by spell shield, single-user debuff refreshes without stacking).
  const BURN_TICK_INTERVAL = 0.5
  const BURN_DURATION_SEC = 3.0
  const BURN_REMAINING_SPAN = 2.5
  let combatStartAt = -1
  let mandateVulnerableUntil = -1
  let firstStrikeTrueDmg = 0
  const getCombatAmp = (t: number): number => {
    let mult = dmgAmp
    if (input.items.liandrysTorment && combatStartAt >= 0) {
      const elapsedSec = Math.max(0, t - combatStartAt)
      mult *= 1 + Math.min(0.06, Math.floor(elapsedSec) * 0.02)
    }
    // Official Patch 16.23.1: Imperial Mandate Command marks immobilized enemies 7% Vulnerable for 4s
    if (input.items.imperialMandate && t <= mandateVulnerableUntil + 1e-6) {
      mult *= 1.07
    }
    // Official Wiki: Coup de Grace (+8% below 40% HP) & Cut Down (+8% above 60% HP) evaluated dynamically per hit
    if (runeBonuses.hasCoupDeGrace && targetMissingPct >= 0.6) {
      mult *= 1.08
    }
    if (runeBonuses.hasCutDown && targetMissingPct <= 0.4) {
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

  let bfBurnExpiresAt = -1
  let bfLastTickAt = -1
  let bfNextTickAt = Number.POSITIVE_INFINITY
  let bfTicks = 0
  let bfTotalPre = 0
  let bfTotalPost = 0

  // Liandry's Torment (Torment): 2% max HP/s for 3s -> 1% max HP per 0.5s tick (6 ticks)
  let ltBurnExpiresAt = -1
  let ltLastTickAt = -1
  let ltNextTickAt = Number.POSITIVE_INFINITY
  let ltTicks = 0
  let ltTotalPre = 0
  let ltTotalPost = 0

  // Lich Bane Spellblade: 75% Base AD + 45% AP bonus magic on-hit after any ability cast (1.5s CD)
  let lichPrimed = false
  let lichReadyAt = 0
  const primeLichBane = (castTime: number) => {
    if (input.items.lichBane && castTime >= lichReadyAt - 1e-6) {
      lichPrimed = true
    }
  }

  // Official Wiki: Summon Aery (proc damage, no spell effects, unique entity with physical travel + 2.0s linger + return).
  // Triggers on AA (~3.2s round-trip at 525 range), damaging spells (~3.6s at 750 range), or W ally shield (~2.5s at 250 range).
  const AERY_RETURN_AA_SEC = 3.2
  const AERY_RETURN_SPELL_SEC = 3.6
  const AERY_RETURN_ALLY_SEC = 2.5
  let aeryReadyAt = 0
  let aeryDmgProcs = 0
  let aeryShieldProcs = 0
  let aeryTotalPre = 0
  let aeryTotalPost = 0
  let aeryTotalShield = 0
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

  // Official Patch 16.23.1 (V26.09): Arcane Comet (20..8s CD, no hit CDR, +100% at >= 750 range)
  let cometReadyAt = 0
  let cometProcs = 0
  let cometTotalPre = 0
  let cometTotalPost = 0

  // Official Patch 16.23.1: Deathfire Touch (3..12 + 2.5% AP/s, 2.0s AoE duration, +75% after 3s continuous burn)
  const DFT_AOE_DURATION_SEC = 2.0
  let dftBurnStartedAt = -1
  let dftBurnExpiresAt = -1
  let dftLastTickAt = -1
  let dftNextTickAt = Number.POSITIVE_INFINITY
  let dftTicks = 0
  let dftRampedTicks = 0
  let dftTotalPre = 0
  let dftTotalPost = 0

  let totalPreMitDamage = 0
  let totalPostMitDamage = 0
  let totalTeamShield = 0
  let totalTeamHeal = 0
  let totalHeliaHeal = 0
  let totalHeliaOvercap = 0
  let totalDiademConsonanceHeal = 0
  const counts = { q: 0, w: 0, e: 0, r: 0, aa: 0, echoes: 0, notesFired: 0 }
  const events: SeraphineCycleEvent[] = []

  const fireBlackfireTick = (tickTime: number) => {
    const tickPre = (10 + 0.01 * totalAp) * getCombatAmp(tickTime)
    const tickPost = tickPre * getMagicMult(targetMissingPct)
    bfTicks += 1
    bfTotalPre += tickPre
    bfTotalPost += tickPost
    totalPreMitDamage += tickPre
    totalPostMitDamage += tickPost
    recordFirstStrike(tickTime, tickPost)
    targetMissingPct = Math.min(0.95, targetMissingPct + tickPost / targetMaxHp)
  }

  const fireLiandryTick = (tickTime: number) => {
    const tickPre = targetMaxHp * 0.01 * getCombatAmp(tickTime)
    const tickPost = tickPre * getMagicMult(targetMissingPct)
    ltTicks += 1
    ltTotalPre += tickPre
    ltTotalPost += tickPost
    totalPreMitDamage += tickPre
    totalPostMitDamage += tickPost
    recordFirstStrike(tickTime, tickPost)
    targetMissingPct = Math.min(0.95, targetMissingPct + tickPost / targetMaxHp)
  }

  const fireDftTick = (tickTime: number) => {
    // Official Wiki: after burning for 3.0s continuously, burn damage increases by +75% (1.75x)
    const isRamped = tickTime - dftBurnStartedAt > 3.0 + 1e-6
    const tickPre =
      runeBonuses.dftDpsBase * BURN_TICK_INTERVAL * (isRamped ? 1.75 : 1.0) * getCombatAmp(tickTime)
    const tickPost = tickPre * getMagicMult(targetMissingPct)
    dftTicks += 1
    if (isRamped) {
      dftRampedTicks += 1
    }
    dftTotalPre += tickPre
    dftTotalPost += tickPost
    totalPreMitDamage += tickPre
    totalPostMitDamage += tickPost
    recordFirstStrike(tickTime, tickPost)
    targetMissingPct = Math.min(0.95, targetMissingPct + tickPost / targetMaxHp)
  }

  const applySpellBurns = (hitTime: number) => {
    if (hitTime > safeDuration + 1e-6) {
      return
    }
    markCombat(hitTime)
    if (runeBonuses.hasArcaneComet && hitTime >= cometReadyAt - 1e-6) {
      const pre = runeBonuses.cometDmgBase * getCombatAmp(hitTime)
      const post = pre * getMagicMult(targetMissingPct)
      cometProcs += 1
      cometTotalPre += pre
      cometTotalPost += post
      totalPreMitDamage += pre
      totalPostMitDamage += post
      recordFirstStrike(hitTime, post)
      targetMissingPct = Math.min(0.95, targetMissingPct + post / targetMaxHp)
      cometReadyAt = hitTime + runeBonuses.cometCdSec
    }
    if (runeBonuses.hasDeathfireTouch) {
      // All Seraphine damaging abilities (Q, E, R) are AoE -> 2.0s burn duration (4 ticks of 0.5s)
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
    if (input.items.blackfireTorch) {
      if (hitTime > bfBurnExpiresAt + 1e-6) {
        // Fresh application: 1st tick on the triggering ability instance, remaining 5 ticks every 0.5s over 2.5s
        fireBlackfireTick(hitTime)
        bfBurnExpiresAt = hitTime + BURN_DURATION_SEC
        bfLastTickAt = hitTime + BURN_REMAINING_SPAN
        bfNextTickAt = hitTime + BURN_TICK_INTERVAL
      } else {
        // Already burning from Seraphine: refresh debuff duration without double-stacking or re-firing tick 1
        bfBurnExpiresAt = Math.max(bfBurnExpiresAt, hitTime + BURN_DURATION_SEC)
        bfLastTickAt = Math.max(bfLastTickAt, hitTime + BURN_REMAINING_SPAN)
        if (!Number.isFinite(bfNextTickAt)) {
          bfNextTickAt = hitTime + BURN_TICK_INTERVAL
        }
      }
    }
    if (input.items.liandrysTorment) {
      if (hitTime > ltBurnExpiresAt + 1e-6) {
        // Liandry's Torment: 6 periodic 0.5s ticks over 3.0s (at +0.5s, +1.0s, +1.5s, +2.0s, +2.5s, +3.0s)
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
      !runeBonuses.hasSummonAery ||
      hitTime < aeryReadyAt - 1e-6 ||
      hitTime > safeDuration + 1e-6
    ) {
      return
    }
    const pre = runeBonuses.aeryDmgBase * getCombatAmp(hitTime)
    const post = pre * getMagicMult(targetMissingPct)
    aeryDmgProcs += 1
    aeryTotalPre += pre
    aeryTotalPost += post
    totalPreMitDamage += pre
    totalPostMitDamage += post
    recordFirstStrike(hitTime, post)
    targetMissingPct = Math.min(0.95, targetMissingPct + post / targetMaxHp)
    aeryReadyAt = hitTime + returnSec
  }

  const tryTriggerAeryShield = (castTime: number) => {
    // Official Wiki: Aery's shield triggers only on allied champions (allies > 1), not self-only shields
    if (!runeBonuses.hasSummonAery || allies <= 1 || castTime < aeryReadyAt - 1e-6) {
      return
    }
    const shield = runeBonuses.aeryShieldBase * hspMult * (1 + moonstoneShieldBounce)
    aeryShieldProcs += 1
    aeryTotalShield += shield
    totalTeamShield += shield
    aeryReadyAt = castTime + AERY_RETURN_ALLY_SEC
  }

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
    totalTeamHeal += heal
    return heal
  }

  const pruneExpiredNotes = (currentTime: number) => {
    if (currentTime > notesExpireAt + 1e-6) {
      selfNotes = 0
      allyNotesEach = 0
    }
  }

  const grantNotes = (selfAmount: number, allyAmount: number, currentTime: number) => {
    pruneExpiredNotes(currentTime)
    selfNotes = Math.min(4, selfNotes + selfAmount)
    if (allies > 1) {
      allyNotesEach = Math.min(4, allyNotesEach + allyAmount)
    }
    notesExpireAt = currentTime + NOTES_DURATION_SEC
  }

  // Deterministic event loop (cap at 2000 steps to handle 30s-60s high-AS fights without truncation)
  for (let step = 0; step < 2000; step++) {
    // 0a) Process any Baleful Blaze 0.5s periodic ticks due before or at actorFreeAt
    if (
      bfNextTickAt <= actorFreeAt + 1e-6 &&
      bfNextTickAt <= ltNextTickAt + 1e-6 &&
      bfNextTickAt <= nextDiademAt + 1e-6 &&
      bfNextTickAt <= safeDuration + 1e-6
    ) {
      fireBlackfireTick(bfNextTickAt)
      bfNextTickAt =
        bfNextTickAt + BURN_TICK_INTERVAL <= bfLastTickAt + 1e-6
          ? bfNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
      continue
    }

    // 0b) Process any Liandry's Torment 0.5s periodic ticks due before or at actorFreeAt
    if (
      ltNextTickAt <= actorFreeAt + 1e-6 &&
      ltNextTickAt <= dftNextTickAt + 1e-6 &&
      ltNextTickAt <= nextDiademAt + 1e-6 &&
      ltNextTickAt <= safeDuration + 1e-6
    ) {
      fireLiandryTick(ltNextTickAt)
      ltNextTickAt =
        ltNextTickAt + BURN_TICK_INTERVAL <= ltLastTickAt + 1e-6
          ? ltNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
      continue
    }

    // 0c) Process any Deathfire Touch 0.5s periodic ticks due before or at actorFreeAt
    if (
      dftNextTickAt <= actorFreeAt + 1e-6 &&
      dftNextTickAt <= nextDiademAt + 1e-6 &&
      dftNextTickAt <= safeDuration + 1e-6
    ) {
      fireDftTick(dftNextTickAt)
      dftNextTickAt =
        dftNextTickAt + BURN_TICK_INTERVAL <= dftLastTickAt + 1e-6
          ? dftNextTickAt + BURN_TICK_INTERVAL
          : Number.POSITIVE_INFINITY
      continue
    }

    // 1) Process any Diadem of Songs 1.0s ticks due up to actorFreeAt
    if (nextDiademAt <= actorFreeAt && nextDiademAt <= safeDuration + 1e-6) {
      const consonanceHeal = maxMana * 0.008 * healMult * moonstoneHeliaMult
      const heliaDrain = dischargeHelia()
      totalTeamHeal += consonanceHeal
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

    now = actorFreeAt
    if (now > safeDuration + 1e-6) {
      break
    }

    // 2) Decide next action available at `now`:
    // Priority:
    // - If AA is ready and Seraphine holds active Notes, fire the empowered AA immediately
    //   so Notes are consumed on-hit instead of overcapping on subsequent spell casts (and
    //   the next spell cancels the AA backswing right after windup).
    // - Otherwise: R opener -> preferred Echo spell at 2 stacks -> Q / E / W -> normal AA.
    pruneExpiredNotes(now)
    let chosen: SeraphineCycleActionType | null = null
    if (aaReadyAt <= now + 1e-6 && (selfNotes > 0 || allyNotesEach > 0)) {
      chosen = 'AA'
    } else if (rReadyAt <= now + 1e-6) {
      chosen = 'R'
    } else if (echoStacks === 2) {
      if (preferredEchoSpell === 'W' && wReadyAt <= now + 1e-6) {
        chosen = 'W'
      } else if (preferredEchoSpell === 'E' && eReadyAt <= now + 1e-6) {
        chosen = 'E'
      } else if (preferredEchoSpell === 'Q' && qReadyAt <= now + 1e-6) {
        chosen = 'Q'
      } else if (eReadyAt <= now + 1e-6) {
        chosen = 'E'
      } else if (qReadyAt <= now + 1e-6) {
        chosen = 'Q'
      } else if (wReadyAt <= now + 1e-6) {
        chosen = 'W'
      }
    } else {
      // Cast E before Q so Q benefits from target's lower HP (missing-HP execute up to +75%)
      if (eReadyAt <= now + 1e-6) {
        chosen = 'E'
      } else if (qReadyAt <= now + 1e-6) {
        chosen = 'Q'
      } else if (wReadyAt <= now + 1e-6) {
        chosen = 'W'
      }
    }

    if (!chosen && aaReadyAt <= now + 1e-6) {
      chosen = 'AA'
    }

    // If nothing is ready at `now`, advance time to the earliest upcoming event
    if (!chosen) {
      const nextTime = Math.min(
        qReadyAt,
        wReadyAt,
        eReadyAt,
        rReadyAt,
        aaReadyAt,
        nextDiademAt,
        bfNextTickAt,
        ltNextTickAt,
        dftNextTickAt,
      )
      if (nextTime > safeDuration + 1e-6) {
        break
      }
      actorFreeAt = nextTime
      continue
    }

    // 3) Execute chosen action
    if (chosen === 'R') {
      markCombat(now)
      if (input.items.imperialMandate) {
        mandateVulnerableUntil = Math.max(mandateVulnerableUntil, now + 4.0)
      }
      const pre =
        ((R_BASE[ranks.r - 1] ?? 150) + R_AP_RATIO * totalAp) *
        getCombatAmp(now) *
        runeBonuses.ultDamageAmpMult
      const post = pre * magicMult
      const overcap = addHeliaCharges(pre)
      totalPreMitDamage += pre
      totalPostMitDamage += post
      recordFirstStrike(now, post)
      targetMissingPct = Math.min(0.95, targetMissingPct + post / targetMaxHp)
      applySpellBurns(now)
      primeLichBane(now)
      tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)
      // Official Wiki: R cast grants +1 Note to Seraphine (Harmony) and max 4 Notes to allied champions hit
      grantNotes(1, 4, now)
      counts.r += 1
      rReadyAt = 999
      actorFreeAt = now + R_CAST_TIME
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
      continue
    }

    if (chosen === 'Q') {
      markCombat(now)
      const isEcho = echoStacks === 2
      const qBase = (Q_BASE[ranks.q - 1] ?? 60) + Q_AP_RATIO * totalAp
      const pre1 = qBase * computeQExecuteMult(targetMissingPct) * getCombatAmp(now)
      const post1 = pre1 * magicMult
      let pre = pre1
      let post = post1
      targetMissingPct = Math.min(0.95, targetMissingPct + post1 / targetMaxHp)
      applySpellBurns(now)
      primeLichBane(now)
      tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)

      if (isEcho) {
        const echoHitTime = now + SPELL_CAST_TIME + ECHO_DELAY_SEC
        const pre2 = qBase * computeQExecuteMult(targetMissingPct) * getCombatAmp(echoHitTime)
        const post2 = pre2 * magicMult
        pre += pre2
        post += post2
        targetMissingPct = Math.min(0.95, targetMissingPct + post2 / targetMaxHp)
        applySpellBurns(echoHitTime)
        tryTriggerAeryDamage(echoHitTime, AERY_RETURN_SPELL_SEC)
        echoStacks = 0
        counts.echoes += 1
        counts.q += 2
        grantNotes(2, 2, now)
      } else {
        echoStacks += 1
        counts.q += 1
        grantNotes(1, 1, now)
      }

      const overcap = addHeliaCharges(pre)
      totalPreMitDamage += pre
      totalPostMitDamage += post
      recordFirstStrike(now, post)
      qReadyAt = now + qCd
      actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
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
      continue
    }

    if (chosen === 'E') {
      markCombat(now)
      if (input.items.imperialMandate) {
        mandateVulnerableUntil = Math.max(mandateVulnerableUntil, now + 4.0)
      }
      const isEcho = echoStacks === 2
      const eSingle = ((E_BASE[ranks.e - 1] ?? 70) + E_AP_RATIO * totalAp) * getCombatAmp(now)
      const pre = isEcho ? eSingle * 2 : eSingle
      const post = pre * magicMult
      const overcap = addHeliaCharges(pre)

      if (isEcho) {
        echoStacks = 0
        counts.echoes += 1
        counts.e += 2
        grantNotes(2, 2, now)
      } else {
        echoStacks += 1
        counts.e += 1
        grantNotes(1, 1, now)
      }

      totalPreMitDamage += pre
      totalPostMitDamage += post
      recordFirstStrike(now, post)
      targetMissingPct = Math.min(0.95, targetMissingPct + post / targetMaxHp)
      applySpellBurns(now)
      primeLichBane(now)
      tryTriggerAeryDamage(now, AERY_RETURN_SPELL_SEC)
      if (isEcho) {
        applySpellBurns(now + SPELL_CAST_TIME + ECHO_DELAY_SEC)
        tryTriggerAeryDamage(now + SPELL_CAST_TIME + ECHO_DELAY_SEC, AERY_RETURN_SPELL_SEC)
      }
      eReadyAt = now + eCd
      actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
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
      continue
    }

    if (chosen === 'W') {
      const isEcho = echoStacks === 2
      const wSingleShield =
        ((W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp) * hspMult
      // Official Wiki: W shield stacks up to 2x on Echo WW
      const shieldPerAlly = isEcho ? wSingleShield * 2 : wSingleShield
      const teamShield =
        shieldPerAlly * allies +
        wSingleShield * moonstoneShieldBounce +
        nonAeryRuneShieldPerW * hspMult * (1 + moonstoneShieldBounce)
      tryTriggerAeryShield(now)

      const triggersHeal = isEcho || input.alreadyShielded
      const wHealPct = W_MISSING_HP_HEAL_PCT[ranks.w - 1] ?? 0.08
      const healPerAlly = triggersHeal ? avgAllyMissingHp * wHealPct * healMult : 0
      const wTeamHeal =
        healPerAlly * allies +
        healPerAlly * moonstoneHealBounce +
        runeBonuses.runeHealPerW * healMult * (1 + moonstoneHealBounce)

      const heliaHeal = dischargeHelia()

      if (isEcho) {
        echoStacks = 0
        counts.echoes += 1
        counts.w += 2
        grantNotes(2, 2, now)
      } else {
        echoStacks += 1
        counts.w += 1
        grantNotes(1, 1, now)
      }

      totalTeamShield += teamShield
      totalTeamHeal += wTeamHeal
      primeLichBane(now)
      wReadyAt = now + wCd
      actorFreeAt = now + (isEcho ? ECHO_TOTAL_CAST_TIME : SPELL_CAST_TIME)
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
      continue
    }

    // Auto-Attack (respecting official AS & 18.7% uncancellable windup when Notes are active)
    markCombat(now)
    pruneExpiredNotes(now)
    const curAmp = getCombatAmp(now)
    const ampScale = curAmp / dmgAmp
    const totalNotes = selfNotes + allyNotesEach * Math.max(0, allies - 1)
    const effectiveNotesMult = selfNotes + allyNotesEach * Math.max(0, allies - 1) * 0.25
    const notesPre = singleNotePreMit * effectiveNotesMult * ampScale
    const aaPre = SERA_BASE_AD * curAmp
    const lichTriggered = input.items.lichBane && lichPrimed
    const lichPre = lichTriggered ? (SERA_BASE_AD * 0.75 + totalAp * 0.45) * curAmp : 0
    if (lichTriggered) {
      lichPrimed = false
      lichReadyAt = now + 1.5
    }
    const onHitPre = onHitMagicDmg * curAmp + lichPre
    const pre = aaPre + notesPre + onHitPre
    const post = aaPre * physMult + (notesPre + onHitPre) * getMagicMult(targetMissingPct)
    const overcap = addHeliaCharges(pre)

    totalPreMitDamage += pre
    totalPostMitDamage += post
    recordFirstStrike(now, post)
    tryTriggerAeryDamage(now, AERY_RETURN_AA_SEC)
    targetMissingPct = Math.min(0.95, targetMissingPct + post / targetMaxHp)
    counts.aa += 1
    counts.notesFired += totalNotes
    selfNotes = 0
    allyNotesEach = 0

    // Optimal animation-cancel: actor is free right after windupSec to cast spells during backswing,
    // while the next AA waits for full aaInterval.
    aaReadyAt = now + aaInterval
    actorFreeAt = now + windupSec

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

  // Flush any remaining Baleful Blaze & Liandry's Torment 0.5s periodic ticks up to safeDuration
  while (bfNextTickAt <= safeDuration + 1e-6) {
    fireBlackfireTick(bfNextTickAt)
    bfNextTickAt =
      bfNextTickAt + BURN_TICK_INTERVAL <= bfLastTickAt + 1e-6
        ? bfNextTickAt + BURN_TICK_INTERVAL
        : Number.POSITIVE_INFINITY
  }
  while (ltNextTickAt <= safeDuration + 1e-6) {
    fireLiandryTick(ltNextTickAt)
    ltNextTickAt =
      ltNextTickAt + BURN_TICK_INTERVAL <= ltLastTickAt + 1e-6
        ? ltNextTickAt + BURN_TICK_INTERVAL
        : Number.POSITIVE_INFINITY
  }
  while (dftNextTickAt <= safeDuration + 1e-6) {
    fireDftTick(dftNextTickAt)
    dftNextTickAt =
      dftNextTickAt + BURN_TICK_INTERVAL <= dftLastTickAt + 1e-6
        ? dftNextTickAt + BURN_TICK_INTERVAL
        : Number.POSITIVE_INFINITY
  }

  if (bfTicks > 0) {
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey: 'blackfire',
      isEcho: false,
      label: `Baleful Blaze (${bfTicks} ticks)`,
      preMitDamage: round2(bfTotalPre),
      postMitDamage: round2(bfTotalPost),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  if (ltTicks > 0) {
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey: 'liandry',
      isEcho: false,
      label: `Liandry's Torment (${ltTicks} ticks)`,
      preMitDamage: round2(ltTotalPre),
      postMitDamage: round2(ltTotalPost),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  // Emit dedicated badges for each remaining passive item DoT/proc & sustained rune DPS
  const pushProcBadge = (
    procKey: SeraphineProcBadgeKey,
    label: string,
    pre: number,
    post: number,
  ) => {
    if (post <= 0) {
      return
    }
    totalPreMitDamage += pre
    totalPostMitDamage += post
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey,
      isEcho: false,
      label,
      preMitDamage: round2(pre),
      postMitDamage: round2(post),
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
    pushProcBadge('ludens', `Luden's Echo (${ludenProcs}×)`, pre, pre * magicMult)
  }
  if (input.items.malignance && counts.r > 0) {
    const pre = (180 + 0.15 * totalAp) * dmgAmp
    pushProcBadge('malignance', 'Malignance Hatefog', pre, pre * magicMult)
  }
  if (input.items.zazzaksRealmspike && hasDamagingSpell) {
    const zazzakProcs = Math.max(1, Math.floor(safeDuration / 10) + 1)
    const pre = (10 + 0.2 * totalAp + targetMaxHp * 0.03) * zazzakProcs * dmgAmp
    pushProcBadge('zazzak', `Zaz'Zak's Void (${zazzakProcs}×)`, pre, pre * magicMult)
  }
  if (input.items.bloodsong && !input.items.lichBane && counts.aa > 0) {
    // Official Patch 16.23.1: Bloodsong Spellblade deals 150% Base AD PHYSICAL on-hit damage (~3.5s weaving cadence)
    const spellbladeProcs = Math.min(counts.aa, Math.max(1, Math.floor(safeDuration / 3.5) + 1))
    const pre = SERA_BASE_AD * 1.5 * spellbladeProcs * dmgAmp
    pushProcBadge('bloodsong', `Bloodsong (${spellbladeProcs}×)`, pre, pre * physMult)
  }
  if (aeryDmgProcs > 0) {
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey: 'aery',
      isEcho: false,
      label: `Aery Damage (${aeryDmgProcs}×)`,
      preMitDamage: round2(aeryTotalPre),
      postMitDamage: round2(aeryTotalPost),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  if (aeryShieldProcs > 0) {
    events.push({
      timeSec: round2(safeDuration),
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
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey: 'comet',
      isEcho: false,
      label: `Arcane Comet (${cometProcs}×)`,
      preMitDamage: round2(cometTotalPre),
      postMitDamage: round2(cometTotalPost),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

  if (dftTicks > 0) {
    events.push({
      timeSec: round2(safeDuration),
      action: 'PROC',
      procKey: 'dft',
      isEcho: false,
      label:
        dftRampedTicks > 0
          ? `Deathfire Touch (${dftTicks}t · ${dftRampedTicks}⚡)`
          : `Deathfire Touch (${dftTicks} ticks)`,
      preMitDamage: round2(dftTotalPre),
      postMitDamage: round2(dftTotalPost),
      teamShield: 0,
      teamHeal: 0,
      notesConsumed: 0,
      heliaHeal: 0,
      heliaOvercap: 0,
    })
  }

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
    const seraMaxHp = 570 + 95 * (level - 1) * (0.7025 + 0.0175 * (level - 1)) + stats.bonusHp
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
