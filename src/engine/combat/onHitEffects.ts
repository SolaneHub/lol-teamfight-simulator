import { applyDamageToTarget, getIncomingHealMultiplier } from './damagePipeline'
import { applyOrRefreshDoT } from './dotEngine'
import type { getLiveStats } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

type LiveStats = ReturnType<typeof getLiveStats>

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function applyItemOnHitEffects(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  target: InternalParticipantState,
  actorStats: LiveStats,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  isAbility: boolean,
  isMelee: boolean,
  isSunderedSkyReady: boolean,
  currentTime: number,
  initialHitDmg: number,
  physMult: number,
  magicMult: number,
  finalTargets: InternalParticipantState[],
  oppAlive: InternalParticipantState[],
  badges: string[],
): number {
  let finalHitDmg = initialHitDmg

  // Lethal Tempo Max-Stacks On-Hit Damage
  let ltOnHit = 0
  if (
    (actor as InternalParticipantState & { runeFlags?: Record<string, boolean> }).runeFlags?.[
      'hasLethalTempo'
    ] &&
    action === 'AA' &&
    actor.lethalTempoStacks >= 6
  ) {
    const baseOnHit = 6 + (actor.level - 1) * (24 / 17)
    ltOnHit = Math.round(baseOnHit * physMult)
    finalHitDmg += ltOnHit
    badges.push('⚡ LT Max')
  }

  // Blade of the Ruined King (Bork) On-Hit
  if (action === 'AA' && actorStats.itemPassives.hasBork) {
    const borkPct = isMelee ? 0.1 : 0.06
    const borkRaw = Math.max(15, target.currentHp * borkPct)
    const borkDmg = Math.round(borkRaw * physMult)
    finalHitDmg += borkDmg
    badges.push('🗡️ Bork')
  }

  // Muramana Shock
  if (actorStats.itemPassives.hasMuramana) {
    let shockRaw = 0
    if (action === 'AA') {
      shockRaw = actorStats.mana * 0.015
    } else if (isAbility) {
      const manaPct = isMelee ? 0.035 : 0.027
      shockRaw = actorStats.mana * manaPct + actorStats.ad * 0.06
    }
    const shockDmg = Math.round(shockRaw * physMult)
    finalHitDmg += shockDmg
    if (shockDmg > 0) {
      badges.push('💧 Muramana')
    }
  }

  // Luden's Echo Burst
  if (isAbility && actorStats.itemPassives.hasLudens) {
    const isPrimaryTarget = target.slotId === finalTargets[0]?.slotId
    const totalTargetsHit = Math.min(6, finalTargets.length)
    const secondaryTargetsHit = Math.max(0, totalTargetsHit - 1)
    let ludenRaw = 0
    if (isPrimaryTarget) {
      const unusedStacks = 5 - secondaryTargetsHit
      ludenRaw = 75 + unusedStacks * 15 + actorStats.ap * (0.05 + unusedStacks * 0.01)
    } else {
      ludenRaw = 75 + actorStats.ap * 0.05
    }
    const ludenDmg = Math.round(ludenRaw * magicMult)
    finalHitDmg += ludenDmg
    badges.push("💥 Luden's")
  }

  // Nashor's Tooth On-Hit
  if (action === 'AA' && actorStats.itemPassives.hasNashors) {
    const nashorRaw = 15 + actorStats.ap * 0.15
    const nashorDmg = Math.round(nashorRaw * magicMult)
    finalHitDmg += nashorDmg
    badges.push('🦷 Nashor')
  }

  // Guinsoo's Rageblade On-Hit
  if (action === 'AA' && actorStats.itemPassives.hasGuinsoo) {
    const guinsooRaw = 30
    const guinsooDmg = Math.round(guinsooRaw * magicMult)
    finalHitDmg += guinsooDmg
    badges.push('⚔️ Guinsoo')
  }

  // Hextech Gunblade Lightning Bolt
  if (isAbility && actorStats.itemPassives.hasGunblade) {
    const gunbladeRaw = 150 + actor.level * 5 + actorStats.ap * 0.3
    const gunbladeDmg = Math.round(gunbladeRaw * magicMult)
    finalHitDmg += gunbladeDmg
    badges.push('⚡ Gunblade')
  }

  // Hextech Rocketbelt Supersonic
  if (isAbility && actorStats.itemPassives.hasRocketbelt) {
    const rocketRaw = 125 + actorStats.ap * 0.15
    const rocketDmg = Math.round(rocketRaw * magicMult)
    finalHitDmg += rocketDmg
    badges.push('🚀 Rocketbelt')
  }

  // Dusk and Dawn Spellblade
  if (action === 'AA' && actorStats.itemPassives.hasDuskAndDawn) {
    const ddRaw = actorStats.baseAd * 1.0 + actorStats.ap * 0.5
    const ddDmg = Math.round(ddRaw * magicMult)
    finalHitDmg += ddDmg
    badges.push('🌅 Dusk & Dawn')
  }

  // Imperial Mandate Command
  if (isAbility && actorStats.itemPassives.hasImperialMandate) {
    const mandateRaw = 60 + actor.level * 3.5
    const mandateDmg = Math.round(mandateRaw * magicMult)
    finalHitDmg += mandateDmg
    badges.push('👑 Mandate')
  }

  // Ardent Censer Sanctify On-Hit
  if (action === 'AA' && actorStats.itemPassives.hasArdentCenser) {
    const ardentRaw = 20
    const ardentDmg = Math.round(ardentRaw * magicMult)
    finalHitDmg += ardentDmg
    badges.push('✨ Ardent')
  }

  // Echoes of Helia Soul Siphon
  if (isAbility && actorStats.itemPassives.hasEchoesOfHelia) {
    const heliaRaw = 60 + actor.level * 3
    const heliaDmg = Math.round(heliaRaw * magicMult)
    finalHitDmg += heliaDmg
    badges.push('🌟 Helia')
  }

  // Horizon Focus +10% damage amplification
  if (actorStats.itemPassives.hasHorizonFocus) {
    finalHitDmg = Math.round(finalHitDmg * 1.1)
    badges.push('🎯 Horizon (+10%)')
  }

  // Actualizer +15% spell damage amplification
  if (isAbility && actorStats.itemPassives.hasActualizer) {
    finalHitDmg = Math.round(finalHitDmg * 1.15)
    badges.push('⚡ Actualizer (+15%)')
  }

  // Rylai's Crystal Scepter Slow
  if (isAbility && actorStats.itemPassives.hasRylais) {
    badges.push('❄️ Rylai Slow')
  }

  // Sundered Sky Critical Strike & Heal
  if (isSunderedSkyReady) {
    actor.sunderedSkyCooldowns[target.slotId] = currentTime + 6.0
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const healMult =
      (actorStats.itemPassives.hasSpiritVisage ? 1.25 : 1.0) *
      hspMult *
      getIncomingHealMultiplier(actor, currentTime)
    const healAmt = Math.round(
      (actorStats.baseAd * 1.4 + (actor.maxHp - actor.currentHp) * 0.06) * healMult,
    )
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmt)
    badges.push('Sundered Sky')
  }

  // Heartsteel Colossus Strike
  if (
    action === 'AA' &&
    actorStats.itemPassives.hasHeartsteel &&
    !actor.heartsteelReady[target.slotId]
  ) {
    actor.heartsteelReady[target.slotId] = true
    const hsRaw = 80 + actorStats.bonusHp * 0.1
    const hsDmg = Math.round(hsRaw * physMult)
    finalHitDmg += hsDmg
    badges.push(`Heartsteel (+${hsDmg})`)
  }

  // Titanic Hydra Cleave
  if (action === 'AA' && actorStats.itemPassives.hasTitanicHydra) {
    const titanicRaw = actorStats.maxHp * 0.015
    const titanicDmg = Math.round(titanicRaw * physMult)
    finalHitDmg += titanicDmg
    badges.push('Titanic Hydra')
  }

  // Statikk Shiv Electrospark
  if (action === 'AA' && actorStats.itemPassives.hasStatikk) {
    const statikkDmg = Math.round(90 * magicMult)
    finalHitDmg += statikkDmg
    badges.push('Statikk Shiv')
  }

  // Rapid Firecannon Energized
  if (action === 'AA' && actorStats.itemPassives.hasRapidFirecannon) {
    const rfcDmg = Math.round(60 * magicMult)
    finalHitDmg += rfcDmg
    badges.push('Rapid Firecannon')
  }

  // Wit's End Fray
  if (action === 'AA' && actorStats.itemPassives.hasWitsEnd) {
    const witsDmg = Math.round(45 * magicMult)
    finalHitDmg += witsDmg
    badges.push("Wit's End")
  }

  // Runaan's Hurricane Wind's Fury
  if (action === 'AA' && actorStats.itemPassives.hasRunaans) {
    const secTargets = oppAlive.filter((o) => o.slotId !== target.slotId).slice(0, 2)
    for (const sec of secTargets) {
      const secDmg = Math.round(actorStats.ad * 0.55 * physMult)
      applyDamageToTarget(
        ctx,
        actor,
        sec,
        secDmg,
        'physical',
        "Runaan's Bolts",
        currentTime,
        false,
        ["Runaan's Bolts"],
      )
    }
  }

  // Navori Flickerblade Transcendence
  if (action === 'AA' && actorStats.itemPassives.hasNavori) {
    for (const spk of ['Q', 'W', 'E'] as const) {
      if (actor.spellCooldowns[spk] > currentTime) {
        const rem = actor.spellCooldowns[spk] - currentTime
        actor.spellCooldowns[spk] = currentTime + rem * 0.85
      }
    }
  }

  // Yun Tal Wildarrows Bleed on Crit
  if (
    action === 'AA' &&
    actorStats.itemPassives.hasYunTal &&
    (actorStats.crit > 0 || isSunderedSkyReady)
  ) {
    applyOrRefreshDoT(
      actor,
      target,
      'yun_tal',
      'Yun Tal Bleed',
      'physical',
      2.0,
      0.5,
      17.5,
      currentTime,
    )
  }

  // Eclipse Ever Rising Moon (2 hits within 1.5s)
  if (actorStats.itemPassives.hasEclipse) {
    if (!actor.eclipseHitCount[target.slotId]) {
      actor.eclipseHitCount[target.slotId] = {
        count: 0,
        windowEndTime: 0,
        cooldownEndTime: 0,
      }
    }
    let ecl = actor.eclipseHitCount[target.slotId]
    if (!ecl) {
      ecl = {
        count: 0,
        windowEndTime: 0,
        cooldownEndTime: 0,
      }
      actor.eclipseHitCount[target.slotId] = ecl
    }
    if (currentTime >= ecl.cooldownEndTime) {
      if (currentTime > ecl.windowEndTime) {
        ecl.count = 1
        ecl.windowEndTime = currentTime + 1.5
      } else {
        ecl.count++
        if (ecl.count >= 2) {
          ecl.cooldownEndTime = currentTime + 6.0
          ecl.count = 0
          const eclRaw = target.maxHp * (isMelee ? 0.06 : 0.04)
          const eclDmg = Math.round(eclRaw * physMult)
          finalHitDmg += eclDmg
          const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
          const shieldRaw = isMelee ? 160 + bonusAd * 0.4 : 80 + bonusAd * 0.2
          const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
          const shieldMult = (actorStats.itemPassives.hasSpiritVisage ? 1.25 : 1.0) * hspMult
          const eclShield = Math.round(shieldRaw * shieldMult)
          actor.currentShield += eclShield
          badges.push(`Eclipse (+${eclShield})`)
        }
      }
    }
  }

  // Bloodsong Spellblade
  if (actorStats.itemPassives.hasBloodsong) {
    if (['Q', 'W', 'E', 'R'].includes(action)) {
      actor.bloodsongReady = true
    } else if (action === 'AA' && actor.bloodsongReady) {
      actor.bloodsongReady = false
      const bsRaw = actorStats.baseAd * 1.5
      const bsDmg = Math.round(bsRaw * physMult)
      finalHitDmg += bsDmg
      actor.bloodsongActiveTargets[target.slotId] = currentTime + 6.0
      badges.push('Bloodsong')
    }
  }

  // Zaz'Zak's Realmspike Void Explosion
  if (isAbility && actorStats.itemPassives.hasZazZaks) {
    const zazRaw = 70 + actorStats.ap * 0.2 + target.maxHp * 0.04
    const zazDmg = Math.round(zazRaw * magicMult)
    finalHitDmg += zazDmg
    badges.push("Zaz'Zak")
  }

  // Zeke's Convergence on Ultimate R
  if (action === 'R' && actorStats.itemPassives.hasZekes) {
    const zekePerSec = 50 + actorStats.bonusHp * 0.03
    applyOrRefreshDoT(
      actor,
      target,
      'zekes',
      "Zeke's Tempest",
      'magic',
      5.0,
      1.0,
      zekePerSec,
      currentTime,
    )
  }

  // Essence Reaver Mana Refund on AA
  if (action === 'AA' && actorStats.itemPassives.hasEssenceReaver) {
    const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
    const manaRefund = Math.round(15 + bonusAd * 0.1)
    actorStats.mana += manaRefund
    badges.push(`Essence Reaver (+${manaRefund})`)
  }

  // Hullbreaker Boarding Party (every 5th AA)
  if (action === 'AA' && actorStats.itemPassives.hasHullbreaker) {
    if (!actor.hullbreakerHitCount) {
      actor.hullbreakerHitCount = {}
    }
    actor.hullbreakerHitCount[target.slotId] =
      ((actor.hullbreakerHitCount[target.slotId] || 0) + 1) % 5
    if (actor.hullbreakerHitCount[target.slotId] === 0) {
      const bMult = isMelee ? 1.4 : 0.7
      const hpMult = isMelee ? 0.035 : 0.0175
      const hbRaw = actorStats.baseAd * bMult + actorStats.maxHp * hpMult
      const hbDmg = Math.round(hbRaw * physMult)
      finalHitDmg += hbDmg
      badges.push(`⚓ Hullbreaker (+${hbDmg})`)
    }
  }

  // Dead Man's Plate Shipwrecker on AA
  if (action === 'AA' && actorStats.itemPassives.hasDeadMansPlate && !actor.deadMansDischarged) {
    actor.deadMansDischarged = true
    const dmpRaw = 150 + actorStats.baseAd * 1.0
    const dmpDmg = Math.round(dmpRaw * physMult)
    finalHitDmg += dmpDmg
    badges.push(`Shipwrecker (+${dmpDmg})`)
  }

  // Stormrazor Bolt on AA
  if (action === 'AA' && actorStats.itemPassives.hasStormrazor && !actor.stormrazorDischarged) {
    actor.stormrazorDischarged = true
    const srDmg = Math.round(100 * magicMult)
    finalHitDmg += srDmg
    badges.push(`Stormrazor (+${srDmg})`)
  }

  // Recurve Bow Steadfast on-hit
  if (action === 'AA' && actorStats.itemPassives.hasRecurveBow) {
    const rbDmg = Math.round(15 * physMult)
    finalHitDmg += rbDmg
    badges.push('Recurve Bow (+15)')
  }

  // Hextech Alternator Revved on ability
  if (isAbility && actorStats.itemPassives.hasHextechAlternator && !actor.alternatorDischarged) {
    actor.alternatorDischarged = true
    const altRaw = 50 + (actor.level - 1) * (75 / 17)
    const altDmg = Math.round(altRaw * magicMult)
    finalHitDmg += altDmg
    badges.push(`Alternator (+${altDmg})`)
  }

  // Tiamat Cleave on AA
  if (action === 'AA' && actorStats.itemPassives.hasTiamat) {
    const cleaveMult = isMelee ? 0.4 : 0.2
    const tiamatDmg = Math.round(actorStats.ad * cleaveMult * physMult)
    finalHitDmg += tiamatDmg
    badges.push(`Tiamat Cleave (+${tiamatDmg})`)
  }

  // Stridebreaker Breaking Shockwave
  if (action === 'AA' && actorStats.itemPassives.hasStridebreaker && !actor.stridebreakerUsed) {
    actor.stridebreakerUsed = true
    const sbDmg = Math.round(actorStats.ad * 0.8 * physMult)
    finalHitDmg += sbDmg
    badges.push(`Stridebreaker (+${sbDmg})`)
  }

  // Experimental Hexplate Overdrive on R
  if (action === 'R' && actorStats.itemPassives.hasExperimentalHexplate) {
    actor.hexplateBuffEndTime = currentTime + 8.0
    badges.push('Hexplate Overdrive')
  }

  // Haunting Guise Madness combat ramp
  if (actorStats.itemPassives.hasHauntingGuise) {
    const madnessBonus = Math.min(0.06, currentTime * 0.02)
    finalHitDmg = Math.round(finalHitDmg * (1 + madnessBonus))
    if (madnessBonus > 0) {
      badges.push(`Madness (+${Math.round(madnessBonus * 100)}%)`)
    }
  }

  // Redemption Intervention
  if (isAbility && actorStats.itemPassives.hasRedemption && !actor.redemptionUsed) {
    actor.redemptionUsed = true
    const sameSide = Object.values(ctx.participants).filter((p) => p.side === actor.side)
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const rHeal = Math.round((200 + (actor.level - 1) * (200 / 17)) * hspMult)
    for (const ally of sameSide) {
      if (!ally.isKo) {
        const allyHeal = Math.round(rHeal * getIncomingHealMultiplier(ally, currentTime))
        ally.currentHp = Math.min(ally.maxHp, ally.currentHp + allyHeal)
      }
    }
    const rTrueDmg = Math.round(target.maxHp * 0.1)
    finalHitDmg += rTrueDmg
    badges.push(`Redemption (+${rHeal} Heal / ${rTrueDmg} True Dmg)`)
  }

  // Mikael's Blessing Cleanse & Heal
  if (isAbility && actorStats.itemPassives.hasMikaelsBlessing && !actor.mikaelsUsed) {
    actor.mikaelsUsed = true
    const team = Object.values(ctx.participants).filter((p) => p.side === actor.side)
    const lowestAlly = team
      .filter((p) => !p.isKo)
      .sort((a, b) => a.currentHp / a.maxHp - b.currentHp / b.maxHp)[0]
    if (lowestAlly) {
      const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
      const mHeal = Math.round(
        (100 + (actor.level - 1) * (100 / 17) + lowestAlly.maxHp * 0.1) *
          hspMult *
          getIncomingHealMultiplier(lowestAlly, currentTime),
      )
      lowestAlly.currentHp = Math.min(lowestAlly.maxHp, lowestAlly.currentHp + mHeal)
      lowestAlly.grievousWoundsDuration = 0
      badges.push(`Mikael's Cleanse (+${mHeal})`)
    }
  }

  // Solstice Sleigh
  if (isAbility && actorStats.itemPassives.hasSolsticeSleigh) {
    const sleighBonusHp = Math.round(50 + (actor.level - 1) * (180 / 17))
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + sleighBonusHp)
    badges.push(`Solstice Sleigh (+${sleighBonusHp} HP)`)
  }

  // Dream Maker
  if (isAbility && actorStats.itemPassives.hasDreamMaker) {
    const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
    const bubbleShield = Math.round((75 + (actor.level - 1) * (180 / 17)) * hspMult)
    actor.currentShield += bubbleShield
    badges.push(`Dream Maker (+${bubbleShield} Shield)`)
  }

  // Trailblazer
  if (action === 'AA' && actorStats.itemPassives.hasTrailblazer) {
    badges.push('Lead the Way (Slow 50%)')
  }

  // Arena Items
  if (action === 'AA' && actorStats.itemPassives.hasEndlessHunger) {
    const hungerHeal = Math.round(
      actor.maxHp * 0.02 * getIncomingHealMultiplier(actor, currentTime),
    )
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + hungerHeal)
    badges.push(`Endless Hunger (+${hungerHeal})`)
  }
  if (action === 'AA' && actorStats.itemPassives.hasBastionbreaker) {
    badges.push('Bastionbreaker')
  }
  if (action === 'AA' && actorStats.itemPassives.hasFiendhunterBolts) {
    finalHitDmg += Math.round(actorStats.ad * 0.3 * physMult)
    badges.push('Fiendhunter Bolt')
  }
  if (action === 'AA' && actorStats.itemPassives.hasHexopticsC44) {
    finalHitDmg += Math.round(40 * magicMult)
    badges.push('Hexoptics (+40)')
  }
  return finalHitDmg
}
