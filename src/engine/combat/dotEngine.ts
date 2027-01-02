import { computeMitigationMultiplier } from '@/engine/mitigation'
import {
  getDariusPassiveArmorPenPct,
  getTargetExtraArmorShredPct,
  getTargetExtraMrShredPct,
} from './championOverrides'
import { applyDamageToTarget, getIncomingHealMultiplier } from './damagePipeline'
import { getLiveStats, getOpposingAliveTargets } from './participantInit'
import type { DoTType, InternalParticipantState, SimulationContext } from './types'

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyOrRefreshDoT(
  actor: InternalParticipantState,
  target: InternalParticipantState,
  dotType: DoTType,
  name: string,
  dmgType: 'physical' | 'magic' | 'true',
  duration: number,
  tickInterval: number,
  rawDamagePerTick: number,
  currentTime: number,
  maxStacks = 1,
): void {
  if (target.isKo) {
    return
  }

  const existing = target.activeDoTs.find(
    (d) => d.type === dotType && d.sourceSlotId === actor.slotId,
  )

  if (existing) {
    existing.remainingDuration = Math.max(existing.remainingDuration, duration)
    existing.rawDamagePerTick = rawDamagePerTick
    if (existing.stacks < maxStacks) {
      existing.stacks++
    }
  } else {
    target.activeDoTs.push({
      id: `${dotType}_${actor.slotId}_${target.slotId}_${currentTime}`,
      sourceSlotId: actor.slotId,
      sourceName: actor.championName,
      sourceSide: actor.side,
      type: dotType,
      name,
      dmgType,
      remainingDuration: duration,
      tickInterval,
      nextTickTime: currentTime + tickInterval,
      rawDamagePerTick,
      stacks: 1,
      maxStacks,
      continuousBurnTime: 0,
    })
  }
}

export function processTargetDoTs(
  ctx: SimulationContext,
  target: InternalParticipantState,
  t: number,
  timeStep: number,
): void {
  for (const dot of target.activeDoTs) {
    if (dot.type === 'deathfire_touch') {
      dot.continuousBurnTime = (dot.continuousBurnTime || 0) + timeStep
    }

    if (t >= dot.nextTickTime - 0.01 && dot.remainingDuration > 0) {
      const actor = ctx.participants[dot.sourceSlotId]
      if (actor) {
        const stats = getLiveStats(ctx, actor)
        const mult =
          dot.dmgType === 'physical'
            ? computeMitigationMultiplier(
                target.baseArmor,
                0,
                1 -
                  (1 - target.blackCleaverStacks * 0.05) *
                    (1 - getTargetExtraArmorShredPct(target, t)),
                1 - (1 - stats.armorPen / 100) * (1 - getDariusPassiveArmorPenPct(actor)),
                stats.lethality,
              )
            : dot.dmgType === 'magic'
              ? computeMitigationMultiplier(
                  target.baseMr,
                  target.malignanceShredDuration > 0 ? 10 : 0,
                  1 -
                    (1 - target.vileDecayStacks * 0.075) *
                      (1 - getTargetExtraMrShredPct(target, t)),
                  stats.magicPenPercent / 100,
                  stats.magicPenFlat,
                )
              : 1.0

        let ampMultiplier = 1.0
        let isEmpowered = false
        if (dot.type === 'deathfire_touch' && (dot.continuousBurnTime || 0) >= 3.0 - 0.01) {
          ampMultiplier = 1.75
          isEmpowered = true
        }

        const totalRaw = dot.rawDamagePerTick * (dot.stacks || 1) * ampMultiplier
        const tickDmg = Math.max(1, Math.round(totalRaw * mult))

        const stackSuffix = dot.stacks > 1 ? ` (${dot.stacks}x)` : ''
        const actionName = isEmpowered
          ? '🔥 Deathfire Touch Burn (+75%)'
          : `${dot.name}${stackSuffix}`

        const badges = isEmpowered
          ? ['🔥 DFT +75%']
          : dot.type === 'malzahar_null_zone'
            ? ['🟣 Null Zone']
            : dot.type === 'teemo_shroom'
              ? ['🍄 Noxious Trap']
              : undefined

        applyDamageToTarget(ctx, actor, target, tickDmg, dot.dmgType, actionName, t, true, badges)
      }
      dot.nextTickTime = t + dot.tickInterval
    }

    dot.remainingDuration -= timeStep
  }

  // Clean up expired DoTs
  target.activeDoTs = target.activeDoTs.filter((d) => d.remainingDuration > 0)
}

/**
 * Processes Sunfire Aegis, Hollow Radiance, and Unending Despair aura ticks for all alive participants.
 */
export function processAuraTicks(ctx: SimulationContext, t: number): void {
  for (const actor of Object.values(ctx.participants)) {
    if (actor.isKo) {
      continue
    }
    const stats = getLiveStats(ctx, actor)
    const hasSunfire = stats.itemPassives.hasSunfire
    const hasHollow = stats.itemPassives.hasHollowRadiance

    if ((hasSunfire || hasHollow) && t >= actor.nextSunfireTickTime - 0.01) {
      actor.nextSunfireTickTime = t + 1.0
      const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)

      for (const target of oppAlive) {
        if (hasSunfire) {
          actor.sunfireRamp = Math.min(6, actor.sunfireRamp + 1)
          const rampMult = 1 + actor.sunfireRamp * 0.1
          const sunfireRaw = (15 + stats.bonusHp * 0.0175) * rampMult
          const magicMult = computeMitigationMultiplier(
            target.baseMr,
            0,
            target.vileDecayStacks * 0.075,
            0,
            stats.magicPenFlat,
          )
          const sunfireDmg = Math.max(1, Math.round(sunfireRaw * magicMult))
          applyDamageToTarget(
            ctx,
            actor,
            target,
            sunfireDmg,
            'magic',
            `🔥 Sunfire Aura Burn (${actor.sunfireRamp}x)`,
            t,
            true,
            [`Ramp ${actor.sunfireRamp}/6`],
          )
        }

        if (hasHollow) {
          const hollowRaw = 10 + stats.bonusHp * 0.0175
          const magicMult = computeMitigationMultiplier(
            target.baseMr,
            0,
            target.vileDecayStacks * 0.075,
            0,
            stats.magicPenFlat,
          )
          const hollowDmg = Math.max(1, Math.round(hollowRaw * magicMult))
          applyDamageToTarget(
            ctx,
            actor,
            target,
            hollowDmg,
            'magic',
            '✨ Hollow Radiance Aura',
            t,
            true,
          )
        }
      }
    }

    if (stats.itemPassives.hasUnendingDespair && t >= actor.nextUnendingDespairTime - 0.01) {
      actor.nextUnendingDespairTime = t + 5.0
      const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
      let totalHeal = 0
      for (const target of oppAlive) {
        const despairRaw = 20 + (actor.level - 1) * 1.5 + stats.bonusHp * 0.03
        const magicMult = computeMitigationMultiplier(
          target.baseMr,
          0,
          target.vileDecayStacks * 0.075,
          0,
          stats.magicPenFlat,
        )
        const despairDmg = Math.max(1, Math.round(despairRaw * magicMult))
        applyDamageToTarget(
          ctx,
          actor,
          target,
          despairDmg,
          'magic',
          'Unending Despair (Anguish)',
          t,
          true,
          ['Anguish'],
        )
        totalHeal += Math.round(despairDmg * 2.5)
      }
      const hspMult = 1 + (stats.healShieldPower || 0) / 100
      const healMult =
        (stats.itemPassives.hasSpiritVisage ? 1.25 : 1.0) *
        hspMult *
        getIncomingHealMultiplier(actor, t)
      const finalHeal = Math.round(totalHeal * healMult)
      actor.currentHp = Math.min(actor.maxHp, actor.currentHp + finalHeal)
    }
  }
}

/**
 * Processes Death's Dance bleed, Warmog's regen, Malignance shred decay, Aftershock explosion, and DoTs.
 */
export function processTickEffects(ctx: SimulationContext, t: number, timeStep: number): void {
  for (const target of Object.values(ctx.participants)) {
    if (target.isKo) {
      continue
    }

    if (target.deathsDanceBleedPool && target.deathsDanceBleedPool > 0) {
      const bleedTick = Math.max(1, Math.round(target.deathsDanceBleedPool * (timeStep / 3.0)))
      target.deathsDanceBleedPool = Math.max(0, target.deathsDanceBleedPool - bleedTick)
      target.currentHp = Math.max(0, target.currentHp - bleedTick)
      if (target.currentHp === 0) {
        target.isKo = true
      }
    }

    const targetStats = getLiveStats(ctx, target)
    if (
      targetStats.itemPassives.hasWarmogsArmor &&
      targetStats.bonusHp >= 1300 &&
      t - ctx.lastDamageTime >= 6.0 &&
      target.currentHp < target.maxHp
    ) {
      const warmogTick = Math.round(
        target.maxHp * 0.05 * timeStep * getIncomingHealMultiplier(target, t),
      )
      target.currentHp = Math.min(target.maxHp, target.currentHp + warmogTick)
    }

    if (target.malignanceShredDuration > 0) {
      target.malignanceShredDuration = Math.max(0, target.malignanceShredDuration - timeStep)
    }

    if (target.aftershockExplosionTime > 0 && t >= target.aftershockExplosionTime - 0.01) {
      target.aftershockExplosionTime = 0
      const bonusHp = Math.max(0, target.maxHp - target.baseHp)
      const shockBase = 25 + (target.level - 1) * (95 / 17) + bonusHp * 0.08
      const shockTargets = getOpposingAliveTargets(ctx, target.slotId)
      for (const tgt of shockTargets) {
        const shockMult = computeMitigationMultiplier(
          tgt.baseMr,
          tgt.malignanceShredDuration > 0 ? 10 : 0,
        )
        const shockDmg = Math.max(1, Math.round(shockBase * shockMult))
        applyDamageToTarget(
          ctx,
          target,
          tgt,
          shockDmg,
          'magic',
          '💥 Aftershock Shockwave',
          t,
          false,
          [`💥 Aftershock (+${shockDmg})`],
        )
      }
    }

    processTargetDoTs(ctx, target, t, timeStep)
  }
}
