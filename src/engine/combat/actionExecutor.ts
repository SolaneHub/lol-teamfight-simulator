import { calculateElderBurn, calculateRedBuffBurn } from '@/engine/formulas/monsterService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import {
  applySeraphineEchoHit,
  handleAatroxPreCast,
  handleChampionAutoAttackOnHit,
  handleSeraphinePreCast,
} from './championOverrides'
import { applyDamageToTarget } from './damagePipeline'
import { applyOrRefreshDoT } from './dotEngine'
import { applyRuneProcsOnHit, updateActorRuneStacksOnAction } from './keystoneProcs'
import { applyItemOnHitEffects } from './onHitEffects'
import {
  getCachedItemPassives,
  getLiveStats,
  getOpposingAliveTargets,
  getSpellEffectiveCooldown,
} from './participantInit'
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
  const keystoneName = (actor.slot.primaryKeystone?.name || '').toLowerCase()
  const keystoneId = actor.slot.primaryKeystone?.id
  const hasPtA = keystoneName.includes('press the attack') || keystoneId === 8005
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

  // Aatrox sequence tracking & passive cooldown reduction on abilities
  const aatroxQSeq = handleAatroxPreCast(actor, action)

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

  // Determine target ctx.participants
  const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
  const validTargets =
    targetSlotIds.length > 0
      ? oppAlive.filter((t) => targetSlotIds.includes(t.slotId))
      : oppAlive.slice(0, 1)
  const finalTargets = validTargets.length > 0 ? validTargets : oppAlive.slice(0, 1)

  // Helper to execute single cast for all targets (Normal or Echo)
  const executeCastOnTargets = (isEcho: boolean) => {
    for (const target of finalTargets) {
      if (target.isKo) {
        continue
      }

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
          if (!r) {
            return false
          }
          if (id && r.id === id) {
            return true
          }
          const str = `${r.name || ''} ${r.key || ''}`.toLowerCase()
          return str.includes(match)
        })

      const hasCoupDeGrace = checkActorRune('coup') || checkActorRune('grace')
      const hasLastStand = checkActorRune('last stand') || checkActorRune('laststand')
      const hasCutDown = checkActorRune('cut down') || checkActorRune('cutdown')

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

      const targetPassives = getCachedItemPassives(target.slot.items)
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

      // Calculate spell / attack damage via spellCalculatorService
      const spellRes = calculateSpellDamage({
        champion: actor.slot.champion,
        action,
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

      let finalHitDmg = Math.round(spellRes.rawDmg * spellRes.hitMult)

      // PtA Exposure 8% amp
      if (ptaState.exposed) {
        finalHitDmg = Math.round(finalHitDmg * 1.08)
      }

      const physMult = computeMitigationMultiplier(
        target.baseArmor,
        0,
        target.blackCleaverStacks * 0.05,
        actorStats.armorPen / 100,
        actorStats.lethality,
      )
      const magicMult = computeMitigationMultiplier(
        target.baseMr,
        0,
        target.vileDecayStacks * 0.075,
        actorStats.magicPenPercent / 100,
        actorStats.magicPenFlat,
      )

      // Item & On-Hit Effects
      finalHitDmg = applyItemOnHitEffects(
        ctx,
        actor,
        target,
        actorStats,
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
        actorStats,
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
    }
  }

  // Execute cast on targets (single unified action, handles Seraphine Echo amplification if isEchoCast)
  executeCastOnTargets(isEchoCast)

  if (action === 'AA') {
    handleChampionAutoAttackOnHit(ctx, actor, finalTargets[0], actorStats, currentTime)
  }
}
