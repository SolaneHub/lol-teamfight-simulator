import { calculateStats } from '@/engine/formulas/draftService'
import { detectItemPassives } from '@/engine/formulas/itemPassiveService'
import { calculateMonsterBuffStats, type SideBuffs } from '@/engine/formulas/monsterService'
import type { DraftSlot } from '@/types/draft'
import type { InternalParticipantState, SimulationContext } from './types'

function buildRuneFlags(slot: DraftSlot): Record<string, boolean> {
  const kName = (slot.primaryKeystone?.name || '').toLowerCase()
  const kKey = (slot.primaryKeystone?.key || '').toLowerCase()
  const kId = slot.primaryKeystone?.id
  const allRunes = [
    slot.primaryKeystone,
    slot.primaryRune1,
    slot.primaryRune2,
    slot.primaryRune3,
    slot.secondaryRune1,
    slot.secondaryRune2,
    ...(slot.runes || []),
  ]
  const hasRune = (needle: string, id?: number) =>
    allRunes.some((r) => {
      if (!r) {
        return false
      }
      if (id !== undefined && r.id === id) {
        return true
      }
      const str = `${r.name || ''} ${r.key || ''}`.toLowerCase()
      return str.includes(needle)
    })

  return {
    hasConqueror: kName.includes('conqueror') || kId === 8010,
    hasLethalTempo: kName.includes('lethal tempo') || kId === 8008,
    hasComet: kName.includes('comet') || kKey.includes('arcanecomet') || kId === 8229,
    hasAery: kName.includes('aery') || kKey.includes('summonaery') || kId === 8214,
    hasPhaseRush: kName.includes('phase rush') || kKey.includes('phaserush') || kId === 8230,
    hasFleetFootwork: kName.includes('fleet') || kKey.includes('fleetfootwork') || kId === 8021,
    hasGrasp: kName.includes('grasp') || kKey.includes('graspoftheundying') || kId === 8437,
    hasAftershock:
      kName.includes('aftershock') || kKey.includes('veteranaftershock') || kId === 8439,
    hasGlacial: kName.includes('glacial') || kKey.includes('glacialaugment') || kId === 8358,
    hasElectrocute: kName.includes('electrocute') || kId === 8112,
    hasDarkHarvest: kName.includes('dark harvest') || kName.includes('darkharvest') || kId === 8128,
    hasCheapShot: hasRune('cheap shot', 8126),
    hasTasteOfBlood: hasRune('taste of blood', 8139),
    hasSuddenImpact: hasRune('sudden impact', 8143),
    hasScorch: hasRune('scorch', 8237),
    hasShieldBash: hasRune('shield bash', 8401),
    hasFontOfLife: hasRune('font of life', 8463),
    hasAxiom: hasRune('axiom arcanist', 8275),
    hasHob: kName.includes('hail of blades') || kName.includes('hailofblades'),
    hasPtA: kName.includes('press the attack') || kId === 8005,
    hasDeathfireTouch:
      kId === 8992 ||
      kName.includes('deathfire touch') ||
      kName.includes('deathfiretouch') ||
      hasRune('deathfire touch', 8992) ||
      hasRune('deathfiretouch'),
    hasCoupDeGrace: hasRune('coup') || hasRune('grace'),
    hasLastStand: hasRune('last stand') || hasRune('laststand'),
    hasCutDown: hasRune('cut down') || hasRune('cutdown'),
    hasBonePlating: hasRune('bone plating', 8473) || hasRune('boneplating'),
    hasSecondWind: hasRune('second wind', 8444) || hasRune('secondwind'),
    hasGuardian: hasRune('guardian', 8465),
    hasBiscuit: hasRune('biscuit', 8345),
    hasTriumph: hasRune('triumph', 9111),
    hasAbsorbLife: hasRune('absorb life', 9101) || hasRune('absorblife'),
    hasPresenceOfMind: hasRune('presence of mind', 8009) || hasRune('presenceofmind'),
  }
}

function getDynamicStats(part: InternalParticipantState, isHobActive: boolean) {
  const partCache = part.dynamicStatsCache
  const key = `${part.conquerorStacks}|${part.lethalTempoStacks}|${isHobActive ? 1 : 0}`
  let cached = partCache.get(key)
  if (!cached) {
    cached = calculateStats({
      ...part.slot,
      conquerorStacks: part.conquerorStacks,
      lethalTempoStacks: part.lethalTempoStacks,
      hailOfBladesActive: isHobActive,
    })
    partCache.set(key, cached)
  }
  return cached
}

export function getSpellBaseCooldown(slot: DraftSlot, spellKey: 'Q' | 'W' | 'E' | 'R'): number {
  if (!slot.champion?.spells) {
    const defaults = { Q: 8, W: 10, E: 12, R: 90 }
    return defaults[spellKey]
  }
  const spellIndex = { Q: 0, W: 1, E: 2, R: 3 }[spellKey]
  const spell = slot.champion.spells[spellIndex]
  if (!(spell?.cooldown && Array.isArray(spell.cooldown)) || spell.cooldown.length === 0) {
    const defaults = { Q: 8, W: 10, E: 12, R: 90 }
    return defaults[spellKey]
  }
  const rankKey = spellKey.toLowerCase() as 'q' | 'w' | 'e' | 'r'
  const rank = slot.spellRanks?.[rankKey] ?? (spellKey === 'R' ? 3 : 5)
  const clampedRank = Math.max(1, Math.min(spell.cooldown.length, rank))
  return spell.cooldown[clampedRank - 1] ?? spell.cooldown[0] ?? 8
}

export function getSpellEffectiveCooldown(
  slot: DraftSlot,
  spellKey: 'Q' | 'W' | 'E' | 'R',
  abilityHaste = 0,
): number {
  const baseCd = getSpellBaseCooldown(slot, spellKey)
  const multiplier = 100 / (100 + Math.max(0, abilityHaste))
  return Math.max(0.5, Math.round(baseCd * multiplier * 10) / 10)
}

// biome-ignore lint/complexity/useMaxParams: hot-path zero-allocation positional signature
export function initParticipants(
  allSlots: DraftSlot[],
  activeBlueSlotIds: number[],
  activeRedSlotIds: number[],
  attackerBuffs: SideBuffs,
  defenderBuffs: SideBuffs,
): Record<number, InternalParticipantState> {
  const participants: Record<number, InternalParticipantState> = {}
  const activeIds = [...activeBlueSlotIds, ...activeRedSlotIds]

  for (const slotId of activeIds) {
    const slot = allSlots.find((s) => s.id === slotId)
    if (!slot?.champion) {
      continue
    }

    const side = slot.side as 'blue' | 'red'
    const buffs = side === 'blue' ? attackerBuffs : defenderBuffs
    const mStats = calculateMonsterBuffStats(buffs)
    const baseStats = calculateStats(slot)

    const hp = Math.max(1, (baseStats?.hp?.total || 1000) + mStats.bonusShield)
    const armor = Math.round((baseStats?.armor?.total || 50) * mStats.armorMultiplier)
    const mr = Math.round((baseStats?.mr?.total || 40) * mStats.mrMultiplier)

    const runeFlags = buildRuneFlags(slot)
    const hasHob = runeFlags['hasHob'] === true

    const initialPassives = detectItemPassives(slot.items)
    let initialShield = 0
    if (initialPassives.hasKaenicRookern) {
      initialShield += Math.round(hp * 0.18)
    }
    if (initialPassives.hasLocket) {
      const hspMult = 1 + (baseStats?.healShieldPower?.total || 0) / 100
      initialShield += Math.round((200 + ((slot.level || 1) - 1) * (160 / 17)) * hspMult)
    }
    const isMalphite = slot.champion.id === 'Malphite'
    if (isMalphite) {
      initialShield += Math.round(hp * 0.1)
    }

    participants[slotId] = {
      slot,
      side,
      slotId,
      championName: slot.champion.name,
      level: slot.level || 1,
      role: slot.role,
      maxHp: hp,
      currentHp: hp,
      currentShield: initialShield,
      baseArmor: armor,
      baseMr: mr,
      blackCleaverStacks: 0,
      vileDecayStacks: 0,
      malignanceShredDuration: 0,
      conquerorStacks: slot.runeStacks?.['conqueror'] ?? slot.conquerorStacks ?? 0,
      lethalTempoStacks: slot.runeStacks?.['lethalTempo'] ?? slot.lethalTempoStacks ?? 0,
      hobAttacksLeft: hasHob ? 3 : 0,
      ptaStates: {},
      electrocuteStates: {},
      darkHarvestProcced: {},
      activeDoTs: [],
      nextAutoAttackTime: 0.0, // Ready to attack at t=0
      nextSunfireTickTime: 1.0,
      sunfireRamp: 0,
      totalDamageDealt: 0,
      damageDealtByType: {
        physical: 0,
        magic: 0,
        true: 0,
        dot: 0,
      },
      damageTaken: 0,
      isKo: false,
      aatroxQSeq: 1,
      aatroxPassiveCooldown: 0.0,
      ...(isMalphite ? { malphiteGraniteShieldActive: true } : {}),
      jarvanPassiveCooldowns: {},
      seraphineCastCounter: 0,
      seraphineNotes: 0,
      castCounter: 0,
      noxianMight: false,
      spellCooldowns: { Q: 0.0, W: 0.0, E: 0.0, R: 0.0 },
      lastSpellCastTime: -1.0,
      lifelineTriggered: false,
      bansheesActive: (slot.items || []).some(
        (i) => i && (i.name.toLowerCase().includes('banshee') || i.id === '3102'),
      ),
      edgeOfNightActive: initialPassives.hasEdgeOfNight,
      celestialOppositionActive: false,
      celestialOppositionEndTime: 0,
      forceOfNatureStacks: 0,
      hullbreakerHitCount: {},
      hexplateBuffEndTime: 0,
      deathsDanceBleedPool: 0,
      deadMansDischarged: false,
      stormrazorDischarged: false,
      alternatorDischarged: false,
      stridebreakerUsed: false,
      redemptionUsed: false,
      mikaelsUsed: false,
      grievousWoundsDuration: 0,
      baseHp: baseStats?.hp?.base || 600,
      baseBonusArmor: Math.max(0, armor - (slot.champion?.stats?.armor || 30)),
      baseBonusMr: Math.max(0, mr - (slot.champion?.stats?.spellblock || 30)),
      itemPassives: initialPassives,
      dynamicStatsCache: new Map(),
      sunderedSkyCooldowns: {},
      eclipseHitCount: {},
      bloodsongActiveTargets: {},
      bloodsongReady: false,
      heartsteelReady: {},
      nextUnendingDespairTime: 5.0,
      guardianAngelUsed: false,
      cometCooldown: 0.0,
      aeryAvailable: true,
      aeryReturnTime: 0.0,
      phaseRushHits: 0,
      phaseRushCooldown: 0.0,
      fleetFootworkReady: true,
      fleetFootworkCooldown: 0.0,
      graspReadyTime: 0.0,
      aftershockReady: true,
      aftershockActiveEndTime: 0.0,
      aftershockCooldown: 0.0,
      aftershockExplosionTime: 0.0,
      guardianReady: true,
      guardianCooldown: 0.0,
      glacialCooldown: 0.0,
      cheapShotCooldown: 0.0,
      tasteOfBloodCooldown: 0.0,
      suddenImpactCooldown: 0.0,
      scorchCooldown: 0.0,
      shieldBashReady: initialShield > 0,
      bonePlatingHitsLeft: 0,
      bonePlatingWindowEndTime: 0.0,
      bonePlatingCooldown: 0.0,
      secondWindNextReady: 0.0,
      biscuitUsed: false,
      isMelee: (slot.champion?.stats?.attackrange || 125) <= 225,
      runeFlags,
    }
  }

  return participants
}

export function getOpposingAliveTargets(
  ctx: SimulationContext,
  attackerSlotId: number,
): InternalParticipantState[] {
  const actor = ctx.participants[attackerSlotId]
  if (!actor) {
    return []
  }
  const oppSide = actor.side === 'blue' ? 'red' : 'blue'
  const result: InternalParticipantState[] = []
  for (const p of ctx.participantList) {
    if (p.side === oppSide && !p.isKo) {
      result.push(p)
    }
  }
  return result
}

export function getLiveStats(ctx: SimulationContext, part: InternalParticipantState) {
  const isHobActive = part.runeFlags['hasHob'] === true && part.hobAttacksLeft > 0

  const dynamicStats = getDynamicStats(part, isHobActive)

  const mStats = part.side === 'blue' ? ctx.attackerMonsterStats : ctx.defenderMonsterStats

  const baseAd = Math.round((dynamicStats?.ad?.base || 70) * mStats.adMultiplier)
  const extraNoxianAd = part.noxianMight ? 30 + (part.level - 1) * (200 / 17) : 0
  const totalAd = Math.round(
    ((dynamicStats?.ad?.total || 70) + mStats.bonusAD + extraNoxianAd) * mStats.adMultiplier,
  )

  // Check Blackfire Torch active bonus AP (4% AP per burning enemy) & Frozen Heart aura
  const activeItems = part.itemPassives
  let extraApPct = 0
  let enemyHasFrozenHeart = false
  for (const t of ctx.participantList) {
    if (!t || t.side === part.side || t.isKo) {
      continue
    }
    if (activeItems.hasBlackfireTorch) {
      for (const d of t.activeDoTs) {
        if (d.type === 'blackfire' && d.sourceSlotId === part.slotId) {
          extraApPct += 0.04
          break
        }
      }
    }
    if (!enemyHasFrozenHeart && t.itemPassives.hasFrozenHeart) {
      enemyHasFrozenHeart = true
    }
  }
  if (extraApPct > 0.2) {
    extraApPct = 0.2
  }

  const rawAp = (dynamicStats?.ap?.bonus || 0) + mStats.bonusAP
  const existingApMultiplier =
    dynamicStats?.ap?.total && dynamicStats.ap.bonus
      ? dynamicStats.ap.total / dynamicStats.ap.bonus
      : 1.0
  // Blackfire multiplier stacks additively with other sources of % AP (Rabadon, Infernal Might)
  const totalApMultiplier = existingApMultiplier + (mStats.apMultiplier - 1) + extraApPct
  const totalAp = Math.round(rawAp * totalApMultiplier)

  const asMult = enemyHasFrozenHeart ? 0.8 : 1.0
  const attackSpeed = Math.max(0.2, Math.min(3.5, (dynamicStats?.as?.total || 0.65) * asMult))

  return {
    ad: totalAd,
    baseAd,
    ap: totalAp,
    as: attackSpeed,
    hp: part.currentHp,
    maxHp: part.maxHp,
    crit: dynamicStats?.crit?.total || 0,
    lethality: dynamicStats?.lethality?.total || 0,
    armorPen: dynamicStats?.armorPen?.total || 0,
    magicPenFlat: dynamicStats?.magicPenFlat?.total || 0,
    magicPenPercent: dynamicStats?.magicPenPercent?.total || 0,
    mana: dynamicStats?.mp?.total || 600,
    bonusHp: dynamicStats?.hp?.bonus || 0,
    abilityHaste: Math.round((dynamicStats?.abilityHaste?.total || 0) + mStats.bonusAH),
    healShieldPower: dynamicStats?.healShieldPower?.total || 0,
    itemPassives: activeItems,
  }
}
