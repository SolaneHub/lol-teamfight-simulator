import { computeMitigationMultiplier } from '@/engine/mitigation'
import { getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

interface GarenWState {
  drEndTime: number
  drPct: number
  shieldAmount: number
  shieldEndTime: number
}

const AATROX_E_OMNIVAMP = [0.16, 0.17, 0.18, 0.19, 0.2] as const

const garenWStates = new WeakMap<InternalParticipantState, GarenWState>()

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function setGarenWState(
  actor: InternalParticipantState,
  drEndTime: number,
  drPct: number,
  shieldAmount: number,
  shieldEndTime: number,
): void {
  const prev = garenWStates.get(actor)
  if (prev && prev.shieldAmount > 0) {
    actor.currentShield = Math.max(0, actor.currentShield - prev.shieldAmount)
  }
  actor.currentShield += shieldAmount
  actor.shieldBashReady = true
  garenWStates.set(actor, {
    drEndTime,
    drPct,
    shieldAmount,
    shieldEndTime,
  })
}

export function setAatroxWorldEnderBuff(
  actor: InternalParticipantState,
  endTime: number,
  adPct: number,
  healAmpPct: number,
): void {
  actor.worldEnderEndTime = endTime
  actor.worldEnderAdPct = adPct
  actor.worldEnderHealAmpPct = healAmpPct
}

export function getAatroxWorldEnderAdMultiplier(
  actor: InternalParticipantState,
  currentTime: number,
): number {
  if (actor.slot.champion?.id !== 'Aatrox') {
    return 1.0
  }
  if (actor.worldEnderEndTime !== undefined && currentTime <= actor.worldEnderEndTime) {
    return 1 + (actor.worldEnderAdPct ?? 0)
  }
  return 1.0
}

export function getIncomingHealMultiplier(
  participant: InternalParticipantState,
  currentTime: number,
): number {
  if (participant.slot.champion?.id !== 'Aatrox') {
    return 1.0
  }
  if (participant.worldEnderEndTime !== undefined && currentTime <= participant.worldEnderEndTime) {
    return 1 + (participant.worldEnderHealAmpPct ?? 0)
  }
  return 1.0
}

export function expireTemporaryShields(part: InternalParticipantState, currentTime: number): void {
  if (
    part.rivenShieldEndTime !== undefined &&
    part.rivenShieldAmount &&
    part.rivenShieldAmount > 0 &&
    currentTime > part.rivenShieldEndTime
  ) {
    part.currentShield = Math.max(0, part.currentShield - part.rivenShieldAmount)
    part.rivenShieldAmount = 0
  }
  if (
    part.kaisaShieldEndTime !== undefined &&
    part.kaisaShieldAmount &&
    part.kaisaShieldAmount > 0 &&
    currentTime > part.kaisaShieldEndTime
  ) {
    part.currentShield = Math.max(0, part.currentShield - part.kaisaShieldAmount)
    part.kaisaShieldAmount = 0
  }
  if (
    part.threshShieldEndTime !== undefined &&
    part.threshShieldAmount &&
    part.threshShieldAmount > 0 &&
    currentTime > part.threshShieldEndTime
  ) {
    part.currentShield = Math.max(0, part.currentShield - part.threshShieldAmount)
    part.threshShieldAmount = 0
  }
  if (part.slot.champion?.id === 'Garen') {
    const garenW = garenWStates.get(part)
    if (garenW && garenW.shieldAmount > 0 && currentTime > garenW.shieldEndTime) {
      part.currentShield = Math.max(0, part.currentShield - garenW.shieldAmount)
      garenW.shieldAmount = 0
    }
  }
}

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

  const actorPassives = actor.itemPassives
  const targetPassives = target.itemPassives
  const isActorMelee = (actor.slot.champion?.stats?.attackrange || 125) <= 225
  let targetLive: ReturnType<typeof getLiveStats> | undefined
  let actorLive: ReturnType<typeof getLiveStats> | undefined

  // Expire temporary Riven E (Valor) shield if duration (1.5s) has elapsed
  expireTemporaryShields(target, currentTime)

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

  // Garen W (Courage): 30% damage reduction for 4s (applies to physical & magic damage)
  if (
    target.slot.champion?.id === 'Garen' &&
    dmgType !== 'true' &&
    effectiveDamage > 0 &&
    !isBlocked
  ) {
    const garenW = garenWStates.get(target)
    if (garenW && currentTime <= garenW.drEndTime) {
      effectiveDamage = Math.round(effectiveDamage * (1 - garenW.drPct))
      badges.push(`🛡️ Courage (-${Math.round(garenW.drPct * 100)}%)`)
    }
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

  // Bone Plating
  if (target.runeFlags['hasBonePlating'] && effectiveDamage > 0 && !isBlocked) {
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
  if (
    target.runeFlags['hasSecondWind'] &&
    effectiveDamage > 0 &&
    currentTime >= target.secondWindNextReady &&
    target.currentHp < target.maxHp
  ) {
    target.secondWindNextReady = currentTime + 10.0
    const missingHp = Math.max(0, target.maxHp - target.currentHp)
    const swHeal = Math.round(
      (3 + missingHp * 0.04) * getIncomingHealMultiplier(target, currentTime),
    )
    target.currentHp = Math.min(target.maxHp, target.currentHp + swHeal)
    badges.push(`🍃 Second Wind (+${swHeal})`)
  }

  // Guardian
  if (
    target.runeFlags['hasGuardian'] &&
    target.guardianReady &&
    currentTime >= target.guardianCooldown &&
    (target.currentHp - effectiveDamage < target.maxHp * 0.7 ||
      effectiveDamage > target.maxHp * 0.15)
  ) {
    target.guardianReady = false
    target.guardianCooldown = currentTime + Math.max(40, 90 - (target.level - 1) * (50 / 17))
    targetLive ??= getLiveStats(ctx, target)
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
  if (
    target.runeFlags['hasBiscuit'] &&
    !target.biscuitUsed &&
    target.currentHp - effectiveDamage < target.maxHp * 0.5
  ) {
    target.biscuitUsed = true
    targetLive ??= getLiveStats(ctx, target)
    const hspMult = 1 + (targetLive.healShieldPower || 0) / 100
    const missingHp = Math.max(0, target.maxHp - (target.currentHp - effectiveDamage))
    const bHeal = Math.round(
      missingHp * 0.08 * hspMult * getIncomingHealMultiplier(target, currentTime),
    )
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
  let vowPartner: InternalParticipantState | undefined
  for (const p of ctx.participantList) {
    if (
      p.side === target.side &&
      p.slotId !== target.slotId &&
      !p.isKo &&
      p.itemPassives.hasKnightsVow
    ) {
      vowPartner = p
      break
    }
  }
  if (vowPartner && effectiveDamage > 0) {
    const redirected = Math.round(effectiveDamage * 0.12)
    effectiveDamage -= redirected
    vowPartner.currentHp = Math.max(1, vowPartner.currentHp - redirected)
    vowPartner.damageTaken += redirected
    badges.push(`Knight's Vow (-${redirected})`)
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
    const garenW = target.slot.champion?.id === 'Garen' ? garenWStates.get(target) : undefined
    if (effectiveDamage <= target.currentShield) {
      const absorbed = effectiveDamage
      target.currentShield -= absorbed
      if (target.rivenShieldAmount && target.rivenShieldAmount > 0) {
        target.rivenShieldAmount = Math.max(0, target.rivenShieldAmount - absorbed)
      }
      if (target.kaisaShieldAmount && target.kaisaShieldAmount > 0) {
        target.kaisaShieldAmount = Math.max(0, target.kaisaShieldAmount - absorbed)
      }
      if (target.threshShieldAmount && target.threshShieldAmount > 0) {
        target.threshShieldAmount = Math.max(0, target.threshShieldAmount - absorbed)
      }
      if (garenW && garenW.shieldAmount > 0) {
        garenW.shieldAmount = Math.max(0, garenW.shieldAmount - absorbed)
      }
      if (target.currentShield <= 0 && target.malphiteGraniteShieldActive) {
        target.malphiteGraniteShieldActive = false
      }
      badges.push(`🛡️ Absorbed (${absorbed})`)
      effectiveDamage = 0
    } else {
      const absorbed = target.currentShield
      effectiveDamage -= absorbed
      target.currentShield = 0
      if (target.rivenShieldAmount && target.rivenShieldAmount > 0) {
        target.rivenShieldAmount = 0
      }
      if (target.kaisaShieldAmount && target.kaisaShieldAmount > 0) {
        target.kaisaShieldAmount = 0
      }
      if (target.threshShieldAmount && target.threshShieldAmount > 0) {
        target.threshShieldAmount = 0
      }
      if (garenW && garenW.shieldAmount > 0) {
        garenW.shieldAmount = 0
      }
      if (target.malphiteGraniteShieldActive) {
        target.malphiteGraniteShieldActive = false
      }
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
    targetLive ??= getLiveStats(ctx, target)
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
      const bonusAd = Math.max(0, targetLive.ad - targetLive.baseAd)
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

  // Zed R (Death Mark): accumulates post-mitigation damage dealt by Zed during the 3s mark window
  if (
    actor.slot.champion?.id === 'Zed' &&
    dealtDmg > 0 &&
    actionName !== '☠️ Death Mark (Pop)' &&
    target.zedDeathMark &&
    target.zedDeathMark.sourceSlotId === actor.slotId &&
    currentTime < target.zedDeathMark.expiresAt
  ) {
    target.zedDeathMark.storedDamage += dealtDmg
  }

  // Aatrox E (Umbral Dash): passive omnivamp on champion damage (amplified by World Ender R)
  if (actor.slot.champion?.id === 'Aatrox' && dealtDmg > 0 && !actor.isKo) {
    const eRank =
      actor.slot.spellRanks?.e ??
      (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    if (eRank > 0) {
      const vampPct = AATROX_E_OMNIVAMP[Math.min(5, eRank) - 1] ?? 0.16
      const gwMult = actor.grievousWoundsDuration && actor.grievousWoundsDuration > 0 ? 0.6 : 1.0
      const healAmt = Math.round(
        dealtDmg * vampPct * gwMult * getIncomingHealMultiplier(actor, currentTime),
      )
      if (healAmt > 0 && actor.currentHp < actor.maxHp) {
        const actualHeal = Math.min(actor.maxHp - actor.currentHp, healAmt)
        actor.currentHp += actualHeal
        badges.push(`🩸 Umbral Dash (+${actualHeal})`)
      }
    }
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
        actorLive ??= getLiveStats(ctx, actor)
        const novaHspMult = 1 + (actorLive.healShieldPower || 0) / 100
        const novaHeal = Math.round((50 + actorLive.ap * 0.5) * novaHspMult)
        for (const ally of ctx.participantList) {
          if (ally.side !== actor.side || ally.isKo) {
            continue
          }
          const healMult =
            (ally.grievousWoundsDuration && ally.grievousWoundsDuration > 0 ? 0.6 : 1.0) *
            getIncomingHealMultiplier(ally, currentTime)
          ally.currentHp = Math.min(ally.maxHp, ally.currentHp + Math.round(novaHeal * healMult))
        }
        badges.push('Cryptbloom Nova')
      }
      if (actorPassives.hasDeathsDance) {
        actor.deathsDanceBleedPool = 0
        actorLive ??= getLiveStats(ctx, actor)
        const bonusAd = Math.max(0, actorLive.ad - actorLive.baseAd)
        const defyHeal = Math.round(bonusAd * 1.2 * getIncomingHealMultiplier(actor, currentTime))
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + defyHeal)
        badges.push(`DD Defy (+${defyHeal})`)
      }
      if (actorPassives.hasAxiomArc) {
        actor.spellCooldowns.R = 0
        badges.push('Axiom Arc (R Reset)')
      }

      // Takedown Runes: Triumph, Absorb Life, Presence of Mind
      if (actor.runeFlags['hasTriumph']) {
        actorLive ??= getLiveStats(ctx, actor)
        const hspMult = 1 + (actorLive.healShieldPower || 0) / 100
        const tHeal = Math.round(
          (actor.maxHp * 0.025 + 20) * hspMult * getIncomingHealMultiplier(actor, currentTime),
        )
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + tHeal)
        badges.push(`🏆 Triumph (+${tHeal})`)
      }
      if (actor.runeFlags['hasAbsorbLife']) {
        const aHeal = Math.round(
          (2 + (actor.level - 1) * (15 / 17)) * getIncomingHealMultiplier(actor, currentTime),
        )
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + aHeal)
        badges.push(`🩸 Absorb Life (+${aHeal})`)
      }
      if (actor.runeFlags['hasPresenceOfMind']) {
        badges.push('⚡ PoM (+15% Mana)')
      }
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
    targetLive ??= getLiveStats(ctx, target)
    const actorMagicMult = computeMitigationMultiplier(
      actor.baseMr,
      actor.malignanceShredDuration > 0 ? 10 : 0,
      actor.vileDecayStacks * 0.075,
      (targetLive.magicPenPercent || 0) / 100,
      targetLive.magicPenFlat || 0,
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
