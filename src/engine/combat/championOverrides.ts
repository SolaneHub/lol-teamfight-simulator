import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import { applyDamageToTarget } from './damagePipeline'
import type { getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

type LiveStats = ReturnType<typeof getLiveStats>

export function handleAatroxPreCast(
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
): number {
  let aatroxQSeq = 1
  if (actor.slot.champion?.id === 'Aatrox') {
    if (action === 'Q') {
      aatroxQSeq = actor.aatroxQSeq || 1
      actor.aatroxQSeq = (aatroxQSeq % 3) + 1
    }
    if (action === 'Q' || action === 'W' || action === 'E' || action === 'R') {
      actor.aatroxPassiveCooldown = Math.max(0, (actor.aatroxPassiveCooldown || 0) - 2.0)
    }
  }
  return aatroxQSeq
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
      const missingHpRate = 0.03 + (wRank - 1) * 0.005 + (actorStats.ap / 100) * 0.004
      const hasPreExistingShield = (actor.currentShield || 0) > 0
      const shouldHeal = isEchoCast || hasPreExistingShield

      for (const ally of sameSideAlive) {
        ally.currentShield += finalShield
        let finalHeal = 0
        if (shouldHeal) {
          const missingHp = Math.max(0, ally.maxHp - ally.currentHp)
          const allyCount = Math.min(5, sameSideAlive.length)
          const missingHeal = missingHp * missingHpRate * allyCount
          const baseHeal = 40 + (wRank - 1) * 15 + 0.25 * actorStats.ap
          finalHeal = Math.round(Math.max(baseHeal, missingHeal) * healShieldMult * echoMult)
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
      const physMult = computeMitigationMultiplier(
        primaryTarget.baseArmor,
        0,
        primaryTarget.blackCleaverStacks * 0.05,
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
      const physMult = computeMitigationMultiplier(
        primaryTarget.baseArmor,
        0,
        primaryTarget.blackCleaverStacks * 0.05,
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
        const healAmt = Math.round(bonusDmg * 0.8)
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmt)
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
