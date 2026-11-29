import { computeMitigationMultiplier } from '@/engine/mitigation'
import { getCachedItemPassives, getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyDamageToTarget(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  amount: number,
  dmgType: 'physical' | 'magic' | 'true',
  actionName: string,
  currentTime: number,
  isDot = false,
  badges: string[] = [],
): void {
  if (target.isKo || amount <= 0) {
    return
  }

  let effectiveDamage = amount
  let isBlocked = false

  const actorPassives = getCachedItemPassives(actor.slot.items)
  const targetPassives = getCachedItemPassives(target.slot.items)
  const isActorMelee = (actor.slot.champion?.stats?.attackrange || 125) <= 225

  // Serpent's Fang: cuts target shield before absorption
  if (actorPassives.hasSerpentsFang && target.currentShield > 0) {
    const shieldCutPct = isActorMelee ? 0.5 : 0.35
    const shieldCut = Math.round(target.currentShield * shieldCutPct)
    target.currentShield = Math.max(0, target.currentShield - shieldCut)
    badges.push(`Serpent's Fang (-${shieldCut})`)
  }

  // Banshee's Veil spell shield blocks first hostile magic spell
  if (target.bansheesActive && dmgType === 'magic' && !isDot) {
    target.bansheesActive = false
    badges.push('🛡️ Banshee Blocked')
    effectiveDamage = 0
    isBlocked = true
  }

  // Edge of Night spell shield blocks first hostile ability
  const isHostileAbility =
    actionName !== 'AA' &&
    !actionName.includes('Burn') &&
    !actionName.includes('Reflect') &&
    !actionName.includes('Immolate') &&
    !isDot
  if (target.edgeOfNightActive && isHostileAbility) {
    target.edgeOfNightActive = false
    badges.push('Edge of Night Blocked')
    effectiveDamage = 0
    isBlocked = true
  }

  // Celestial Opposition Exalted damage reduction
  if (targetPassives.hasCelestialOpposition && !isBlocked) {
    if (
      !target.celestialOppositionActive &&
      (!target.celestialOppositionEndTime || currentTime >= target.celestialOppositionEndTime)
    ) {
      target.celestialOppositionActive = true
      target.celestialOppositionEndTime = currentTime + 2.5
      badges.push('Celestial Exalted (-35%)')
    }
    if (
      target.celestialOppositionActive &&
      currentTime <= (target.celestialOppositionEndTime ?? 0)
    ) {
      const redPct = isActorMelee ? 0.35 : 0.25
      effectiveDamage = Math.round(effectiveDamage * (1 - redPct))
    }
  }

  // Warden's Mail / Rock Solid flat damage reduction on basic attacks
  if (targetPassives.hasWardensMail && actionName === 'AA' && effectiveDamage > 0) {
    const flatReduction = Math.min(effectiveDamage * 0.2, (target.maxHp / 1000) * 5)
    effectiveDamage = Math.max(1, Math.round(effectiveDamage - flatReduction))
  }

  // Target Runes Detection
  const targetRunes = [
    target.slot.primaryKeystone,
    target.slot.primaryRune1,
    target.slot.primaryRune2,
    target.slot.primaryRune3,
    target.slot.secondaryRune1,
    target.slot.secondaryRune2,
    ...(target.slot.runes || []),
  ]
  const checkTargetRune = (match: string, id?: number) =>
    targetRunes.some((r) => {
      if (!r) {
        return false
      }
      if (id && r.id === id) {
        return true
      }
      const s = `${r.name || ''} ${r.key || ''}`.toLowerCase()
      return s.includes(match)
    })

  // Bone Plating
  const targetHasBonePlating =
    checkTargetRune('bone plating', 8473) || checkTargetRune('boneplating', 8473)
  if (targetHasBonePlating && effectiveDamage > 0 && !isBlocked) {
    if (target.bonePlatingHitsLeft <= 0 && currentTime >= target.bonePlatingCooldown) {
      target.bonePlatingHitsLeft = 3
      target.bonePlatingWindowEndTime = currentTime + 1.5
      target.bonePlatingCooldown = currentTime + 55.0
    }
    if (target.bonePlatingHitsLeft > 0 && currentTime <= target.bonePlatingWindowEndTime) {
      const block = Math.min(effectiveDamage, Math.round(30 + (target.level - 1) * (30 / 17)))
      effectiveDamage -= block
      target.bonePlatingHitsLeft--
      badges.push(`🦴 Bone Plating (-${block})`)
    }
  }

  // Second Wind
  const targetHasSecondWind =
    checkTargetRune('second wind', 8444) || checkTargetRune('secondwind', 8444)
  if (
    targetHasSecondWind &&
    effectiveDamage > 0 &&
    currentTime >= target.secondWindNextReady &&
    target.currentHp < target.maxHp
  ) {
    target.secondWindNextReady = currentTime + 10.0
    const missingHp = Math.max(0, target.maxHp - target.currentHp)
    const swHeal = Math.round(3 + missingHp * 0.04)
    target.currentHp = Math.min(target.maxHp, target.currentHp + swHeal)
    badges.push(`🍃 Second Wind (+${swHeal})`)
  }

  // Guardian
  const targetHasGuardian = checkTargetRune('guardian', 8465)
  if (
    targetHasGuardian &&
    target.guardianReady &&
    currentTime >= target.guardianCooldown &&
    (target.currentHp - effectiveDamage < target.maxHp * 0.7 ||
      effectiveDamage > target.maxHp * 0.15)
  ) {
    target.guardianReady = false
    target.guardianCooldown = currentTime + Math.max(40, 90 - (target.level - 1) * (50 / 17))
    const targetLive = getLiveStats(ctx, target)
    const hspMult = 1 + (targetLive.healShieldPower || 0) / 100
    const gShield = Math.round(
      (45 +
        (target.level - 1) * (75 / 17) +
        targetLive.ap * 0.125 +
        (target.maxHp - target.baseHp) * 0.08) *
        hspMult,
    )
    target.currentShield += gShield
    target.shieldBashReady = true
    badges.push(`🛡️ Guardian (+${gShield} Shield)`)
  }

  // Biscuit Delivery
  const targetHasBiscuit = checkTargetRune('biscuit', 8345)
  if (
    targetHasBiscuit &&
    !target.biscuitUsed &&
    target.currentHp - effectiveDamage < target.maxHp * 0.5
  ) {
    target.biscuitUsed = true
    const targetLive = getLiveStats(ctx, target)
    const hspMult = 1 + (targetLive.healShieldPower || 0) / 100
    const missingHp = Math.max(0, target.maxHp - (target.currentHp - effectiveDamage))
    const bHeal = Math.round(missingHp * 0.08 * hspMult)
    target.currentHp = Math.min(target.maxHp, target.currentHp + bHeal)
    badges.push(`🍪 Biscuit (+${bHeal})`)
  }

  // Force of Nature Steadfast (builds MR stacks upon taking magic damage)
  if (targetPassives.hasForceOfNature && dmgType === 'magic' && !isBlocked) {
    target.forceOfNatureStacks = Math.min(8, (target.forceOfNatureStacks || 0) + 1)
    if (target.forceOfNatureStacks === 8) {
      badges.push('Force of Nature (+70 MR)')
    }
  }

  // Knight's Vow damage redirection (12% redirected to partner)
  const alliesWithVow = Object.values(ctx.participants).filter(
    (p) =>
      p.side === target.side &&
      p.slotId !== target.slotId &&
      !p.isKo &&
      getCachedItemPassives(p.slot.items).hasKnightsVow,
  )
  if (alliesWithVow.length > 0 && effectiveDamage > 0) {
    const redirected = Math.round(effectiveDamage * 0.12)
    effectiveDamage -= redirected
    const partner = alliesWithVow[0]
    if (partner) {
      partner.currentHp = Math.max(1, partner.currentHp - redirected)
      partner.damageTaken += redirected
      badges.push(`Knight's Vow (-${redirected})`)
    }
  }

  // Death's Dance Ignore Pain (stores 30% melee / 10% ranged damage as true bleed)
  if (
    targetPassives.hasDeathsDance &&
    (dmgType === 'physical' || dmgType === 'magic') &&
    effectiveDamage > 0
  ) {
    const isTargetMelee = (target.slot.champion?.stats?.attackrange || 125) <= 225
    const storePct = isTargetMelee ? 0.3 : 0.1
    const storedDamage = Math.round(effectiveDamage * storePct)
    effectiveDamage -= storedDamage
    target.deathsDanceBleedPool = (target.deathsDanceBleedPool || 0) + storedDamage
    badges.push(`Ignore Pain (-${storedDamage})`)
  }

  if (target.currentShield > 0 && effectiveDamage > 0) {
    if (effectiveDamage <= target.currentShield) {
      target.currentShield -= effectiveDamage
      badges.push(`🛡️ Absorbed (${effectiveDamage})`)
      effectiveDamage = 0
    } else {
      const absorbed = target.currentShield
      effectiveDamage -= target.currentShield
      target.currentShield = 0
      badges.push(`🛡️ Shield Broken (-${absorbed})`)
    }
  }

  // Proactive Lifeline: Triggers when incoming damage would reduce health below 30% max HP
  const hasLifelineItem =
    targetPassives.hasSeraphs ||
    targetPassives.hasSteraksGage ||
    targetPassives.hasMawOfMalmortius ||
    targetPassives.hasImmortalShieldbow ||
    targetPassives.hasHexdrinker

  if (
    !target.lifelineTriggered &&
    hasLifelineItem &&
    effectiveDamage > 0 &&
    target.currentHp - effectiveDamage < target.maxHp * 0.3
  ) {
    target.lifelineTriggered = true
    const targetLive = getLiveStats(ctx, target)
    const hspMult = 1 + (targetLive.healShieldPower || 0) / 100
    const shieldMult = (targetPassives.hasSpiritVisage ? 1.25 : 1.0) * hspMult
    let lifelineShield = 0
    let lifelineBadge = ''

    if (targetPassives.hasSeraphs) {
      lifelineShield = Math.round(
        (250 + (target.slot.champion?.stats?.mp || 1000) * 0.2) * shieldMult,
      )
      lifelineBadge = `Lifeline (+${lifelineShield})`
    } else if (targetPassives.hasSteraksGage) {
      const bonusHp = Math.max(0, target.maxHp - (target.slot.champion?.stats?.hp || 600))
      lifelineShield = Math.round(bonusHp * 0.8 * shieldMult)
      lifelineBadge = `Sterak's Shield (+${lifelineShield})`
    } else if (targetPassives.hasMawOfMalmortius) {
      const tStats = getLiveStats(ctx, target)
      const bonusAd = Math.max(0, tStats.ad - tStats.baseAd)
      lifelineShield = Math.round((200 + bonusAd * 2.25) * shieldMult)
      lifelineBadge = `Maw Shield (+${lifelineShield})`
    } else if (targetPassives.hasImmortalShieldbow) {
      lifelineShield = Math.round((320 + (target.level - 1) * (210 / 17)) * shieldMult)
      lifelineBadge = `Shieldbow (+${lifelineShield})`
    } else if (targetPassives.hasHexdrinker) {
      lifelineShield = Math.round((110 + ((target.level || 1) - 1) * (170 / 17)) * shieldMult)
      lifelineBadge = `Hexdrinker (+${lifelineShield})`
    }

    if (lifelineShield > 0) {
      target.currentShield += lifelineShield
      badges.push(lifelineBadge)

      if (effectiveDamage <= target.currentShield) {
        target.currentShield -= effectiveDamage
        badges.push(`Absorbed (${effectiveDamage})`)
        effectiveDamage = 0
      } else {
        const absorbed = target.currentShield
        effectiveDamage -= target.currentShield
        target.currentShield = 0
        badges.push(`Shield Broken (-${absorbed})`)
      }
    }
  }

  target.currentHp = Math.max(0, target.currentHp - effectiveDamage)
  const dealtDmg = isBlocked ? 0 : amount
  target.damageTaken += dealtDmg

  actor.totalDamageDealt += dealtDmg
  actor.damageDealtByType[dmgType] += dealtDmg
  if (isDot) {
    actor.damageDealtByType.dot += dealtDmg
  }

  ctx.lastDamageTime = Math.max(ctx.lastDamageTime, Math.round(currentTime * 10) / 10)

  // Grievous Wounds application (Morello on magic, Mortal Reminder / Chempunk on physical)
  if (
    (actorPassives.hasMorellonomicon && dmgType === 'magic') ||
    ((actorPassives.hasMortalReminder || actorPassives.hasChempunkChainsword) &&
      dmgType === 'physical')
  ) {
    target.grievousWoundsDuration = 3.0
    badges.push('🩸 Grievous Wounds')
  }

  if (target.currentHp === 0) {
    if (targetPassives.hasGuardianAngel && !target.guardianAngelUsed) {
      target.guardianAngelUsed = true
      target.currentHp = Math.round(target.baseHp * 0.5)
      target.isKo = false
      badges.push('Guardian Angel')
    } else {
      target.isKo = true
      if (actorPassives.hasCryptbloom) {
        const actorLive = getLiveStats(ctx, actor)
        const novaHspMult = 1 + (actorLive.healShieldPower || 0) / 100
        const novaHeal = Math.round((50 + actorLive.ap * 0.5) * novaHspMult)
        const allies = Object.values(ctx.participants).filter(
          (p) => p.side === actor.side && !p.isKo,
        )
        for (const ally of allies) {
          const healMult =
            ally.grievousWoundsDuration && ally.grievousWoundsDuration > 0 ? 0.6 : 1.0
          ally.currentHp = Math.min(ally.maxHp, ally.currentHp + Math.round(novaHeal * healMult))
        }
        badges.push('Cryptbloom Nova')
      }
      if (actorPassives.hasDeathsDance) {
        actor.deathsDanceBleedPool = 0
        const aLive = getLiveStats(ctx, actor)
        const bonusAd = Math.max(0, aLive.ad - aLive.baseAd)
        const defyHeal = Math.round(bonusAd * 1.2)
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + defyHeal)
        badges.push(`DD Defy (+${defyHeal})`)
      }
      if (actorPassives.hasAxiomArc) {
        actor.spellCooldowns.R = 0
        badges.push('Axiom Arc (R Reset)')
      }

      // Takedown Runes: Triumph, Absorb Life, Presence of Mind
      const actorRunes = [
        actor.slot.primaryKeystone,
        actor.slot.primaryRune1,
        actor.slot.primaryRune2,
        actor.slot.primaryRune3,
        actor.slot.secondaryRune1,
        actor.slot.secondaryRune2,
        ...(actor.slot.runes || []),
      ]
      const checkActorRune = (match: string, id?: number) =>
        actorRunes.some((r) => {
          if (!r) {
            return false
          }
          if (id && r.id === id) {
            return true
          }
          const s = `${r.name || ''} ${r.key || ''}`.toLowerCase()
          return s.includes(match)
        })

      if (checkActorRune('triumph', 9111)) {
        const aLive = getLiveStats(ctx, actor)
        const hspMult = 1 + (aLive.healShieldPower || 0) / 100
        const tHeal = Math.round((actor.maxHp * 0.025 + 20) * hspMult)
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + tHeal)
        badges.push(`🏆 Triumph (+${tHeal})`)
      }
      if (checkActorRune('absorb life', 9101) || checkActorRune('absorblife', 9101)) {
        const aHeal = Math.round(2 + (actor.level - 1) * (15 / 17))
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + aHeal)
        badges.push(`🩸 Absorb Life (+${aHeal})`)
      }
      if (checkActorRune('presence of mind', 8009) || checkActorRune('presenceofmind', 8009)) {
        badges.push('⚡ PoM (+15% Mana)')
      }
    }
  } else if (target.currentHp / target.maxHp < 0.3 && !target.lifelineTriggered) {
    const targetLive = getLiveStats(ctx, target)
    const hspMult = 1 + (targetLive.healShieldPower || 0) / 100
    const shieldMult = (targetPassives.hasSpiritVisage ? 1.25 : 1.0) * hspMult
    if (targetPassives.hasSeraphs) {
      target.lifelineTriggered = true
      const lifelineShield = Math.round(
        (250 + (target.slot.champion?.stats?.mp || 1000) * 0.2) * shieldMult,
      )
      target.currentShield += lifelineShield
      badges.push(`Lifeline (+${lifelineShield})`)
    } else if (targetPassives.hasSteraksGage) {
      target.lifelineTriggered = true
      const bonusHp = Math.max(0, target.maxHp - (target.slot.champion?.stats?.hp || 600))
      const lifelineShield = Math.round(bonusHp * 0.8 * shieldMult)
      target.currentShield += lifelineShield
      badges.push(`Sterak's Shield (+${lifelineShield})`)
    } else if (targetPassives.hasMawOfMalmortius) {
      target.lifelineTriggered = true
      const tStats = getLiveStats(ctx, target)
      const bonusAd = Math.max(0, tStats.ad - tStats.baseAd)
      const lifelineShield = Math.round((200 + bonusAd * 2.25) * shieldMult)
      target.currentShield += lifelineShield
      badges.push(`Maw Shield (+${lifelineShield})`)
    } else if (targetPassives.hasImmortalShieldbow) {
      target.lifelineTriggered = true
      const lifelineShield = Math.round((320 + (target.level - 1) * (210 / 17)) * shieldMult)
      target.currentShield += lifelineShield
      badges.push(`Shieldbow (+${lifelineShield})`)
    }
  }

  ctx.events.push({
    timestamp: Math.round(currentTime * 10) / 10,
    actorSlotId: actor.slotId,
    actorName: actor.championName,
    actorSide: actor.side,
    action: actionName,
    targetSlotId: target.slotId,
    targetName: target.championName,
    targetSide: target.side,
    amount: isBlocked ? 0 : amount,
    dmgType,
    isDot,
    remainingHp: target.currentHp,
    remainingShield: target.currentShield,
    isKo: target.isKo,
    ...(badges.length > 0 ? { badges } : {}),
  })

  // The Collector execute threshold (< 5% max HP or lethal blow)
  if (actorPassives.hasTheCollector && !target.guardianAngelUsed) {
    if (!target.isKo && target.currentHp > 0 && target.currentHp / target.maxHp < 0.05) {
      const execDmg = target.currentHp
      target.currentHp = 0
      target.currentShield = 0
      target.isKo = true
      actor.totalDamageDealt += execDmg
      actor.damageDealtByType.true += execDmg
      target.damageTaken += execDmg

      ctx.events.push({
        timestamp: Math.round(currentTime * 10) / 10,
        actorSlotId: actor.slotId,
        actorName: actor.championName,
        actorSide: actor.side,
        action: '💀 The Collector EXECUTE',
        targetSlotId: target.slotId,
        targetName: target.championName,
        targetSide: target.side,
        amount: execDmg,
        dmgType: 'true',
        isDot: false,
        remainingHp: 0,
        remainingShield: 0,
        isKo: true,
        badges: ['5% HP Execute'],
      })
    } else if (
      target.isKo &&
      target.currentHp === 0 &&
      !ctx.events.some(
        (e) => e.targetSlotId === target.slotId && e.action.includes('The Collector EXECUTE'),
      )
    ) {
      ctx.events.push({
        timestamp: Math.round(currentTime * 10) / 10,
        actorSlotId: actor.slotId,
        actorName: actor.championName,
        actorSide: actor.side,
        action: '💀 The Collector EXECUTE',
        targetSlotId: target.slotId,
        targetName: target.championName,
        targetSide: target.side,
        amount: 9999,
        dmgType: 'true',
        isDot: false,
        remainingHp: 0,
        remainingShield: 0,
        isKo: true,
        badges: ['5% HP Execute'],
      })
    }
  }

  // Thornmail / Bramble Vest reflect on basic attacks (AA)
  if (
    actionName === 'AA' &&
    (targetPassives.hasThornmail || targetPassives.hasBrambleVest) &&
    !actor.isKo &&
    !isDot
  ) {
    const thornBase = targetPassives.hasThornmail ? 15 : 6
    const thornRatio = targetPassives.hasThornmail ? 0.25 : 0.1
    const thornRaw = thornBase + target.baseBonusArmor * thornRatio
    // Reflected magic damage is dealt BY the Thornmail holder (target): mitigated by the
    // attacker's MR, penetrated by the holder's magic pen (Riot semantics).
    const reflectorStats = getLiveStats(ctx, target)
    const actorMagicMult = computeMitigationMultiplier(
      actor.baseMr,
      actor.malignanceShredDuration > 0 ? 10 : 0,
      actor.vileDecayStacks * 0.075,
      (reflectorStats.magicPenPercent || 0) / 100,
      reflectorStats.magicPenFlat || 0,
    )
    const thornDmg = Math.max(1, Math.round(thornRaw * actorMagicMult))
    actor.currentHp = Math.max(0, actor.currentHp - thornDmg)
    actor.damageTaken += thornDmg
    target.totalDamageDealt += thornDmg
    target.damageDealtByType.magic += thornDmg
    actor.grievousWoundsDuration = 3.0
    if (actor.currentHp === 0) {
      actor.isKo = true
    }
    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: target.slotId,
      actorName: target.championName,
      actorSide: target.side,
      action: '🌵 Thornmail Reflect',
      targetSlotId: actor.slotId,
      targetName: actor.championName,
      targetSide: actor.side,
      amount: thornDmg,
      dmgType: 'magic',
      isDot: false,
      remainingHp: actor.currentHp,
      remainingShield: actor.currentShield,
      isKo: actor.isKo,
      badges: ['Thornmail Reflect', '🩸 Grievous Wounds'],
    })
  }

  // Elder Dragon execute threshold check: target below 20% max HP
  const buffs = actor.side === 'blue' ? ctx.attackerBuffs : ctx.defenderBuffs
  if (
    buffs.elder &&
    !target.isKo &&
    target.currentHp > 0 &&
    target.currentHp / target.maxHp < 0.2
  ) {
    const executeDmg = target.currentHp
    target.currentHp = 0
    target.currentShield = 0
    target.isKo = true
    actor.totalDamageDealt += executeDmg
    actor.damageDealtByType.true += executeDmg
    target.damageTaken += executeDmg

    ctx.events.push({
      timestamp: Math.round(currentTime * 10) / 10,
      actorSlotId: actor.slotId,
      actorName: actor.championName,
      actorSide: actor.side,
      action: '🐉 Elder Dragon EXECUTE',
      targetSlotId: target.slotId,
      targetName: target.championName,
      targetSide: target.side,
      amount: executeDmg,
      dmgType: 'true',
      isDot: false,
      remainingHp: 0,
      remainingShield: 0,
      isKo: true,
      badges: ['20% HP Execute'],
    })
  }
}
