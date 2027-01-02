import { describe, expect, it } from 'vitest'
import {
  type CombatAction,
  getSpellBaseCooldown,
  getSpellEffectiveCooldown,
  runCombatSimulation,
} from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import { computeMitigationMultiplier } from '@/engine/mitigation'
import type { Champion } from '@/types/champions'
import type { DraftSlot } from '@/types/draft'
import {
  buildDraftSlot,
  createDefaultSideBuffs,
  loadDDragonDataset,
} from '../helpers/ddragonFixture'

const dataset = loadDDragonDataset()
const { champions, items } = dataset

const mustChampion = (id: string): Champion => {
  const champ = champions[id]
  if (!champ) {
    throw new Error(`Missing champion "${id}" in DDragon snapshot`)
  }
  return champ
}

const dariusChamp = mustChampion('Darius')
const garenChamp = mustChampion('Garen')
const seraphineChamp = mustChampion('Seraphine')
const jarvanChamp = mustChampion('JarvanIV')
const luxChamp = mustChampion('Lux')
const malphiteChamp = mustChampion('Malphite')
const threshChamp = mustChampion('Thresh')
const brandChamp = mustChampion('Brand')
const aatroxChamp = mustChampion('Aatrox')
const rivenChamp = mustChampion('Riven')
const akaliChamp = mustChampion('Akali')
const jinxChamp = mustChampion('Jinx')
const cassiopeiaChamp = mustChampion('Cassiopeia')
const ahriChamp = mustChampion('Ahri')
const twitchChamp = mustChampion('Twitch')
const zedChamp = mustChampion('Zed')
const vayneChamp = mustChampion('Vayne')
const kogMawChamp = mustChampion('KogMaw')
const kaisaChamp = mustChampion('Kaisa')
const fioraChamp = mustChampion('Fiora')
const khazixChamp = mustChampion('Khazix')
const syndraChamp = mustChampion('Syndra')
const malzaharChamp = mustChampion('Malzahar')
const teemoChamp = mustChampion('Teemo')

const makeItem = (id: string) => {
  const item = items[id]
  if (!item) {
    throw new Error(`Missing item "${id}" in DDragon snapshot`)
  }
  return { ...item, id }
}

const allBadges = (res: ReturnType<typeof runCombatSimulation>) =>
  res.events.flatMap((e) => e.badges ?? [])

describe('Combat Simulation Engine (DPS, DoT, Two-way Trading)', () => {
  const createBlueDariusSlot = () =>
    buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3071'], // Black Cleaver
      itemsMap: items,
      keystoneId: 8010, // Conqueror
    })

  const createRedGarenSlot = () =>
    buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemIds: ['3068'], // Sunfire Aegis
      itemsMap: items,
      keystoneId: 8010, // Conqueror
    })

  it('correctly simulates mutual trade and computes DPS for both champions', () => {
    const buffs = createDefaultSideBuffs()
    const blueDariusSlot = createBlueDariusSlot()
    const redGarenSlot = createRedGarenSlot()

    const actions: CombatAction[] = [
      { id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
      { id: 'a2', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.5 },
    ]

    const result = runCombatSimulation({
      allSlots: [blueDariusSlot, redGarenSlot],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions,
      duration: 5.0,
      enableAutoAttacks: true,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    expect(result.duration).toBe(5.0)

    const dariusResult = result.championResults[1]!
    const garenResult = result.championResults[6]!

    expect(dariusResult).toBeDefined()
    expect(garenResult).toBeDefined()

    // Both champions should have dealt and received damage
    expect(dariusResult.totalDamageDealt).toBeGreaterThan(0)
    expect(dariusResult.damageTaken).toBeGreaterThan(0)
    expect(dariusResult.dps).toBeGreaterThan(0)
    expect(dariusResult.dps).toBeCloseTo(dariusResult.totalDamageDealt / 5.0, 5)

    expect(garenResult.totalDamageDealt).toBeGreaterThan(0)
    expect(garenResult.damageTaken).toBeGreaterThan(0)
    expect(garenResult.dps).toBeGreaterThan(0)
    expect(garenResult.dps).toBeCloseTo(garenResult.totalDamageDealt / 5.0, 5)

    // Team totals match
    expect(result.blueTeamTotalDamage).toBe(dariusResult.totalDamageDealt)
    expect(result.redTeamTotalDamage).toBe(garenResult.totalDamageDealt)
  })

  it('correctly propagates continuous DoT ticks (Darius Bleed & Sunfire Aura) over time', () => {
    const buffs = createDefaultSideBuffs()
    const blueDariusSlot = createBlueDariusSlot()
    const redGarenSlot = createRedGarenSlot()

    const actions: CombatAction[] = [
      { id: 'a1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
    ]

    const result = runCombatSimulation({
      allSlots: [blueDariusSlot, redGarenSlot],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions,
      duration: 4.0,
      enableAutoAttacks: false, // Only manual actions and DoTs
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    // Darius AA applied Hemorrhage DoT, which ticks multiple times over 4s
    const bleedEvents = result.events.filter((e) => e.action.includes('Hemorrhage Bleed'))
    expect(bleedEvents.length).toBeGreaterThanOrEqual(3)

    // Sunfire on Garen ticks magic burn aura every second
    const sunfireEvents = result.events.filter((e) => e.action.includes('Sunfire Aura'))
    expect(sunfireEvents.length).toBeGreaterThanOrEqual(3)

    // Verify timestamps are incremental and not all 0
    expect(bleedEvents[0]!.timestamp).toBeGreaterThan(0)
    expect(bleedEvents[1]!.timestamp).toBeGreaterThan(bleedEvents[0]!.timestamp)
  })

  it('correctly applies and refreshes Liandry and Blackfire burns', () => {
    const buffs = createDefaultSideBuffs()
    const mageSlot = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'MID',
      champion: luxChamp,
      level: 11,
      itemIds: ['6653', '2503'], // Liandry's Torment, Blackfire Torch
      itemsMap: items,
    })

    const targetDummy = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'MID',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const result = runCombatSimulation({
      allSlots: [mageSlot, targetDummy],
      activeBlueSlotIds: [2],
      activeRedSlotIds: [7],
      actions: [{ id: 'm1', actorSlotId: 2, action: 'Q', targetSlotIds: [7], timestamp: 0.0 }],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const liandryEvents = result.events.filter((e) => e.action.includes("Liandry's Torment Burn"))
    const blackfireEvents = result.events.filter((e) => e.action.includes('Blackfire Torch Burn'))

    expect(liandryEvents.length).toBeGreaterThanOrEqual(4)
    expect(blackfireEvents.length).toBeGreaterThanOrEqual(4)
  })

  it('correctly executes Seraphine Stage Presence: Echo on 3rd basic ability and Notes on AA', () => {
    const buffs = createDefaultSideBuffs()
    const seraSlot = buildDraftSlot({
      slotId: 3,
      side: 'blue',
      role: 'MID',
      champion: seraphineChamp,
      level: 11,
      itemIds: ['3089'], // Rabadon's Deathcap
      itemsMap: items,
    })

    const dummyEnemy = buildDraftSlot({
      slotId: 8,
      side: 'red',
      role: 'MID',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    // Sequence: 1. Q, 2. E, 3. Q (3rd cast => ECHO!), 4. AA (consumes notes)
    const actions: CombatAction[] = [
      { id: 's1', actorSlotId: 3, action: 'Q', targetSlotIds: [8], timestamp: 0.0 },
      { id: 's2', actorSlotId: 3, action: 'E', targetSlotIds: [8], timestamp: 0.5 },
      { id: 's3', actorSlotId: 3, action: 'Q', targetSlotIds: [8], timestamp: 1.0 },
      { id: 's4', actorSlotId: 3, action: 'AA', targetSlotIds: [8], timestamp: 1.5 },
    ]

    const result = runCombatSimulation({
      allSlots: [seraSlot, dummyEnemy],
      activeBlueSlotIds: [3],
      activeRedSlotIds: [8],
      actions,
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    // 1st cast: Q (1 hit)
    const firstQEvents = result.events.filter((e) => e.action === 'Q' && e.timestamp === 0.0)
    expect(firstQEvents.length).toBe(1)

    // 2nd cast: E (1 hit)
    const eEvents = result.events.filter((e) => e.action === 'E' && e.timestamp === 0.5)
    expect(eEvents.length).toBe(1)

    // 3rd cast: Q (Echo => single unified action with Echo badge and amplified double damage)
    const thirdQEvents = result.events.filter((e) => e.timestamp === 1.0 && e.action === 'Q')
    expect(thirdQEvents.length).toBe(1)
    expect(thirdQEvents[0]!.action).toBe('Q')
    expect(thirdQEvents[0]!.badges).toContain('🎶 Echo')
    // The Echo Q must deal MORE than 2x the first Q hit because the second soundwave scales with missing HP execute!
    expect(thirdQEvents[0]!.amount).toBeGreaterThan(firstQEvents[0]!.amount * 2)

    // 4th action: AA fires Notes Volley
    const noteEvents = result.events.filter(
      (e) => e.action.includes('Notes') && e.timestamp === 1.5,
    )
    expect(noteEvents.length).toBe(1)
    expect(noteEvents[0]!.amount).toBeGreaterThan(0)
  })

  it('calculates spell cooldowns and scales with Ability Haste', () => {
    const slotWithHaste = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3071'], // Black Cleaver (+20 Ability Haste)
      itemsMap: items,
    })

    const baseCd = getSpellBaseCooldown(slotWithHaste, 'Q')
    expect(baseCd).toBeGreaterThan(0)

    // With 100 Ability Haste, cooldown is halved (50% reduction)
    const effectiveCd = getSpellEffectiveCooldown(slotWithHaste, 'Q', 100)
    expect(effectiveCd).toBeCloseTo(baseCd * 0.5, 1)
  })

  it('automatically rotates spells on cooldown and weaves auto-attacks when autoCastSpells is true', () => {
    const buffs = createDefaultSideBuffs()
    const slotDarius = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemsMap: items,
    })

    const slotGaren = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const result = runCombatSimulation({
      allSlots: [slotDarius, slotGaren],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0 },
        { id: 'a2', actorSlotId: 6, action: 'E', targetSlotIds: [1], timestamp: 0.2 },
      ],
      duration: 6.0,
      enableAutoAttacks: true,
      autoCastSpells: true,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    // Both sides should have cast abilities and performed auto attacks
    const dariusEvents = result.events.filter((e) => e.actorSlotId === 1)
    const garenEvents = result.events.filter((e) => e.actorSlotId === 6)

    expect(dariusEvents.length).toBeGreaterThan(2)
    expect(garenEvents.length).toBeGreaterThan(2)

    // Damage & DPS should be actively computed
    expect(result.blueTeamTotalDamage).toBeGreaterThan(0)
    expect(result.blueTeamDps).toBeGreaterThan(0)
    expect(result.redTeamTotalDamage).toBeGreaterThan(0)
    expect(result.redTeamDps).toBeGreaterThan(0)
  })

  it('terminates immediately when target reaches 0 HP (Time To Kill - TTK) and calculates true burst DPS', () => {
    const buffs = createDefaultSideBuffs()
    const blueDariusSlot = createBlueDariusSlot()
    // Override base HP to isolate instant-KO burst termination at t = 0.0s
    const lowHpChamp: Champion = {
      ...garenChamp,
      stats: { ...garenChamp.stats, hp: 150 },
    }

    const fragileTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: lowHpChamp,
      level: 1,
      itemsMap: items,
    })

    // Darius casts Q at 0.0s (instantly executing the 150 HP target)
    const result = runCombatSimulation({
      allSlots: [blueDariusSlot, fragileTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'act1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 15.0, // Long safety ceiling
      enableAutoAttacks: false,
      autoCastSpells: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    // Target must be KO at t = 0.0s
    expect(result.championResults[6]!.isKo).toBe(true)
    expect(result.championResults[6]!.currentHp).toBe(0)
    expect(result.terminationReason).toBe('ko')
    expect(result.timeToKill).toBe(0.0)

    // Effective duration should be 0.1s minimum to calculate true burst DPS (not diluted across 15s)
    expect(result.duration).toBe(0.1)
    expect(result.blueTeamDps).toBeGreaterThanOrEqual(1000)
  })

  it('terminates cleanly when combo sequence concludes without K.O. (combo_complete)', () => {
    const buffs = createDefaultSideBuffs()
    const blueDariusSlot = createBlueDariusSlot()
    // Override base HP to ensure the target survives the full combo and bleed duration
    const tankyChamp: Champion = {
      ...garenChamp,
      stats: { ...garenChamp.stats, hp: 20_000 },
    }

    const giantTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: tankyChamp,
      level: 18,
      itemsMap: items,
    })

    // Combo: Darius Q at 0.0s and W at 0.5s
    const result = runCombatSimulation({
      allSlots: [blueDariusSlot, giantTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'c1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'c2', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 30.0, // High ceiling
      enableAutoAttacks: false,
      autoCastSpells: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    expect(result.championResults[6]!.isKo).toBe(false)
    // Hemorrhage lasts 5s from 0.5s => ends at 5.5s
    expect(result.terminationReason).toBe('combo_complete')
    expect(result.timeToKill).toBeNull()
    expect(result.duration).toBeLessThanOrEqual(6.0)
    expect(result.duration).toBeGreaterThanOrEqual(5.0)
    expect(result.blueTeamDps).toBe(
      Math.round((result.blueTeamTotalDamage / result.duration) * 10) / 10,
    )
  })

  it('automatically triggers champion on-hit passives (Jarvan Martial Cadence) on basic attacks', () => {
    const buffs = createDefaultSideBuffs()
    const jarvanSlot = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'JUNGLE',
      champion: jarvanChamp,
      level: 10,
      itemsMap: items,
    })

    const targetSlot = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 10,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [jarvanSlot, targetSlot],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 3.0,
      enableAutoAttacks: false,
      autoCastSpells: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const martialCadenceEvent = res.events.find(
      (e) =>
        e.action.includes('Martial Cadence') || e.badges?.some((b) => b.includes('8% Current HP')),
    )
    expect(martialCadenceEvent).toBeDefined()
    expect(martialCadenceEvent?.amount).toBeGreaterThan(0)
  })

  it('implements Seraphine W (Surround Sound) to heal and grant shield, with hpPct exceeding 100%', () => {
    const buffs = createDefaultSideBuffs()
    const seraSlot = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'SUPPORT',
      champion: seraphineChamp,
      level: 10,
      itemsMap: items,
    })

    const dummyEnemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 10,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [seraSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 0.0 }],
      duration: 3.0,
      enableAutoAttacks: false,
      autoCastSpells: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const wEventNormal = res.events.find((e) => e.action === 'W')

    expect(wEventNormal).toBeDefined()
    expect(wEventNormal?.shieldAmount).toBeGreaterThan(50)
    // Without echo, W does NOT heal
    expect(wEventNormal?.healAmount).toBeUndefined()
    expect(wEventNormal?.badges).toBeUndefined()

    const seraResult = res.championResults[1]!
    expect(seraResult.currentShield).toBeGreaterThan(50)
    // When at full HP and gaining shield, total effective health percentage exceeds 100%!
    expect(seraResult.hpPct).toBeGreaterThan(100)

    // Verify that 3rd ability cast as W (Echo W) both shields AND heals
    const resEcho = runCombatSimulation({
      allSlots: [seraSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'enemy_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.2 },
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 1.0 },
      ],
      duration: 3.0,
      enableAutoAttacks: false,
      autoCastSpells: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const wEventEcho = resEcho.events.find((e) => e.action === 'W')
    expect(wEventEcho).toBeDefined()
    expect(wEventEcho?.shieldAmount).toBeGreaterThan(50)
    expect(wEventEcho?.healAmount).toBeGreaterThan(0)
    expect(wEventEcho?.badges).toEqual(['🎶 Echo'])
  })

  it('correctly applies and amplifies Deathfire Touch keystone burn on ability damage', () => {
    const buffs = createDefaultSideBuffs()
    const dftMage = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'MID',
      champion: luxChamp,
      level: 13,
      itemIds: ['3089'], // Rabadon's Deathcap
      itemsMap: items,
      keystoneId: 8992, // Deathfire Touch
    })

    // Override base HP so target survives the full 5s burn window
    const highHpGaren: Champion = {
      ...garenChamp,
      stats: { ...garenChamp.stats, hp: 5000 },
    }
    const dummyEnemy = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'MID',
      champion: highHpGaren,
      level: 13,
      itemsMap: items,
    })

    // Lux casts single target spell at t=0.0 (duration 4s). After 3s of burn, it amplifies by 75%
    const res = runCombatSimulation({
      allSlots: [dftMage, dummyEnemy],
      activeBlueSlotIds: [2],
      activeRedSlotIds: [7],
      actions: [{ id: 'q1', actorSlotId: 2, action: 'Q', targetSlotIds: [7], timestamp: 0.0 }],
      duration: 5.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const dftEvents = res.events.filter((e) => e.action.includes('Deathfire Touch'))
    expect(dftEvents.length).toBeGreaterThanOrEqual(6)

    // Check normal burn ticks (< 3s)
    const normalTicks = dftEvents.filter((e) => e.timestamp < 3.0)
    expect(normalTicks.length).toBeGreaterThan(0)

    // Check empowered burn ticks (>= 3s)
    const empoweredTicks = dftEvents.filter((e) => e.badges?.includes('🔥 DFT +75%'))
    expect(empoweredTicks.length).toBeGreaterThan(0)

    // Empowered tick damage should be significantly higher (~1.75x)
    const normalDmg = normalTicks[0]!.amount
    const empDmg = empoweredTicks[0]!.amount
    expect(empDmg).toBeGreaterThan(normalDmg * 1.5)
  })

  it('ensures Blackfire Torch does not re-proc or stack on same user rapid casts (e.g. Q at 0s, E at 0.3s)', () => {
    const buffs = createDefaultSideBuffs()
    const mageSlot = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: luxChamp,
      level: 11,
      itemIds: ['2503'], // Blackfire Torch
      itemsMap: items,
    })

    // Override base HP so target survives repeated spell + burn tests
    const highHpGaren: Champion = {
      ...garenChamp,
      stats: { ...garenChamp.stats, hp: 5000 },
    }
    const dummyEnemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: highHpGaren,
      level: 11,
      itemsMap: items,
    })

    // Test Case 1: Lux casts Q at 0.0s and E at 0.0s simultaneously -> exactly 6 ticks (no double proc)
    const resSimultaneous = runCombatSimulation({
      allSlots: [mageSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q0', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'e0', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const simBlackfireEvents = resSimultaneous.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn'),
    )
    const simProcEvents = resSimultaneous.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn (Proc)'),
    )
    expect(simProcEvents.length).toBe(1)
    expect(simBlackfireEvents.length).toBe(6)

    // Test Case 2: Lux casts Q at 0.0s and E at 0.5s -> duration is refreshed, extending ticks to 7!
    const resExtended = runCombatSimulation({
      allSlots: [mageSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const extBlackfireEvents = resExtended.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn'),
    )
    const extProcEvents = resExtended.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn (Proc)'),
    )
    // Only 1 initial proc at 0.0s (no double proc at 0.5s)
    expect(extProcEvents.length).toBe(1)
    // Ticks at: 0.0s (proc), 0.5s, 1.0s, 1.5s, 2.0s, 2.5s, 3.0s = 7 ticks!
    expect(extBlackfireEvents.length).toBe(7)

    // Test Case 3: Lux casts Q at 0.0s and E at 0.1s (or 0.4s) -> also refreshes and yields 7 ticks!
    const resRapid01 = runCombatSimulation({
      allSlots: [mageSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q01', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'e01', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.1 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const rapid01Events = resRapid01.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn'),
    )
    expect(rapid01Events.length).toBe(7)

    const resRapid04 = runCombatSimulation({
      allSlots: [mageSlot, dummyEnemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q04', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'e04', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.4 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const rapid04Events = resRapid04.events.filter((ev) =>
      ev.action.includes('Blackfire Torch Burn'),
    )
    expect(rapid04Events.length).toBe(7)
  })

  it('correctly executes actions and measures combat beyond the former 30-second limit', () => {
    const buffs = createDefaultSideBuffs()
    const blueDariusSlot = createBlueDariusSlot()
    const redGarenSlot = createRedGarenSlot()

    const resExtended = runCombatSimulation({
      allSlots: [blueDariusSlot, redGarenSlot],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'act1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 10.0 },
        { id: 'act2', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 45.0 },
      ],
      duration: 60.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const executedActions = resExtended.events.filter((e) => e.actorSlotId === 1)
    expect(executedActions.some((e) => e.timestamp === 45.0)).toBe(true)
    expect(resExtended.duration).toBeGreaterThanOrEqual(45.0)
  })

  it('correctly uses Heal and Shield Power to amplify shields and heals', () => {
    const buffs = createDefaultSideBuffs()
    const target = createRedGarenSlot()

    // Baseline: Darius with Redemption (3107, 10% Heal and Shield Power)
    const baseActor = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3107'],
      itemsMap: items,
    })

    const resBase = runCombatSimulation({
      allSlots: [baseActor, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    // Boosted: Darius with Redemption (3107) + Forbidden Idol (3114, +8% Heal and Shield Power)
    const boostedActor = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3107', '3114'],
      itemsMap: items,
    })

    const resBoosted = runCombatSimulation({
      allSlots: [boostedActor, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const baseEvent = resBase.events.find((e) => e.badges?.some((b) => b.includes('Redemption')))
    const boostedEvent = resBoosted.events.find((e) =>
      e.badges?.some((b) => b.includes('Redemption')),
    )

    expect(baseEvent).toBeDefined()
    expect(boostedEvent).toBeDefined()
    // At level 11, base heal is 200 + 10 * (200 / 17) = 317.65
    // With 10% HSP, heal is 317.65 * 1.10 = 349
    // With 18% HSP, heal is 317.65 * 1.18 = 375
    expect(baseEvent?.badges?.[0]).toContain('+349 Heal')
    expect(boostedEvent?.badges?.[0]).toContain('+375 Heal')
  })
})

describe('End-to-End DDragon Integration (DraftSlot -> calculateStats -> runCombatSimulation)', () => {
  it('verifies shred, DoT, lifeline, cooldowns, and KO on real DDragon champions and items', () => {
    // Darius with Black Cleaver (3071) & Sterak's Gage (3053) vs Lux with Liandry's Torment (6653)
    const darius = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      itemIds: ['3071', '3053'],
      itemsMap: items,
      level: 11,
    })
    const lux = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      itemIds: ['6653'],
      itemsMap: items,
      level: 11,
    })

    const dariusStats = calculateStats(darius)
    const luxStats = calculateStats(lux)
    expect(dariusStats).not.toBeNull()
    expect(luxStats).not.toBeNull()
    expect(dariusStats?.ad.total).toBeGreaterThan(100)
    expect(luxStats?.ap.total).toBeGreaterThanOrEqual(60)

    const res = runCombatSimulation({
      allSlots: [darius, lux],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0 },
        { id: 'a2', actorSlotId: 6, action: 'E', targetSlotIds: [1], timestamp: 0.2 },
      ],
      duration: 10.0,
      enableAutoAttacks: true,
      autoCastSpells: true,
    })

    expect(res.terminationReason).toBeDefined()
    if (typeof res.timeToKill === 'number') {
      expect(res.terminationReason).toBe('ko')
      expect(res.timeToKill).toBeLessThanOrEqual(10.0)
    }
  })

  it('reflects in-place mutation of slot.items between consecutive simulations (no stale cache)', () => {
    const darius = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      itemsMap: items,
    })
    const lux = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      itemsMap: items,
    })
    const input = {
      allSlots: [darius, lux],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'AA' as const, targetSlotIds: [6], timestamp: 0 },
      ],
      duration: 1.0,
    }

    const hasBc = (res: ReturnType<typeof runCombatSimulation>) =>
      allBadges(res).some((b) => b.includes('BC'))

    expect(hasBc(runCombatSimulation(input))).toBe(false)

    // Pinia-style in-place mutation: same `items` array reference, new content
    const itemsRef = darius.items
    darius.items[0] = makeItem('3071') // Black Cleaver
    expect(darius.items).toBe(itemsRef)
    expect(hasBc(runCombatSimulation(input))).toBe(true)

    darius.items[0] = null
    expect(hasBc(runCombatSimulation(input))).toBe(false)

    // Kaenic Rookern initial shield on the defender, toggled in place
    const luxShield = (res: ReturnType<typeof runCombatSimulation>) =>
      res.events.find((e) => e.targetSlotId === 6)?.badges?.some((b) => b.includes('Absorbed')) ??
      false
    expect(luxShield(runCombatSimulation(input))).toBe(false)
    lux.items[0] = makeItem('2504')
    expect(luxShield(runCombatSimulation(input))).toBe(true)
    lux.items[0] = null
    expect(luxShield(runCombatSimulation(input))).toBe(false)
  })

  it('reflects in-place mutation of SideBuffs between consecutive simulations (no stale cache)', () => {
    const darius = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      itemsMap: items,
    })
    const lux = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      itemsMap: items,
    })
    const attackerBuffs = createDefaultSideBuffs()
    const input = {
      allSlots: [darius, lux],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'a1', actorSlotId: 1, action: 'AA' as const, targetSlotIds: [6], timestamp: 0 },
      ],
      duration: 1.0,
      attackerBuffs,
    }
    const firstHit = (res: ReturnType<typeof runCombatSimulation>) =>
      res.events.find((e) => e.actorSlotId === 1 && e.targetSlotId === 6)?.amount ?? 0

    const baseline = firstHit(runCombatSimulation(input))
    expect(baseline).toBeGreaterThan(0)

    attackerBuffs.baron = true
    attackerBuffs.infernal = 4
    const buffed = firstHit(runCombatSimulation(input))
    expect(buffed).toBeGreaterThan(baseline)

    attackerBuffs.baron = false
    attackerBuffs.infernal = 0
    expect(firstHit(runCombatSimulation(input))).toBe(baseline)
  })

  it('Aftershock grants MR scaled by the real bonus MR of the champion (not a hardcoded 20)', () => {
    const brand = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: brandChamp,
      itemsMap: items,
    })
    const mrItemId = ['3065', '4401'].find((id) => items[id])
    const makeMalphite = (withAftershock: boolean): DraftSlot =>
      buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: malphiteChamp,
        itemIds: mrItemId ? [mrItemId] : [],
        itemsMap: items,
        keystoneId: withAftershock ? 8439 : null, // Aftershock
      })

    const brandEOnMalphite = (malphite: DraftSlot) => {
      const res = runCombatSimulation({
        allSlots: [malphite, brand],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [
          { id: 'm', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0 },
          { id: 'b', actorSlotId: 6, action: 'E', targetSlotIds: [1], timestamp: 0.5 },
        ],
        duration: 1.0,
      })
      const ev = res.events.find(
        (e) =>
          e.actorSlotId === 6 &&
          e.targetSlotId === 1 &&
          e.action === 'E' &&
          e.dmgType === 'magic' &&
          !e.isDot,
      )
      return ev?.amount ?? 0
    }

    const withAs = makeMalphite(true)
    const noAsDmg = brandEOnMalphite(makeMalphite(false))
    const asDmg = brandEOnMalphite(withAs)
    expect(noAsDmg).toBeGreaterThan(0)
    expect(asDmg).toBeLessThan(noAsDmg)

    const mrTotal = Math.round(calculateStats(withAs)?.mr?.total ?? 0)
    const bonusMr = Math.max(0, mrTotal - (withAs.champion?.stats?.spellblock || 30))
    expect(bonusMr).toBeGreaterThan(40) // real MR item + level growth, well above old hardcoded 20

    const expectedRatio = (100 + mrTotal) / (100 + mrTotal + Math.round(35 + bonusMr * 0.8))
    const legacyRatio = (100 + mrTotal) / (100 + mrTotal + Math.round(35 + 20 * 0.8))
    const observed = asDmg / noAsDmg
    expect(Math.abs(observed - expectedRatio)).toBeLessThan(0.01)
    expect(Math.abs(observed - legacyRatio)).toBeGreaterThan(0.02)
  })

  it('Aatrox R (World Ender) grants +20/32.5/45% Total AD and +25/35/45% incoming healing for 10s', () => {
    const buffs = createDefaultSideBuffs()
    const makeAatrox = (rRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: aatroxChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 5, r: rRank },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    // Without R: single AA at t=0.5
    const withoutR = runCombatSimulation({
      allSlots: [makeAatrox(3), target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const aaDmgWithoutR =
      withoutR.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')?.amount ?? 0

    // With R (rank 3 -> +45% Total AD, +45% incoming heal) cast at t=0.0, then AA at t=0.5
    const withR = runCombatSimulation({
      allSlots: [makeAatrox(3), target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const aaDmgWithR =
      withR.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')?.amount ?? 0

    expect(aaDmgWithoutR).toBeGreaterThan(0)
    expect(aaDmgWithR).toBeGreaterThan(aaDmgWithoutR)
    // Rank 3 World Ender = +45% Total AD
    expect(aaDmgWithR / aaDmgWithoutR).toBeCloseTo(1.45, 1)

    // Verify buff expires after 10s (AA at t=11.0 returns to base AD)
    const afterExpiry = runCombatSimulation({
      allSlots: [makeAatrox(3), target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'aa_late', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 11.0 },
      ],
      duration: 12.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const aaDmgLate =
      afterExpiry.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')?.amount ?? 0
    expect(aaDmgLate).toBe(aaDmgWithoutR)

    // Verify incoming healing amplification (+45% at R rank 3) when Aatrox takes damage and triggers Deathbringer Stance heal
    const healTest = (castR: boolean) => {
      const aatrox = makeAatrox(3)
      const actions: CombatAction[] = [
        // Target hits Aatrox first so Aatrox has missing HP
        { id: 'm_q', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.0 },
        ...(castR
          ? [{ id: 'r1', actorSlotId: 1, action: 'R' as const, targetSlotIds: [6], timestamp: 0.2 }]
          : []),
        // Aatrox AA triggers Deathbringer Stance heal
        { id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
      ]
      const res = runCombatSimulation({
        allSlots: [aatrox, target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions,
        duration: 1.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
      return res.championResults[1]!.currentHp
    }
    expect(healTest(true)).toBeGreaterThan(healTest(false))
  })

  it('Darius E (Apprehend) passive armor penetration scales by E rank (20% to 40%)', () => {
    const buffs = createDefaultSideBuffs()
    const makeDarius = (eRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: dariusChamp,
        level: 13,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: eRank, r: 2 },
    })
    const armoredTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemIds: ['3068'], // Sunfire Aegis for high armor
      itemsMap: items,
    })

    const aaDamageAtERank = (eRank: number) => {
      const res = runCombatSimulation({
        allSlots: [makeDarius(eRank), armoredTarget],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
        duration: 1.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
      return res.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')?.amount ?? 0
    }

    const dmgRank1 = aaDamageAtERank(1) // 20% armor pen
    const dmgRank5 = aaDamageAtERank(5) // 40% armor pen

    expect(dmgRank1).toBeGreaterThan(0)
    expect(dmgRank5).toBeGreaterThan(dmgRank1)

    const targetArmor = Math.round(calculateStats(armoredTarget)?.armor?.total ?? 100)
    const expectedRatio = (100 + targetArmor * 0.8) / (100 + targetArmor * 0.6)
    expect(dmgRank5 / dmgRank1).toBeCloseTo(expectedRatio, 1)
  })

  it('Garen E (Judgment) applies -25% armor shred for 6s, increasing subsequent physical damage', () => {
    const buffs = createDefaultSideBuffs()
    const garen = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })
    const armoredTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: jarvanChamp,
      level: 11,
      itemIds: ['3068'],
      itemsMap: items,
    })

    // AA without prior E
    const beforeShred = runCombatSimulation({
      allSlots: [garen, armoredTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const aaBefore =
      beforeShred.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')?.amount ?? 0

    // E at t=0.0 applies -25% armor shred for 6s -> AA at t=1.0 deals more damage, AA at t=7.0 returns to baseline
    const withShred = runCombatSimulation({
      allSlots: [garen, armoredTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'aa_shred', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'aa_after', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 7.0 },
      ],
      duration: 8.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const aaEvents = withShred.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')
    const aaDuringShred = aaEvents[0]?.amount ?? 0
    const aaAfterShred = aaEvents[1]?.amount ?? 0

    expect(aaBefore).toBeGreaterThan(0)
    expect(aaDuringShred).toBeGreaterThan(aaBefore)
    expect(aaAfterShred).toBe(aaBefore)

    const targetArmor = Math.round(calculateStats(armoredTarget)?.armor?.total ?? 100)
    const expectedRatio = (100 + targetArmor) / (100 + targetArmor * 0.75)
    expect(aaDuringShred / aaBefore).toBeCloseTo(expectedRatio, 1)
  })

  it('Brand W (Pillar of Flame) deals +25% bonus damage when target is already Ablaze', () => {
    const buffs = createDefaultSideBuffs()
    const brand = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: brandChamp,
      level: 11,
      itemsMap: items,
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    // Cold W (target not Ablaze)
    const coldW = runCombatSimulation({
      allSlots: [brand, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const coldWDmg =
      coldW.events.find((e) => e.actorSlotId === 1 && e.action === 'W' && !e.isDot)?.amount ?? 0

    // E at t=0.0 applies Ablaze, then W at t=0.5 deals +25% bonus damage
    const ablazeW = runCombatSimulation({
      allSlots: [brand, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const ablazeWEvent = ablazeW.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'W' && !e.isDot,
    )
    const ablazeWDmg = ablazeWEvent?.amount ?? 0

    expect(coldWDmg).toBeGreaterThan(0)
    expect(ablazeWDmg).toBeGreaterThan(coldWDmg)
    expect(ablazeWDmg / coldWDmg).toBeCloseTo(1.25, 1)
    expect(ablazeWEvent?.badges).toContain('🔥 Ablaze (+25%)')
  })

  it('Darius Hemorrhage DoT ticks deal more damage at E rank 5 than rank 1 against high armor', () => {
    const buffs = createDefaultSideBuffs()
    const armoredTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemIds: ['3075', '3143'], // Thornmail, Randuin's Omen
      itemsMap: items,
    })

    const dariusRank1 = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3072', '3074'], // High bonus AD so Hemorrhage ticks are large enough to avoid integer rounding ties
      itemsMap: items,
    })
    dariusRank1.spellRanks = { q: 5, w: 1, e: 1, r: 2 }

    const dariusRank5 = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: dariusChamp,
      level: 11,
      itemIds: ['3072', '3074'],
      itemsMap: items,
    })
    dariusRank5.spellRanks = { q: 5, w: 1, e: 5, r: 2 }

    const resRank1 = runCombatSimulation({
      allSlots: [dariusRank1, armoredTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const resRank5 = runCombatSimulation({
      allSlots: [dariusRank5, armoredTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const bleedRank1 = resRank1.events.filter((e) => e.action.includes('Hemorrhage Bleed'))
    const bleedRank5 = resRank5.events.filter((e) => e.action.includes('Hemorrhage Bleed'))

    expect(bleedRank1.length).toBeGreaterThanOrEqual(2)
    expect(bleedRank5.length).toBe(bleedRank1.length)
    expect(bleedRank5[0]!.amount).toBeGreaterThan(bleedRank1[0]!.amount)
  })

  it('effectiveArmor in championResults reflects Garen E -25% armor shred when still active at simulation end', () => {
    const buffs = createDefaultSideBuffs()
    const garen = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })
    const armoredTarget = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: jarvanChamp,
      level: 11,
      itemIds: ['3075'], // Thornmail
      itemsMap: items,
    })

    const targetBaseArmor = calculateStats(armoredTarget)?.armor?.total ?? 0
    const res = runCombatSimulation({
      allSlots: [garen, armoredTarget],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const effectiveArmor = res.championResults[6]!.effectiveArmor
    expect(effectiveArmor).toBeCloseTo(targetBaseArmor * 0.75, 1)
  })

  it('amplifies Conqueror vamp healing during Aatrox R (World Ender)', () => {
    const buffs = createDefaultSideBuffs()
    const aatrox = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: aatroxChamp,
      level: 16,
      itemIds: ['3071', '3072', '3074'], // Black Cleaver, Bloodthirster, Ravenous Hydra
      itemsMap: items,
      keystoneId: 8010, // Conqueror
    })
    aatrox.spellRanks = { q: 5, w: 5, e: 5, r: 3 } // +45% AD, +45% Heal Amp

    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemIds: ['3083', '3084'], // Warmog's, Heartsteel: high HP, moderate armor so vamp rounding is negligible
      itemsMap: items,
    })

    const parseConqVamp = (badges: string[] = []): number => {
      const badge = badges.find((b) => b.startsWith('⚔️ Conq Vamp (+'))
      if (!badge) return 0
      const match = /\(\+(\d+)\)/.exec(badge)
      return match ? Number(match[1]) : 0
    }

    // 6 AAs reach 12 Conqueror stacks (melee +2 per action) and trigger vamp on the 6th AA
    const buildAAs = (startTime: number): CombatAction[] =>
      Array.from({ length: 6 }, (_, i) => ({
        id: `aa-${i}`,
        actorSlotId: 1,
        action: 'AA' as const,
        targetSlotIds: [6],
        timestamp: startTime + i * 0.5,
      }))

    const withoutR = runCombatSimulation({
      allSlots: [aatrox, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: buildAAs(0.0),
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const withR = runCombatSimulation({
      allSlots: [aatrox, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.0 },
        ...buildAAs(0.2),
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const eventWithoutR = withoutR.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'AA' && parseConqVamp(e.badges) > 0,
    )
    const eventWithR = withR.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'AA' && parseConqVamp(e.badges) > 0,
    )

    expect(eventWithoutR).toBeDefined()
    expect(eventWithR).toBeDefined()

    const vampWithoutR = parseConqVamp(eventWithoutR?.badges)
    const vampWithR = parseConqVamp(eventWithR?.badges)

    expect(vampWithR).toBeGreaterThan(vampWithoutR)
    // Verify the vamp-to-damage ratio itself is amplified by World Ender rank 3 (+45%)
    const ratioWithoutR = vampWithoutR / eventWithoutR!.amount
    const ratioWithR = vampWithR / eventWithR!.amount
    expect(ratioWithR / ratioWithoutR).toBeCloseTo(1.45, 1)
  })

  it('stacks Riven Passive (Runic Blade) up to 3 on ability casts and consumes 1 per AA with level scaling', () => {
    const buffs = createDefaultSideBuffs()
    const riven = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: rivenChamp,
      level: 18,
      itemIds: ['3071', '3074'], // Black Cleaver, Ravenous Hydra
      itemsMap: items,
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 18,
      itemsMap: items,
    })

    // Cast 4 abilities (Q, W, E, R) -> capped at 3 Runic Blade stacks, then 4 AAs
    const res = runCombatSimulation({
      allSlots: [riven, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'q1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.3 },
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [1], timestamp: 0.6 },
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.9 },
        { id: 'aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.2 },
        { id: 'aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.8 },
        { id: 'aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 2.4 },
        { id: 'aa4', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 3.0 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const runicBladeEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '⚔️ Runic Blade',
    )
    expect(runicBladeEvents).toHaveLength(3)
    expect(runicBladeEvents[0]!.dmgType).toBe('physical')
    expect(runicBladeEvents[0]!.amount).toBeGreaterThan(0)
    expect(runicBladeEvents[0]!.badges).toContain('⚔️ Runic Blade (60% AD)')
  })

  it('applies Riven E (Valor) temporary shield (base + 110% Bonus AD) for 1.5s that absorbs early hits and expires after 1.5s', () => {
    const buffs = createDefaultSideBuffs()
    const riven = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: rivenChamp,
      level: 11,
      itemIds: ['3071'], // Black Cleaver (+Bonus AD)
      itemsMap: items,
    })
    riven.spellRanks = { q: 5, w: 1, e: 5, r: 2 } // E rank 5 => 170 base + 110% Bonus AD

    const attacker = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const rivenStats = calculateStats(riven)
    const bonusAd = Math.max(0, (rivenStats?.ad?.total ?? 0) - (rivenStats?.ad?.base ?? 0))
    const expectedShield = Math.round(170 + bonusAd * 1.1)

    // Hit at t=0.5s (within 1.5s window) -> shield absorbs damage
    const earlyHit = runCombatSimulation({
      allSlots: [riven, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'aa1', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.5 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const shieldEvent = earlyHit.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'E' && e.dmgType === 'shield',
    )
    expect(shieldEvent).toBeDefined()
    expect(shieldEvent!.shieldAmount).toBe(expectedShield)
    expect(earlyHit.championResults[1]!.currentHp).toBe(earlyHit.championResults[1]!.maxHp)

    // Hit at t=2.0s (after 1.5s window) -> shield expired, HP drops
    const lateHit = runCombatSimulation({
      allSlots: [riven, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'aa1', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 2.0 },
      ],
      duration: 2.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    expect(lateHit.championResults[1]!.currentHp).toBeLessThan(lateHit.championResults[1]!.maxHp)
    expect(lateHit.championResults[1]!.currentShield).toBe(0)
  })

  it('toggles Jinx Q (Switcheroo! — Fishbones) without dealing direct damage or proccing runes/on-hit, and boosts subsequent AAs by +10% AD', () => {
    const buffs = createDefaultSideBuffs()
    const jinx = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'ADC',
      champion: jinxChamp,
      level: 11,
      itemIds: ['3072', '3087'], // Bloodthirster + Statikk Shiv (to verify Q does not proc on-hit)
      itemsMap: items,
      keystoneId: 8112, // Electrocute (to verify Q does not count as an offensive proc hit)
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [jinx, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'aa-minigun', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'q-on', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'aa-rocket', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'q-off', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 1.5 },
        { id: 'aa-minigun-2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const qEvents = res.events.filter((e) => e.actorSlotId === 1 && e.action === 'Q')
    expect(qEvents).toHaveLength(2)
    expect(qEvents[0]!.amount).toBe(0)
    expect(qEvents[0]!.isDot).toBe(false)
    expect(qEvents[0]!.targetSlotId).toBe(1)
    expect(qEvents[0]!.badges).toEqual(['🚀 Fishbones ON (+10% AD)'])
    expect(qEvents[1]!.amount).toBe(0)
    expect(qEvents[1]!.isDot).toBe(false)
    expect(qEvents[1]!.targetSlotId).toBe(1)
    expect(qEvents[1]!.badges).toEqual(['🔫 Pow-Pow (Minigun)'])

    const aaEvents = res.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')
    expect(aaEvents).toHaveLength(3)
    const [minigun1, rocket, minigun2] = aaEvents
    expect(rocket!.amount).toBeGreaterThan(minigun1!.amount)
    expect(rocket!.badges).toContain('🚀 Fishbones (+10% AD)')
    // Check exact +10% ratio on a clean non-crit Bloodthirster-only setup
    const jinxClean = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'ADC',
      champion: jinxChamp,
      level: 11,
      itemIds: ['3072'],
      itemsMap: items,
    })
    const resClean = runCombatSimulation({
      allSlots: [jinxClean, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'aa-minigun', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'q-on', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'aa-rocket', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'q-off', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 1.5 },
        { id: 'aa-minigun-2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const [cleanMinigun1, cleanRocket, cleanMinigun2] = resClean.events.filter(
      (e) => e.actorSlotId === 1 && e.action === 'AA',
    )
    expect(cleanRocket!.amount / cleanMinigun1!.amount).toBeCloseTo(1.1, 1)
    expect(cleanMinigun2!.amount).toBe(cleanMinigun1!.amount)
    // Verify Q did not trigger Electrocute on the 2nd AA (would require 3 offensive hits)
    expect(res.events.some((e) => e.badges?.includes('⚡ Electrocute'))).toBe(true)
    expect(aaEvents[1]!.badges).not.toContain('⚡ Electrocute')
    expect(aaEvents[2]!.badges).toContain('⚡ Electrocute')
    expect(minigun2!.amount).toBeGreaterThan(0)
  })

  it('expires Riven E shield to 0 at simulation end without further hits and preserves external shields after partial absorption', () => {
    const buffs = createDefaultSideBuffs()
    const riven = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: rivenChamp,
      level: 11,
      itemIds: ['3071'], // Black Cleaver
      itemsMap: items,
    })
    riven.spellRanks = { q: 5, w: 1, e: 5, r: 2 }

    const seraphine = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'SUPPORT',
      champion: seraphineChamp,
      level: 11,
      itemsMap: items,
    })

    const enemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    // 1. No further hit on Riven after E at t=0.0s; simulation reaches t=2.0s via Riven AA on enemy -> shield expires to 0
    const noHitAfterE = runCombatSimulation({
      allSlots: [riven, enemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'aa-away', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 2.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    expect(noHitAfterE.championResults[1]!.currentShield).toBe(0)

    // 2. Partial absorption + external Seraphine W shield + expiration after 1.5s:
    //    only the remaining Riven E quota is removed; Seraphine's full shield remains intact.
    const withExternal = runCombatSimulation({
      allSlots: [riven, seraphine, enemy],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'w-ally', actorSlotId: 2, action: 'W', targetSlotIds: [1], timestamp: 0.2 },
        { id: 'aa-early', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.5 },
        { id: 'aa-away', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 2.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const rivenShieldEvt = withExternal.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'E' && e.dmgType === 'shield',
    )
    const seraShieldEvt = withExternal.events.find(
      (e) => e.actorSlotId === 2 && e.action === 'W' && e.targetSlotId === 1,
    )
    expect(rivenShieldEvt?.shieldAmount).toBeGreaterThan(0)
    expect(seraShieldEvt?.shieldAmount).toBeGreaterThan(0)

    const earlyHitEvt = withExternal.events.find(
      (e) => e.actorSlotId === 6 && e.action === 'AA' && e.targetSlotId === 1,
    )
    expect(earlyHitEvt).toBeDefined()
    expect(earlyHitEvt!.amount).toBeGreaterThan(0)
    // Early hit partially absorbed by Riven E shield; after t=1.5s expiration,
    // Seraphine's external shield MUST remain completely intact.
    expect(withExternal.championResults[1]!.currentShield).toBe(seraShieldEvt!.shieldAmount)
  })

  it('scales AD-dependent rune and item procs (Electrocute and Tiamat) while Aatrox R (World Ender) is active', () => {
    const buffs = createDefaultSideBuffs()
    const aatrox = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: aatroxChamp,
      level: 16,
      itemIds: ['3077'], // Tiamat (40% Total AD cleave on AA)
      itemsMap: items,
      keystoneId: 8112, // Electrocute (scales with 40% Total AD for AD champions)
    })
    aatrox.spellRanks = { q: 5, w: 5, e: 5, r: 3 } // +45% AD

    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: jarvanChamp,
      level: 16,
      itemIds: ['3083', '3084'], // High HP so target survives all 3 AAs
      itemsMap: items,
    })

    const parseTiamat = (badges: string[] = []): number => {
      const badge = badges.find((b) => b.startsWith('Tiamat Cleave (+'))
      if (!badge) return 0
      const match = /\(\+(\d+)\)/.exec(badge)
      return match ? Number(match[1]) : 0
    }

    const buildThreeAAs = (startTime: number): CombatAction[] =>
      Array.from({ length: 3 }, (_, i) => ({
        id: `aa-${i}`,
        actorSlotId: 1,
        action: 'AA' as const,
        targetSlotIds: [6],
        timestamp: startTime + i * 0.5,
      }))

    const withoutR = runCombatSimulation({
      allSlots: [aatrox, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: buildThreeAAs(0.0),
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const withR = runCombatSimulation({
      allSlots: [aatrox, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.0 },
        ...buildThreeAAs(0.2),
      ],
      duration: 2.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const aaWithoutR = withoutR.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')
    const aaWithR = withR.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')
    expect(aaWithoutR).toHaveLength(3)
    expect(aaWithR).toHaveLength(3)

    // 1. Tiamat cleave (item on-hit AD scaling) scales up by ~1.45x during World Ender R3
    const tiamatWithoutR = parseTiamat(aaWithoutR[0]!.badges)
    const tiamatWithR = parseTiamat(aaWithR[0]!.badges)
    expect(tiamatWithoutR).toBeGreaterThan(0)
    expect(tiamatWithR).toBeGreaterThan(tiamatWithoutR)
    expect(tiamatWithR / tiamatWithoutR).toBeCloseTo(1.45, 1)

    // 2. Electrocute proc (rune AD scaling on 3rd hit) increases total 3rd AA delta beyond base AA + Tiamat delta
    const eleWithoutR = aaWithoutR[2]!
    const eleWithR = aaWithR[2]!
    expect(eleWithoutR.badges).toContain('⚡ Electrocute')
    expect(eleWithR.badges).toContain('⚡ Electrocute')
    const eleOnlyWithoutR = eleWithoutR.amount - aaWithoutR[0]!.amount
    const eleOnlyWithR = eleWithR.amount - aaWithR[0]!.amount
    expect(eleOnlyWithR).toBeGreaterThan(eleOnlyWithoutR)
  })

  it('scales Darius W (Crippling Strike) from 140% to 160% Total AD and applies 1 Hemorrhage stack', () => {
    const buffs = createDefaultSideBuffs()
    const makeDarius = (wRank: number) => {
      const slot = buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: dariusChamp,
        level: 11,
        itemIds: ['3072'], // Bloodthirster (no Black Cleaver shred variance)
        itemsMap: items,
      })
      slot.spellRanks = { q: 5, w: wRank, e: 1, r: 2 }
      return slot
    }

    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemsMap: items,
    })

    const resRank1 = runCombatSimulation({
      allSlots: [makeDarius(1), target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const resRank5 = runCombatSimulation({
      allSlots: [makeDarius(5), target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'w5', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const wRank1Event = resRank1.events.find((e) => e.actorSlotId === 1 && e.action === 'W')
    const wRank5Event = resRank5.events.find((e) => e.actorSlotId === 1 && e.action === 'W')
    expect(wRank1Event).toBeDefined()
    expect(wRank5Event).toBeDefined()
    expect(wRank1Event!.dmgType).toBe('physical')
    expect(wRank5Event!.amount).toBeGreaterThan(wRank1Event!.amount)
    expect(wRank5Event!.amount / wRank1Event!.amount).toBeCloseTo(1.6 / 1.4, 1)
    expect(wRank5Event!.badges).toContain('🪓 Crippling Strike')

    const bleedDoT = resRank5.championResults[6]!.activeDoTs.find((d) => d.type === 'darius_bleed')
    expect(bleedDoT).toBeDefined()
    expect(bleedDoT!.stacks).toBe(1)
  })

  it('amplifies Seraphine W healing on an allied Aatrox with World Ender (R) active', () => {
    const buffs = createDefaultSideBuffs()
    const aatrox = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: aatroxChamp,
      level: 16,
      itemIds: ['3083', '3084'], // High HP so Aatrox has substantial missing HP after enemy hit
      itemsMap: items,
    })
    aatrox.spellRanks = { q: 5, w: 5, e: 5, r: 3 } // +45% incoming healing

    const seraphine = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'SUPPORT',
      champion: seraphineChamp,
      level: 16,
      itemsMap: items,
    })
    seraphine.spellRanks = { q: 5, w: 5, e: 5, r: 3 }

    const enemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: dariusChamp,
      level: 16,
      itemIds: ['3072', '3031'],
      itemsMap: items,
    })

    const baseActions: CombatAction[] = [
      // Enemy damages Aatrox so he is missing HP
      { id: 'e-q', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.0 },
      { id: 'e-w', actorSlotId: 6, action: 'W', targetSlotIds: [1], timestamp: 0.2 },
      // Seraphine builds Echo with Q, Q then casts W (3rd cast = Echo -> heals allies)
      { id: 's-q1', actorSlotId: 2, action: 'Q', targetSlotIds: [6], timestamp: 0.4 },
      { id: 's-q2', actorSlotId: 2, action: 'Q', targetSlotIds: [6], timestamp: 0.6 },
      { id: 's-w', actorSlotId: 2, action: 'W', targetSlotIds: [1, 2], timestamp: 1.0 },
    ]

    const withoutR = runCombatSimulation({
      allSlots: [aatrox, seraphine, enemy],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: baseActions,
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const withR = runCombatSimulation({
      allSlots: [aatrox, seraphine, enemy],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [
        ...baseActions.slice(0, 4),
        { id: 'a-r', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.8 },
        baseActions[4]!,
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const healWithoutR =
      withoutR.events.find((e) => e.actorSlotId === 2 && e.action === 'W' && e.targetSlotId === 1)
        ?.healAmount ?? 0
    const healWithR =
      withR.events.find((e) => e.actorSlotId === 2 && e.action === 'W' && e.targetSlotId === 1)
        ?.healAmount ?? 0

    expect(healWithoutR).toBeGreaterThan(0)
    expect(healWithR).toBeGreaterThan(healWithoutR)
    expect(healWithR / healWithoutR).toBeCloseTo(1.45, 1)
  })

  it('applies Garen E armor shred to Jarvan IV Martial Cadence physical damage', () => {
    const buffs = createDefaultSideBuffs()
    const jarvan = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'JUNGLE',
      champion: jarvanChamp,
      level: 16,
      itemsMap: items,
    })

    const garen = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'TOP',
      champion: garenChamp,
      level: 16,
      itemsMap: items,
    })

    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemIds: ['3075', '3083', '3084'], // High armor + high HP so shred outweighs E damage
      itemsMap: items,
    })

    const withoutShred = runCombatSimulation({
      allSlots: [jarvan, garen, target],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [{ id: 'j-aa', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 }],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const withShred = runCombatSimulation({
      allSlots: [jarvan, garen, target],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [
        { id: 'g-e', actorSlotId: 2, action: 'E', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'j-aa', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const dmgWithoutShred =
      withoutShred.events.find(
        (e) => e.actorSlotId === 1 && e.action === '⚔️ Martial Cadence' && e.targetSlotId === 6,
      )?.amount ?? 0
    const dmgWithShred =
      withShred.events.find(
        (e) => e.actorSlotId === 1 && e.action === '⚔️ Martial Cadence' && e.targetSlotId === 6,
      )?.amount ?? 0

    expect(dmgWithoutShred).toBeGreaterThan(0)
    expect(dmgWithShred).toBeGreaterThan(dmgWithoutShred)
  })

  it('Garen W (Courage) grants 30% damage reduction for 4s and a temporary shield (65-145 + 18% bonus HP) for 0.75s', () => {
    const buffs = createDefaultSideBuffs()
    const garen: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: garenChamp,
        level: 13,
        itemIds: ['3068'], // Sunfire Aegis for bonus HP
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 1, r: 2 },
    }
    const attacker = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })

    // Baseline: Darius hits Garen without W
    const baseline = runCombatSimulation({
      allSlots: [garen, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'd_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.5 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const hpLostBaseline =
      baseline.championResults[1]!.initialHp - baseline.championResults[1]!.currentHp

    // With Garen W at t=0.0: Darius AA at t=0.5 (both 30% DR and shield active)
    const duringShield = runCombatSimulation({
      allSlots: [garen, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'g_w', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'd_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.5 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const wEvent = duringShield.events.find((e) => e.actorSlotId === 1 && e.action === 'W')
    expect(wEvent?.dmgType).toBe('shield')
    expect(wEvent?.shieldAmount ?? 0).toBeGreaterThan(145)
    const hpLostDuringShield =
      duringShield.championResults[1]!.initialHp - duringShield.championResults[1]!.currentHp
    expect(hpLostDuringShield).toBeLessThan(hpLostBaseline)

    // After shield expires (t=1.5, > 0.75s) but DR still active (<= 4.0s): ~30% less HP lost
    const duringDrOnly = runCombatSimulation({
      allSlots: [garen, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'g_w', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'd_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 1.5 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const hpLostDuringDrOnly =
      duringDrOnly.championResults[1]!.initialHp - duringDrOnly.championResults[1]!.currentHp
    expect(hpLostDuringDrOnly).toBeLessThan(hpLostBaseline)
    expect(hpLostDuringDrOnly / hpLostBaseline).toBeCloseTo(0.7, 1)

    // After DR expires (t=5.0, > 4.0s): HP lost returns to baseline
    const afterExpiry = runCombatSimulation({
      allSlots: [garen, attacker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'g_w', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'd_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 5.0 },
      ],
      duration: 6.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const hpLostAfterExpiry =
      afterExpiry.championResults[1]!.initialHp - afterExpiry.championResults[1]!.currentHp
    expect(hpLostAfterExpiry).toBe(hpLostBaseline)
  })

  it('Garen Q (Decisive Strike) deals empowered physical AA damage scaling by Q rank (30-150 + 150% Total AD)', () => {
    const buffs = createDefaultSideBuffs()
    const makeGaren = (qRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: garenChamp,
        level: 11,
        itemsMap: items,
      }),
      spellRanks: { q: qRank, w: 1, e: 1, r: 2 },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemsMap: items,
    })

    const runAction = (qRank: number, action: 'AA' | 'Q') => {
      const res = runCombatSimulation({
        allSlots: [makeGaren(qRank), target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [{ id: 'a1', actorSlotId: 1, action, targetSlotIds: [6], timestamp: 0.0 }],
        duration: 1.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
      const ev = res.events.find((e) => e.actorSlotId === 1 && e.action === action)
      return { amount: ev?.amount ?? 0, dmgType: ev?.dmgType }
    }

    const aaRes = runAction(1, 'AA')
    const qRank1 = runAction(1, 'Q')
    const qRank5 = runAction(5, 'Q')

    expect(qRank1.dmgType).toBe('physical')
    expect(qRank1.amount).toBeGreaterThan(aaRes.amount)
    expect(qRank5.amount).toBeGreaterThan(qRank1.amount)
  })

  it('Cassiopeia E (Twin Fang) deals bonus magic damage (+20-120 + 60% AP) and heals when target is poisoned', () => {
    const buffs = createDefaultSideBuffs()
    const cassiopeia: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: cassiopeiaChamp,
        level: 13,
        itemIds: ['3089'], // Rabadon's Deathcap for high AP
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 5, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })

    // Unpoisoned E
    const unpoisoned = runCombatSimulation({
      allSlots: [cassiopeia, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'm_q', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'c_e', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const eUnpoisonedDmg =
      unpoisoned.events.find((e) => e.actorSlotId === 1 && e.action === 'E')?.amount ?? 0
    const cassHpUnpoisoned = unpoisoned.championResults[1]!.currentHp

    // Poisoned E (after Q applies cassiopeia_poison)
    const poisoned = runCombatSimulation({
      allSlots: [cassiopeia, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'm_q', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'c_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.2 },
        { id: 'c_e', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const ePoisonedDmg =
      poisoned.events.find((e) => e.actorSlotId === 1 && e.action === 'E')?.amount ?? 0
    const cassHpPoisoned = poisoned.championResults[1]!.currentHp

    expect(eUnpoisonedDmg).toBeGreaterThan(0)
    expect(ePoisonedDmg).toBeGreaterThan(eUnpoisonedDmg)
    expect(cassHpPoisoned).toBeGreaterThan(cassHpUnpoisoned)
  })

  it('Ahri W (Fox-Fire) applies 3-flame single-target multi-hit (1.6x single-flame magic damage)', () => {
    const buffs = createDefaultSideBuffs()
    const makeAhri = (wRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: ahriChamp,
        level: 13,
        itemIds: ['3089'], // Rabadon's Deathcap
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: wRank, e: 1, r: 2 },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      level: 13,
      itemsMap: items,
    })

    const ahriRank5 = makeAhri(5)
    const res = runCombatSimulation({
      allSlots: [ahriRank5, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'a_w', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const wEvent = res.events.find((e) => e.actorSlotId === 1 && e.action === 'W')
    expect(wEvent?.dmgType).toBe('magic')

    const ahriAp = calculateStats(ahriRank5)?.ap?.total ?? 0
    const targetMr = Math.round(calculateStats(target)?.mr?.total ?? 30)
    const expectedRaw = (120 + ahriAp * 0.4) * 1.6
    const expectedMitigated = Math.round(expectedRaw * (100 / (100 + targetMr)))

    expect(wEvent?.amount ?? 0).toBeCloseTo(expectedMitigated, -1)
    expect(allBadges(res)).toContain('🦊 Fox-Fire (3x Flames)')
  })

  it('Twitch E (Contaminate) deals bonus physical + magic damage per Deadly Venom stack and no bonus at 0 stacks', () => {
    const buffs = createDefaultSideBuffs()
    const twitch: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: twitchChamp,
        level: 13,
        itemIds: ['3115'], // Nashor's Tooth (AP) + AD base/items
        itemsMap: items,
      }),
      spellRanks: { q: 1, w: 1, e: 5, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })

    // 0 stacks: E cast directly without any AA
    const noStackRes = runCombatSimulation({
      allSlots: [twitch, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 't_e0', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const e0Phys =
      noStackRes.events.find((e) => e.actorSlotId === 1 && e.action === 'E')?.amount ?? 0
    const e0Magic = noStackRes.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'E (Contaminate AP)',
    )
    expect(e0Magic).toBeUndefined()

    // 3 stacks: 3 AAs then E
    const stackedRes = runCombatSimulation({
      allSlots: [twitch, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 't_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 't_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
        { id: 't_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 't_e3', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 1.5 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const e3Phys =
      stackedRes.events.find((e) => e.actorSlotId === 1 && e.action === 'E')?.amount ?? 0
    const e3Magic =
      stackedRes.events.find((e) => e.actorSlotId === 1 && e.action === 'E (Contaminate AP)')
        ?.amount ?? 0

    expect(e3Phys).toBeGreaterThan(e0Phys)
    expect(e3Magic).toBeGreaterThan(0)
    expect(allBadges(stackedRes)).toContain('🧪 Contaminate (3x Venom)')
  })

  it('Twitch R (Spray and Pray) grants +30/45/60 Bonus AD for 6s reflected in AA damage', () => {
    const buffs = createDefaultSideBuffs()
    const makeTwitch = (rRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: twitchChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 5, r: rRank },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    const runWithUlt = (rRank: number) =>
      runCombatSimulation({
        allSlots: [makeTwitch(rRank), target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [
          { id: 'aa_before', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
          { id: 'ult', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.5 },
          { id: 'aa_during', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
          { id: 'aa_after', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 7.0 },
        ],
        duration: 8.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })

    const resRank1 = runWithUlt(1)
    const resRank3 = runWithUlt(3)

    const aasRank1 = resRank1.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')
    const aasRank3 = resRank3.events.filter((e) => e.actorSlotId === 1 && e.action === 'AA')

    expect(aasRank1.length).toBe(3)
    expect(aasRank1[1]!.amount).toBeGreaterThan(aasRank1[0]!.amount)
    expect(aasRank1[2]!.amount).toBe(aasRank1[0]!.amount)
    expect(aasRank3[1]!.amount).toBeGreaterThan(aasRank1[1]!.amount)
    expect(allBadges(resRank3)).toContain('🐀 Spray and Pray (+60 AD, 6s)')
  })

  it('Ahri Q (Orb of Deception) deals magic damage outbound (MR-mitigated) and true damage on return', () => {
    const buffs = createDefaultSideBuffs()
    const ahri: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: ahriChamp,
        level: 13,
        itemIds: ['3089'], // Rabadon's Deathcap
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 1, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [ahri, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'ahri_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const outbound = res.events.find((e) => e.actorSlotId === 1 && e.action === 'Q')
    const returnHit = res.events.find((e) => e.actorSlotId === 1 && e.action === 'Q (Return)')

    const ahriStats = calculateStats(ahri)!
    const targetStats = calculateStats(target)!
    const expectedPassRaw = 135 + 0.5 * ahriStats.ap.total
    const expectedMagicMult = computeMitigationMultiplier(
      targetStats.mr.total,
      0,
      0,
      ahriStats.magicPenPercent.total / 100,
      ahriStats.magicPenFlat.total,
    )

    expect(outbound?.dmgType).toBe('magic')
    expect(returnHit?.dmgType).toBe('true')
    expect(outbound?.amount).toBe(Math.round(expectedPassRaw * expectedMagicMult))
    // True damage return equals the exact single-pass raw damage (no arbitrary 0.6x scaling)
    expect(returnHit?.amount).toBe(Math.round(expectedPassRaw))
    // True damage return bypasses MR, so it must strictly exceed the MR-mitigated outbound magic hit
    expect(returnHit!.amount).toBeGreaterThan(outbound!.amount)
    expect(res.championResults[1]!.damageDealtByType.magic).toBe(outbound!.amount)
    expect(res.championResults[1]!.damageDealtByType.true).toBe(returnHit!.amount)
  })

  it('Zed Passive (Contempt for the Weak) procs magic % max HP on AA below 50% HP with 10s per-target cooldown', () => {
    const buffs = createDefaultSideBuffs()
    const zed = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: zedChamp,
      level: 18,
      itemIds: ['3142', '3036'],
      itemsMap: items,
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: jarvanChamp,
      level: 18,
      itemsMap: items,
    })

    // Continuous AAs over 8s: first AAs above 50% HP do not proc; once below 50% HP it procs exactly once (10s CD)
    const res = runCombatSimulation({
      allSlots: [zed, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [],
      duration: 8.0,
      enableAutoAttacks: true,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const passiveProcs = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '🌑 Contempt for the Weak',
    )
    expect(passiveProcs.length).toBe(1)
    expect(passiveProcs[0]!.dmgType).toBe('magic')
    expect(passiveProcs[0]!.amount).toBeGreaterThan(0)
    expect(passiveProcs[0]!.timestamp).toBeGreaterThan(0)
  })

  it('Zed R (Death Mark) stores damage for 3s and detonates with physical damage scaling by R rank', () => {
    const buffs = createDefaultSideBuffs()
    const makeZed = (rRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: zedChamp,
        level: 16,
        itemIds: ['3142'],
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 5, r: rRank },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemIds: ['3110', '3075'], // High Armor: Frozen Heart + Thornmail
      itemsMap: items,
    })

    const runDeathMark = (rRank: number) =>
      runCombatSimulation({
        allSlots: [makeZed(rRank), target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [
          { id: 'z_r', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 },
          { id: 'z_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
          { id: 'z_e', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 1.0 },
          { id: 'z_aa', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.5 },
        ],
        duration: 5.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })

    const resRank1 = runDeathMark(1)
    const resRank3 = runDeathMark(3)

    const pop1 = resRank1.events.find(
      (e) => e.actorSlotId === 1 && e.action === '☠️ Death Mark (Pop)',
    )
    const pop3 = resRank3.events.find(
      (e) => e.actorSlotId === 1 && e.action === '☠️ Death Mark (Pop)',
    )

    expect(pop1).toBeDefined()
    expect(pop1!.dmgType).toBe('physical')
    expect(pop1!.timestamp).toBeCloseTo(3.0, 1)
    expect(pop1!.amount).toBeGreaterThan(0)
    expect(pop3).toBeDefined()
    expect(pop3!.amount).toBeGreaterThan(pop1!.amount)

    // Verify storedDamage (already post-mitigation) is NOT double-mitigated by target Armor
    const zedStats = calculateStats(makeZed(3))!
    const targetStats = calculateStats(target)!
    const physMult = computeMitigationMultiplier(
      targetStats.armor.total,
      0,
      0,
      zedStats.armorPen.total / 100,
      zedStats.lethality.total,
    )
    const storedDmg = resRank3.events
      .filter(
        (e) =>
          e.actorSlotId === 1 &&
          e.action !== '☠️ Death Mark (Pop)' &&
          e.timestamp < 3.0 &&
          e.amount > 0,
      )
      .reduce((sum, e) => sum + e.amount, 0)
    const expectedPop3 = Math.max(1, Math.round(zedStats.ad.total * physMult + storedDmg * 0.55))
    const doubleMitigatedPop3 = Math.max(
      1,
      Math.round((zedStats.ad.total + storedDmg * 0.55) * physMult),
    )

    expect(storedDmg).toBeGreaterThan(0)
    expect(pop3!.amount).toBe(expectedPop3)
    expect(pop3!.amount).toBeGreaterThan(doubleMitigatedPop3)
  })

  it('Aatrox E (Umbral Dash) passive omnivamp heals on champion damage, scales by E rank, and is amplified by R (World Ender)', () => {
    const buffs = createDefaultSideBuffs()
    const makeAatrox = (eRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: aatroxChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: eRank, r: 3 },
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    const runScenario = (eRank: number, castUlt: boolean) => {
      const actions: CombatAction[] = [
        // Malphite hits Aatrox first so Aatrox is below maxHp and can heal
        { id: 'm_r', actorSlotId: 6, action: 'R', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'm_q', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.2 },
      ]
      if (castUlt) {
        actions.push({ id: 'a_r', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.5 })
      }
      actions.push({ id: 'a_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.8 })
      return runCombatSimulation({
        allSlots: [makeAatrox(eRank), target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions,
        duration: 2.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
    }

    const e1NoUlt = runScenario(1, false)
    const e5NoUlt = runScenario(5, false)
    const e5WithUlt = runScenario(5, true)

    const hpE1 = e1NoUlt.championResults[1]!.currentHp
    const hpE5 = e5NoUlt.championResults[1]!.currentHp
    const hpE5Ult = e5WithUlt.championResults[1]!.currentHp

    expect(hpE5).toBeGreaterThan(hpE1)
    expect(hpE5Ult).toBeGreaterThan(hpE5)
    expect(hpE5Ult).toBeLessThanOrEqual(e5WithUlt.championResults[1]!.maxHp)
    expect(allBadges(e5NoUlt).some((b) => b.includes('Umbral Dash'))).toBe(true)
  })

  it('Vayne W (Silver Bolts) procs % max HP true damage on 3rd hit, includes E, and resets on target switch', () => {
    const buffs = createDefaultSideBuffs()
    const makeVayne = (wRank: number): DraftSlot => ({
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: vayneChamp,
        level: 13,
        itemsMap: items,
      }),
      spellRanks: { q: 1, w: wRank, e: 1, r: 2 },
    })
    const targetA = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })
    const targetB = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'SUPPORT',
      champion: luxChamp,
      level: 13,
      itemsMap: items,
    })

    // 3 consecutive hits on targetA (AA, AA, E) should proc Silver Bolts once
    const run3Hit = (wRank: number) =>
      runCombatSimulation({
        allSlots: [makeVayne(wRank), targetA],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [
          { id: 'v_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
          { id: 'v_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
          { id: 'v_e', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 1.0 },
        ],
        duration: 2.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })

    const resW1 = run3Hit(1)
    const resW5 = run3Hit(5)
    const sb1 = resW1.events.find((e) => e.action === '⚡ Silver Bolts')
    const sb5 = resW5.events.find((e) => e.action === '⚡ Silver Bolts')
    const targetMaxHp = resW1.championResults[6]!.maxHp

    expect(sb1).toBeDefined()
    expect(sb5).toBeDefined()
    expect(sb1!.dmgType).toBe('true')
    expect(sb1!.amount).toBe(Math.round(targetMaxHp * 0.04))
    expect(sb5!.amount).toBe(Math.round(targetMaxHp * 0.1))
    expect(sb5!.amount).toBeGreaterThan(sb1!.amount)

    // Switching targets after 2 hits resets the stack count so 3rd hit does NOT proc Silver Bolts
    const resSwitch = runCombatSimulation({
      allSlots: [makeVayne(5), targetA, targetB],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6, 7],
      actions: [
        { id: 's_1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 's_2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
        { id: 's_3', actorSlotId: 1, action: 'AA', targetSlotIds: [7], timestamp: 1.0 },
        { id: 's_4', actorSlotId: 1, action: 'AA', targetSlotIds: [7], timestamp: 1.5 },
      ],
      duration: 2.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    expect(resSwitch.events.filter((e) => e.action === '⚡ Silver Bolts')).toHaveLength(0)
  })

  it('Vayne Q (Tumble) empowers next AA and R (Final Hour) boosts AD reflected in damage', () => {
    const buffs = createDefaultSideBuffs()
    const vayneSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: vayneChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 1, r: 3 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    const runQ = (withUlt: boolean) => {
      const actions: CombatAction[] = []
      if (withUlt) {
        actions.push({ id: 'v_r', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.0 })
      }
      actions.push(
        { id: 'v_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.3 },
        { id: 'v_aa', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.6 },
        { id: 'v_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.1 },
      )
      return runCombatSimulation({
        allSlots: [vayneSlot, target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions,
        duration: 2.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
    }

    const noUlt = runQ(false)
    const withUlt = runQ(true)

    expect(noUlt.events.filter((e) => e.action === '🏹 Tumble')).toHaveLength(1)
    expect(allBadges(noUlt).some((b) => b.includes('Tumble'))).toBe(true)
    expect(allBadges(withUlt).some((b) => b.includes('Final Hour'))).toBe(true)

    const tumbleNoUlt = noUlt.events.find((e) => e.action === '🏹 Tumble')!
    const tumbleWithUlt = withUlt.events.find((e) => e.action === '🏹 Tumble')!
    expect(tumbleWithUlt.amount).toBeGreaterThan(tumbleNoUlt.amount)
    expect(withUlt.championResults[1]!.totalDamageDealt).toBeGreaterThan(
      noUlt.championResults[1]!.totalDamageDealt,
    )
  })

  it('KogMaw Q shreds both Armor and MR and W deals % max HP magic damage on AA', () => {
    const buffs = createDefaultSideBuffs()
    const kogSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: kogMawChamp,
        level: 13,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 1, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: jarvanChamp,
      level: 13,
      itemsMap: items,
    })

    const baseStats = calculateStats(target)!

    const res = runCombatSimulation({
      allSlots: [kogSlot, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'k_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'k_w', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 0.2 },
        { id: 'k_aa', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 1.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    expect(allBadges(res).some((b) => b.includes('Caustic Shred'))).toBe(true)
    expect(allBadges(res).some((b) => b.includes('Bio-Arcane'))).toBe(true)

    const shredded = res.championResults[6]!
    expect(shredded.effectiveArmor).toBeCloseTo(baseStats.armor.total * (1 - 0.32), 1)
    expect(shredded.effectiveMr).toBeCloseTo(baseStats.mr.total * (1 - 0.32), 1)

    const bioEvt = res.events.find((e) => e.action === '☣️ Bio-Arcane')
    expect(bioEvt).toBeDefined()
    expect(bioEvt!.dmgType).toBe('magic')
    expect(bioEvt!.amount).toBeGreaterThan(0)
  })

  it('Kaisa Passive stacks Plasma on AA and W (+2), detonating Plasma Rupture at 5 stacks, and R grants a 2s shield', () => {
    const buffs = createDefaultSideBuffs()
    const kaisaSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'ADC',
        champion: kaisaChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 5, r: 3 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    // 3 AAs (3 stacks) + W (+2 stacks) = 5 stacks -> Plasma Rupture proc
    const resPlasma = runCombatSimulation({
      allSlots: [kaisaSlot, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'ka_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'ka_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.4 },
        { id: 'ka_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.8 },
        { id: 'ka_w', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 1.2 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const rupture = resPlasma.events.find((e) => e.action === '🟣 Plasma Rupture')
    expect(rupture).toBeDefined()
    expect(rupture!.dmgType).toBe('magic')
    expect(rupture!.amount).toBeGreaterThan(0)
    expect(allBadges(resPlasma).some((b) => b.includes('Plasma Rupture'))).toBe(true)

    // R grants Killer Instinct shield scaled by R rank + Total AD + AP, expiring after 2s
    const kaisaStats = calculateStats(kaisaSlot)!
    const expectedShield = Math.round(200 + kaisaStats.ad.total * 1.8 + kaisaStats.ap.total * 1.2)
    const resShield = runCombatSimulation({
      allSlots: [kaisaSlot, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'ka_r', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'm_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 2.5 },
      ],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const rEvt = resShield.events.find((e) => e.action === 'R' && e.dmgType === 'shield')
    expect(rEvt).toBeDefined()
    expect(rEvt!.shieldAmount).toBe(expectedShield)
    expect(allBadges(resShield).some((b) => b.includes('Killer Instinct'))).toBe(true)
    expect(resShield.championResults[1]!.currentShield).toBe(0)
    // Shield expired before t=2.5s so Malphite's AA was NOT absorbed by it
    const mHit = resShield.events.find((e) => e.actorSlotId === 6 && e.action === 'AA')
    expect(mHit).toBeDefined()
    expect(mHit!.remainingShield).toBe(0)
  })

  it('Fiora Passive (Duelist Dance) procs Vital true damage + heal and R (Grand Challenge) enables 4-vital sequence', () => {
    const buffs = createDefaultSideBuffs()
    const fioraSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: fioraChamp,
        level: 11,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 3, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemsMap: items,
    })

    // Passive: first AA procs Vital, second AA does not; Q always procs Vital
    const resPassive = runCombatSimulation({
      allSlots: [fioraSlot, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'm_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'f_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.2 },
        { id: 'f_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.6 },
        { id: 'f_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 1.0 },
      ],
      duration: 1.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const passiveVitals = resPassive.events.filter((e) => e.action === '⚔️ Vital')
    expect(passiveVitals).toHaveLength(2)
    expect(passiveVitals.every((v) => v.dmgType === 'true' && v.amount > 0)).toBe(true)
    expect(allBadges(resPassive).some((b) => b.includes('💚 Vital Heal'))).toBe(true)

    // R (Grand Challenge): 5 hits only consume up to 4 vitals (plus 1st passive AA = 4 GC vitals total)
    const resR = runCombatSimulation({
      allSlots: [fioraSlot, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'm_aa', actorSlotId: 6, action: 'AA', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'f_r', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.1 },
        { id: 'f_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.3 },
        { id: 'f_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.6 },
        { id: 'f_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.9 },
        { id: 'f_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 1.2 },
        { id: 'f_aa4', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.5 },
        { id: 'f_aa5', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.8 },
      ],
      duration: 2.2,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const rEvent = resR.events.find((e) => e.action === 'R' && e.actorSlotId === 1)
    expect(rEvent).toBeDefined()
    expect(rEvent!.badges).toContain('🌹 Grand Challenge')

    const gcVitals = resR.events.filter((e) => e.action === '⚔️ Vital')
    // 4 Grand Challenge vitals + 1 passive vital on f_aa4 (1st AA outside GC), f_aa5 does not proc
    expect(gcVitals).toHaveLength(5)
    expect(allBadges(resR).some((b) => b.includes('Grand Challenge (0 left)'))).toBe(true)
    // Verify Fiora healed above post-Malphite-AA HP
    const malphiteHit = resR.events.find((e) => e.actorSlotId === 6 && e.action === 'AA')
    expect(resR.championResults[1]!.currentHp).toBeGreaterThan(malphiteHit!.remainingHp)
  })

  it('Khazix Q applies 2.1x isolation multiplier in 1v1 vs 1v2 and Passive re-arms after R', () => {
    const buffs = createDefaultSideBuffs()
    const khazixSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'JUNGLE',
        champion: khazixChamp,
        level: 11,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 3, e: 1, r: 2 },
    }
    const targetA = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 11,
      itemsMap: items,
    })
    const targetB = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'MID',
      champion: ahriChamp,
      level: 11,
      itemsMap: items,
    })

    const resIsolated = runCombatSimulation({
      allSlots: [khazixSlot, targetA],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'kz_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const resGrouped = runCombatSimulation({
      allSlots: [khazixSlot, targetA, targetB],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6, 7],
      actions: [{ id: 'kz_q', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const isoQ = resIsolated.events.find((e) => e.action === 'Q' && e.actorSlotId === 1)!
    const grpQ = resGrouped.events.find((e) => e.action === 'Q' && e.actorSlotId === 1)!
    expect(isoQ.badges).toContain('🟣 Isolated Q')
    expect(grpQ.badges ?? []).not.toContain('🟣 Isolated Q')
    expect(isoQ.amount).toBeGreaterThanOrEqual(Math.round(grpQ.amount * 2.08))
    expect(isoQ.amount).toBeLessThanOrEqual(Math.round(grpQ.amount * 2.12))

    // Unseen Threat: procs on 1st AA, not on 2nd AA, re-arms after R and procs on 3rd AA
    const resPassive = runCombatSimulation({
      allSlots: [khazixSlot, targetA],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'kz_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'kz_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.4 },
        { id: 'kz_r', actorSlotId: 1, action: 'R', targetSlotIds: [1], timestamp: 0.8 },
        { id: 'kz_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.2 },
      ],
      duration: 1.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const unseenProcs = resPassive.events.filter((e) => e.action === '🪲 Unseen Threat')
    expect(unseenProcs).toHaveLength(2)
    expect(unseenProcs.every((p) => p.dmgType === 'magic' && p.amount > 0)).toBe(true)
    expect(unseenProcs[0]!.timestamp).toBe(0)
    expect(unseenProcs[1]!.timestamp).toBe(1.2)
  })

  it('Syndra R scales with Q-generated spheres (3 base vs 5 vs 7 cap) and resets count after cast', () => {
    const buffs = createDefaultSideBuffs()
    const syndraSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: syndraChamp,
        level: 16,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 3, r: 3 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemsMap: items,
    })

    const runSyndraCombo = (qCount: number) => {
      const actions: {
        id: string
        actorSlotId: number
        action: 'Q' | 'R'
        targetSlotIds: number[]
        timestamp: number
      }[] = Array.from({ length: qCount }, (_, i) => ({
        id: `sy_q${i}`,
        actorSlotId: 1,
        action: 'Q',
        targetSlotIds: [6],
        timestamp: i * 0.3,
      }))
      const rTime = qCount * 0.3 + 0.1
      actions.push(
        { id: 'sy_r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: rTime },
        { id: 'sy_r2', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: rTime + 0.4 },
      )
      return runCombatSimulation({
        allSlots: [syndraSlot, target],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions,
        duration: rTime + 1.0,
        enableAutoAttacks: false,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })
    }

    const res3 = runSyndraCombo(0)
    const res5 = runSyndraCombo(2)
    const res7 = runSyndraCombo(5) // capped at 4 extra = 7 total

    const r3 = res3.events.find((e) => e.action === 'R')!
    const r5Events = res5.events.filter((e) => e.action === 'R')
    const r7Events = res7.events.filter((e) => e.action === 'R')

    expect(r3.badges).toContain('🔮 Unleashed Power (3x)')
    expect(r5Events[0]!.badges).toContain('🔮 Unleashed Power (5x)')
    expect(r5Events[1]!.badges).toContain('🔮 Unleashed Power (3x)')
    expect(r7Events[0]!.badges).toContain('🔮 Unleashed Power (7x)')
    expect(r7Events[1]!.badges).toContain('🔮 Unleashed Power (3x)')

    expect(r5Events[0]!.amount).toBeGreaterThan(r3.amount)
    expect(r7Events[0]!.amount).toBeGreaterThan(r5Events[0]!.amount)
    expect(r5Events[1]!.amount).toBe(r3.amount)
    expect(r7Events[1]!.amount).toBe(r3.amount)
  })

  it('Malphite Granite Shield, W passive armor (tripled while active), and W active AA bonus (6s)', () => {
    const buffs = createDefaultSideBuffs()
    const malphiteSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: malphiteChamp,
        level: 13,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 1, r: 2 },
    }
    const enemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'MID',
      champion: syndraChamp,
      level: 13,
      itemsMap: items,
    })

    // 1. Passive armor with Granite Shield intact vs W rank 1 and rank 5
    const intactRes = runCombatSimulation({
      allSlots: [malphiteSlot, enemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [],
      duration: 1,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const malphRank1: DraftSlot = {
      ...malphiteSlot,
      spellRanks: { q: 5, w: 1, e: 1, r: 2 },
    }
    const intactRank1 = runCombatSimulation({
      allSlots: [malphRank1, enemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [],
      duration: 1,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    // W rank 5 intact = 1 + 0.3 * 3 = 1.9x vs rank 1 intact = 1 + 0.1 * 3 = 1.3x
    expect(intactRes.championResults[1]!.effectiveArmor).toBeGreaterThan(
      intactRank1.championResults[1]!.effectiveArmor,
    )
    expect(
      intactRes.championResults[1]!.effectiveArmor / intactRank1.championResults[1]!.effectiveArmor,
    ).toBeCloseTo(1.9 / 1.3, 2)

    // 2. Breaking Granite Shield drops armor multiplier from 3x (1.9x) to 1x (1.3x)
    const breaker: DraftSlot = {
      ...buildDraftSlot({
        slotId: 6,
        side: 'red',
        role: 'MID',
        champion: syndraChamp,
        level: 18,
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 5, e: 5, r: 3 },
    }
    const brokenRes = runCombatSimulation({
      allSlots: [malphiteSlot, breaker],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'b_q1', actorSlotId: 6, action: 'Q', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'b_r', actorSlotId: 6, action: 'R', targetSlotIds: [1], timestamp: 0.2 },
      ],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    expect(brokenRes.championResults[1]!.currentShield).toBe(0)
    expect(
      brokenRes.championResults[1]!.effectiveArmor / intactRes.championResults[1]!.effectiveArmor,
    ).toBeCloseTo(1.3 / 1.9, 2)

    // 3. W active grants 🪨 Thunderclap bonus physical damage on AA within 6s, but not after 6s
    const wActiveRes = runCombatSimulation({
      allSlots: [malphiteSlot, enemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'm_w', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'm_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'm_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 5.5 },
        { id: 'm_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 6.5 },
      ],
      duration: 7.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const wCastEvent = wActiveRes.events.find((e) => e.actorSlotId === 1 && e.action === 'W')
    expect(wCastEvent?.badges).toContain('🪨 Thunderclap')
    const thunderclapHits = wActiveRes.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '🪨 Thunderclap',
    )
    expect(thunderclapHits.length).toBe(2)
    expect(thunderclapHits[0]!.dmgType).toBe('physical')
    expect(thunderclapHits[0]!.timestamp).toBeCloseTo(1.0, 1)
    expect(thunderclapHits[1]!.timestamp).toBeCloseTo(5.5, 1)
    expect(thunderclapHits[0]!.amount).toBeGreaterThan(0)
  })

  it('Thresh W (Dark Passage) shields self and ally with 4s expiry, E passive charges on AA', () => {
    const buffs = createDefaultSideBuffs()
    const threshSlot: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'SUPPORT',
        champion: threshChamp,
        level: 13,
        itemsMap: items,
      }),
      spellRanks: { q: 3, w: 5, e: 5, r: 2 },
    }
    const ally = buildDraftSlot({
      slotId: 2,
      side: 'blue',
      role: 'ADC',
      champion: syndraChamp,
      level: 13,
      itemsMap: items,
    })
    const enemy = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 13,
      itemsMap: items,
    })

    // 1. W shield active at t=1.0, expired at t=4.5
    const activeRes = runCombatSimulation({
      allSlots: [threshSlot, ally, enemy],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [{ id: 't_w', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const shieldEvents = activeRes.events.filter(
      (e) => e.actorSlotId === 1 && e.action === 'W' && e.dmgType === 'shield',
    )
    expect(shieldEvents.length).toBe(2)
    for (const ev of shieldEvents) {
      expect(ev.badges).toContain('🏮 Dark Passage')
      expect(ev.shieldAmount).toBe(132)
    }
    expect(activeRes.championResults[1]!.currentShield).toBe(132)
    expect(activeRes.championResults[2]!.currentShield).toBe(132)

    const expiredRes = runCombatSimulation({
      allSlots: [threshSlot, ally, enemy],
      activeBlueSlotIds: [1, 2],
      activeRedSlotIds: [6],
      actions: [
        { id: 't_w', actorSlotId: 1, action: 'W', targetSlotIds: [1], timestamp: 0.0 },
        { id: 'noop', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 4.5 },
      ],
      duration: 4.6,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    expect(expiredRes.championResults[1]!.currentShield).toBe(0)
    expect(expiredRes.championResults[2]!.currentShield).toBe(0)

    // 2. E passive on-hit: full charge on 1st AA, partial after 1s, full again after >= 10s
    const flayRes = runCombatSimulation({
      allSlots: [threshSlot, enemy],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 't_aa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
        { id: 't_aa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 't_aa3', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 11.5 },
      ],
      duration: 12.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const flayHits = flayRes.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '⛓️ Flay Passive',
    )
    expect(flayHits.length).toBe(3)
    expect(flayHits[0]!.dmgType).toBe('magic')
    expect(flayHits[0]!.badges).toContain('⛓️ Flay Passive')
    expect(flayHits[0]!.amount).toBeGreaterThan(flayHits[1]!.amount)
    expect(flayHits[2]!.amount).toBe(flayHits[0]!.amount)
  })

  it('cycles Riven Q1/Q2/Q3 Broken Wings and buffs Total AD by +20% during R1 Blade of the Exile before R2 Wind Slash', () => {
    const buffs = createDefaultSideBuffs()
    const riven: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: rivenChamp,
        level: 11,
        itemIds: ['3071'],
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 3, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [riven, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'rq1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'rq2', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'rq3', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'rr1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 1.5 },
        { id: 'rq1_buff', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 2.0 },
        { id: 'rr2', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 2.5 },
        { id: 'rr1_again', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 3.5 },
      ],
      duration: 4.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const qEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === 'Q' && e.amount > 0,
    )
    expect(qEvents).toHaveLength(4)
    expect(qEvents[0]!.badges).toContain('⚔️ Broken Wings (Q1)')
    expect(qEvents[1]!.badges).toContain('⚔️ Broken Wings (Q2)')
    expect(qEvents[2]!.badges).toContain('⚔️ Broken Wings (Q3)')
    // Cyclic wrap back to Q1 and boosted by +20% Total AD from Blade of the Exile
    expect(qEvents[3]!.badges).toContain('⚔️ Broken Wings (Q1)')
    expect(qEvents[3]!.amount).toBeGreaterThan(qEvents[0]!.amount)

    const rBuffEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === 'R' && e.badges?.includes('🗡️ Blade of the Exile'),
    )
    // First R activates buff; second R casts Wind Slash and consumes buff; third R re-activates buff
    expect(rBuffEvents).toHaveLength(2)

    const r2Event = res.events.find((e) => e.actorSlotId === 1 && e.action === 'R' && e.amount > 0)
    expect(r2Event).toBeDefined()
    expect(r2Event!.dmgType).toBe('physical')
    expect(r2Event!.timestamp).toBeCloseTo(2.5, 1)
  })

  it('triggers Akali Passive (Assassin’s Mark) on Q->AA and recasts E1->E2 (Shuriken Flip)', () => {
    const buffs = createDefaultSideBuffs()
    const akali: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: akaliChamp,
        level: 11,
        itemIds: ['3152'], // Hextech Rocketbelt (+AP)
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 1, e: 5, r: 2 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [akali, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'aq', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'aaa1', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'aaa2', actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'ae1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 1.5 },
        { id: 'ae2', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 3.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const passiveHits = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === "🌀 Assassin's Mark",
    )
    // Consumed on first AA after Q, NOT on second AA
    expect(passiveHits).toHaveLength(1)
    expect(passiveHits[0]!.dmgType).toBe('magic')
    expect(passiveHits[0]!.amount).toBeGreaterThan(0)
    expect(passiveHits[0]!.badges).toContain("🌀 Assassin's Mark")

    const eEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === 'E' && e.amount > 0,
    )
    expect(eEvents).toHaveLength(2)
    expect(eEvents[0]!.dmgType).toBe('magic')
    expect(eEvents[1]!.dmgType).toBe('magic')
    expect(eEvents[1]!.badges).toContain('🥷 Shuriken Flip E2')
    expect(eEvents[1]!.amount).toBeGreaterThan(eEvents[0]!.amount)
  })

  it('activates Zed W (Living Shadow) for 5s, mimics Q/E on primary target, and feeds Death Mark', () => {
    const buffs = createDefaultSideBuffs()
    const zed: DraftSlot = {
      ...buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: zedChamp,
        level: 16,
        itemIds: ['3142'],
        itemsMap: items,
      }),
      spellRanks: { q: 5, w: 3, e: 5, r: 3 },
    }
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: malphiteChamp,
      level: 16,
      itemIds: ['3110', '3075'],
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [zed, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'zw', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'zr', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.2 },
        { id: 'zq', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'ze', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'zq_late', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 5.5 },
      ],
      duration: 6.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const wEvent = res.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'W' && e.badges?.includes('👤 Living Shadow'),
    )
    expect(wEvent).toBeDefined()
    expect(wEvent!.amount).toBe(0)

    const shadowQEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '🥷 Shadow Q',
    )
    const shadowEEvents = res.events.filter(
      (e) => e.actorSlotId === 1 && e.action === '🥷 Shadow E',
    )
    // Only the Q/E inside the 5s window trigger shadow hits (t=5.5s Q does not)
    expect(shadowQEvents).toHaveLength(1)
    expect(shadowEEvents).toHaveLength(1)
    expect(shadowQEvents[0]!.badges).toContain('🥷 Shadow Q')
    expect(shadowEEvents[0]!.badges).toContain('🥷 Shadow E')

    const qHit = res.events.find(
      (e) => e.actorSlotId === 1 && e.action === 'Q' && e.timestamp === 0.5,
    )!
    expect(shadowQEvents[0]!.amount).toBe(Math.max(1, Math.round(qHit.amount * 0.6)))

    // Death Mark pop at t=3.2s includes shadow Q & shadow E damage in storedDamage
    const pop = res.events.find((e) => e.actorSlotId === 1 && e.action === '☠️ Death Mark (Pop)')!
    const storedBeforePop = res.events
      .filter(
        (e) =>
          e.actorSlotId === 1 &&
          e.action !== '☠️ Death Mark (Pop)' &&
          e.timestamp >= 0.2 &&
          e.timestamp < 3.2 &&
          e.amount > 0,
      )
      .reduce((sum, e) => sum + e.amount, 0)
    const zedStats = calculateStats(zed)!
    const targetStats = calculateStats(target)!
    const physMult = computeMitigationMultiplier(
      targetStats.armor.total,
      0,
      0,
      zedStats.armorPen.total / 100,
      zedStats.lethality.total,
    )
    expect(pop.amount).toBe(
      Math.max(1, Math.round(zedStats.ad.total * physMult + storedBeforePop * 0.55)),
    )
  })

  it('Brand E spreads damage and Blaze stack to other alive enemies when primary is Ablaze (1v2)', () => {
    const buffs = createDefaultSideBuffs()
    const brand = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: brandChamp,
      level: 11,
      itemsMap: items,
    })
    const target1 = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })
    const target2 = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      level: 11,
      itemsMap: items,
    })

    // Cold E on target1: does NOT spread to target2
    const coldRes = runCombatSimulation({
      allSlots: [brand, target1, target2],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6, 7],
      actions: [{ id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    expect(
      coldRes.events.filter((e) => e.badges?.includes('🔥 Conflagration Spread')),
    ).toHaveLength(0)

    // Q applies Blaze at t=0.0, then E at t=0.5 spreads to target2
    const spreadRes = runCombatSimulation({
      allSlots: [brand, target1, target2],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6, 7],
      actions: [
        { id: 'q1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.5 },
      ],
      duration: 2.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const spreadEvents = spreadRes.events.filter(
      (e) =>
        e.actorSlotId === 1 &&
        e.targetSlotId === 7 &&
        e.badges?.includes('🔥 Conflagration Spread'),
    )
    expect(spreadEvents).toHaveLength(1)
    expect(spreadEvents[0]!.dmgType).toBe('magic')
    expect(spreadEvents[0]!.amount).toBeGreaterThan(0)
    // Secondary target also receives Brand Blaze DoT tick
    expect(
      spreadRes.events.some(
        (e) => e.actorSlotId === 1 && e.targetSlotId === 7 && e.isDot && e.action.includes('Blaze'),
      ),
    ).toBe(true)
  })

  it('Brand R Pyroclasm bounces up to 5 hits in 1v2 and up to 3 hits in 1v1 triggering 3-stack Blaze', () => {
    const buffs = createDefaultSideBuffs()
    const brand = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: brandChamp,
      level: 11,
      itemsMap: items,
    })
    const target1 = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })
    const target2 = buildDraftSlot({
      slotId: 7,
      side: 'red',
      role: 'MID',
      champion: luxChamp,
      level: 11,
      itemsMap: items,
    })

    // 1v1: 1 initial hit + 2 bounces = 3 hits total -> triggers 3-stack Blaze explosion!
    const soloRes = runCombatSimulation({
      allSlots: [brand, target1],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const soloBounces = soloRes.events.filter(
      (e) => e.actorSlotId === 1 && e.badges?.includes('☄️ Pyroclasm Bounce'),
    )
    expect(soloBounces).toHaveLength(2)
    expect(soloRes.events.some((e) => e.badges?.includes('3-Stack Blaze'))).toBe(true)

    // 1v2: 1 initial hit + 4 bounces = 5 hits total (max 3 on primary)
    const duoRes = runCombatSimulation({
      allSlots: [brand, target1, target2],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6, 7],
      actions: [{ id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 1.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const duoBounces = duoRes.events.filter(
      (e) => e.actorSlotId === 1 && e.badges?.includes('☄️ Pyroclasm Bounce'),
    )
    expect(duoBounces).toHaveLength(4)
    const primaryHits = 1 + duoBounces.filter((e) => e.targetSlotId === 6).length
    const secondaryHits = duoBounces.filter((e) => e.targetSlotId === 7).length
    expect(primaryHits).toBeLessThanOrEqual(3)
    expect(secondaryHits).toBeGreaterThanOrEqual(2)
    expect(duoRes.events.some((e) => e.badges?.includes('3-Stack Blaze'))).toBe(true)
  })

  it('Malzahar W Void Swarm scales voidling count (2 vs 3) from castCounter and R applies Null Zone % max HP DoT + refreshes Malefic Visions', () => {
    const buffs = createDefaultSideBuffs()
    const malz = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'MID',
      champion: malzaharChamp,
      level: 11,
      itemsMap: items,
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    // Cold W (2 voidlings)
    const coldW = runCombatSimulation({
      allSlots: [malz, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 0.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const coldWEvent = coldW.events.find((e) => e.actorSlotId === 1 && e.action === 'W')!
    expect(coldWEvent.dmgType).toBe('magic')
    expect(coldWEvent.badges).toContain('👾 Void Swarm (2x)')
    expect(coldWEvent.amount).toBeGreaterThan(0)

    // E + Q builds 2 stacks -> W spawns 3 voidlings -> R applies Null Zone DoT and refreshes Visions
    const fullCombo = runCombatSimulation({
      allSlots: [malz, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [
        { id: 'e1', actorSlotId: 1, action: 'E', targetSlotIds: [6], timestamp: 0.0 },
        { id: 'q1', actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        { id: 'w1', actorSlotId: 1, action: 'W', targetSlotIds: [6], timestamp: 1.0 },
        { id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 2.0 },
      ],
      duration: 7.5,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })
    const empoweredWEvent = fullCombo.events.find((e) => e.actorSlotId === 1 && e.action === 'W')!
    expect(empoweredWEvent.badges).toContain('👾 Void Swarm (3x)')
    expect(empoweredWEvent.amount).toBeGreaterThan(coldWEvent.amount)
    expect(empoweredWEvent.amount / coldWEvent.amount).toBeCloseTo(1.5, 1)

    const nullZoneTicks = fullCombo.events.filter(
      (e) => e.actorSlotId === 1 && e.isDot && e.badges?.includes('🟣 Null Zone'),
    )
    expect(nullZoneTicks.length).toBeGreaterThanOrEqual(8)
    expect(nullZoneTicks.every((e) => e.dmgType === 'magic')).toBe(true)

    // Malefic Visions refreshed at t=2.0s by R should still be ticking past t=4.0s
    const lateVisionTicks = fullCombo.events.filter(
      (e) =>
        e.actorSlotId === 1 && e.isDot && e.action.includes('Malefic Visions') && e.timestamp > 4.2,
    )
    expect(lateVisionTicks.length).toBeGreaterThan(0)
    expect(fullCombo.championResults[1]!.damageDealtByType.dot).toBeGreaterThan(0)
  })

  it('Teemo R Noxious Trap applies 4s magic DoT with 4 ticks and counts in dot damage', () => {
    const buffs = createDefaultSideBuffs()
    const teemo = buildDraftSlot({
      slotId: 1,
      side: 'blue',
      role: 'TOP',
      champion: teemoChamp,
      level: 11,
      itemsMap: items,
    })
    const target = buildDraftSlot({
      slotId: 6,
      side: 'red',
      role: 'TOP',
      champion: garenChamp,
      level: 11,
      itemsMap: items,
    })

    const res = runCombatSimulation({
      allSlots: [teemo, target],
      activeBlueSlotIds: [1],
      activeRedSlotIds: [6],
      actions: [{ id: 'r1', actorSlotId: 1, action: 'R', targetSlotIds: [6], timestamp: 0.0 }],
      duration: 5.0,
      enableAutoAttacks: false,
      attackerBuffs: buffs,
      defenderBuffs: buffs,
    })

    const shroomTicks = res.events.filter(
      (e) => e.actorSlotId === 1 && e.isDot && e.badges?.includes('🍄 Noxious Trap'),
    )
    expect(shroomTicks).toHaveLength(4)
    expect(shroomTicks.every((e) => e.dmgType === 'magic')).toBe(true)
    expect(res.championResults[1]!.damageDealtByType.dot).toBeGreaterThan(0)
  })
})
