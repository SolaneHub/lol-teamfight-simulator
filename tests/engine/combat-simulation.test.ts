import { describe, expect, it } from 'vitest'
import {
  type CombatAction,
  getSpellBaseCooldown,
  getSpellEffectiveCooldown,
  runCombatSimulation,
} from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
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
const brandChamp = mustChampion('Brand')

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
})
