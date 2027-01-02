import { calculateMonsterBuffStats, type SideBuffs } from '@/engine/formulas/monsterService'
import { executeChampionAction } from './actionExecutor'
import {
  expireKaisaShield,
  getMalphiteBonusArmorMultiplier,
  getTargetExtraArmorShredPct,
  getTargetExtraMrShredPct,
  processZedDeathMarks,
} from './championOverrides'
import { expireTemporaryShields } from './damagePipeline'
import { processAuraTicks, processTickEffects } from './dotEngine'
import {
  getLiveStats,
  getOpposingAliveTargets,
  getSpellBaseCooldown,
  getSpellEffectiveCooldown,
  initParticipants,
} from './participantInit'
import type {
  ActiveDoT,
  ChampionCombatResult,
  CombatAction,
  CombatLogEvent,
  CombatSimulationInput,
  CombatSimulationResult,
  DoTType,
  InternalParticipantState,
  SimulationContext,
} from './types'

export type {
  ActiveDoT,
  ChampionCombatResult,
  CombatAction,
  CombatLogEvent,
  CombatSimulationInput,
  CombatSimulationResult,
  DoTType,
}
export { getSpellBaseCooldown, getSpellEffectiveCooldown }

const DEFAULT_TIME_STEP = 0.1
const EMPTY_SIDE_BUFFS: SideBuffs = {
  red: false,
  blue: false,
  baron: false,
  elder: false,
  infernal: 0,
  mountain: 0,
  ocean: 0,
  cloud: 0,
  hextech: 0,
  chemtech: 0,
  soul: 'none',
}

function finalizeParticipantResult(
  part: InternalParticipantState,
  effectiveDuration: number,
  finalTime: number,
): ChampionCombatResult {
  expireTemporaryShields(part, finalTime)
  expireKaisaShield(part, finalTime)
  const extraArmorShredPct = getTargetExtraArmorShredPct(part, finalTime)
  const combinedArmorShred = 1 - (1 - part.blackCleaverStacks * 0.05) * (1 - extraArmorShredPct)
  const extraMrShredPct = getTargetExtraMrShredPct(part, finalTime)
  const combinedMrShred = 1 - (1 - part.vileDecayStacks * 0.075) * (1 - extraMrShredPct)
  return {
    slotId: part.slotId,
    championName: part.championName,
    side: part.side,
    role: part.role,
    initialHp: part.maxHp,
    currentHp: Math.max(0, part.currentHp),
    currentShield: part.currentShield,
    maxHp: part.maxHp,
    hpPct:
      part.maxHp > 0
        ? Math.max(0, ((Math.max(0, part.currentHp) + part.currentShield) / part.maxHp) * 100)
        : 0,
    isKo: part.isKo,
    totalDamageDealt: part.totalDamageDealt,
    dps: effectiveDuration > 0 ? part.totalDamageDealt / effectiveDuration : 0,
    damageDealtByType: { ...part.damageDealtByType },
    damageTaken: part.damageTaken,
    activeDoTs: [...part.activeDoTs],
    effectiveArmor: Math.max(
      0,
      part.baseArmor * getMalphiteBonusArmorMultiplier(part) * (1 - combinedArmorShred),
    ),
    effectiveMr: Math.max(
      0,
      (part.baseMr - (part.malignanceShredDuration > 0 ? 10 : 0)) * (1 - combinedMrShred),
    ),
    blackCleaverStacks: part.blackCleaverStacks,
    vileDecayStacks: part.vileDecayStacks,
    conquerorStacks: part.conquerorStacks,
    lethalTempoStacks: part.lethalTempoStacks,
  }
}

export function runCombatSimulation(input: CombatSimulationInput): CombatSimulationResult {
  const duration = Math.max(0.5, input.duration || 5)
  const timeStep = DEFAULT_TIME_STEP
  const enforceCooldowns = input.enforceCooldowns ?? false
  const enableAutoAttacks = input.enableAutoAttacks ?? false
  const autoCastSpells = input.autoCastSpells ?? false

  const attackerBuffs = input.attackerBuffs ?? EMPTY_SIDE_BUFFS
  const defenderBuffs = input.defenderBuffs ?? EMPTY_SIDE_BUFFS

  const participants = initParticipants(
    input.allSlots,
    input.activeBlueSlotIds,
    input.activeRedSlotIds,
    attackerBuffs,
    defenderBuffs,
  )

  const participantList = Object.values(participants)

  const ctx: SimulationContext = {
    participants,
    blueTeamIds: input.activeBlueSlotIds,
    redTeamIds: input.activeRedSlotIds,
    attackerBuffs,
    defenderBuffs,
    attackerMonsterStats: calculateMonsterBuffStats(attackerBuffs),
    defenderMonsterStats: calculateMonsterBuffStats(defenderBuffs),
    participantList,
    events: [],
    currentTime: 0,
    enforceCooldowns,
    blueTeamTotalDamage: 0,
    redTeamTotalDamage: 0,
    firstKoTime: null,
    lastDamageTime: 0,
    actions: input.actions,
  }

  const sortedActions = [...input.actions].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
  const executedActionIds = new Set<string>()
  const totalTicks = Math.round(duration / timeStep)
  const hadBlue = input.activeBlueSlotIds.length > 0
  const hadRed = input.activeRedSlotIds.length > 0

  let lastActionTime = 0
  let timeToKill: number | null = null
  let terminationReason: 'ko' | 'combo_complete' | 'timeout' = 'timeout'
  let combatEndTime = duration

  for (let step = 0; step <= totalTicks; step++) {
    const t = Math.round(step * timeStep * 10) / 10
    ctx.currentTime = t

    const blueAliveBefore = participantList.some((p) => p.side === 'blue' && !p.isKo)
    const redAliveBefore = participantList.some((p) => p.side === 'red' && !p.isKo)
    if ((hadBlue && !blueAliveBefore) || (hadRed && !redAliveBefore)) {
      if (timeToKill === null) {
        timeToKill = Math.round(t * 10) / 10
      }
      terminationReason = 'ko'
      combatEndTime = Math.max(0.1, timeToKill)
      break
    }

    // A. Execute scheduled user actions occurring at time t
    for (let idx = 0; idx < sortedActions.length; idx++) {
      const act = sortedActions[idx]
      if (!act) {
        continue
      }
      const actionKey = act.id ?? String(idx)
      if (executedActionIds.has(actionKey)) {
        continue
      }
      if ((act.timestamp ?? 0) <= t + 0.05) {
        const actor = participants[act.actorSlotId]
        if (actor && !actor.isKo) {
          if (enforceCooldowns && ['Q', 'W', 'E', 'R'].includes(act.action)) {
            const spKey = act.action as 'Q' | 'W' | 'E' | 'R'
            if (t < actor.spellCooldowns[spKey] - 0.05) {
              continue
            }
          }
          executedActionIds.add(actionKey)
          lastActionTime = Math.max(lastActionTime, t)
          executeChampionAction(ctx, actor, act.action, act.targetSlotIds ?? [], t)
        }
      }
    }

    // B. Auto-Cast Available Abilities on Cooldown (Continuous Rotation)
    if (autoCastSpells) {
      for (const actor of participantList) {
        if (actor.isKo) {
          continue
        }
        if (t < actor.lastSpellCastTime + 0.25 - 0.01) {
          continue
        }

        const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
        if (oppAlive.length === 0) {
          continue
        }

        const priority: ('R' | 'Q' | 'E' | 'W')[] = ['R', 'Q', 'E', 'W']
        for (const sp of priority) {
          if (t >= actor.spellCooldowns[sp] - 0.01) {
            const hasPendingAction = sortedActions.some(
              (a, idx) =>
                a.actorSlotId === actor.slotId &&
                !executedActionIds.has(a.id ?? String(idx)) &&
                (a.timestamp ?? 0) <= t + 0.5,
            )
            if (hasPendingAction) {
              break
            }

            lastActionTime = Math.max(lastActionTime, t)
            executeChampionAction(
              ctx,
              actor,
              sp,
              oppAlive.map((o) => o.slotId),
              t,
            )
            break
          }
        }
      }
    }

    // B2. Continuous Auto-Attacks (if enabled)
    if (enableAutoAttacks) {
      for (const actor of participantList) {
        if (actor.isKo) {
          continue
        }
        if (t >= actor.nextAutoAttackTime - 0.01) {
          const oppAlive = getOpposingAliveTargets(ctx, actor.slotId)
          if (oppAlive.length > 0 && oppAlive[0]) {
            lastActionTime = Math.max(lastActionTime, t)
            executeChampionAction(ctx, actor, 'AA', [oppAlive[0].slotId], t)
            const stats = getLiveStats(ctx, actor)
            const attackInterval = 1 / stats.as
            actor.nextAutoAttackTime = t + attackInterval
          }
        }
      }
    }

    // C. Sunfire Aegis & Hollow Radiance Aura Burns (ticks every 1.0s)
    processAuraTicks(ctx, t)

    // D. Active DoTs, Death's Dance Bleed, Warmog's Regen, Malignance Shred
    processTickEffects(ctx, t, timeStep)

    // D2. Zed R (Death Mark) detonation check
    processZedDeathMarks(ctx, t)

    // D3. Sync Malphite Granite Shield active flag if shield broke during tick/action
    for (const p of participantList) {
      if (p.malphiteGraniteShieldActive && p.currentShield <= 0) {
        p.malphiteGraniteShieldActive = false
      }
    }

    // Check if teamfight concluded after actions/DoTs on this tick
    const blueAliveAfter = participantList.some((p) => p.side === 'blue' && !p.isKo)
    const redAliveAfter = participantList.some((p) => p.side === 'red' && !p.isKo)
    if ((hadBlue && !blueAliveAfter) || (hadRed && !redAliveAfter)) {
      timeToKill = Math.round(t * 10) / 10
      terminationReason = 'ko'
      combatEndTime = Math.max(0.1, timeToKill)
      break
    }

    // Check if all actions finished and all DoTs/auras expired (combo completion without auto-attacks)
    if (!(autoCastSpells || enableAutoAttacks)) {
      const remainingActions = sortedActions.some(
        (a, idx) => !executedActionIds.has(a.id ?? String(idx)),
      )
      const hasActiveDots = participantList.some((p) => !p.isKo && p.activeDoTs.length > 0)
      const hasActiveDeathMark = participantList.some(
        (p) => !p.isKo && p.zedDeathMark !== undefined,
      )
      const hasOngoingAura = participantList.some((p) => {
        if (p.isKo) {
          return false
        }
        const st = getLiveStats(ctx, p)
        return (
          st.itemPassives.hasSunfire ||
          st.itemPassives.hasHollowRadiance ||
          (st.itemPassives.hasWarmogsArmor && st.bonusHp >= 1300 && p.currentHp < p.maxHp)
        )
      })
      if (
        !(remainingActions || hasActiveDots || hasActiveDeathMark || hasOngoingAura) &&
        t >= lastActionTime
      ) {
        terminationReason = 'combo_complete'
        combatEndTime = Math.max(
          0.1,
          Math.round(Math.max(ctx.lastDamageTime, lastActionTime) * 10) / 10,
        )
        break
      }
    }
  }

  if (terminationReason === 'timeout') {
    combatEndTime = duration
  }

  const effectiveDuration = Math.max(0.1, Math.round(combatEndTime * 10) / 10)

  const championResults: Record<number, ChampionCombatResult> = {}
  let blueTeamTotalDamage = 0
  let redTeamTotalDamage = 0
  for (const part of participantList) {
    if (part.side === 'blue') {
      blueTeamTotalDamage += part.totalDamageDealt
    } else {
      redTeamTotalDamage += part.totalDamageDealt
    }
    championResults[part.slotId] = finalizeParticipantResult(
      part,
      effectiveDuration,
      ctx.currentTime,
    )
  }

  return {
    duration: effectiveDuration,
    timeToKill,
    terminationReason,
    blueTeamTotalDamage,
    blueTeamDps:
      effectiveDuration > 0 ? Math.round((blueTeamTotalDamage / effectiveDuration) * 10) / 10 : 0,
    redTeamTotalDamage,
    redTeamDps:
      effectiveDuration > 0 ? Math.round((redTeamTotalDamage / effectiveDuration) * 10) / 10 : 0,
    championResults,
    events: ctx.events,
  }
}
