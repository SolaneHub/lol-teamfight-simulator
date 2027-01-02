import { getIncomingHealMultiplier } from './damagePipeline'
import type { getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

type LiveStats = ReturnType<typeof getLiveStats>
type ExtendedActor = InternalParticipantState & {
  runeFlags?: Record<string, boolean>
  isMelee?: boolean
}

export function updateActorRuneStacksOnAction(
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
): void {
  const ext = actor as ExtendedActor
  if (ext.runeFlags?.['hasConqueror']) {
    actor.conquerorStacks = Math.min(12, actor.conquerorStacks + (ext.isMelee ? 2 : 1))
  }
  if (ext.runeFlags?.['hasLethalTempo'] && action === 'AA') {
    actor.lethalTempoStacks = Math.min(6, actor.lethalTempoStacks + 1)
  }
  if (actor.hobAttacksLeft > 0 && action === 'AA') {
    actor.hobAttacksLeft--
  }
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyRuneProcsOnHit(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  isAbility: boolean,
  currentTime: number,
  initialHitDmg: number,
  physMult: number,
  magicMult: number,
  badges: string[],
): number {
  let finalHitDmg = initialHitDmg
  const ext = actor as ExtendedActor
  const rf = ext.runeFlags ?? {}
  const isMelee = ext.isMelee ?? false

  // Conqueror Max Stacks Vamp Heal
  if (rf['hasConqueror'] && actor.conquerorStacks >= 12) {
    const vampPct = isMelee ? 0.08 : 0.05
    const vampHeal = Math.round(
      finalHitDmg * vampPct * getIncomingHealMultiplier(actor, currentTime),
    )
    if (vampHeal > 0) {
      actor.currentHp = Math.min(actor.maxHp, actor.currentHp + vampHeal)
      badges.push(`⚔️ Conq Vamp (+${vampHeal})`)
    }
  }

  // Arcane Comet
  if (rf['hasComet'] && isAbility) {
    if (currentTime >= actor.cometCooldown) {
      const cometBase = 30 + (actor.level - 1) * (100 / 17)
      const isAp =
        actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
        actor.slot.champion?.tags?.includes('Mage')
      const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
      const cometRaw = cometBase + (isAp ? actorStats.ap * 0.05 : bonusAd * 0.1)
      const cometDmg = Math.round(cometRaw * (isAp ? magicMult : physMult))
      finalHitDmg += cometDmg
      const cometCd = Math.max(8, 20 - (actor.level - 1) * (12 / 17))
      actor.cometCooldown = currentTime + cometCd
      badges.push(`☄️ Arcane Comet (+${cometDmg})`)
    } else {
      actor.cometCooldown = Math.max(currentTime, actor.cometCooldown - 2.0)
    }
  }

  // Summon Aery
  if (rf['hasAery'] && (actor.aeryAvailable || currentTime >= actor.aeryReturnTime)) {
    const isAp =
      actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
      actor.slot.champion?.tags?.includes('Mage')
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const aeryBase = 10 + (actor.level - 1) * (40 / 17)
    const aeryRaw = aeryBase + (isAp ? actorStats.ap * 0.1 : bonusAd * 0.15)
    const aeryDmg = Math.round(aeryRaw * (isAp ? magicMult : physMult))
    finalHitDmg += aeryDmg
    actor.aeryAvailable = false
    actor.aeryReturnTime = currentTime + 2.0
    badges.push(`🕊️ Aery (+${aeryDmg})`)
  }

  // Phase Rush
  if (rf['hasPhaseRush'] && currentTime >= actor.phaseRushCooldown) {
    actor.phaseRushHits = (actor.phaseRushHits || 0) + 1
    if (actor.phaseRushHits >= 3) {
      actor.phaseRushHits = 0
      actor.phaseRushCooldown = currentTime + (isMelee ? 15 : 25)
      badges.push('💨 Phase Rush (+MS)')
    }
  }

  // Fleet Footwork
  if (
    rf['hasFleetFootwork'] &&
    action === 'AA' &&
    (actor.fleetFootworkReady || currentTime >= actor.fleetFootworkCooldown)
  ) {
    actor.fleetFootworkReady = false
    actor.fleetFootworkCooldown = currentTime + 8.0
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const fleetBase = 10 + (actor.level - 1) * (120 / 17) + bonusAd * 0.1 + actorStats.ap * 0.05
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const fleetHeal = Math.round(
      fleetBase * (isMelee ? 1.0 : 0.6) * hspMult * getIncomingHealMultiplier(actor, currentTime),
    )
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + fleetHeal)
    badges.push(`⚡ Fleet (+${fleetHeal})`)
  }

  // Grasp of the Undying
  if (rf['hasGrasp'] && action === 'AA' && currentTime >= actor.graspReadyTime) {
    actor.graspReadyTime = currentTime + 4.0
    const dmgPct = isMelee ? 0.035 : 0.021
    const healPct = isMelee ? 0.012 : 0.0072
    const graspRaw = Math.round(actor.maxHp * dmgPct)
    const graspDmg = Math.round(graspRaw * magicMult)
    finalHitDmg += graspDmg
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const graspHeal = Math.round(
      actor.maxHp * healPct * hspMult * getIncomingHealMultiplier(actor, currentTime),
    )
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + graspHeal)
    badges.push(`✊ Grasp (+${graspDmg})`)
  }

  // Aftershock
  if (
    rf['hasAftershock'] &&
    isAbility &&
    actor.aftershockReady &&
    currentTime >= actor.aftershockCooldown
  ) {
    actor.aftershockReady = false
    actor.aftershockCooldown = currentTime + 20.0
    actor.aftershockActiveEndTime = currentTime + 2.5
    actor.aftershockExplosionTime = currentTime + 2.5
    badges.push('💥 Aftershock (+Resist)')
  }

  // Glacial Augment
  if (rf['hasGlacial'] && isAbility && currentTime >= actor.glacialCooldown) {
    actor.glacialCooldown = currentTime + 25.0
    badges.push('❄️ Glacial Augment (-15% Dmg)')
  }

  // Electrocute Proc
  if (rf['hasElectrocute']) {
    let eleState = target.electrocuteStates[actor.slotId]
    if (!eleState) {
      eleState = { hits: 0, procced: false }
      target.electrocuteStates[actor.slotId] = eleState
    }
    if (!eleState.procced) {
      eleState.hits++
      if (eleState.hits >= 3) {
        eleState.procced = true
        const eleBase = 50 + (actor.level - 1) * (140 / 17)
        const isAp = actor.slot.champion?.tags?.includes('Mage')
        const eleDmg = Math.round(
          (eleBase + (isAp ? actorStats.ap * 0.25 : actorStats.ad * 0.4)) *
            (isAp ? magicMult : physMult),
        )
        finalHitDmg += eleDmg
        badges.push('⚡ Electrocute')
      }
    }
  }

  // Dark Harvest Proc (<50% HP)
  if (
    rf['hasDarkHarvest'] &&
    target.currentHp / target.maxHp <= 0.5 &&
    !target.darkHarvestProcced[actor.slotId]
  ) {
    target.darkHarvestProcced[actor.slotId] = true
    const dhBase = 20 + (actor.level - 1) * (40 / 17)
    const dhSoulsCount = actor.slot.runeStacks?.['darkHarvest'] ?? 0
    const dhSouls = dhSoulsCount * 5
    const dhDmg = Math.round((dhBase + dhSouls + actorStats.ap * 0.15) * magicMult)
    finalHitDmg += dhDmg
    badges.push(dhSoulsCount > 0 ? `🌑 Dark Harvest (${dhSoulsCount}x)` : '🌑 Dark Harvest')
  }

  // Cheap Shot
  if (rf['hasCheapShot'] && currentTime >= actor.cheapShotCooldown) {
    actor.cheapShotCooldown = currentTime + 4.0
    const csDmg = Math.round(10 + (actor.level - 1) * (35 / 17))
    finalHitDmg += csDmg
    badges.push(`🔪 Cheap Shot (+${csDmg})`)
  }

  // Taste of Blood
  if (rf['hasTasteOfBlood'] && currentTime >= actor.tasteOfBloodCooldown) {
    actor.tasteOfBloodCooldown = currentTime + 20.0
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const tobHeal = Math.round(
      (16 + (actor.level - 1) * (24 / 17) + bonusAd * 0.15 + actorStats.ap * 0.08) *
        hspMult *
        getIncomingHealMultiplier(actor, currentTime),
    )
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + tobHeal)
    badges.push(`🩸 Taste of Blood (+${tobHeal})`)
  }

  // Sudden Impact
  if (rf['hasSuddenImpact'] && isAbility && currentTime >= actor.suddenImpactCooldown) {
    actor.suddenImpactCooldown = currentTime + 10.0
    const siDmg = Math.round(20 + (actor.level - 1) * (60 / 17))
    finalHitDmg += siDmg
    badges.push(`🗡️ Sudden Impact (+${siDmg})`)
  }

  // Scorch
  if (rf['hasScorch'] && isAbility && currentTime >= actor.scorchCooldown) {
    actor.scorchCooldown = currentTime + 10.0
    const scorchRaw = 20 + (actor.level - 1) * (20 / 17)
    const scorchDmg = Math.round(scorchRaw * magicMult)
    finalHitDmg += scorchDmg
    badges.push(`🔥 Scorch (+${scorchDmg})`)
  }

  // Shield Bash
  if (rf['hasShieldBash'] && action === 'AA' && actor.shieldBashReady) {
    actor.shieldBashReady = false
    const sbBase =
      5 +
      (actor.level - 1) * (25 / 17) +
      (actor.maxHp - actor.baseHp) * 0.015 +
      actor.currentShield * 0.085
    const isAp =
      actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
      actor.slot.champion?.tags?.includes('Mage')
    const sbDmg = Math.round(sbBase * (isAp ? magicMult : physMult))
    finalHitDmg += sbDmg
    badges.push(`🛡️ Shield Bash (+${sbDmg})`)
  }

  // Font of Life Proc
  if (
    rf['hasFontOfLife'] &&
    (action === 'Q' || action === 'W' || action === 'E' || action === 'R')
  ) {
    const team = Object.values(ctx.participants).filter((p) => p.side === actor.side)
    const ally = team.find((p) => !p.isKo && p.slotId !== actor.slotId)
    if (ally) {
      const folHeal = Math.round(
        (10 + (actor.level - 1) * (60 / 17) + actor.maxHp * 0.01) *
          getIncomingHealMultiplier(ally, currentTime),
      )
      ally.currentHp = Math.min(ally.maxHp, ally.currentHp + folHeal)
      badges.push(`🌿 Font of Life (+${folHeal})`)
    }
  }

  // Axiom Arcanist Proc
  if (rf['hasAxiom'] && action === 'R') {
    badges.push('🌌 Axiom Arcanist')
  }

  return finalHitDmg
}
