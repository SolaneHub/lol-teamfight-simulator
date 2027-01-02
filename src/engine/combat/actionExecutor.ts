import { calculateElderBurn, calculateRedBuffBurn } from '@/engine/formulas/monsterService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import {
  applyBrandConflagrationSpread,
  applyBrandPyroclasmBounces,
  applyCassiopeiaTwinFangHeal,
  applyFioraGrandChallenge,
  applyGarenArmorShred,
  applyKaisaPlasmaStacks,
  applyKogMawShred,
  applySeraphineEchoHit,
  applyVayneSilverBoltsHit,
  applyZedDeathMark,
  computeTwitchContaminateBonus,
  expireKaisaShield,
  getAatroxWorldEnderAdMultiplier,
  getDariusPassiveArmorPenPct,
  getMalphiteBonusArmorMultiplier,
  getMalzaharNullZoneRawTick,
  getMalzaharVoidlingCount,
  getMalzaharVoidlingRawDamage,
  getRivenUltAdMultiplier,
  getTargetExtraArmorShredPct,
  getTargetExtraMrShredPct,
  getTeemoShroomRawTick,
  getTwitchUltBonusAd,
  getVayneUltBonusAd,
  handleAatroxPreCast,
  handleChampionAutoAttackOnHit,
  handleGarenPreCast,
  handleJinxPreCast,
  handleKaisaPreCast,
  handleKhazixPreCast,
  handleKogMawPreCast,
  handleMalphitePreCast,
  handleRivenPreCast,
  handleSeraphinePreCast,
  handleThreshPreCast,
  handleTwitchPreCast,
  handleVaynePreCast,
  handleZedPreCast,
  triggerFioraVital,
} from './championOverrides'
import { applyDamageToTarget } from './damagePipeline'
import { applyOrRefreshDoT } from './dotEngine'
import { applyRuneProcsOnHit, updateActorRuneStacksOnAction } from './keystoneProcs'
import { applyItemOnHitEffects } from './onHitEffects'
import { getLiveStats, getOpposingAliveTargets, getSpellEffectiveCooldown } from './participantInit'
import type { InternalParticipantState, SimulationContext } from './types'

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function executeChampionAction(
  ctx: SimulationContext,
  actor: InternalParticipantState,
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
  targetSlotIds: number[],
  currentTime: number,
): void {
  if (actor.isKo) {
    return
  }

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
  updateActorRuneStacksOnAction(actor, action)
  const hasPtA = actor.runeFlags['hasPtA'] === true
  const hasDeathfireTouch = actor.runeFlags['hasDeathfireTouch'] === true
  const hasCoupDeGrace = actor.runeFlags['hasCoupDeGrace'] === true
  const hasLastStand = actor.runeFlags['hasLastStand'] === true
  const hasCutDown = actor.runeFlags['hasCutDown'] === true

  // Aatrox sequence tracking, passive cooldown reduction & World Ender (R) self-buff
  const { aatroxQSeq, handled: aatroxHandled } = handleAatroxPreCast(
    ctx,
    actor,
    action,
    currentTime,
  )
  if (aatroxHandled) {
    return
  }

  // Apply Aatrox World Ender (+20/32.5/45% Total AD), Riven Blade of the Exile (+20% Total AD),
  // Twitch R (+30/45/60 Bonus AD), & Vayne R (+35/50/65 Bonus AD) if active
  const aatroxAdMult = getAatroxWorldEnderAdMultiplier(actor, currentTime)
  const rivenAdMult = getRivenUltAdMultiplier(actor, currentTime)
  const combinedAdMult = aatroxAdMult * rivenAdMult
  const twitchUltBonusAd = getTwitchUltBonusAd(actor, currentTime)
  const vayneUltBonusAd = getVayneUltBonusAd(actor, currentTime)
  const extraBonusAd = twitchUltBonusAd + vayneUltBonusAd
  const effectiveAd =
    combinedAdMult > 1
      ? Math.round(actorStats.ad * combinedAdMult) + extraBonusAd
      : actorStats.ad + extraBonusAd
  const effectiveActorStats =
    effectiveAd !== actorStats.ad ? { ...actorStats, ad: effectiveAd } : actorStats
  const dariusPassiveArmorPen = getDariusPassiveArmorPenPct(actor)

  // Seraphine Stage Presence & W (Surround Sound)
  const { isEchoCast, handled } = handleSeraphinePreCast(
    ctx,
    actor,
    actorStats,
    action,
    currentTime,
  )
  if (handled) {
    return
  }

  // Riven Runic Blade stack generation, Q1/Q2/Q3 sequence, R1/R2 Blade of the Exile & E (Valor) shield
  const { handled: rivenHandled, rivenQSeq } = handleRivenPreCast(
    ctx,
    actor,
    effectiveActorStats,
    action,
    currentTime,
  )
  if (rivenHandled) {
    return
  }

  // Zed W (Living Shadow): activates 5s shadow window for Q/E mimic hits
  const { handled: zedHandled } = handleZedPreCast(ctx, actor, action, currentTime)
  if (zedHandled) {
    return
  }

  // Garen W (Courage: 30% DR for 4s + temporary shield for 0.75s)
  const { handled: garenHandled } = handleGarenPreCast(ctx, actor, actorStats, action, currentTime)
  if (garenHandled) {
    return
  }

  // Jinx Q (Switcheroo! — Fishbones toggle)
  const { handled: jinxHandled } = handleJinxPreCast(ctx, actor, action, currentTime)
  if (jinxHandled) {
    return
  }

  // Twitch R (Spray and Pray: +30/45/60 Bonus AD for 6s)
  const { handled: twitchHandled } = handleTwitchPreCast(ctx, actor, action, currentTime)
  if (twitchHandled) {
    return
  }

  // Vayne Q (Tumble ready) & R (Final Hour: +35/50/65 Bonus AD)
  const { handled: vayneHandled } = handleVaynePreCast(ctx, actor, action, currentTime)
  if (vayneHandled) {
    return
  }

  // Kog'Maw W (Bio-Arcane Barrage: 8s % max HP on-hit buff)
  const { handled: kogMawHandled } = handleKogMawPreCast(
    ctx,
    actor,
    effectiveActorStats,
    action,
    currentTime,
  )
  if (kogMawHandled) {
    return
  }

  // Kai'Sa R (Killer Instinct: 2s shield)
  const { handled: kaisaHandled } = handleKaisaPreCast(
    ctx,
    actor,
    effectiveActorStats,
    action,
    currentTime,
  )
  if (kaisaHandled) {
    return
  }

  // Kha'Zix R (Void Assault: re-arms Unseen Threat passive)
  const { handled: khazixHandled } = handleKhazixPreCast(ctx, actor, action, currentTime)
  if (khazixHandled) {
    return
  }

  // Malphite W (Thunderclap: 6s empowered AA buff)
  const { handled: malphiteHandled } = handleMalphitePreCast(ctx, actor, action, currentTime)
  if (malphiteHandled) {
    return
  }

  // Thresh W (Dark Passage: 4s shield on self and closest living ally)
  const { handled: threshHandled } = handleThreshPreCast(
    ctx,
    actor,
    effectiveActorStats,
    action,
    currentTime,
  )
  if (threshHandled) {
    return
  }

  // Determine target ctx.participants
  const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
  const validTargets =
    targetSlotIds.length > 0
      ? oppAlive.filter((t) => targetSlotIds.includes(t.slotId))
      : oppAlive.slice(0, 1)
  const finalTargets = validTargets.length > 0 ? validTargets : oppAlive.slice(0, 1)

  // Zed R (Death Mark): marks primary target for 3s; detonates on expiry
  if (actor.slot.champion?.id === 'Zed' && action === 'R') {
    const markTarget = finalTargets[0]
    if (markTarget && !markTarget.isKo) {
      applyZedDeathMark(ctx, actor, markTarget, currentTime)
    }
    return
  }

  // Fiora R (Grand Challenge): marks primary target with 4 vitals for 8s
  if (actor.slot.champion?.id === 'Fiora' && action === 'R') {
    const markTarget = finalTargets[0]
    if (markTarget && !markTarget.isKo) {
      applyFioraGrandChallenge(ctx, actor, markTarget, currentTime)
    }
    return
  }

  const isTargetIsolated =
    actor.slot.champion?.id === 'Khazix' && action === 'Q' && oppAlive.length === 1
  const isAkaliE2 =
    actor.slot.champion?.id === 'Akali' && action === 'E' && actor.akaliE2Ready === true
  if (actor.slot.champion?.id === 'Akali' && action === 'E') {
    actor.akaliE2Ready = !isAkaliE2
  }
  const syndraExtraSpheres =
    actor.slot.champion?.id === 'Syndra' && action === 'R'
      ? Math.min(4, actor.syndraSphereCount ?? 0)
      : 0

  // Helper to execute single cast for all targets (Normal or Echo)
  const executeCastOnTargets = (isEcho: boolean) => {
    let brandSecondaryHandled = false
    for (const target of finalTargets) {
      if (target.isKo) {
        continue
      }

      const badges: string[] = []
      if (isEcho) {
        badges.push('🎶 Echo')
      }

      // Shred stacks (Black Cleaver & Vile Decay)
      if (
        !actor.slot.champion?.tags?.includes('Mage') &&
        actorStats.itemPassives.hasBlackCleaver &&
        target.blackCleaverStacks < 6
      ) {
        target.blackCleaverStacks++
        badges.push(`🪓 BC ${target.blackCleaverStacks}x`)
      }
      if (actorStats.itemPassives.hasBloodletter && target.vileDecayStacks < 4) {
        target.vileDecayStacks++
        badges.push(`🩸 VD ${target.vileDecayStacks}x`)
      }

      // PtA Stacking & Exposure
      let ptaState = target.ptaStates[actor.slotId]
      if (!ptaState) {
        ptaState = { stacks: 0, exposed: false }
        target.ptaStates[actor.slotId] = ptaState
      }

      if (hasPtA && action === 'AA' && !ptaState.exposed) {
        ptaState.stacks++
        if (ptaState.stacks >= 3) {
          ptaState.exposed = true
          badges.push('🎯 PtA EXPOSED')
        } else {
          badges.push(`🎯 PtA ${ptaState.stacks}/3`)
        }
      } else if (ptaState.exposed) {
        badges.push('🎯 PtA +8%')
      }

      const targetPassives = target.itemPassives
      const isSunderedSkyReady =
        action === 'AA' &&
        actorStats.itemPassives.hasSunderedSky &&
        (!actor.sunderedSkyCooldowns[target.slotId] ||
          currentTime >= (actor.sunderedSkyCooldowns[target.slotId] ?? 0))

      let shojinMultiplier = 1.0
      if (actorStats.itemPassives.hasSpearOfShojin) {
        const shojinIdx = actor.slot.items.findIndex(
          (it) =>
            it &&
            (it.name.toLowerCase().includes('shojin') || it.id === '3161' || it.id === '223161'),
        )
        const currentStacks = shojinIdx === -1 ? 4 : (actor.slot.itemStacks?.[shojinIdx] ?? 4)
        shojinMultiplier = 1 + currentStacks * 0.03
      }

      const isBloodsongActive = (actor.bloodsongActiveTargets[target.slotId] ?? 0) > currentTime
      const extraArmorShredPct = getTargetExtraArmorShredPct(target, currentTime)
      const extraMrShredPct = getTargetExtraMrShredPct(target, currentTime)
      expireKaisaShield(target, currentTime)
      const isTargetAblaze =
        actor.slot.champion?.id === 'Brand' &&
        action === 'W' &&
        target.activeDoTs.some(
          (d) =>
            d.type === 'brand_blaze' && d.sourceSlotId === actor.slotId && d.remainingDuration > 0,
        )
      const isJinxFishbones =
        actor.slot.champion?.id === 'Jinx' && action === 'AA' && actor.jinxFishbonesActive === true
      const isTargetPoisoned =
        actor.slot.champion?.id === 'Cassiopeia' &&
        action === 'E' &&
        target.activeDoTs.some(
          (d) =>
            (d.type === 'cassiopeia_poison' ||
              d.type === 'teemo_poison' ||
              d.type === 'twitch_venom') &&
            d.remainingDuration > 0,
        )

      // Calculate spell / attack damage via spellCalculatorService
      const spellRes = calculateSpellDamage({
        champion: actor.slot.champion,
        action,
        ...(actor.slot.spellRanks === undefined ? {} : { spellRanks: actor.slot.spellRanks }),
        attacker: {
          ad: effectiveAd,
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
            actorStats.ap > Math.max(0, effectiveAd - actorStats.baseAd) ||
            actor.slot.champion?.tags?.includes('Mage')
              ? 'AP'
              : 'AD',
          armor: Math.round(actor.baseArmor * getMalphiteBonusArmorMultiplier(actor)),
          healShieldPower: actorStats.healShieldPower || 0,
        },
        defender: {
          currentHp: target.currentHp,
          maxHp: target.maxHp,
          armor:
            Math.round(target.baseArmor * getMalphiteBonusArmorMultiplier(target)) +
            (target.aftershockActiveEndTime > currentTime
              ? Math.round(35 + target.baseBonusArmor * 0.8)
              : 0),
          mr:
            Math.max(0, target.baseMr - (target.malignanceShredDuration > 0 ? 10 : 0)) +
            (target.aftershockActiveEndTime > currentTime
              ? Math.round(35 + target.baseBonusMr * 0.8)
              : 0),
          blackCleaverStacks: target.blackCleaverStacks,
          vileDecayStacks: target.vileDecayStacks,
          ...(extraArmorShredPct > 0 ? { extraArmorShredPct } : {}),
          ...(extraMrShredPct > 0 ? { extraMrShredPct } : {}),
        },
        options: {
          aatroxQSeq,
          ...(isTargetAblaze ? { isTargetAblaze: true } : {}),
          ...(isTargetPoisoned ? { isTargetPoisoned: true } : {}),
          ...(isJinxFishbones ? { isJinxFishbones: true } : {}),
          ...(isTargetIsolated ? { isTargetIsolated: true } : {}),
          ...(isAkaliE2 ? { isAkaliE2: true } : {}),
          ...(actor.slot.champion?.id === 'Syndra' && action === 'R'
            ? { syndraSphereCount: syndraExtraSpheres }
            : {}),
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

      if (isTargetAblaze) {
        badges.push('🔥 Ablaze (+25%)')
      }
      if (isJinxFishbones) {
        badges.push('🚀 Fishbones (+10% AD)')
      }
      if (actor.slot.champion?.id === 'Darius' && action === 'W') {
        badges.push('🪓 Crippling Strike')
      }
      if (actor.slot.champion?.id === 'Garen' && action === 'Q') {
        badges.push('⚔️ Decisive Strike')
      }
      if (isTargetPoisoned) {
        badges.push('🐍 Poisoned Twin Fang')
        applyCassiopeiaTwinFangHeal(actor, effectiveActorStats, currentTime, badges)
      }
      if (actor.slot.champion?.id === 'Ahri' && action === 'W') {
        badges.push('🦊 Fox-Fire (3x Flames)')
      }
      if (isTargetIsolated) {
        badges.push('🟣 Isolated Q')
      }
      if (rivenQSeq > 0) {
        badges.push(`⚔️ Broken Wings (Q${rivenQSeq})`)
      }
      if (isAkaliE2) {
        badges.push('🥷 Shuriken Flip E2')
      }
      if (actor.slot.champion?.id === 'Syndra' && action === 'R') {
        badges.push(`🔮 Unleashed Power (${3 + syndraExtraSpheres}x)`)
      }
      const isMalzaharW = actor.slot.champion?.id === 'Malzahar' && action === 'W'
      const malzaharVoidlingCount = isMalzaharW ? getMalzaharVoidlingCount(actor) : 0
      if (isMalzaharW) {
        badges.push(`👾 Void Swarm (${malzaharVoidlingCount}x)`)
      }

      if (isAbility && shojinMultiplier > 1) {
        badges.push(`Shojin (+${Math.round((shojinMultiplier - 1) * 100)}%)`)
      }
      if (isBloodsongActive) {
        badges.push('Bloodsong (+10%)')
      }

      if (spellRes.isCoupDeGraceProc) {
        badges.push('🗡️ CdG (+8%)')
      }
      if (spellRes.isCutDownProc) {
        badges.push('🩸 Cut Down (+8%)')
      }
      if (spellRes.lastStandBonusPct && spellRes.lastStandBonusPct > 0) {
        badges.push(`🛡️ Last Stand (+${spellRes.lastStandBonusPct}%)`)
      }

      if (spellRes.isUtilityOrShield && spellRes.shieldAmount && spellRes.shieldAmount > 0) {
        actor.currentShield += spellRes.shieldAmount
        badges.push(`🛡️ Shield (+${spellRes.shieldAmount})`)
      }

      const isAhriQ = actor.slot.champion?.id === 'Ahri' && action === 'Q'
      // Ahri Q (Orb of Deception) per-pass formula from spellFormulas.json -> AhriQ.totaldamage
      let ahriQPassRaw = 0
      if (isAhriQ) {
        const qRank =
          actor.slot.spellRanks?.q ??
          (actor.level >= 9 ? 5 : Math.max(1, Math.min(5, Math.ceil(actor.level / 2))))
        const clampedQ = Math.max(1, Math.min(5, qRank))
        const qBase = [35, 60, 85, 110, 135][clampedQ - 1] ?? 35
        ahriQPassRaw = (qBase + 0.5 * effectiveActorStats.ap) * shojinMultiplier
      }
      let finalHitDmg = isAhriQ
        ? Math.round(ahriQPassRaw * spellRes.magicMult)
        : isMalzaharW
          ? Math.round(
              getMalzaharVoidlingRawDamage(actor, effectiveActorStats, malzaharVoidlingCount) *
                shojinMultiplier *
                spellRes.magicMult,
            )
          : Math.round(spellRes.rawDmg * spellRes.hitMult)

      // PtA Exposure 8% amp
      if (ptaState.exposed) {
        finalHitDmg = Math.round(finalHitDmg * 1.08)
      }

      const combinedArmorShred =
        1 - (1 - target.blackCleaverStacks * 0.05) * (1 - extraArmorShredPct)
      const combinedArmorPen = 1 - (1 - actorStats.armorPen / 100) * (1 - dariusPassiveArmorPen)
      const physMult = computeMitigationMultiplier(
        target.baseArmor * getMalphiteBonusArmorMultiplier(target),
        0,
        combinedArmorShred,
        combinedArmorPen,
        actorStats.lethality,
      )
      const combinedMrShred = 1 - (1 - target.vileDecayStacks * 0.075) * (1 - extraMrShredPct)
      const magicMult = computeMitigationMultiplier(
        target.baseMr,
        0,
        combinedMrShred,
        actorStats.magicPenPercent / 100,
        actorStats.magicPenFlat,
      )

      // Item & On-Hit Effects
      finalHitDmg = applyItemOnHitEffects(
        ctx,
        actor,
        target,
        effectiveActorStats,
        action,
        isAbility,
        isMelee,
        isSunderedSkyReady,
        currentTime,
        finalHitDmg,
        physMult,
        magicMult,
        finalTargets,
        oppAlive,
        badges,
      )

      // Rune & Keystone Procs
      finalHitDmg = applyRuneProcsOnHit(
        ctx,
        actor,
        target,
        effectiveActorStats,
        action,
        isAbility,
        currentTime,
        finalHitDmg,
        physMult,
        magicMult,
        badges,
      )

      let totalHitDmg = finalHitDmg

      const actionLabel = action
      if (isEcho) {
        badges.push('🎶 Echo')
      }

      // Seraphine Stage Presence (Echo): second cast is combined into this single action
      totalHitDmg += applySeraphineEchoHit(actor, target, actorStats, action, isEcho, finalHitDmg)

      // Garen E (Judgment): applies -25% armor shred for 6s
      if (actor.slot.champion?.id === 'Garen' && action === 'E') {
        applyGarenArmorShred(target, currentTime)
        badges.push('🛡️ Armor Shred (-25%)')
      }

      // Kog'Maw Q (Caustic Spittle): applies Armor & MR shred for 4s
      if (actor.slot.champion?.id === 'KogMaw' && action === 'Q') {
        const shredPct = applyKogMawShred(actor, target, currentTime)
        badges.push(`🧪 Caustic Shred (-${Math.round(shredPct * 100)}%)`)
      }

      // Twitch E (Contaminate): bonus physical + magic damage per active Deadly Venom stack
      let twitchContaminateMagic = 0
      let twitchVenomStacks = 0
      if (actor.slot.champion?.id === 'Twitch' && action === 'E') {
        const contam = computeTwitchContaminateBonus(
          actor,
          target,
          effectiveActorStats,
          physMult,
          magicMult,
        )
        twitchVenomStacks = contam.stacks
        if (contam.stacks > 0) {
          totalHitDmg += contam.bonusPhysDmg
          twitchContaminateMagic = contam.bonusMagicDmg
          badges.push(`🧪 Contaminate (${contam.stacks}x Venom)`)
        }
      }

      // Ahri Q (Orb of Deception): outbound hit is magic (MR-mitigated); return hit is true damage
      const outboundDmgType = isAhriQ ? 'magic' : spellRes.dmgType

      applyDamageToTarget(
        ctx,
        actor,
        target,
        totalHitDmg,
        outboundDmgType,
        actionLabel,
        currentTime,
        false,
        badges,
      )

      // Twitch E (Contaminate): AP-scaling magic damage component per Deadly Venom stack
      if (twitchContaminateMagic > 0 && !target.isKo) {
        applyDamageToTarget(
          ctx,
          actor,
          target,
          twitchContaminateMagic,
          'magic',
          'E (Contaminate AP)',
          currentTime,
          false,
          [`🧪 ${twitchVenomStacks}x Venom (AP)`],
        )
      }

      // Ahri Q (Orb of Deception): return pass deals true damage equal to single-pass raw damage (unmitigated)
      if (isAhriQ && !target.isKo) {
        const returnTrueDmg = Math.round(ahriQPassRaw)
        if (returnTrueDmg > 0) {
          applyDamageToTarget(
            ctx,
            actor,
            target,
            returnTrueDmg,
            'true',
            'Q (Return)',
            currentTime,
            false,
            ['🔮 Orb Return (True DMG)'],
          )
        }
      }

      // Vayne E (Condemn): applies a Silver Bolts stack
      if (actor.slot.champion?.id === 'Vayne' && action === 'E') {
        applyVayneSilverBoltsHit(ctx, actor, target, currentTime)
      }

      // Kai'Sa W (Void Seeker): applies +2 Plasma stacks (detonates at 5)
      if (actor.slot.champion?.id === 'Kaisa' && action === 'W') {
        applyKaisaPlasmaStacks(ctx, actor, target, effectiveActorStats, currentTime, 2, false)
      }

      // Fiora Passive (Duelist's Dance) / R (Grand Challenge): Vital true damage + heal on Q/AA
      if (actor.slot.champion?.id === 'Fiora' && (action === 'Q' || action === 'AA')) {
        triggerFioraVital(ctx, actor, target, effectiveActorStats, action, currentTime)
      }

      // Akali Passive (Assassin's Mark): hitting an enemy with Q, E, or R primes empowered AA
      if (
        actor.slot.champion?.id === 'Akali' &&
        (action === 'Q' || action === 'E' || action === 'R')
      ) {
        actor.akaliPassiveReady = true
      }

      // Zed Living Shadow mimic: Q (60% of Q damage) and E mimic on primary target while shadow is active
      if (
        actor.slot.champion?.id === 'Zed' &&
        (action === 'Q' || action === 'E') &&
        target === finalTargets[0] &&
        !target.isKo &&
        actor.zedShadowEndTime !== undefined &&
        currentTime <= actor.zedShadowEndTime
      ) {
        const shadowDmg = Math.max(1, Math.round(finalHitDmg * 0.6))
        const shadowLabel = action === 'Q' ? '🥷 Shadow Q' : '🥷 Shadow E'
        applyDamageToTarget(
          ctx,
          actor,
          target,
          shadowDmg,
          'physical',
          shadowLabel,
          currentTime,
          false,
          [shadowLabel],
        )
      }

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

        if (existingDot) {
          // Recast while already burning:
          // If recast occurs after initial cast (currentTime > 0.05, e.g. 0.1s, 0.2s, 0.4s),
          // refresh duration to 3.0s from currentTime to extend the burn and ensure subsequent ticks fire
          if (currentTime > 0.05) {
            existingDot.remainingDuration = Math.max(existingDot.remainingDuration, 3.0)
          }
          existingDot.rawDamagePerTick = tickDmg
        } else {
          const dotMagicMult = computeMitigationMultiplier(
            target.baseMr,
            target.malignanceShredDuration > 0 ? 10 : 0,
            target.vileDecayStacks * 0.075,
            actorStats.magicPenPercent / 100,
            actorStats.magicPenFlat,
          )
          const firstTickMitigated = Math.max(1, Math.round(tickDmg * dotMagicMult))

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
      if (action === 'AA' && buffs.red) {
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
      if (buffs.elder) {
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
        const wasPrimaryAblaze = target.activeDoTs.some(
          (d) =>
            d.type === 'brand_blaze' && d.sourceSlotId === actor.slotId && d.remainingDuration > 0,
        )
        const applyBrandBlazeStack = (
          blazeTarget: InternalParticipantState,
          targetMagicMult: number,
        ): void => {
          const blazePerSec = blazeTarget.maxHp * 0.005
          applyOrRefreshDoT(
            actor,
            blazeTarget,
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
          const brandDot = blazeTarget.activeDoTs.find(
            (d) => d.type === 'brand_blaze' && d.sourceSlotId === actor.slotId,
          )
          if (brandDot && brandDot.stacks >= 3) {
            brandDot.stacks = 0 // Detonates
            const boomDmg = Math.round(
              (blazeTarget.maxHp * (0.09 + (actor.level - 1) * 0.002) + actorStats.ap * 0.02) *
                targetMagicMult,
            )
            applyDamageToTarget(
              ctx,
              actor,
              blazeTarget,
              boomDmg,
              'magic',
              '💥 Brand Blaze Explosion',
              currentTime,
              false,
              ['3-Stack Blaze'],
            )
          }
        }

        applyBrandBlazeStack(target, spellRes.magicMult)

        if (!brandSecondaryHandled && action === 'E' && wasPrimaryAblaze) {
          brandSecondaryHandled = true
          applyBrandConflagrationSpread(
            ctx,
            actor,
            target,
            effectiveActorStats,
            currentTime,
            applyBrandBlazeStack,
          )
        } else if (!brandSecondaryHandled && action === 'R') {
          brandSecondaryHandled = true
          applyBrandPyroclasmBounces(
            ctx,
            actor,
            target,
            effectiveActorStats,
            currentTime,
            applyBrandBlazeStack,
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

      // Teemo Noxious Trap (R): 4s DoT, tick every 1s
      if (actor.slot.champion?.id === 'Teemo' && action === 'R') {
        const shroomTickDmg = getTeemoShroomRawTick(actor, effectiveActorStats)
        applyOrRefreshDoT(
          actor,
          target,
          'teemo_shroom',
          '🍄 Noxious Trap',
          'magic',
          4.05,
          1.0,
          shroomTickDmg,
          currentTime,
        )
      }

      // Malzahar Malefic Visions / Void Swarm stacks / Null Zone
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
          if (action === 'R') {
            const nullZoneTickDmg = getMalzaharNullZoneRawTick(actor, target, effectiveActorStats)
            applyOrRefreshDoT(
              actor,
              target,
              'malzahar_null_zone',
              '🟣 Null Zone',
              'magic',
              5.05,
              0.5,
              nullZoneTickDmg,
              currentTime,
            )
          }
        }
      }
    }
  }

  // Execute cast on targets (single unified action, handles Seraphine Echo amplification if isEchoCast)
  executeCastOnTargets(isEchoCast)

  // Syndra Dark Sphere tracking: Q increments extra spheres (cap 4), R consumes them back to 0
  if (actor.slot.champion?.id === 'Syndra') {
    if (action === 'Q') {
      actor.syndraSphereCount = Math.min(4, (actor.syndraSphereCount ?? 0) + 1)
    } else if (action === 'R') {
      actor.syndraSphereCount = 0
    }
  } else if (actor.slot.champion?.id === 'Malzahar') {
    // Void Swarm stacks: Q/E/R grant a stack (cap 2), W consumes stacks
    if (action === 'W') {
      actor.castCounter = 0
    } else if (action === 'Q' || action === 'E' || action === 'R') {
      actor.castCounter = Math.min(2, actor.castCounter + 1)
    }
  }

  if (action === 'AA') {
    handleChampionAutoAttackOnHit(ctx, actor, finalTargets[0], effectiveActorStats, currentTime)
  }
}
