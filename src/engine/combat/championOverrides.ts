import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import {
  applyDamageToTarget,
  getAatroxWorldEnderAdMultiplier,
  getIncomingHealMultiplier,
  setAatroxWorldEnderBuff,
  setGarenWState,
} from './damagePipeline'
import { getLiveStats, getOpposingAliveTargets } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

type LiveStats = ReturnType<typeof getLiveStats>

const AATROX_R_AD_PCT = [0.2, 0.325, 0.45] as const
const AATROX_R_HEAL_AMP_PCT = [0.25, 0.35, 0.45] as const
const DARIUS_E_ARMOR_PEN_PCT = [0.2, 0.25, 0.3, 0.35, 0.4] as const
const RIVEN_E_BASE_SHIELD = [70, 95, 120, 145, 170] as const
const GAREN_W_BASE_SHIELD = [65, 85, 105, 125, 145] as const
const MALPHITE_W_ARMOR_PCT = [0.1, 0.15, 0.2, 0.25, 0.3] as const
const MALPHITE_W_BASE_DMG = [30, 40, 50, 60, 70] as const
const THRESH_W_BASE_SHIELD = [52, 72, 92, 112, 132] as const
const THRESH_E_PASSIVE_AD_RATIO = [0.9, 1.2, 1.5, 1.8, 2.1] as const
const CASSIOPEIA_E_HEAL_AP_RATIO = [0.1, 0.115, 0.13, 0.145, 0.16] as const
const TWITCH_E_STACK_PHYS = [15, 20, 25, 30, 35] as const
const TWITCH_R_BONUS_AD = [30, 45, 60] as const
const ZED_R_STORE_PCT = [0.25, 0.4, 0.55] as const
const VAYNE_Q_AD_RATIO = [0.75, 0.85, 0.95, 1.05, 1.15] as const
const VAYNE_W_MAX_HP_PCT = [0.04, 0.055, 0.07, 0.085, 0.1] as const
const VAYNE_R_BONUS_AD = [35, 50, 65] as const
const VAYNE_R_DURATION = [8, 10, 12] as const
const KOGMAW_Q_SHRED_PCT = [0.16, 0.2, 0.24, 0.28, 0.32] as const
const KOGMAW_W_MAX_HP_PCT = [0.03, 0.0375, 0.045, 0.0525, 0.06] as const
const KAISA_R_BASE_SHIELD = [100, 150, 200] as const
const KAISA_R_AD_RATIO = [0.9, 1.35, 1.8] as const
const FIORA_VITAL_BASE_PCT = 0.03
const FIORA_VITAL_BONUS_AD_RATIO = 0.0004
const FIORA_VITAL_HEAL_BASE = [
  35, 38.823529, 42.647059, 46.470588, 50.294118, 54.117647, 57.941176, 61.764706, 65.588235,
  69.411765, 73.235294, 77.058824, 80.882353, 84.705882, 88.529412, 92.352941, 96.176471, 100,
] as const
const KHAZIX_PASSIVE_BASE = [
  15, 22, 29, 36, 43, 50, 57, 64, 71, 78, 85, 92, 99, 106, 113, 120, 127, 134,
] as const
const BRAND_E_BASE_DMG = [55, 80, 105, 130, 155] as const
const BRAND_R_BASE_DMG = [100, 175, 250] as const
const MALZAHAR_W_LEVEL_BASE = [
  17, 22.5, 28, 33.5, 39, 42.5, 46, 49.5, 53, 56.5, 60, 63.5, 67, 70.5, 74, 77.5, 81, 84.5,
] as const
const MALZAHAR_R_ZONE_BASE_PCT = [0.1, 0.15, 0.2] as const
const TEEMO_R_BASE_DMG = [200, 325, 450] as const

const fioraPassiveUsedTargets = new WeakMap<InternalParticipantState, Set<number>>()
const khazixUnseenThreatReady = new WeakMap<InternalParticipantState, boolean>()

export { getAatroxWorldEnderAdMultiplier, getIncomingHealMultiplier }

export function getTwitchUltBonusAd(actor: InternalParticipantState, currentTime: number): number {
  if (actor.slot.champion?.id !== 'Twitch') {
    return 0
  }
  if (actor.twitchUltEndTime !== undefined && currentTime <= actor.twitchUltEndTime) {
    return actor.twitchUltBonusAd ?? 0
  }
  return 0
}

export function handleTwitchPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Twitch' || action !== 'R') {
    return { handled: false }
  }
  const rRank = actor.slot.spellRanks?.r || (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const bonusAd = TWITCH_R_BONUS_AD[clampedRank - 1] ?? 30
  actor.twitchUltEndTime = currentTime + 6.0
  actor.twitchUltBonusAd = bonusAd
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'R',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'heal',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: [`🐀 Spray and Pray (+${bonusAd} AD, 6s)`],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function computeTwitchContaminateBonus(
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  physMult: number,
  magicMult: number,
): { stacks: number; bonusPhysDmg: number; bonusMagicDmg: number } {
  if (actor.slot.champion?.id !== 'Twitch') {
    return { stacks: 0, bonusPhysDmg: 0, bonusMagicDmg: 0 }
  }
  const venom = target.activeDoTs.find(
    (d) =>
      d.type === 'twitch_venom' &&
      d.sourceSlotId === actor.slotId &&
      d.remainingDuration > 0 &&
      d.stacks > 0,
  )
  if (!venom) {
    return { stacks: 0, bonusPhysDmg: 0, bonusMagicDmg: 0 }
  }
  const eRank =
    actor.slot.spellRanks?.e ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, eRank))
  const perStackBasePhys = TWITCH_E_STACK_PHYS[clampedRank - 1] ?? 15
  const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
  const rawPhys = venom.stacks * (perStackBasePhys + bonusAd * 0.35)
  const rawMagic = venom.stacks * (actorStats.ap * 0.3)
  return {
    stacks: venom.stacks,
    bonusPhysDmg: Math.round(rawPhys * physMult),
    bonusMagicDmg: Math.round(rawMagic * magicMult),
  }
}

export function applyZedDeathMark(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  currentTime: number,
): void {
  const rRank = actor.slot.spellRanks?.r || (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const storePct = ZED_R_STORE_PCT[clampedRank - 1] ?? 0.25
  target.zedDeathMark = {
    sourceSlotId: actor.slotId,
    expiresAt: currentTime + 3.0,
    storedDamage: 0,
    storePct,
  }
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'R',
    targetSlotId: target.slotId,
    targetName: target.championName,
    targetSide: target.side,
    amount: 0,
    dmgType: 'physical',
    isDot: false,
    remainingHp: target.currentHp,
    remainingShield: target.currentShield,
    isKo: false,
    badges: [`☠️ Death Mark (${Math.round(storePct * 100)}% stored, 3s)`],
  })
}

export function processZedDeathMarks(ctx: SimulationContext, currentTime: number): void {
  for (const target of ctx.participantList) {
    if (target.isKo || !target.zedDeathMark) {
      continue
    }
    if (currentTime >= target.zedDeathMark.expiresAt - 0.01) {
      const mark = target.zedDeathMark
      target.zedDeathMark = undefined
      const zed = ctx.participants[mark.sourceSlotId]
      if (!zed) {
        continue
      }
      const zedStats = getLiveStats(ctx, zed)
      const extraShred = getTargetExtraArmorShredPct(target, currentTime)
      const combinedShred = 1 - (1 - target.blackCleaverStacks * 0.05) * (1 - extraShred)
      const physMult = computeMitigationMultiplier(
        target.baseArmor,
        0,
        combinedShred,
        zedStats.armorPen / 100,
        zedStats.lethality,
      )
      // storedDamage is already post-mitigation (accumulated from dealtDmg in damagePipeline.ts),
      // so apply physMult only to the base AD component to avoid double Armor mitigation.
      const popDmg = Math.max(
        1,
        Math.round(zedStats.ad * physMult + mark.storedDamage * mark.storePct),
      )
      applyDamageToTarget(
        ctx,
        zed,
        target,
        popDmg,
        'physical',
        '☠️ Death Mark (Pop)',
        currentTime,
        false,
        [`☠️ Death Mark Pop (${Math.round(mark.storedDamage)} stored)`],
      )
    }
  }
}

export function getDariusPassiveArmorPenPct(actor: InternalParticipantState): number {
  if (actor.slot.champion?.id !== 'Darius') {
    return 0
  }
  const eRank =
    actor.slot.spellRanks?.e ??
    (actor.level >= 18 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  if (eRank <= 0) {
    return 0
  }
  return DARIUS_E_ARMOR_PEN_PCT[Math.min(5, eRank) - 1] ?? 0.2
}

export function getMalphiteBonusArmorMultiplier(part: InternalParticipantState): number {
  if (part.slot.champion?.id !== 'Malphite') {
    return 1.0
  }
  const wRank =
    part.slot.spellRanks?.w ??
    (part.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(part.level / 3))))
  if (wRank <= 0) {
    return 1.0
  }
  const clampedRank = Math.max(1, Math.min(5, wRank))
  const basePct = MALPHITE_W_ARMOR_PCT[clampedRank - 1] ?? 0.1
  const shieldActive = part.malphiteGraniteShieldActive === true && part.currentShield > 0
  return 1 + basePct * (shieldActive ? 3 : 1)
}

export function handleMalphitePreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Malphite' || action !== 'W') {
    return { handled: false }
  }
  actor.malphiteWEndTime = currentTime + 6.0
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'W',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'heal',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: ['🪨 Thunderclap'],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleThreshPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Thresh' || action !== 'W') {
    return { handled: false }
  }
  const wRank =
    actor.slot.spellRanks?.w ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, wRank))
  const baseShield = THRESH_W_BASE_SHIELD[clampedRank - 1] ?? 52
  const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
  const shieldAmt = Math.round(baseShield * healShieldMult)

  const shieldTargets: InternalParticipantState[] = [actor]
  for (const ally of ctx.participantList) {
    if (ally.side === actor.side && ally.slotId !== actor.slotId && !ally.isKo) {
      shieldTargets.push(ally)
      break
    }
  }

  for (const target of shieldTargets) {
    if (target.threshShieldAmount && target.threshShieldAmount > 0) {
      target.currentShield = Math.max(0, target.currentShield - target.threshShieldAmount)
    }
    target.currentShield += shieldAmt
    target.threshShieldAmount = shieldAmt
    target.threshShieldEndTime = currentTime + 4.0
    target.shieldBashReady = true

    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: actor.slotId,
      actorName: actor.championName,
      actorSide: actor.side,
      action: 'W',
      targetSlotId: target.slotId,
      targetName: target.championName,
      targetSide: target.side,
      amount: shieldAmt,
      dmgType: 'shield',
      shieldAmount: shieldAmt,
      isDot: false,
      remainingHp: target.currentHp,
      remainingShield: target.currentShield,
      isKo: false,
      badges: ['🏮 Dark Passage'],
    })
  }
  return { handled: true }
}

export function applyGarenArmorShred(target: InternalParticipantState, currentTime: number): void {
  target.garenArmorShredEndTime = currentTime + 6.0
  target.garenArmorShredPct = 0.25
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleGarenPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Garen' || action !== 'W') {
    return { handled: false }
  }

  const wRank =
    actor.slot.spellRanks?.w ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, wRank))
  const baseShield = GAREN_W_BASE_SHIELD[clampedRank - 1] ?? 65
  const bonusHp = Math.max(0, actor.maxHp - actor.baseHp)
  const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
  const shieldAmt = Math.round((baseShield + bonusHp * 0.18) * healShieldMult)

  setGarenWState(actor, currentTime + 4.0, 0.3, shieldAmt, currentTime + 0.75)

  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'W',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: shieldAmt,
    dmgType: 'shield',
    shieldAmount: shieldAmt,
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: [`🛡️ Courage (-30% DMG 4s, +${shieldAmt} Shield 0.75s)`],
  })
  return { handled: true }
}

export function applyCassiopeiaTwinFangHeal(
  actor: InternalParticipantState,
  actorStats: LiveStats,
  currentTime: number,
  badges: string[],
): void {
  const eRank =
    actor.slot.spellRanks?.e ??
    (actor.level >= 18 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, eRank))
  const apRatio = CASSIOPEIA_E_HEAL_AP_RATIO[clampedRank - 1] ?? 0.1
  const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
  const gwMult = actor.grievousWoundsDuration && actor.grievousWoundsDuration > 0 ? 0.6 : 1.0
  const healAmt = Math.round(
    actorStats.ap *
      apRatio *
      healShieldMult *
      gwMult *
      getIncomingHealMultiplier(actor, currentTime),
  )
  if (healAmt > 0) {
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmt)
    badges.push(`💚 Twin Fang Heal (+${healAmt})`)
  }
}

export function getTargetExtraArmorShredPct(
  target: InternalParticipantState,
  currentTime: number,
): number {
  const garenShred =
    target.garenArmorShredEndTime !== undefined && currentTime <= target.garenArmorShredEndTime
      ? (target.garenArmorShredPct ?? 0)
      : 0
  const kogMawShred =
    target.kogMawShredEndTime !== undefined && currentTime <= target.kogMawShredEndTime
      ? (target.kogMawShredPct ?? 0)
      : 0
  if (garenShred === 0) {
    return kogMawShred
  }
  if (kogMawShred === 0) {
    return garenShred
  }
  return 1 - (1 - garenShred) * (1 - kogMawShred)
}

export function getTargetExtraMrShredPct(
  target: InternalParticipantState,
  currentTime: number,
): number {
  if (target.kogMawShredEndTime !== undefined && currentTime <= target.kogMawShredEndTime) {
    return target.kogMawShredPct ?? 0
  }
  return 0
}

export function getVayneUltBonusAd(actor: InternalParticipantState, currentTime: number): number {
  if (actor.slot.champion?.id !== 'Vayne') {
    return 0
  }
  if (actor.vayneUltEndTime !== undefined && currentTime <= actor.vayneUltEndTime) {
    return actor.vayneUltBonusAd ?? 0
  }
  return 0
}

export function expireKaisaShield(part: InternalParticipantState, currentTime: number): void {
  if (
    part.kaisaShieldEndTime !== undefined &&
    part.kaisaShieldAmount &&
    part.kaisaShieldAmount > 0 &&
    currentTime > part.kaisaShieldEndTime
  ) {
    part.currentShield = Math.max(0, part.currentShield - part.kaisaShieldAmount)
    part.kaisaShieldAmount = 0
  }
}

export function handleVaynePreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Vayne') {
    return { handled: false }
  }
  if (action === 'Q') {
    actor.vayneTumbleReady = true
    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: actor.slotId,
      actorName: actor.championName,
      actorSide: actor.side,
      action: 'Q',
      targetSlotId: actor.slotId,
      targetName: actor.championName,
      targetSide: actor.side,
      amount: 0,
      dmgType: 'heal',
      isDot: false,
      remainingHp: actor.currentHp,
      remainingShield: actor.currentShield,
      isKo: false,
      badges: ['🏹 Tumble'],
    })
    return { handled: true }
  }
  if (action === 'R') {
    const rRank = actor.slot.spellRanks?.r || (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
    const clampedRank = Math.max(1, Math.min(3, rRank))
    const bonusAd = VAYNE_R_BONUS_AD[clampedRank - 1] ?? 35
    const duration = VAYNE_R_DURATION[clampedRank - 1] ?? 8
    actor.vayneUltEndTime = currentTime + duration
    actor.vayneUltBonusAd = bonusAd
    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: actor.slotId,
      actorName: actor.championName,
      actorSide: actor.side,
      action: 'R',
      targetSlotId: actor.slotId,
      targetName: actor.championName,
      targetSide: actor.side,
      amount: 0,
      dmgType: 'heal',
      isDot: false,
      remainingHp: actor.currentHp,
      remainingShield: actor.currentShield,
      isKo: false,
      badges: [`🌙 Final Hour (+${bonusAd} AD, ${duration}s)`],
    })
    return { handled: true }
  }
  return { handled: false }
}

export function applyVayneSilverBoltsHit(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  currentTime: number,
): void {
  if (actor.slot.champion?.id !== 'Vayne' || target.isKo) {
    return
  }
  if (actor.vayneSilverBoltsTargetId !== target.slotId) {
    actor.vayneSilverBoltsTargetId = target.slotId
    actor.vayneSilverBoltsStacks = 1
    return
  }
  const nextStacks = (actor.vayneSilverBoltsStacks ?? 0) + 1
  if (nextStacks >= 3) {
    actor.vayneSilverBoltsStacks = 0
    const wRank =
      actor.slot.spellRanks?.w ??
      (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    const clampedRank = Math.max(1, Math.min(5, wRank))
    const hpPct = VAYNE_W_MAX_HP_PCT[clampedRank - 1] ?? 0.04
    const trueDmg = Math.max(1, Math.round(target.maxHp * hpPct))
    applyDamageToTarget(
      ctx,
      actor,
      target,
      trueDmg,
      'true',
      '⚡ Silver Bolts',
      currentTime,
      false,
      ['⚡ Silver Bolts'],
    )
  } else {
    actor.vayneSilverBoltsStacks = nextStacks
  }
}

export function applyKogMawShred(
  actor: InternalParticipantState,
  target: InternalParticipantState,
  currentTime: number,
): number {
  const qRank =
    actor.slot.spellRanks?.q ??
    (actor.level >= 9 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 2))))
  const clampedRank = Math.max(1, Math.min(5, qRank))
  const shredPct = KOGMAW_Q_SHRED_PCT[clampedRank - 1] ?? 0.16
  target.kogMawShredEndTime = currentTime + 4.0
  target.kogMawShredPct = shredPct
  return shredPct
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleKogMawPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'KogMaw' || action !== 'W') {
    return { handled: false }
  }
  const wRank =
    actor.slot.spellRanks?.w ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, wRank))
  const basePct = KOGMAW_W_MAX_HP_PCT[clampedRank - 1] ?? 0.03
  const maxHpPct = basePct + actorStats.ap * 0.00015
  actor.kogMawWEndTime = currentTime + 8.0
  actor.kogMawWMaxHpPct = maxHpPct
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'W',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'heal',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: [`☣️ Bio-Arcane (${Math.round(maxHpPct * 1000) / 10}% Max HP, 8s)`],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleKaisaPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Kaisa' || action !== 'R') {
    return { handled: false }
  }
  const rRank = actor.slot.spellRanks?.r || (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const baseShield = KAISA_R_BASE_SHIELD[clampedRank - 1] ?? 100
  const adRatio = KAISA_R_AD_RATIO[clampedRank - 1] ?? 0.9
  const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
  const shieldAmt = Math.round(
    (baseShield + actorStats.ad * adRatio + actorStats.ap * 1.2) * healShieldMult,
  )
  if (actor.kaisaShieldAmount && actor.kaisaShieldAmount > 0) {
    actor.currentShield = Math.max(0, actor.currentShield - actor.kaisaShieldAmount)
  }
  actor.currentShield += shieldAmt
  actor.kaisaShieldAmount = shieldAmt
  actor.kaisaShieldEndTime = currentTime + 2.0
  actor.shieldBashReady = true

  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'R',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: shieldAmt,
    dmgType: 'shield',
    shieldAmount: shieldAmt,
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: [`🛡️ Killer Instinct (+${shieldAmt} Shield, 2s)`],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyKaisaPlasmaStacks(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  currentTime: number,
  stacksToAdd: number,
  dealOnHitBonus: boolean,
): void {
  if (actor.slot.champion?.id !== 'Kaisa' || target.isKo) {
    return
  }
  actor.kaisaPlasmaStacks = actor.kaisaPlasmaStacks || {}
  const prevStacks = actor.kaisaPlasmaStacks[target.slotId] ?? 0
  const extraMrShred = getTargetExtraMrShredPct(target, currentTime)
  const combinedMrShred = 1 - (1 - target.vileDecayStacks * 0.075) * (1 - extraMrShred)
  const magicMult = computeMitigationMultiplier(
    target.baseMr,
    target.malignanceShredDuration > 0 ? 10 : 0,
    combinedMrShred,
    actorStats.magicPenPercent / 100,
    actorStats.magicPenFlat,
  )

  if (dealOnHitBonus) {
    const pBase = 4 + (actor.level - 1) * (26 / 17) + actorStats.ap * 0.12
    const pPerStack = 1 + (actor.level - 1) * (7 / 17) + actorStats.ap * 0.03
    const onHitDmg = Math.max(1, Math.round((pBase + prevStacks * pPerStack) * magicMult))
    applyDamageToTarget(
      ctx,
      actor,
      target,
      onHitDmg,
      'magic',
      '🟣 Second Skin',
      currentTime,
      false,
      [`🟣 Plasma (${prevStacks + stacksToAdd})`],
    )
  }

  const nextStacks = prevStacks + stacksToAdd
  if (nextStacks >= 5 && !target.isKo) {
    actor.kaisaPlasmaStacks[target.slotId] = 0
    const missingHp = Math.max(0, target.maxHp - target.currentHp)
    const executePct = 0.15 + actorStats.ap * 0.0006
    const ruptureDmg = Math.max(1, Math.round(missingHp * executePct * magicMult))
    applyDamageToTarget(
      ctx,
      actor,
      target,
      ruptureDmg,
      'magic',
      '🟣 Plasma Rupture',
      currentTime,
      false,
      ['🟣 Plasma Rupture'],
    )
  } else {
    actor.kaisaPlasmaStacks[target.slotId] = nextStacks
  }
}

export function handleAatroxPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { aatroxQSeq: number; handled: boolean } {
  let aatroxQSeq = 1
  if (actor.slot.champion?.id === 'Aatrox') {
    if (action === 'Q') {
      aatroxQSeq = actor.aatroxQSeq || 1
      actor.aatroxQSeq = (aatroxQSeq % 3) + 1
    }
    if (action === 'Q' || action === 'W' || action === 'E' || action === 'R') {
      actor.aatroxPassiveCooldown = Math.max(0, (actor.aatroxPassiveCooldown || 0) - 2.0)
    }
    if (action === 'R') {
      const rRank = actor.slot.spellRanks?.r || (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
      const clampedRank = Math.max(1, Math.min(3, rRank))
      const adPct = AATROX_R_AD_PCT[clampedRank - 1] ?? 0.2
      const healAmpPct = AATROX_R_HEAL_AMP_PCT[clampedRank - 1] ?? 0.25
      setAatroxWorldEnderBuff(actor, currentTime + 10.0, adPct, healAmpPct)
      ctx.events.push({
        timestamp: Math.round(currentTime * 10) / 10,
        actorSlotId: actor.slotId,
        actorName: actor.championName,
        actorSide: actor.side,
        action: 'R',
        targetSlotId: actor.slotId,
        targetName: actor.championName,
        targetSide: actor.side,
        amount: 0,
        dmgType: 'heal',
        isDot: false,
        remainingHp: actor.currentHp,
        remainingShield: actor.currentShield,
        isKo: false,
        badges: [
          `🩸 World Ender (+${Math.round(adPct * 1000) / 10}% AD, +${Math.round(healAmpPct * 100)}% Heal)`,
        ],
      })
      return { aatroxQSeq, handled: true }
    }
  }
  return { aatroxQSeq, handled: false }
}

export function getRivenUltAdMultiplier(
  actor: InternalParticipantState,
  currentTime: number,
): number {
  if (actor.slot.champion?.id !== 'Riven') {
    return 1.0
  }
  if (actor.rivenUltEndTime !== undefined && currentTime <= actor.rivenUltEndTime) {
    return 1.2
  }
  return 1.0
}

export function handleZedPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Zed' || action !== 'W') {
    return { handled: false }
  }
  actor.zedShadowEndTime = currentTime + 5.0
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'W',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'physical',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: ['👤 Living Shadow'],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleRivenPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean; rivenQSeq: number } {
  if (actor.slot.champion?.id !== 'Riven') {
    return { handled: false, rivenQSeq: 0 }
  }

  if (action === 'Q' || action === 'W' || action === 'E' || action === 'R') {
    actor.rivenPassiveStacks = Math.min(3, (actor.rivenPassiveStacks || 0) + 1)
  }

  if (action === 'Q') {
    const nextSeq = actor.rivenQSeq === 1 ? 2 : actor.rivenQSeq === 2 ? 3 : 1
    actor.rivenQSeq = nextSeq
    return { handled: false, rivenQSeq: nextSeq }
  }

  if (action === 'R') {
    const isUltActive = actor.rivenUltEndTime !== undefined && currentTime <= actor.rivenUltEndTime
    if (!isUltActive) {
      actor.rivenUltEndTime = currentTime + 15.0
      ctx.events.push({
        timestamp: Math.round(currentTime * 10) / 10,
        actorSlotId: actor.slotId,
        actorName: actor.championName,
        actorSide: actor.side,
        action: 'R',
        targetSlotId: actor.slotId,
        targetName: actor.championName,
        targetSide: actor.side,
        amount: 0,
        dmgType: 'physical',
        isDot: false,
        remainingHp: actor.currentHp,
        remainingShield: actor.currentShield,
        isKo: false,
        badges: ['🗡️ Blade of the Exile'],
      })
      return { handled: true, rivenQSeq: 0 }
    }
    // Recast R2 (Wind Slash): consume ult buff window and proceed to spell damage
    delete actor.rivenUltEndTime
    return { handled: false, rivenQSeq: 0 }
  }

  if (action === 'E') {
    const eRank =
      actor.slot.spellRanks?.e ??
      (actor.level >= 18 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    const clampedRank = Math.max(1, Math.min(5, eRank))
    const baseShield = RIVEN_E_BASE_SHIELD[clampedRank - 1] ?? 70
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
    const shieldAmt = Math.round((baseShield + bonusAd * 1.1) * healShieldMult)

    if (actor.rivenShieldAmount && actor.rivenShieldAmount > 0) {
      actor.currentShield = Math.max(0, actor.currentShield - actor.rivenShieldAmount)
    }
    actor.currentShield += shieldAmt
    actor.rivenShieldAmount = shieldAmt
    actor.rivenShieldEndTime = currentTime + 1.5
    actor.shieldBashReady = true

    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: actor.slotId,
      actorName: actor.championName,
      actorSide: actor.side,
      action: 'E',
      targetSlotId: actor.slotId,
      targetName: actor.championName,
      targetSide: actor.side,
      amount: shieldAmt,
      dmgType: 'shield',
      shieldAmount: shieldAmt,
      isDot: false,
      remainingHp: actor.currentHp,
      remainingShield: actor.currentShield,
      isKo: false,
      badges: [`🛡️ Valor (+${shieldAmt} Shield, 1.5s)`],
    })
    return { handled: true, rivenQSeq: 0 }
  }

  return { handled: false, rivenQSeq: 0 }
}

export function handleJinxPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Jinx' || action !== 'Q') {
    return { handled: false }
  }

  actor.jinxFishbonesActive = !actor.jinxFishbonesActive
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'Q',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'heal',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: [actor.jinxFishbonesActive ? '🚀 Fishbones ON (+10% AD)' : '🔫 Pow-Pow (Minigun)'],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleSeraphinePreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { isEchoCast: boolean; handled: boolean } {
  const isSeraphine = actor.slot.champion?.id === 'Seraphine'
  if (!isSeraphine) {
    return { isEchoCast: false, handled: false }
  }

  let isEchoCast = false
  if (action === 'Q' || action === 'W' || action === 'E') {
    actor.seraphineCastCounter = (actor.seraphineCastCounter || 0) + 1
    if (actor.seraphineCastCounter % 3 === 0) {
      isEchoCast = true
    }
  }

  if (action === 'Q' || action === 'W' || action === 'E' || action === 'R') {
    const team = Object.values(ctx.participants).filter((p) => p.side === actor.side)
    const sameSideAlive = team.filter((p) => !p.isKo)
    const alliesCount = Math.max(1, sameSideAlive.length)
    actor.seraphineNotes = Math.min(
      20,
      (actor.seraphineNotes || 0) + alliesCount * (isEchoCast ? 2 : 1),
    )

    if (action === 'W') {
      const wRank =
        actor.slot.spellRanks?.w ||
        (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
      const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
      const echoMult = isEchoCast ? 1.5 : 1.0

      const baseShield = (60 + (wRank - 1) * 20 + 0.2 * actorStats.ap) * healShieldMult
      const finalShield = Math.round(baseShield * echoMult)
      const missingHpRate = 0.08 + (wRank - 1) * 0.02
      const hasPreExistingShield = (actor.currentShield || 0) > 0
      const shouldHeal = isEchoCast || hasPreExistingShield

      for (const ally of sameSideAlive) {
        ally.currentShield += finalShield
        let finalHeal = 0
        if (shouldHeal) {
          const missingHp = Math.max(0, ally.maxHp - ally.currentHp)
          const missingHeal = missingHp * missingHpRate
          finalHeal = Math.round(
            missingHeal * healShieldMult * echoMult * getIncomingHealMultiplier(ally, currentTime),
          )
          const actualHeal = Math.min(ally.maxHp - ally.currentHp, finalHeal)
          ally.currentHp += actualHeal
        }

        ctx.events.push({
          timestamp: Math.round(currentTime * 10) / 10,
          actorSlotId: actor.slotId,
          actorName: actor.championName,
          actorSide: actor.side,
          action: 'W',
          targetSlotId: ally.slotId,
          targetName: ally.championName,
          targetSide: ally.side,
          amount: finalShield + finalHeal,
          dmgType: 'shield',
          shieldAmount: finalShield,
          ...(finalHeal > 0 ? { healAmount: finalHeal } : {}),
          isDot: false,
          remainingHp: ally.currentHp,
          remainingShield: ally.currentShield,
          isKo: false,
          ...(isEchoCast ? { badges: ['🎶 Echo'] } : {}),
        })
      }
      return { isEchoCast, handled: true }
    }
  }

  return { isEchoCast, handled: false }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleChampionAutoAttackOnHit(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  primaryTarget: InternalParticipantState | undefined,
  actorStats: LiveStats,
  currentTime: number,
): void {
  if (!primaryTarget || primaryTarget.isKo) {
    return
  }

  // Seraphine Harmony Notes Discharge on AA
  if (actor.slot.champion?.id === 'Seraphine' && actor.seraphineNotes > 0) {
    const notesToUse = actor.seraphineNotes
    actor.seraphineNotes = 0
    const noteMagicMult = computeMitigationMultiplier(
      primaryTarget.baseMr,
      0,
      primaryTarget.vileDecayStacks * 0.075,
      0,
      actorStats.magicPenFlat,
    )
    const noteBase = 4 + (actor.level - 1) * (21 / 17) + 0.04 * actorStats.ap
    const notesDmg = Math.round(notesToUse * noteBase * noteMagicMult)
    if (notesDmg > 0) {
      applyDamageToTarget(
        ctx,
        actor,
        primaryTarget,
        notesDmg,
        'magic',
        `🎶 Notes Volley (${notesToUse}x)`,
        currentTime,
        false,
        [`🎶 ${notesToUse} Notes`],
      )
    }
  }

  // Jarvan IV Martial Cadence On-Hit on AA (8% current HP physical damage, 6s cooldown per target)
  if (actor.slot.champion?.id === 'JarvanIV') {
    actor.jarvanPassiveCooldowns = actor.jarvanPassiveCooldowns || {}
    const nextReady = actor.jarvanPassiveCooldowns[primaryTarget.slotId] || 0
    if (currentTime >= nextReady) {
      actor.jarvanPassiveCooldowns[primaryTarget.slotId] = currentTime + 6.0
      const extraShred = getTargetExtraArmorShredPct(primaryTarget, currentTime)
      const combinedShred = 1 - (1 - primaryTarget.blackCleaverStacks * 0.05) * (1 - extraShred)
      const physMult = computeMitigationMultiplier(
        primaryTarget.baseArmor,
        0,
        combinedShred,
        actorStats.armorPen / 100,
        actorStats.lethality,
      )
      const bonusRaw = Math.max(20, primaryTarget.currentHp * 0.08)
      const bonusDmg = Math.round(bonusRaw * physMult)
      if (bonusDmg > 0) {
        applyDamageToTarget(
          ctx,
          actor,
          primaryTarget,
          bonusDmg,
          'physical',
          '⚔️ Martial Cadence',
          currentTime,
          false,
          ['⚔️ 8% Current HP'],
        )
      }
    }
  }

  // Aatrox Deathbringer Stance On-Hit on AA (4%-12% max HP physical damage + heal, 15s cooldown)
  if (actor.slot.champion?.id === 'Aatrox') {
    const nextReady = actor.aatroxPassiveCooldown || 0
    if (currentTime >= nextReady) {
      actor.aatroxPassiveCooldown = currentTime + 15.0
      const hpPct = 0.04 + (actor.level - 1) * 0.0047
      const bonusRaw = primaryTarget.maxHp * hpPct
      const extraShred = getTargetExtraArmorShredPct(primaryTarget, currentTime)
      const combinedShred = 1 - (1 - primaryTarget.blackCleaverStacks * 0.05) * (1 - extraShred)
      const physMult = computeMitigationMultiplier(
        primaryTarget.baseArmor,
        0,
        combinedShred,
        actorStats.armorPen / 100,
        actorStats.lethality,
      )
      const bonusDmg = Math.round(bonusRaw * physMult)
      if (bonusDmg > 0) {
        applyDamageToTarget(
          ctx,
          actor,
          primaryTarget,
          bonusDmg,
          'physical',
          '🗡️ Deathbringer Stance',
          currentTime,
          false,
          [`🗡️ ${Math.round(hpPct * 100)}% Max HP`],
        )
        const healAmt = Math.round(bonusDmg * 0.8 * getIncomingHealMultiplier(actor, currentTime))
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmt)
      }
    }
  }

  // Riven Runic Blade On-Hit on AA (consumes 1 stack for 30%-60% Total AD bonus physical damage)
  if (actor.slot.champion?.id === 'Riven' && (actor.rivenPassiveStacks || 0) > 0) {
    actor.rivenPassiveStacks = (actor.rivenPassiveStacks || 0) - 1
    const pct = 0.3 + (actor.level - 1) * (0.3 / 17)
    const bonusRaw = actorStats.ad * pct
    const extraShred = getTargetExtraArmorShredPct(primaryTarget, currentTime)
    const combinedShred = 1 - (1 - primaryTarget.blackCleaverStacks * 0.05) * (1 - extraShred)
    const physMult = computeMitigationMultiplier(
      primaryTarget.baseArmor,
      0,
      combinedShred,
      actorStats.armorPen / 100,
      actorStats.lethality,
    )
    const bonusDmg = Math.round(bonusRaw * physMult)
    if (bonusDmg > 0) {
      applyDamageToTarget(
        ctx,
        actor,
        primaryTarget,
        bonusDmg,
        'physical',
        '⚔️ Runic Blade',
        currentTime,
        false,
        [`⚔️ Runic Blade (${Math.round(pct * 100)}% AD)`],
      )
    }
  }

  // Akali Assassin's Mark On-Hit on AA (level-scaled base + 60% Bonus AD + 55% AP magic damage)
  if (actor.slot.champion?.id === 'Akali' && actor.akaliPassiveReady) {
    actor.akaliPassiveReady = false
    const baseDmg = 35 + (actor.level - 1) * (147 / 17)
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const bonusRaw = baseDmg + bonusAd * 0.6 + actorStats.ap * 0.55
    const magicMult = computeMitigationMultiplier(
      primaryTarget.baseMr,
      primaryTarget.malignanceShredDuration > 0 ? 10 : 0,
      primaryTarget.vileDecayStacks * 0.075,
      actorStats.magicPenPercent / 100,
      actorStats.magicPenFlat,
    )
    const bonusDmg = Math.round(bonusRaw * magicMult)
    if (bonusDmg > 0) {
      applyDamageToTarget(
        ctx,
        actor,
        primaryTarget,
        bonusDmg,
        'magic',
        "🌀 Assassin's Mark",
        currentTime,
        false,
        ["🌀 Assassin's Mark"],
      )
    }
  }

  // Zed Contempt for the Weak On-Hit on AA (< 50% target HP: 6/8/10% max HP magic damage, 10s CD per target)
  if (actor.slot.champion?.id === 'Zed' && primaryTarget.currentHp < primaryTarget.maxHp * 0.5) {
    actor.zedPassiveCooldowns = actor.zedPassiveCooldowns || {}
    const nextReady = actor.zedPassiveCooldowns[primaryTarget.slotId] || 0
    if (currentTime >= nextReady) {
      actor.zedPassiveCooldowns[primaryTarget.slotId] = currentTime + 10.0
      const hpPct = actor.level >= 17 ? 0.1 : actor.level >= 7 ? 0.08 : 0.06
      const bonusRaw = primaryTarget.maxHp * hpPct
      const magicMult = computeMitigationMultiplier(
        primaryTarget.baseMr,
        primaryTarget.malignanceShredDuration > 0 ? 10 : 0,
        primaryTarget.vileDecayStacks * 0.075,
        actorStats.magicPenPercent / 100,
        actorStats.magicPenFlat,
      )
      const bonusDmg = Math.round(bonusRaw * magicMult)
      if (bonusDmg > 0) {
        applyDamageToTarget(
          ctx,
          actor,
          primaryTarget,
          bonusDmg,
          'magic',
          '🌑 Contempt for the Weak',
          currentTime,
          false,
          [`🌑 ${Math.round(hpPct * 100)}% Max HP`],
        )
      }
    }
  }

  // Vayne Q (Tumble) bonus physical damage on next AA + W (Silver Bolts) 3-hit true damage
  if (actor.slot.champion?.id === 'Vayne') {
    if (actor.vayneTumbleReady) {
      actor.vayneTumbleReady = false
      const qRank =
        actor.slot.spellRanks?.q ??
        (actor.level >= 9 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 2))))
      const clampedQ = Math.max(1, Math.min(5, qRank))
      const qRatio = VAYNE_Q_AD_RATIO[clampedQ - 1] ?? 0.75
      const extraShred = getTargetExtraArmorShredPct(primaryTarget, currentTime)
      const combinedShred = 1 - (1 - primaryTarget.blackCleaverStacks * 0.05) * (1 - extraShred)
      const physMult = computeMitigationMultiplier(
        primaryTarget.baseArmor,
        0,
        combinedShred,
        actorStats.armorPen / 100,
        actorStats.lethality,
      )
      const tumbleDmg = Math.round((actorStats.ad * qRatio + actorStats.ap * 0.5) * physMult)
      if (tumbleDmg > 0) {
        applyDamageToTarget(
          ctx,
          actor,
          primaryTarget,
          tumbleDmg,
          'physical',
          '🏹 Tumble',
          currentTime,
          false,
          ['🏹 Tumble'],
        )
      }
    }
    applyVayneSilverBoltsHit(ctx, actor, primaryTarget, currentTime)
  }

  // Kog'Maw W (Bio-Arcane Barrage): % target max HP magic damage on-hit for 8s
  if (
    actor.slot.champion?.id === 'KogMaw' &&
    actor.kogMawWEndTime !== undefined &&
    currentTime <= actor.kogMawWEndTime
  ) {
    const pct = actor.kogMawWMaxHpPct ?? 0
    if (pct > 0) {
      const extraMrShred = getTargetExtraMrShredPct(primaryTarget, currentTime)
      const combinedMrShred = 1 - (1 - primaryTarget.vileDecayStacks * 0.075) * (1 - extraMrShred)
      const magicMult = computeMitigationMultiplier(
        primaryTarget.baseMr,
        primaryTarget.malignanceShredDuration > 0 ? 10 : 0,
        combinedMrShred,
        actorStats.magicPenPercent / 100,
        actorStats.magicPenFlat,
      )
      const bioDmg = Math.max(1, Math.round(primaryTarget.maxHp * pct * magicMult))
      applyDamageToTarget(
        ctx,
        actor,
        primaryTarget,
        bioDmg,
        'magic',
        '☣️ Bio-Arcane',
        currentTime,
        false,
        ['☣️ Bio-Arcane'],
      )
    }
  }

  // Kai'Sa Passive (Second Skin): on-hit magic damage + Plasma stack (detonates at 5)
  if (actor.slot.champion?.id === 'Kaisa') {
    applyKaisaPlasmaStacks(ctx, actor, primaryTarget, actorStats, currentTime, 1, true)
  }

  // Kha'Zix Passive (Unseen Threat): bonus magic damage on first AA (or after R Void Assault)
  if (actor.slot.champion?.id === 'Khazix') {
    const ready = khazixUnseenThreatReady.get(actor) ?? true
    if (ready) {
      khazixUnseenThreatReady.set(actor, false)
      const levelIdx = Math.max(0, Math.min(17, actor.level - 1))
      const baseDmg = KHAZIX_PASSIVE_BASE[levelIdx] ?? 15
      const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
      const extraMrShred = getTargetExtraMrShredPct(primaryTarget, currentTime)
      const combinedMrShred = 1 - (1 - primaryTarget.vileDecayStacks * 0.075) * (1 - extraMrShred)
      const magicMult = computeMitigationMultiplier(
        primaryTarget.baseMr,
        primaryTarget.malignanceShredDuration > 0 ? 10 : 0,
        combinedMrShred,
        actorStats.magicPenPercent / 100,
        actorStats.magicPenFlat,
      )
      const unseenDmg = Math.max(1, Math.round((baseDmg + bonusAd * 0.5) * magicMult))
      applyDamageToTarget(
        ctx,
        actor,
        primaryTarget,
        unseenDmg,
        'magic',
        '🪲 Unseen Threat',
        currentTime,
        false,
        ['🪲 Unseen Threat'],
      )
    }
  }

  // Malphite W (Thunderclap): active bonus physical damage on AA for 6s
  if (
    actor.slot.champion?.id === 'Malphite' &&
    actor.malphiteWEndTime !== undefined &&
    currentTime <= actor.malphiteWEndTime
  ) {
    const wRank =
      actor.slot.spellRanks?.w ??
      (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    const clampedRank = Math.max(1, Math.min(5, wRank))
    const wBase = MALPHITE_W_BASE_DMG[clampedRank - 1] ?? 30
    const effectiveArmor = actor.baseArmor * getMalphiteBonusArmorMultiplier(actor)
    const rawBonus = wBase + effectiveArmor * 0.15 + actorStats.ap * 0.2
    const extraShred = getTargetExtraArmorShredPct(primaryTarget, currentTime)
    const combinedShred = 1 - (1 - primaryTarget.blackCleaverStacks * 0.05) * (1 - extraShred)
    const physMult = computeMitigationMultiplier(
      primaryTarget.baseArmor * getMalphiteBonusArmorMultiplier(primaryTarget),
      0,
      combinedShred,
      actorStats.armorPen / 100,
      actorStats.lethality,
    )
    const bonusDmg = Math.max(1, Math.round(rawBonus * physMult))
    applyDamageToTarget(
      ctx,
      actor,
      primaryTarget,
      bonusDmg,
      'physical',
      '🪨 Thunderclap',
      currentTime,
      false,
      ['🪨 Thunderclap'],
    )
  }

  // Thresh E (Flay Passive): bonus magic damage on AA scaling with % Total AD and time since last AA
  if (actor.slot.champion?.id === 'Thresh') {
    const eRank =
      actor.slot.spellRanks?.e ??
      (actor.level >= 18 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    const clampedRank = Math.max(1, Math.min(5, eRank))
    const adRatio = THRESH_E_PASSIVE_AD_RATIO[clampedRank - 1] ?? 0.9
    const elapsed =
      actor.threshFlayLastAaTime === undefined ? 10.0 : currentTime - actor.threshFlayLastAaTime
    const charge = elapsed >= 10.0 ? 1.0 : Math.max(0, elapsed / 10.0)
    actor.threshFlayLastAaTime = currentTime
    const rawBonus = 1.7 + actorStats.ad * adRatio * charge
    const extraMrShred = getTargetExtraMrShredPct(primaryTarget, currentTime)
    const combinedMrShred = 1 - (1 - primaryTarget.vileDecayStacks * 0.075) * (1 - extraMrShred)
    const magicMult = computeMitigationMultiplier(
      primaryTarget.baseMr,
      primaryTarget.malignanceShredDuration > 0 ? 10 : 0,
      combinedMrShred,
      actorStats.magicPenPercent / 100,
      actorStats.magicPenFlat,
    )
    const bonusDmg = Math.max(1, Math.round(rawBonus * magicMult))
    applyDamageToTarget(
      ctx,
      actor,
      primaryTarget,
      bonusDmg,
      'magic',
      '⛓️ Flay Passive',
      currentTime,
      false,
      ['⛓️ Flay Passive'],
    )
  }
}

export function applyFioraGrandChallenge(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  currentTime: number,
): void {
  actor.fioraGrandChallengeTargetId = target.slotId
  actor.fioraGrandChallengeEndTime = currentTime + 8.0
  actor.fioraGrandChallengeVitalsLeft = 4
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'R',
    targetSlotId: target.slotId,
    targetName: target.championName,
    targetSide: target.side,
    amount: 0,
    dmgType: 'physical',
    isDot: false,
    remainingHp: target.currentHp,
    remainingShield: target.currentShield,
    isKo: false,
    badges: ['🌹 Grand Challenge'],
  })
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function triggerFioraVital(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): void {
  if (actor.slot.champion?.id !== 'Fiora' || target.isKo || (action !== 'Q' && action !== 'AA')) {
    return
  }

  const isGcActive =
    actor.fioraGrandChallengeTargetId === target.slotId &&
    actor.fioraGrandChallengeEndTime !== undefined &&
    currentTime <= actor.fioraGrandChallengeEndTime &&
    (actor.fioraGrandChallengeVitalsLeft ?? 0) > 0

  if (isGcActive) {
    actor.fioraGrandChallengeVitalsLeft = (actor.fioraGrandChallengeVitalsLeft ?? 1) - 1
  } else if (action === 'AA') {
    let used = fioraPassiveUsedTargets.get(actor)
    if (!used) {
      used = new Set<number>()
      fioraPassiveUsedTargets.set(actor, used)
    }
    if (used.has(target.slotId)) {
      return
    }
    used.add(target.slotId)
  }

  const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
  const vitalPct = FIORA_VITAL_BASE_PCT + bonusAd * FIORA_VITAL_BONUS_AD_RATIO
  const trueDmg = Math.max(1, Math.round(target.maxHp * vitalPct))
  const levelIdx = Math.max(0, Math.min(17, actor.level - 1))
  const baseHeal = FIORA_VITAL_HEAL_BASE[levelIdx] ?? 35
  const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
  const gwMult = actor.grievousWoundsDuration && actor.grievousWoundsDuration > 0 ? 0.6 : 1.0
  const healAmt = Math.round(
    baseHeal * hspMult * gwMult * getIncomingHealMultiplier(actor, currentTime),
  )
  if (healAmt > 0) {
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmt)
  }

  const badges = ['⚔️ Vital', `💚 Vital Heal (+${healAmt})`]
  if (isGcActive) {
    badges.push(`🌹 Grand Challenge (${actor.fioraGrandChallengeVitalsLeft} left)`)
  }
  applyDamageToTarget(ctx, actor, target, trueDmg, 'true', '⚔️ Vital', currentTime, false, badges)
}

export function handleKhazixPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Khazix' || action !== 'R') {
    return { handled: false }
  }
  khazixUnseenThreatReady.set(actor, true)
  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: 'R',
    targetSlotId: actor.slotId,
    targetName: actor.championName,
    targetSide: actor.side,
    amount: 0,
    dmgType: 'heal',
    isDot: false,
    remainingHp: actor.currentHp,
    remainingShield: actor.currentShield,
    isKo: false,
    badges: ['🪲 Void Assault (Unseen Threat)'],
  })
  return { handled: true }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applySeraphineEchoHit(
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  isEcho: boolean,
  finalHitDmg: number,
): number {
  if (actor.slot.champion?.id !== 'Seraphine' || !isEcho) {
    return 0
  }
  if (action === 'Q') {
    const remainingHpAfterHit1 = Math.max(1, target.currentHp - finalHitDmg)
    const echoSpellRes = calculateSpellDamage({
      champion: actor.slot.champion,
      action: 'Q',
      ...(actor.slot.spellRanks === undefined ? {} : { spellRanks: actor.slot.spellRanks }),
      attacker: {
        ad: actorStats.ad,
        baseAd: actorStats.baseAd,
        ap: actorStats.ap,
        crit: actorStats.crit,
        level: actor.level,
        hp: actor.currentHp,
        maxHp: actor.maxHp,
        mana: actorStats.mana,
        armorPen: actorStats.armorPen,
        lethality: actorStats.lethality,
        magicPenPercent: actorStats.magicPenPercent,
        magicPenFlat: actorStats.magicPenFlat,
        adaptiveType: 'AP',
        healShieldPower: actorStats.healShieldPower || 0,
      },
      defender: {
        currentHp: remainingHpAfterHit1,
        maxHp: target.maxHp,
        armor: target.baseArmor,
        mr: Math.max(0, target.baseMr - (target.malignanceShredDuration > 0 ? 10 : 0)),
        blackCleaverStacks: target.blackCleaverStacks,
        vileDecayStacks: target.vileDecayStacks,
      },
    })
    return Math.round(echoSpellRes.rawDmg * echoSpellRes.hitMult)
  }
  if (action === 'E') {
    return finalHitDmg
  }
  return 0
}

/**
 * Computes Brand Conflagration (E) spread damage to all other alive opposing enemies
 * when the primary target is already Ablaze.
 */
// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyBrandConflagrationSpread(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  primaryTarget: InternalParticipantState,
  actorStats: LiveStats,
  currentTime: number,
  onApplyBlaze: (target: InternalParticipantState, targetMagicMult: number) => void,
): void {
  const eRank =
    actor.slot.spellRanks?.e ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const clampedRank = Math.max(1, Math.min(5, eRank))
  const eBase = BRAND_E_BASE_DMG[clampedRank - 1] ?? 55
  const eRaw = eBase + actorStats.ap * 0.6
  const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)

  for (const opp of oppAlive) {
    if (opp.slotId === primaryTarget.slotId || opp.isKo) {
      continue
    }
    const extraMrShred = getTargetExtraMrShredPct(opp, currentTime)
    const combinedMrShred = 1 - (1 - opp.vileDecayStacks * 0.075) * (1 - extraMrShred)
    const targetMagicMult = computeMitigationMultiplier(
      opp.baseMr,
      opp.malignanceShredDuration > 0 ? 10 : 0,
      combinedMrShred,
      actorStats.magicPenPercent / 100,
      actorStats.magicPenFlat,
    )
    const spreadDmg = Math.max(1, Math.round(eRaw * targetMagicMult))
    applyDamageToTarget(
      ctx,
      actor,
      opp,
      spreadDmg,
      'magic',
      'E (Conflagration Spread)',
      currentTime,
      false,
      ['🔥 Conflagration Spread'],
    )
    if (!opp.isKo) {
      onApplyBlaze(opp, targetMagicMult)
    }
  }
}

/**
 * Models Brand Pyroclasm (R) multi-bounce hits (up to 5 total hits across alive enemies,
 * max 3 hits on the primary target; in 1v1 bounces off Brand himself up to 3 total hits).
 */
// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyBrandPyroclasmBounces(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  primaryTarget: InternalParticipantState,
  actorStats: LiveStats,
  currentTime: number,
  onApplyBlaze: (target: InternalParticipantState, targetMagicMult: number) => void,
): void {
  const rRank = actor.slot.spellRanks?.r ?? (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const rBase = BRAND_R_BASE_DMG[clampedRank - 1] ?? 100
  const rRaw = rBase + actorStats.ap * 0.3

  const hitCounts: Record<number, number> = { [primaryTarget.slotId]: 1 }
  let totalHits = 1
  const maxTotalHits = 5
  const maxPrimaryHits = 3
  let lastHitSlotId = primaryTarget.slotId

  while (totalHits < maxTotalHits) {
    const aliveOpps = getOpposingAliveTargets(ctx, actor.slotId)
    if (aliveOpps.length === 0) {
      break
    }

    let nextTarget: InternalParticipantState | undefined
    if (aliveOpps.length === 1) {
      const solo = aliveOpps[0]
      if (!solo || (hitCounts[solo.slotId] ?? 0) >= maxPrimaryHits) {
        break
      }
      nextTarget = solo
    } else {
      // Prioritize another alive enemy that isn't the last hit target and respects primary cap
      const candidates = aliveOpps.filter(
        (opp) =>
          opp.slotId !== lastHitSlotId &&
          (opp.slotId !== primaryTarget.slotId || (hitCounts[opp.slotId] ?? 0) < maxPrimaryHits),
      )
      if (candidates.length === 0) {
        break
      }
      // Prefer targets closer to triggering 3-stack Blaze, else fewest hits taken
      candidates.sort((a, b) => (hitCounts[a.slotId] ?? 0) - (hitCounts[b.slotId] ?? 0))
      nextTarget = candidates[0]
    }

    if (!nextTarget || nextTarget.isKo) {
      break
    }

    const extraMrShred = getTargetExtraMrShredPct(nextTarget, currentTime)
    const combinedMrShred = 1 - (1 - nextTarget.vileDecayStacks * 0.075) * (1 - extraMrShred)
    const targetMagicMult = computeMitigationMultiplier(
      nextTarget.baseMr,
      nextTarget.malignanceShredDuration > 0 ? 10 : 0,
      combinedMrShred,
      actorStats.magicPenPercent / 100,
      actorStats.magicPenFlat,
    )
    const bounceDmg = Math.max(1, Math.round(rRaw * targetMagicMult))
    applyDamageToTarget(
      ctx,
      actor,
      nextTarget,
      bounceDmg,
      'magic',
      'R (Pyroclasm Bounce)',
      currentTime,
      false,
      ['☄️ Pyroclasm Bounce'],
    )
    if (!nextTarget.isKo) {
      onApplyBlaze(nextTarget, targetMagicMult)
    }

    hitCounts[nextTarget.slotId] = (hitCounts[nextTarget.slotId] ?? 0) + 1
    lastHitSlotId = nextTarget.slotId
    totalHits++
  }
}

export function getMalzaharVoidlingCount(actor: InternalParticipantState): number {
  return actor.castCounter >= 2 ? 3 : 2
}

export function getMalzaharVoidlingRawDamage(
  actor: InternalParticipantState,
  actorStats: LiveStats,
  voidlingCount: number,
): number {
  const levelIdx = Math.min(18, Math.max(1, actor.level)) - 1
  const base = MALZAHAR_W_LEVEL_BASE[levelIdx] ?? 17
  const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
  const wRank =
    actor.slot.spellRanks?.w ??
    (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
  const rankBonus = (Math.max(1, Math.min(5, wRank)) - 1) * 5
  const perVoidling = base + rankBonus + bonusAd * 0.4 + actorStats.ap * 0.2
  return perVoidling * voidlingCount
}

export function getMalzaharNullZoneRawTick(
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
): number {
  const rRank = actor.slot.spellRanks?.r ?? (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const basePct = MALZAHAR_R_ZONE_BASE_PCT[clampedRank - 1] ?? 0.1
  const totalPct = basePct + actorStats.ap * 0.00025
  // 5s duration, tick every 0.5s => 10 ticks
  return (target.maxHp * totalPct) / 10
}

export function getTeemoShroomRawTick(
  actor: InternalParticipantState,
  actorStats: LiveStats,
): number {
  const rRank = actor.slot.spellRanks?.r ?? (actor.level >= 16 ? 3 : actor.level >= 11 ? 2 : 1)
  const clampedRank = Math.max(1, Math.min(3, rRank))
  const rBase = TEEMO_R_BASE_DMG[clampedRank - 1] ?? 200
  // 4s duration, tick every 1.0s => 4 ticks
  return (rBase + actorStats.ap * 0.5) / 4
}
