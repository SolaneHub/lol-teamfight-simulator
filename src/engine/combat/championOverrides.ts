import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import {
  applyDamageToTarget,
  getAatroxWorldEnderAdMultiplier,
  getIncomingHealMultiplier,
  setAatroxWorldEnderBuff,
  setGarenWState,
} from './damagePipeline'
import { getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

type LiveStats = ReturnType<typeof getLiveStats>

const AATROX_R_AD_PCT = [0.2, 0.325, 0.45] as const
const AATROX_R_HEAL_AMP_PCT = [0.25, 0.35, 0.45] as const
const DARIUS_E_ARMOR_PEN_PCT = [0.2, 0.25, 0.3, 0.35, 0.4] as const
const RIVEN_E_BASE_SHIELD = [70, 95, 120, 145, 170] as const
const GAREN_W_BASE_SHIELD = [65, 85, 105, 125, 145] as const
const CASSIOPEIA_E_HEAL_AP_RATIO = [0.1, 0.115, 0.13, 0.145, 0.16] as const
const TWITCH_E_STACK_PHYS = [15, 20, 25, 30, 35] as const
const TWITCH_R_BONUS_AD = [30, 45, 60] as const
const ZED_R_STORE_PCT = [0.25, 0.4, 0.55] as const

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
  if (target.garenArmorShredEndTime !== undefined && currentTime <= target.garenArmorShredEndTime) {
    return target.garenArmorShredPct ?? 0
  }
  return 0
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

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function handleRivenPreCast(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  currentTime: number,
): { handled: boolean } {
  if (actor.slot.champion?.id !== 'Riven') {
    return { handled: false }
  }

  if (action === 'Q' || action === 'W' || action === 'E' || action === 'R') {
    actor.rivenPassiveStacks = Math.min(3, (actor.rivenPassiveStacks || 0) + 1)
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
    return { handled: true }
  }

  return { handled: false }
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
