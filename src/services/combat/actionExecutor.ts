import { computeMitigationMultiplier } from '../../engine/mitigation'
import { calculateSpellDamage } from '../champions/spellCalculatorService'
import { detectItemPassives } from '../items/itemPassiveService'
import { calculateElderBurn, calculateRedBuffBurn } from '../monsters/monsterService'
import { applyDamageToTarget } from './damagePipeline'
import { applyOrRefreshDoT } from './dotEngine'
import { getLiveStats, getOpposingAliveTargets, getSpellEffectiveCooldown } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

export function executeChampionAction(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  targetSlotIds: number[],
  currentTime: number,
): void {
  if (actor.isKo) return

  const actorStats = getLiveStats(ctx, actor)
  const isAbility = ['Q', 'W', 'E', 'R', 'P'].includes(action)
  const isMelee = (actor.slot.champion?.stats?.attackrange || 125) <= 225

  // Track spell cooldown & cast time
  if (['Q', 'W', 'E', 'R'].includes(action)) {
    const spKey = action as 'Q' | 'W' | 'E' | 'R'
    const effCd = getSpellEffectiveCooldown(actor.slot, spKey, actorStats.abilityHaste)
    actor.spellCooldowns[spKey] = currentTime + effCd
    actor.lastSpellCastTime = currentTime
    actor.nextAutoAttackTime = Math.max(actor.nextAutoAttackTime, currentTime + 0.25)
  }

  // Update rune stacks for actor
  const keystoneName = (actor.slot.primaryKeystone?.name || '').toLowerCase()
  const keystoneKey = (actor.slot.primaryKeystone?.key || '').toLowerCase()
  const keystoneId = actor.slot.primaryKeystone?.id
  const hasConqueror = keystoneName.includes('conqueror') || keystoneId === 8010
  const hasLethalTempo = keystoneName.includes('lethal tempo') || keystoneId === 8008
  const hasPtA = keystoneName.includes('press the attack') || keystoneId === 8005
  const hasElectrocute = keystoneName.includes('electrocute') || keystoneId === 8112
  const hasDarkHarvest =
    keystoneName.includes('dark harvest') ||
    keystoneName.includes('darkharvest') ||
    keystoneId === 8128
  const hasComet =
    keystoneName.includes('comet') || keystoneKey.includes('arcanecomet') || keystoneId === 8229
  const hasAery =
    keystoneName.includes('aery') || keystoneKey.includes('summonaery') || keystoneId === 8214
  const hasPhaseRush =
    keystoneName.includes('phase rush') || keystoneKey.includes('phaserush') || keystoneId === 8230
  const hasFleet =
    keystoneName.includes('fleet') || keystoneKey.includes('fleetfootwork') || keystoneId === 8021
  const hasGrasp =
    keystoneName.includes('grasp') ||
    keystoneKey.includes('graspoftheundying') ||
    keystoneId === 8437
  const hasAftershock =
    keystoneName.includes('aftershock') ||
    keystoneKey.includes('veteranaftershock') ||
    keystoneId === 8439
  const hasGlacial =
    keystoneName.includes('glacial') ||
    keystoneKey.includes('glacialaugment') ||
    keystoneId === 8358
  const hasDeathfireTouch =
    actor.slot.primaryKeystone?.id === 8992 ||
    keystoneName.includes('deathfire touch') ||
    keystoneName.includes('deathfiretouch') ||
    [
      actor.slot.primaryKeystone,
      actor.slot.primaryRune1,
      actor.slot.primaryRune2,
      actor.slot.primaryRune3,
      actor.slot.secondaryRune1,
      actor.slot.secondaryRune2,
      ...(actor.slot.runes || []),
    ].some((r) => {
      const str = `${r?.name || ''} ${r?.key || ''}`.toLowerCase()
      return r?.id === 8992 || str.includes('deathfire touch') || str.includes('deathfiretouch')
    })

  if (hasConqueror) {
    actor.conquerorStacks = Math.min(12, actor.conquerorStacks + (isMelee ? 2 : 1))
  }
  if (hasLethalTempo && action === 'AA') {
    actor.lethalTempoStacks = Math.min(6, actor.lethalTempoStacks + 1)
  }
  if (actor.hobAttacksLeft > 0 && action === 'AA') {
    actor.hobAttacksLeft--
  }

  // Aatrox sequence tracking & passive cooldown reduction on abilities
  let aatroxQSeq = 1
  if (actor.slot.champion?.id === 'Aatrox') {
    if (action === 'Q') {
      aatroxQSeq = actor.aatroxQSeq || 1
      actor.aatroxQSeq = (aatroxQSeq % 3) + 1
    }
    if (['Q', 'W', 'E', 'R'].includes(action)) {
      actor.aatroxPassiveCooldown = Math.max(0, (actor.aatroxPassiveCooldown || 0) - 2.0)
    }
  }

  // Seraphine Stage Presence (Every 3rd basic ability Q/W/E echoes and casts twice)
  const isSeraphine = actor.slot.champion?.id === 'Seraphine'
  let isEchoCast = false
  if (isSeraphine && ['Q', 'W', 'E'].includes(action)) {
    actor.seraphineCastCounter = (actor.seraphineCastCounter || 0) + 1
    if (actor.seraphineCastCounter % 3 === 0) {
      isEchoCast = true
    }
  }

  // Seraphine Harmony Notes generation on ability cast (Q, W, E, R)
  if (isSeraphine && ['Q', 'W', 'E', 'R'].includes(action)) {
    const sameSideAlive = Object.values(ctx.participants).filter(
      (p) => p.side === actor.side && !p.isKo,
    )
    const alliesCount = Math.max(1, sameSideAlive.length)
    actor.seraphineNotes = Math.min(
      20,
      (actor.seraphineNotes || 0) + alliesCount * (isEchoCast ? 2 : 1),
    )
  }

  // Seraphine W (Surround Sound): Team Shield + Missing HP Team Heal (single unified cast event)
  if (isSeraphine && action === 'W') {
    const allyTargets = Object.values(ctx.participants).filter(
      (p) => p.side === actor.side && !p.isKo,
    )
    const wRank =
      actor.slot.spellRanks?.w ||
      (actor.level >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 3))))
    const healShieldMult = 1 + (actorStats.healShieldPower || 0) / 100
    const echoMult = isEchoCast ? 1.5 : 1.0

    // Shield: 60/80/100/120/140 + 20% AP
    const baseShield = (60 + (wRank - 1) * 20 + 0.2 * actorStats.ap) * healShieldMult
    const finalShield = Math.round(baseShield * echoMult)

    // Heal: 3%-5% (+0.4% per 100 AP) missing HP per ally + base 40-100 (+25% AP)
    const missingHpRate = 0.03 + (wRank - 1) * 0.005 + (actorStats.ap / 100) * 0.004

    // In LoL, Surround Sound heals if Seraphine already has a shield (e.g. pre-shielded by ally/item) or casts with Echo
    const hasPreExistingShield = (actor.currentShield || 0) > 0
    const shouldHeal = isEchoCast || hasPreExistingShield

    allyTargets.forEach((ally) => {
      // 1. Grant Shield
      ally.currentShield += finalShield

      // 2. Grant Heal if cast with Echo or if Seraphine already had a shield
      let finalHeal = 0
      if (shouldHeal) {
        const missingHp = Math.max(0, ally.maxHp - ally.currentHp)
        const allyCount = Math.min(5, allyTargets.length)
        const missingHeal = missingHp * missingHpRate * allyCount
        const baseHeal = 40 + (wRank - 1) * 15 + 0.25 * actorStats.ap
        finalHeal = Math.round(Math.max(baseHeal, missingHeal) * healShieldMult * echoMult)
        const actualHeal = Math.min(ally.maxHp - ally.currentHp, finalHeal)
        ally.currentHp += actualHeal
      }

      // Single combat log event for this cast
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
        healAmount: finalHeal > 0 ? finalHeal : undefined,
        isDot: false,
        remainingHp: ally.currentHp,
        remainingShield: ally.currentShield,
        isKo: false,
        badges: isEchoCast ? ['🎶 Echo'] : undefined,
      })
    })
    return
  }

  // Determine target ctx.participants
  const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
  const validTargets =
    targetSlotIds && targetSlotIds.length > 0
      ? oppAlive.filter((t) => targetSlotIds.includes(t.slotId))
      : oppAlive.slice(0, 1)
  const finalTargets = validTargets.length > 0 ? validTargets : oppAlive.slice(0, 1)

  // Helper to execute single cast for all targets (Normal or Echo)
  const executeCastOnTargets = (isEcho: boolean) => {
    finalTargets.forEach((target) => {
      if (target.isKo) return

      const badges: string[] = []
      if (isEcho) {
        badges.push('🎶 Echo')
      }

      // Precision Runes detection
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
          if (!r) return false
          if (id && r.id === id) return true
          const str = `${r.name || ''} ${r.key || ''}`.toLowerCase()
          return str.includes(match)
        })

      const hasCoupDeGrace = checkActorRune('coup') || checkActorRune('grace')
      const hasLastStand = checkActorRune('last stand') || checkActorRune('laststand')
      const hasCutDown = checkActorRune('cut down') || checkActorRune('cutdown')

      const hasCheapShot = checkActorRune('cheap shot', 8126) || checkActorRune('cheapshot', 8126)
      const hasTasteOfBlood =
        checkActorRune('taste of blood', 8139) || checkActorRune('tasteofblood', 8139)
      const hasSuddenImpact =
        checkActorRune('sudden impact', 8143) || checkActorRune('suddenimpact', 8143)
      const hasScorch = checkActorRune('scorch', 8237)
      const hasShieldBash =
        checkActorRune('shield bash', 8401) || checkActorRune('shieldbash', 8401)
      const hasFontOfLife =
        checkActorRune('font of life', 8463) || checkActorRune('fontoflife', 8463)
      const hasAxiom = checkActorRune('axiom arcanist')

      // Shred stacks (Black Cleaver & Vile Decay)
      if (!actor.slot.champion?.tags?.includes('Mage') && actorStats.itemPassives.hasBlackCleaver) {
        if (target.blackCleaverStacks < 6) {
          target.blackCleaverStacks++
          badges.push(`🪓 BC ${target.blackCleaverStacks}x`)
        }
      }
      if (actorStats.itemPassives.hasBloodletter) {
        if (target.vileDecayStacks < 4) {
          target.vileDecayStacks++
          badges.push(`🩸 VD ${target.vileDecayStacks}x`)
        }
      }

      // PtA Stacking & Exposure
      if (!target.ptaStates[actor.slotId]) {
        target.ptaStates[actor.slotId] = { stacks: 0, exposed: false }
      }
      const ptaState = target.ptaStates[actor.slotId]!
      let ptaProcDmg = 0

      if (hasPtA && action === 'AA' && !ptaState.exposed) {
        ptaState.stacks++
        if (ptaState.stacks >= 3) {
          ptaState.exposed = true
          ptaProcDmg = Math.round(40 + (actor.level - 1) * (140 / 17))
          badges.push('🎯 PtA EXPOSED')
        } else {
          badges.push(`🎯 PtA ${ptaState.stacks}/3`)
        }
      } else if (ptaState.exposed) {
        badges.push('🎯 PtA +8%')
      }

      const targetPassives = detectItemPassives(target.slot.items)
      const isSunderedSkyReady =
        action === 'AA' &&
        actorStats.itemPassives.hasSunderedSky &&
        (!actor.sunderedSkyCooldowns[target.slotId] ||
          currentTime >= (actor.sunderedSkyCooldowns[target.slotId] ?? 0))

      let shojinMultiplier = 1.0
      if (actorStats.itemPassives.hasSpearOfShojin) {
        const shojinIdx = (actor.slot.items || []).findIndex(
          (it) =>
            it &&
            (it.name.toLowerCase().includes('shojin') || it.id === '3161' || it.id === '223161'),
        )
        const currentStacks =
          shojinIdx !== -1 && actor.slot.itemStacks?.[shojinIdx] !== undefined
            ? actor.slot.itemStacks[shojinIdx]!
            : 4
        shojinMultiplier = 1 + currentStacks * 0.03
      }

      const isBloodsongActive = (actor.bloodsongActiveTargets[target.slotId] ?? 0) > currentTime

      // Calculate spell / attack damage via spellCalculatorService
      const spellRes = calculateSpellDamage({
        champion: actor.slot.champion,
        action,
        spellRanks: actor.slot.spellRanks,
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
          adaptiveType:
            actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
            actor.slot.champion?.tags?.includes('Mage')
              ? 'AP'
              : 'AD',
          healShieldPower: actorStats.healShieldPower || 0,
        },
        defender: {
          currentHp: target.currentHp,
          maxHp: target.maxHp,
          armor:
            target.baseArmor +
            (target.aftershockActiveEndTime > currentTime
              ? Math.round(35 + target.baseBonusArmor * 0.8)
              : 0),
          mr:
            Math.max(0, target.baseMr - (target.malignanceShredDuration > 0 ? 10 : 0)) +
            (target.aftershockActiveEndTime > currentTime ? Math.round(35 + 20 * 0.8) : 0),
          blackCleaverStacks: target.blackCleaverStacks,
          vileDecayStacks: target.vileDecayStacks,
        },
        options: {
          aatroxQSeq,
          hasAbyssalMask: actorStats.itemPassives.hasAbyssalMask,
          hasCoupDeGrace,
          hasLastStand,
          hasCutDown,
          hasInfinityEdge: actorStats.itemPassives.hasInfinityEdge,
          hasRanduins: targetPassives.hasRanduinsOmen,
          isGuaranteedCrit: isSunderedSkyReady,
          shojinMultiplier,
          hasBloodsong: Boolean(isBloodsongActive),
        },
      })

      if (isAbility && shojinMultiplier > 1) {
        badges.push(`Shojin (+${Math.round((shojinMultiplier - 1) * 100)}%)`)
      }
      if (isBloodsongActive) {
        badges.push('Bloodsong (+10%)')
      }

      if (spellRes.isCoupDeGraceProc) badges.push('🗡️ CdG (+8%)')
      if (spellRes.isCutDownProc) badges.push('🩸 Cut Down (+8%)')
      if (spellRes.lastStandBonusPct && spellRes.lastStandBonusPct > 0)
        badges.push(`🛡️ Last Stand (+${spellRes.lastStandBonusPct}%)`)

      if (spellRes.isUtilityOrShield && spellRes.shieldAmount && spellRes.shieldAmount > 0) {
        actor.currentShield += spellRes.shieldAmount
        badges.push(`🛡️ Shield (+${spellRes.shieldAmount})`)
      }

      let finalHitDmg = Math.round(spellRes.rawDmg * spellRes.hitMult)

      // PtA Exposure 8% amp
      if (ptaState.exposed) {
        finalHitDmg = Math.round(finalHitDmg * 1.08)
      }

      // Lethal Tempo Max-Stacks On-Hit Damage
      let ltOnHit = 0
      if (hasLethalTempo && action === 'AA' && actor.lethalTempoStacks >= 6) {
        const baseOnHit = 6 + (actor.level - 1) * (24 / 17)
        ltOnHit = Math.round(baseOnHit * spellRes.physMult)
        finalHitDmg += ltOnHit
        badges.push('⚡ LT Max')
      }

      // Blade of the Ruined King (Bork) On-Hit
      if (action === 'AA' && actorStats.itemPassives.hasBork) {
        const borkPct = isMelee ? 0.1 : 0.06
        const borkRaw = Math.max(15, target.currentHp * borkPct)
        const borkDmg = Math.round(borkRaw * spellRes.physMult)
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
        const shockDmg = Math.round(shockRaw * spellRes.physMult)
        finalHitDmg += shockDmg
        if (shockDmg > 0) badges.push('💧 Muramana')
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
        const ludenDmg = Math.round(ludenRaw * spellRes.magicMult)
        finalHitDmg += ludenDmg
        badges.push("💥 Luden's")
      }

      // Nashor's Tooth On-Hit
      if (action === 'AA' && actorStats.itemPassives.hasNashors) {
        const nashorRaw = 15 + actorStats.ap * 0.15
        const nashorDmg = Math.round(nashorRaw * spellRes.magicMult)
        finalHitDmg += nashorDmg
        badges.push('🦷 Nashor')
      }

      // Guinsoo's Rageblade On-Hit
      if (action === 'AA' && actorStats.itemPassives.hasGuinsoo) {
        const guinsooRaw = 30
        const guinsooDmg = Math.round(guinsooRaw * spellRes.magicMult)
        finalHitDmg += guinsooDmg
        badges.push('⚔️ Guinsoo')
      }

      // Hextech Gunblade Lightning Bolt
      if (isAbility && actorStats.itemPassives.hasGunblade) {
        const gunbladeRaw = 150 + actor.level * 5 + actorStats.ap * 0.3
        const gunbladeDmg = Math.round(gunbladeRaw * spellRes.magicMult)
        finalHitDmg += gunbladeDmg
        badges.push('⚡ Gunblade')
      }

      // Hextech Rocketbelt Supersonic
      if (isAbility && actorStats.itemPassives.hasRocketbelt) {
        const rocketRaw = 125 + actorStats.ap * 0.15
        const rocketDmg = Math.round(rocketRaw * spellRes.magicMult)
        finalHitDmg += rocketDmg
        badges.push('🚀 Rocketbelt')
      }

      // Dusk and Dawn Spellblade
      if (action === 'AA' && actorStats.itemPassives.hasDuskAndDawn) {
        const ddRaw = actorStats.baseAd * 1.0 + actorStats.ap * 0.5
        const ddDmg = Math.round(ddRaw * spellRes.magicMult)
        finalHitDmg += ddDmg
        badges.push('🌅 Dusk & Dawn')
      }

      // Imperial Mandate Command
      if (isAbility && actorStats.itemPassives.hasImperialMandate) {
        const mandateRaw = 60 + actor.level * 3.5
        const mandateDmg = Math.round(mandateRaw * spellRes.magicMult)
        finalHitDmg += mandateDmg
        badges.push('👑 Mandate')
      }

      // Ardent Censer Sanctify On-Hit
      if (action === 'AA' && actorStats.itemPassives.hasArdentCenser) {
        const ardentRaw = 20
        const ardentDmg = Math.round(ardentRaw * spellRes.magicMult)
        finalHitDmg += ardentDmg
        badges.push('✨ Ardent')
      }

      // Echoes of Helia Soul Siphon
      if (isAbility && actorStats.itemPassives.hasEchoesOfHelia) {
        const heliaRaw = 60 + actor.level * 3
        const heliaDmg = Math.round(heliaRaw * spellRes.magicMult)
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
        const healMult = (actorStats.itemPassives.hasSpiritVisage ? 1.25 : 1.0) * hspMult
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
        const hsDmg = Math.round(hsRaw * spellRes.physMult)
        finalHitDmg += hsDmg
        badges.push(`Heartsteel (+${hsDmg})`)
      }

      // Titanic Hydra Cleave
      if (action === 'AA' && actorStats.itemPassives.hasTitanicHydra) {
        const titanicRaw = actorStats.maxHp * 0.015
        const titanicDmg = Math.round(titanicRaw * spellRes.physMult)
        finalHitDmg += titanicDmg
        badges.push('Titanic Hydra')
      }

      // Statikk Shiv Electrospark
      if (action === 'AA' && actorStats.itemPassives.hasStatikk) {
        const statikkDmg = Math.round(90 * spellRes.magicMult)
        finalHitDmg += statikkDmg
        badges.push('Statikk Shiv')
      }

      // Rapid Firecannon Energized
      if (action === 'AA' && actorStats.itemPassives.hasRapidFirecannon) {
        const rfcDmg = Math.round(60 * spellRes.magicMult)
        finalHitDmg += rfcDmg
        badges.push('Rapid Firecannon')
      }

      // Wit's End Fray
      if (action === 'AA' && actorStats.itemPassives.hasWitsEnd) {
        const witsDmg = Math.round(45 * spellRes.magicMult)
        finalHitDmg += witsDmg
        badges.push("Wit's End")
      }

      // Runaan's Hurricane Wind's Fury
      if (action === 'AA' && actorStats.itemPassives.hasRunaans) {
        const secTargets = oppAlive.filter((o) => o.slotId !== target.slotId).slice(0, 2)
        secTargets.forEach((sec) => {
          const secDmg = Math.round(actorStats.ad * 0.55 * spellRes.physMult)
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
        })
      }

      // Navori Flickerblade Transcendence
      if (action === 'AA' && actorStats.itemPassives.hasNavori) {
        ;(['Q', 'W', 'E'] as const).forEach((spk) => {
          if (actor.spellCooldowns[spk] > currentTime) {
            const rem = actor.spellCooldowns[spk] - currentTime
            actor.spellCooldowns[spk] = currentTime + rem * 0.85
          }
        })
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
        const ecl = actor.eclipseHitCount[target.slotId]!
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
              const eclDmg = Math.round(eclRaw * spellRes.physMult)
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
          const bsDmg = Math.round(bsRaw * spellRes.physMult)
          finalHitDmg += bsDmg
          actor.bloodsongActiveTargets[target.slotId] = currentTime + 6.0
          badges.push('Bloodsong')
        }
      }

      // Zaz'Zak's Realmspike Void Explosion
      if (isAbility && actorStats.itemPassives.hasZazZaks) {
        const zazRaw = 70 + actorStats.ap * 0.2 + target.maxHp * 0.04
        const zazDmg = Math.round(zazRaw * spellRes.magicMult)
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
        if (!actor.hullbreakerHitCount) actor.hullbreakerHitCount = {}
        actor.hullbreakerHitCount[target.slotId] =
          ((actor.hullbreakerHitCount[target.slotId] || 0) + 1) % 5
        if (actor.hullbreakerHitCount[target.slotId] === 0) {
          const bMult = isMelee ? 1.4 : 0.7
          const hpMult = isMelee ? 0.035 : 0.0175
          const hbRaw = actorStats.baseAd * bMult + actorStats.maxHp * hpMult
          const hbDmg = Math.round(hbRaw * spellRes.physMult)
          finalHitDmg += hbDmg
          badges.push(`⚓ Hullbreaker (+${hbDmg})`)
        }
      }

      // Dead Man's Plate Shipwrecker on AA
      if (
        action === 'AA' &&
        actorStats.itemPassives.hasDeadMansPlate &&
        !actor.deadMansDischarged
      ) {
        actor.deadMansDischarged = true
        const dmpRaw = 150 + actorStats.baseAd * 1.0
        const dmpDmg = Math.round(dmpRaw * spellRes.physMult)
        finalHitDmg += dmpDmg
        badges.push(`Shipwrecker (+${dmpDmg})`)
      }

      // Stormrazor Bolt on AA
      if (action === 'AA' && actorStats.itemPassives.hasStormrazor && !actor.stormrazorDischarged) {
        actor.stormrazorDischarged = true
        const srDmg = Math.round(100 * spellRes.magicMult)
        finalHitDmg += srDmg
        badges.push(`Stormrazor (+${srDmg})`)
      }

      // Recurve Bow Steadfast on-hit
      if (action === 'AA' && actorStats.itemPassives.hasRecurveBow) {
        const rbDmg = Math.round(15 * spellRes.physMult)
        finalHitDmg += rbDmg
        badges.push('Recurve Bow (+15)')
      }

      // Hextech Alternator Revved on ability
      if (
        isAbility &&
        actorStats.itemPassives.hasHextechAlternator &&
        !actor.alternatorDischarged
      ) {
        actor.alternatorDischarged = true
        const altRaw = 50 + (actor.level - 1) * (75 / 17)
        const altDmg = Math.round(altRaw * spellRes.magicMult)
        finalHitDmg += altDmg
        badges.push(`Alternator (+${altDmg})`)
      }

      // Tiamat Cleave on AA
      if (action === 'AA' && actorStats.itemPassives.hasTiamat) {
        const cleaveMult = isMelee ? 0.4 : 0.2
        const tiamatDmg = Math.round(actorStats.ad * cleaveMult * spellRes.physMult)
        finalHitDmg += tiamatDmg
        badges.push(`Tiamat Cleave (+${tiamatDmg})`)
      }

      // Stridebreaker Breaking Shockwave
      if (action === 'AA' && actorStats.itemPassives.hasStridebreaker && !actor.stridebreakerUsed) {
        actor.stridebreakerUsed = true
        const sbDmg = Math.round(actorStats.ad * 0.8 * spellRes.physMult)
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
        if (madnessBonus > 0) badges.push(`Madness (+${Math.round(madnessBonus * 100)}%)`)
      }

      // Redemption Intervention
      if (isAbility && actorStats.itemPassives.hasRedemption && !actor.redemptionUsed) {
        actor.redemptionUsed = true
        const sameSide = Object.values(ctx.participants).filter(
          (p) => p.side === actor.side && !p.isKo,
        )
        const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
        const rHeal = Math.round((200 + (actor.level - 1) * (200 / 17)) * hspMult)
        sameSide.forEach((ally) => {
          ally.currentHp = Math.min(ally.maxHp, ally.currentHp + rHeal)
        })
        const rTrueDmg = Math.round(target.maxHp * 0.1)
        finalHitDmg += rTrueDmg
        badges.push(`Redemption (+${rHeal} Heal / ${rTrueDmg} True Dmg)`)
      }

      // Mikael's Blessing Cleanse & Heal
      if (isAbility && actorStats.itemPassives.hasMikaelsBlessing && !actor.mikaelsUsed) {
        actor.mikaelsUsed = true
        const sameSide = Object.values(ctx.participants).filter(
          (p) => p.side === actor.side && !p.isKo,
        )
        const lowestAlly = sameSide.sort((a, b) => a.currentHp / a.maxHp - b.currentHp / b.maxHp)[0]
        if (lowestAlly) {
          const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
          const mHeal = Math.round(
            (100 + (actor.level - 1) * (100 / 17) + lowestAlly.maxHp * 0.1) * hspMult,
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
        const hungerHeal = Math.round(actor.maxHp * 0.02)
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + hungerHeal)
        badges.push(`Endless Hunger (+${hungerHeal})`)
      }
      if (action === 'AA' && actorStats.itemPassives.hasBastionbreaker) {
        badges.push('Bastionbreaker')
      }
      if (action === 'AA' && actorStats.itemPassives.hasFiendhunterBolts) {
        finalHitDmg += Math.round(actorStats.ad * 0.3 * spellRes.physMult)
        badges.push('Fiendhunter Bolt')
      }
      if (action === 'AA' && actorStats.itemPassives.hasHexopticsC44) {
        finalHitDmg += Math.round(40 * spellRes.magicMult)
        badges.push('Hexoptics (+40)')
      }

      // Conqueror Max Stacks Vamp Heal
      if (hasConqueror && actor.conquerorStacks >= 12) {
        const vampPct = isMelee ? 0.08 : 0.05
        const vampHeal = Math.round(finalHitDmg * vampPct)
        if (vampHeal > 0) {
          actor.currentHp = Math.min(actor.maxHp, actor.currentHp + vampHeal)
          badges.push(`⚔️ Conq Vamp (+${vampHeal})`)
        }
      }

      // Arcane Comet
      if (hasComet && isAbility) {
        if (currentTime >= actor.cometCooldown) {
          const cometBase = 30 + (actor.level - 1) * (100 / 17)
          const isAp =
            actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
            actor.slot.champion?.tags?.includes('Mage')
          const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
          const cometRaw = cometBase + (isAp ? actorStats.ap * 0.05 : bonusAd * 0.1)
          const cometDmg = Math.round(cometRaw * (isAp ? spellRes.magicMult : spellRes.physMult))
          finalHitDmg += cometDmg
          const cometCd = Math.max(8, 20 - (actor.level - 1) * (12 / 17))
          actor.cometCooldown = currentTime + cometCd
          badges.push(`☄️ Arcane Comet (+${cometDmg})`)
        } else {
          actor.cometCooldown = Math.max(currentTime, actor.cometCooldown - 2.0)
        }
      }

      // Summon Aery
      if (hasAery && (actor.aeryAvailable || currentTime >= actor.aeryReturnTime)) {
        const isAp =
          actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
          actor.slot.champion?.tags?.includes('Mage')
        const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
        const aeryBase = 10 + (actor.level - 1) * (40 / 17)
        const aeryRaw = aeryBase + (isAp ? actorStats.ap * 0.1 : bonusAd * 0.15)
        const aeryDmg = Math.round(aeryRaw * (isAp ? spellRes.magicMult : spellRes.physMult))
        finalHitDmg += aeryDmg
        actor.aeryAvailable = false
        actor.aeryReturnTime = currentTime + 2.0
        badges.push(`🕊️ Aery (+${aeryDmg})`)
      }

      // Phase Rush
      if (hasPhaseRush && ['Q', 'W', 'E', 'R', 'P', 'AA'].includes(action)) {
        if (currentTime >= actor.phaseRushCooldown) {
          actor.phaseRushHits = (actor.phaseRushHits || 0) + 1
          if (actor.phaseRushHits >= 3) {
            actor.phaseRushHits = 0
            actor.phaseRushCooldown = currentTime + (isMelee ? 15 : 25)
            badges.push('💨 Phase Rush (+MS)')
          }
        }
      }

      // Fleet Footwork
      if (hasFleet && action === 'AA') {
        if (actor.fleetFootworkReady || currentTime >= actor.fleetFootworkCooldown) {
          actor.fleetFootworkReady = false
          actor.fleetFootworkCooldown = currentTime + 8.0
          const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
          const fleetBase =
            10 + (actor.level - 1) * (120 / 17) + bonusAd * 0.1 + actorStats.ap * 0.05
          const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
          const fleetHeal = Math.round(fleetBase * (isMelee ? 1.0 : 0.6) * hspMult)
          actor.currentHp = Math.min(actor.maxHp, actor.currentHp + fleetHeal)
          badges.push(`⚡ Fleet (+${fleetHeal})`)
        }
      }

      // Grasp of the Undying
      if (hasGrasp && action === 'AA') {
        if (currentTime >= actor.graspReadyTime) {
          actor.graspReadyTime = currentTime + 4.0
          const dmgPct = isMelee ? 0.035 : 0.021
          const healPct = isMelee ? 0.012 : 0.0072
          const graspRaw = Math.round(actor.maxHp * dmgPct)
          const graspDmg = Math.round(graspRaw * spellRes.magicMult)
          finalHitDmg += graspDmg
          const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
          const graspHeal = Math.round(actor.maxHp * healPct * hspMult)
          actor.currentHp = Math.min(actor.maxHp, actor.currentHp + graspHeal)
          badges.push(`✊ Grasp (+${graspDmg})`)
        }
      }

      // Aftershock
      if (
        hasAftershock &&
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
      if (hasGlacial && isAbility && currentTime >= actor.glacialCooldown) {
        actor.glacialCooldown = currentTime + 25.0
        badges.push('❄️ Glacial Augment (-15% Dmg)')
      }

      // Electrocute Proc
      if (hasElectrocute && ['Q', 'W', 'E', 'R', 'P', 'AA'].includes(action)) {
        if (!target.electrocuteStates[actor.slotId]) {
          target.electrocuteStates[actor.slotId] = { hits: 0, procced: false }
        }
        const eleState = target.electrocuteStates[actor.slotId]!
        if (!eleState.procced) {
          eleState.hits++
          if (eleState.hits >= 3) {
            eleState.procced = true
            const eleBase = 50 + (actor.level - 1) * (140 / 17)
            const isAp = actor.slot.champion?.tags?.includes('Mage')
            const eleDmg = Math.round(
              (eleBase + (isAp ? actorStats.ap * 0.25 : actorStats.ad * 0.4)) *
                (isAp ? spellRes.magicMult : spellRes.physMult),
            )
            finalHitDmg += eleDmg
            badges.push('⚡ Electrocute')
          }
        }
      }

      // Dark Harvest Proc (< 50% HP)
      if (hasDarkHarvest && target.currentHp / target.maxHp <= 0.5) {
        if (!target.darkHarvestProcced[actor.slotId]) {
          target.darkHarvestProcced[actor.slotId] = true
          const userStacks = actor.slot.runeStacks?.darkHarvest ?? actor.slot.darkHarvestStacks ?? 0
          const dhBase = 20 + (actor.level - 1) * (40 / 17) + userStacks * 9
          const isAp =
            actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
            actor.slot.champion?.tags?.includes('Mage')
          const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
          const dhDmg = Math.round(
            (dhBase + (isAp ? actorStats.ap * 0.05 : bonusAd * 0.1)) *
              (isAp ? spellRes.magicMult : spellRes.physMult),
          )
          finalHitDmg += dhDmg
          badges.push(
            userStacks > 0
              ? `💀 Dark Harvest (${userStacks}x) (+${dhDmg})`
              : `💀 Dark Harvest (+${dhDmg})`,
          )
        }
      }

      // Cheap Shot Proc
      if (hasCheapShot && currentTime >= actor.cheapShotCooldown) {
        const csDmg = Math.round(10 + (actor.level - 1) * (35 / 17))
        finalHitDmg += csDmg
        actor.cheapShotCooldown = currentTime + 4.0
        badges.push(`🎯 Cheap Shot (+${csDmg})`)
      }

      // Taste of Blood Proc
      if (hasTasteOfBlood && currentTime >= actor.tasteOfBloodCooldown) {
        const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
        const tobBase = 16 + (actor.level - 1) * (24 / 17) + bonusAd * 0.1 + actorStats.ap * 0.05
        const hspMult = 1 + (actorStats.healShieldPower || 0) / 100
        const tobHeal = Math.round(tobBase * hspMult)
        actor.currentHp = Math.min(actor.maxHp, actor.currentHp + tobHeal)
        actor.tasteOfBloodCooldown = currentTime + 20.0
        badges.push(`🩸 Taste of Blood (+${tobHeal})`)
      }

      // Sudden Impact Proc
      if (hasSuddenImpact && currentTime >= actor.suddenImpactCooldown) {
        const siDmg = Math.round(20 + (actor.level - 1) * (60 / 17))
        finalHitDmg += siDmg
        actor.suddenImpactCooldown = currentTime + 10.0
        badges.push(`🗡️ Sudden Impact (+${siDmg})`)
      }

      // Scorch Proc
      if (hasScorch && isAbility && currentTime >= actor.scorchCooldown) {
        const scorchBase = 20 + (actor.level - 1) * (20 / 17)
        const scorchDmg = Math.round(scorchBase * spellRes.magicMult)
        finalHitDmg += scorchDmg
        actor.scorchCooldown = currentTime + 10.0
        badges.push(`🔥 Scorch (+${scorchDmg})`)
      }

      // Shield Bash Proc
      if (hasShieldBash && actor.currentShield > 0 && action === 'AA') {
        const bonusHp = Math.max(0, actor.maxHp - actor.baseHp)
        const sbBase =
          5 + (actor.level - 1) * (25 / 17) + bonusHp * 0.015 + actor.currentShield * 0.085
        const isAp =
          actorStats.ap > Math.max(0, actorStats.ad - actorStats.baseAd) ||
          actor.slot.champion?.tags?.includes('Mage')
        const sbDmg = Math.round(sbBase * (isAp ? spellRes.magicMult : spellRes.physMult))
        finalHitDmg += sbDmg
        badges.push(`🛡️ Shield Bash (+${sbDmg})`)
      }

      // Font of Life Proc
      if (hasFontOfLife && ['Q', 'W', 'E', 'R'].includes(action)) {
        const allies = Object.values(ctx.participants).filter(
          (p) => p.side === actor.side && !p.isKo && p.slotId !== actor.slotId,
        )
        if (allies.length > 0) {
          const folHeal = Math.round(10 + (actor.level - 1) * (60 / 17) + actor.maxHp * 0.01)
          const ally = allies[0]!
          ally.currentHp = Math.min(ally.maxHp, ally.currentHp + folHeal)
          badges.push(`🌿 Font of Life (+${folHeal})`)
        }
      }

      // Axiom Arcanist Proc
      if (hasAxiom && action === 'R') {
        badges.push('🌌 Axiom Arcanist')
      }

      finalHitDmg += ptaProcDmg

      // Apply direct damage
      let actionLabel: string = action
      if (actor.slot.champion?.id === 'Aatrox' && action === 'Q') {
        actionLabel = `Q${aatroxQSeq} (Sweetspot)`
      }

      let totalHitDmg = finalHitDmg

      // Seraphine Stage Presence (Echo): second cast is combined into this single action
      if (isSeraphine && isEcho && ['Q', 'E'].includes(action)) {
        if (action === 'Q') {
          const remainingHpAfterHit1 = Math.max(1, target.currentHp - finalHitDmg)
          const echoSpellRes = calculateSpellDamage({
            champion: actor.slot.champion,
            action: 'Q',
            spellRanks: actor.slot.spellRanks,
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
          totalHitDmg += Math.round(echoSpellRes.rawDmg * echoSpellRes.hitMult)
        } else if (action === 'E') {
          totalHitDmg += finalHitDmg
        }
      }

      applyDamageToTarget(
        ctx,
        actor,
        target,
        totalHitDmg,
        spellRes.dmgType,
        actionLabel,
        currentTime,
        false,
        badges,
      )

      // --- APPLY / REFRESH REAL-TIME CONTINUOUS DOT EFFECTS ---

      // 1. Liandry's Torment Burn (3s, 2% max HP / s, 1% per 0.5s tick)
      if (isAbility && actorStats.itemPassives.hasLiandrys) {
        const tickDmg = (target.maxHp * 0.02) / 2
        applyOrRefreshDoT(
          actor,
          target,
          'liandrys',
          "Liandry's Torment Burn",
          'magic',
          3.0,
          0.5,
          tickDmg,
          currentTime,
        )
      }

      // 2. Blackfire Torch Burn (Baleful Blaze: 60 + 6% AP total over 3s = 10 + 1% AP per 0.5s tick)
      // Multi-user: can stack on target when applied by different users.
      // Same user:
      // - Simultaneous casts (at the same time t) do not duplicate the burn or proc (stays 6 ticks).
      // - Recasting while already burning refreshes duration to 2.6s from recast time without duplicate proc,
      //   extending periodic ticks (e.g. 7 ticks if recast at 0.5s).
      if (isAbility && actorStats.itemPassives.hasBlackfireTorch) {
        const tickDmg = (60 + actorStats.ap * 0.06) / 6
        const existingDot = target.activeDoTs.find(
          (d) =>
            d.type === 'blackfire' && d.sourceSlotId === actor.slotId && d.remainingDuration > 0,
        )

        if (!existingDot) {
          const magicMult = computeMitigationMultiplier(
            target.baseMr,
            target.malignanceShredDuration > 0 ? 10 : 0,
            target.vileDecayStacks * 0.075,
            actorStats.magicPenPercent / 100,
            actorStats.magicPenFlat,
          )
          const firstTickMitigated = Math.max(1, Math.round(tickDmg * magicMult))

          // 1st tick applied immediately on initial application
          applyDamageToTarget(
            ctx,
            actor,
            target,
            firstTickMitigated,
            'magic',
            'Blackfire Torch Burn (Proc)',
            currentTime,
            true,
          )

          // Remaining 5 ticks over next 2.5s
          applyOrRefreshDoT(
            actor,
            target,
            'blackfire',
            'Blackfire Torch Burn',
            'magic',
            2.6,
            0.5,
            tickDmg,
            currentTime,
          )
        } else {
          // Recast while already burning:
          // If recast occurs after initial cast (currentTime > 0.05, e.g. 0.1s, 0.2s, 0.4s),
          // refresh duration to 3.0s from currentTime to extend the burn and ensure subsequent ticks fire
          if (currentTime > 0.05) {
            existingDot.remainingDuration = Math.max(existingDot.remainingDuration, 3.0)
          }
          existingDot.rawDamagePerTick = tickDmg
        }
      }

      // 3. Malignance Hatefog Pool (on Ultimate R, 3s, 60 + 5% AP per sec, ticks every 0.5s)
      if (action === 'R' && actorStats.itemPassives.hasMalignance) {
        const tickDmg = (60 + actorStats.ap * 0.05) / 2
        applyOrRefreshDoT(
          actor,
          target,
          'malignance',
          'Malignance Hatefog',
          'magic',
          3.0,
          0.5,
          tickDmg,
          currentTime,
        )
        target.malignanceShredDuration = 3.0
      }

      // 4. Deathfire Touch Keystone Burn
      // Damaging a champion with an ability burns them for 3 - 12 based on level (+2.5% AP) (+7% bonus AD) magic damage per second.
      // After burning for 3 seconds, the damage of the burn increases by 75% while they remain on fire.
      // Duration: Single Target: 4s | Area of Effect: 2s | Damage over Time: 1s
      if (isAbility && hasDeathfireTouch && !spellRes.isUtilityOrShield) {
        const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
        const dftBase = 3 + (actor.level - 1) * (9 / 17)
        const dftPerSec = dftBase + actorStats.ap * 0.025 + bonusAd * 0.07
        const isAoE =
          finalTargets.length > 1 ||
          (actor.slot.champion?.id === 'Seraphine' && ['Q', 'E', 'R'].includes(action))
        const dftDuration = isAoE ? 2.0 : 4.0
        const tickInterval = 0.5
        const tickDmg = dftPerSec * tickInterval
        applyOrRefreshDoT(
          actor,
          target,
          'deathfire_touch',
          'Deathfire Touch Burn',
          'magic',
          dftDuration,
          tickInterval,
          tickDmg,
          currentTime,
        )
      }

      // 4. Red Buff Burn (on AA, 3s true damage)
      const buffs = actor.side === 'blue' ? ctx.attackerBuffs : ctx.defenderBuffs
      if (action === 'AA' && buffs?.red) {
        const totalBurn = calculateRedBuffBurn(actor.level)
        const tickDmg = totalBurn / 3
        applyOrRefreshDoT(
          actor,
          target,
          'red_buff',
          'Red Buff Burn',
          'true',
          3.0,
          1.0,
          tickDmg,
          currentTime,
        )
      }

      // 5. Elder Dragon Burn (on any hit, 3s true damage)
      if (buffs?.elder) {
        const totalBurn = calculateElderBurn(actor.level)
        const tickDmg = totalBurn / 3
        applyOrRefreshDoT(
          actor,
          target,
          'elder_buff',
          'Elder Dragon Burn',
          'true',
          3.0,
          1.0,
          tickDmg,
          currentTime,
        )
      }

      // 6. Champion Specific Passives / DoTs
      // Darius Hemorrhage Bleed
      if (actor.slot.champion?.id === 'Darius' && ['Q', 'W', 'E', 'R', 'AA'].includes(action)) {
        const bonusAd = Math.max(0, actorStats.ad - actorStats.baseAd)
        const bleedPerSec = (13 + actor.level * 1.5 + 0.3 * bonusAd) / 5
        applyOrRefreshDoT(
          actor,
          target,
          'darius_bleed',
          'Darius Hemorrhage Bleed',
          'physical',
          5.0,
          1.0,
          bleedPerSec,
          currentTime,
          5,
        )
        // Check 5 stacks Noxian Might
        const dariusDot = target.activeDoTs.find(
          (d) => d.type === 'darius_bleed' && d.sourceSlotId === actor.slotId,
        )
        if (dariusDot && dariusDot.stacks >= 5 && !actor.noxianMight) {
          actor.noxianMight = true
        }
      }

      // Teemo Toxic Shot Poison
      if (actor.slot.champion?.id === 'Teemo' && action === 'AA') {
        const poisonPerSec = 6 + 0.1 * actorStats.ap
        applyOrRefreshDoT(
          actor,
          target,
          'teemo_poison',
          'Teemo Toxic Poison',
          'magic',
          4.0,
          1.0,
          poisonPerSec,
          currentTime,
        )
      }

      // Brand Blaze Burn (2% max HP over 4s = 0.5% max HP / s)
      if (actor.slot.champion?.id === 'Brand' && isAbility) {
        const blazePerSec = target.maxHp * 0.005
        applyOrRefreshDoT(
          actor,
          target,
          'brand_blaze',
          'Brand Blaze Burn',
          'magic',
          4.0,
          1.0,
          blazePerSec,
          currentTime,
          3,
        )
        // Brand 3-stack explosion
        const brandDot = target.activeDoTs.find(
          (d) => d.type === 'brand_blaze' && d.sourceSlotId === actor.slotId,
        )
        if (brandDot && brandDot.stacks >= 3) {
          brandDot.stacks = 0 // Detonates
          const boomDmg = Math.round(
            (target.maxHp * (0.09 + (actor.level - 1) * 0.002) + actorStats.ap * 0.02) *
              spellRes.magicMult,
          )
          applyDamageToTarget(
            ctx,
            actor,
            target,
            boomDmg,
            'magic',
            '💥 Brand Blaze Explosion',
            currentTime,
            false,
            ['3-Stack Blaze'],
          )
        }
      }

      // Cassiopeia Noxious Blast Poison
      if (actor.slot.champion?.id === 'Cassiopeia' && action === 'Q') {
        const qDmgPerSec = (75 + actorStats.ap * 0.9) / 3
        applyOrRefreshDoT(
          actor,
          target,
          'cassiopeia_poison',
          'Cassiopeia Noxious Poison',
          'magic',
          3.0,
          1.0,
          qDmgPerSec,
          currentTime,
        )
      }

      // Twitch Deadly Venom
      if (actor.slot.champion?.id === 'Twitch' && action === 'AA') {
        const venomPerSec = 1 + actor.level * 0.4 + 0.03 * actorStats.ap
        applyOrRefreshDoT(
          actor,
          target,
          'twitch_venom',
          'Twitch Deadly Venom',
          'true',
          6.0,
          1.0,
          venomPerSec,
          currentTime,
          6,
        )
      }

      // Malzahar Malefic Visions
      if (actor.slot.champion?.id === 'Malzahar') {
        if (action === 'E') {
          const visionsPerSec = (80 + actorStats.ap * 0.8) / 4
          applyOrRefreshDoT(
            actor,
            target,
            'malzahar_visions',
            'Malzahar Malefic Visions',
            'magic',
            4.0,
            0.5,
            visionsPerSec / 2,
            currentTime,
          )
        } else if (['Q', 'R'].includes(action)) {
          const existingE = target.activeDoTs.find(
            (d) => d.type === 'malzahar_visions' && d.sourceSlotId === actor.slotId,
          )
          if (existingE) {
            existingE.remainingDuration = 4.0 // Refreshes duration on Q or R
          }
        }
      }
    })
  }

  // Execute cast on targets (single unified action, handles Seraphine Echo amplification if isEchoCast)
  executeCastOnTargets(isEchoCast)

  // Seraphine Harmony Notes Discharge on AA
  if (isSeraphine && action === 'AA' && actor.seraphineNotes > 0) {
    const notesToUse = actor.seraphineNotes
    actor.seraphineNotes = 0
    const primaryTarget = finalTargets[0]
    if (primaryTarget && !primaryTarget.isKo) {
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
  }

  // Jarvan IV Martial Cadence On-Hit on AA (8% current HP physical damage, 6s cooldown per target)
  if (actor.slot.champion?.id === 'JarvanIV' && action === 'AA') {
    const primaryTarget = finalTargets[0]
    if (primaryTarget && !primaryTarget.isKo) {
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
  }

  // Aatrox Deathbringer Stance On-Hit on AA (4%-12% max HP physical damage + heal, 15s cooldown)
  if (actor.slot.champion?.id === 'Aatrox' && action === 'AA') {
    const primaryTarget = finalTargets[0]
    if (primaryTarget && !primaryTarget.isKo) {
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
}
