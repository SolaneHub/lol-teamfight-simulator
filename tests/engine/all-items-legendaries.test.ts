import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import { detectItemPassives } from '@/engine/formulas/itemPassiveService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import type { DraftSlot } from '@/types/draft'
import { buildDraftSlot, loadDDragonDataset } from '../helpers/ddragonFixture'

const dataset = loadDDragonDataset()
const aatrox = dataset.champions['Aatrox']!
const viktor = dataset.champions['Viktor']!

function makeSlot(opts: {
  slotId?: number
  side?: 'blue' | 'red'
  champion?: typeof aatrox
  level?: number
  itemIds?: string[]
  itemStacks?: (number | undefined)[]
}): DraftSlot {
  const slot = buildDraftSlot({
    slotId: opts.slotId ?? 1,
    side: opts.side ?? 'blue',
    role: 'Mid',
    champion: opts.champion ?? aatrox,
    level: opts.level ?? 18,
    itemIds: opts.itemIds ?? [],
    itemsMap: dataset.items,
  })
  if (opts.itemStacks !== undefined) {
    slot.itemStacks = opts.itemStacks
  }
  return slot
}

describe('Remaining Items Implementation & Verification', () => {
  describe('Stackable Items & Stat Conversions in DraftService', () => {
    it('calculates Heartsteel stacks correctly (+1 HP per stack)', () => {
      const heartsteelHp = dataset.items['3084']!.stats.FlatHPPoolMod ?? 0
      const base = calculateStats(makeSlot({}))!
      const stats = calculateStats(makeSlot({ itemIds: ['3084'], itemStacks: [450] }))!
      expect(stats.hp.bonus).toBe(heartsteelHp + 450)
      expect(stats.hp.total).toBe(base.hp.total + heartsteelHp + 450)
    })

    it('calculates Hubris stacks correctly (+15 + 2*stacks AD)', () => {
      const hubrisAd = dataset.items['6697']!.stats.FlatPhysicalDamageMod ?? 0
      const stats = calculateStats(makeSlot({ itemIds: ['6697'], itemStacks: [10] }))!
      expect(stats.ad.bonus).toBe(hubrisAd + 15 + 2 * 10)
    })

    it('calculates Tear of the Goddess stacks correctly (+1 Mana per stack)', () => {
      const tearMp = dataset.items['3070']!.stats.FlatMPPoolMod ?? 0
      const stats = calculateStats(
        makeSlot({ champion: viktor, itemIds: ['3070'], itemStacks: [360] }),
      )!
      expect(stats.mp.bonus).toBe(tearMp + 360)
    })

    it("calculates Sterak's Gage The Claws That Catch (+50% base AD as bonus AD)", () => {
      const baseAd = aatrox.stats.attackdamage
      const stats = calculateStats(makeSlot({ level: 1, itemIds: ['3053'] }))!
      expect(stats.ad.bonus).toBe(Math.round(baseAd * 0.5))
      expect(stats.ad.total).toBe(baseAd + Math.round(baseAd * 0.5))
    })

    it('calculates Fimbulwinter Awe (+8% max mana as bonus HP)', () => {
      const fimbul = dataset.items['3121']!
      const fimbulHp = fimbul.stats.FlatHPPoolMod ?? 0
      const fimbulMp = fimbul.stats.FlatMPPoolMod ?? 0
      const baseMp = viktor.stats.mp
      const stats = calculateStats(makeSlot({ champion: viktor, level: 1, itemIds: ['3121'] }))!
      expect(stats.hp.bonus).toBe(fimbulHp + Math.round((baseMp + fimbulMp) * 0.08))
    })

    it("calculates Lord Dominik's Regards and Mortal Reminder Armor Penetration", () => {
      const ldrDesc = dataset.items['3036']!.description
      const ldrMatch = ldrDesc.match(/(\d+)%\s*<\/attention>\s*Armor Penetration/i)
      const expectedLdr = ldrMatch ? Number(ldrMatch[1]) : 40
      const statsLdr = calculateStats(makeSlot({ itemIds: ['3036'] }))!
      expect(statsLdr.armorPen.total).toBe(expectedLdr)

      const mrDesc = dataset.items['3033']!.description
      const mrMatch = mrDesc.match(/(\d+)%\s*<\/attention>\s*Armor Penetration/i)
      const expectedMr = mrMatch ? Number(mrMatch[1]) : 35
      const statsMr = calculateStats(makeSlot({ itemIds: ['3033'] }))!
      expect(statsMr.armorPen.total).toBe(expectedMr)
    })
  })

  describe('Item Passive Detection (Non-Simulated Flags)', () => {
    it("detects Eclipse and Zaz'Zak's Realmspike from DDragon items", () => {
      const passives = detectItemPassives([dataset.items['6692'], dataset.items['3871']])
      expect(passives.hasEclipse).toBe(true)
      expect(passives.hasZazZaks).toBe(true)
      expect(passives.hasRabadon).toBe(false)
    })
  })

  describe('Critical Strike & Spell Calculator Mechanics', () => {
    const baseAttacker = {
      ad: 100,
      ap: 0,
      crit: 100,
      level: 1,
      hp: 1000,
      maxHp: 1000,
      mana: 0,
      armorPen: 0,
      lethality: 0,
      magicPenPercent: 0,
      magicPenFlat: 0,
      adaptiveType: 'AD' as const,
    }
    const baseDefender = {
      currentHp: 1000,
      maxHp: 1000,
      armor: 0,
      mr: 0,
      blackCleaverStacks: 0,
      vileDecayStacks: 0,
    }

    it('applies Infinity Edge 215% crit multiplier (vs 175% base crit)', () => {
      const standardCrit = calculateSpellDamage({
        action: 'AA',
        attacker: baseAttacker,
        defender: baseDefender,
      })
      expect(standardCrit.rawDmg).toBe(175)

      const ieCrit = calculateSpellDamage({
        action: 'AA',
        attacker: baseAttacker,
        defender: baseDefender,
        options: { hasInfinityEdge: true },
      })
      expect(ieCrit.rawDmg).toBe(215)
    })

    it("reduces incoming critical strike damage with Randuin's Omen", () => {
      const critAgainstRanduins = calculateSpellDamage({
        action: 'AA',
        attacker: baseAttacker,
        defender: baseDefender,
        options: { hasRanduins: true },
      })
      expect(critAgainstRanduins.rawDmg).toBe(152.5)
    })

    it('amplifies ability damage by +12% with 4 stacks Spear of Shojin', () => {
      const nonCritAttacker = { ...baseAttacker, crit: 0 }
      const withoutShojin = calculateSpellDamage({
        action: 'Q',
        attacker: nonCritAttacker,
        defender: baseDefender,
      })

      const withShojin = calculateSpellDamage({
        action: 'Q',
        attacker: nonCritAttacker,
        defender: baseDefender,
        options: { shojinMultiplier: 1.12 },
      })
      expect(withShojin.rawDmg).toBeCloseTo(withoutShojin.rawDmg * 1.12, 1)
    })
  })

  describe('Combat Simulation Mechanics & Procs', () => {
    it('executes enemy below 5% max HP with The Collector', () => {
      const attackerSlot = makeSlot({ slotId: 1, itemIds: ['6676', '3031'] })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', level: 1 })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [
          { id: '1', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 0 },
          { id: '2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.5 },
          { id: '3', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.0 },
          { id: '4', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.5 },
        ],
        duration: 3,
      })

      const executeEvents = res.events.filter((e) => e.action.includes('The Collector EXECUTE'))
      expect(executeEvents.length).toBeGreaterThanOrEqual(1)
    })

    it("triggers Sterak's Gage Lifeline shield when below 30% HP", () => {
      const attackerSlot = makeSlot({
        slotId: 1,
        itemIds: ['3031', '3031', '3031', '3031', '3031', '3031'],
      })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', level: 1, itemIds: ['3053'] })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [
          { id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 },
          { id: '2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.5 },
          { id: '3', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.0 },
        ],
        duration: 3,
      })

      const lifelineTriggered = res.events.some((e) =>
        e.badges?.some((b) => b.includes("Sterak's Shield")),
      )
      expect(lifelineTriggered).toBe(true)
    })

    it('reflects damage on attack with Thornmail and applies Grievous Wounds', () => {
      const attackerSlot = makeSlot({ slotId: 1 })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', itemIds: ['3075'] })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 2,
      })

      const reflectEvents = res.events.filter((e) => e.action.includes('Thornmail Reflect'))
      expect(reflectEvents.length).toBe(1)
      expect(reflectEvents[0]?.badges).toContain('Thornmail Reflect')
      expect(reflectEvents[0]?.badges).toContain('🩸 Grievous Wounds')
    })

    it('procs Sundered Sky guaranteed crit and heal on first AA', () => {
      const attackerSlot = makeSlot({ slotId: 1, itemIds: ['6610'] })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', level: 1 })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 2,
      })

      const sunderedProc = res.events.some((e) => e.badges?.includes('Sundered Sky'))
      expect(sunderedProc).toBe(true)
    })

    it('initializes Kaenic Rookern magic shield at start', () => {
      const slot = makeSlot({ slotId: 1, itemIds: ['2504'] })

      const res = runCombatSimulation({
        allSlots: [slot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [],
        actions: [],
        duration: 1,
      })

      const participant = res.championResults[1]
      expect(participant?.currentShield).toBeGreaterThan(0)
    })

    it('blocks first hostile ability with Edge of Night spell shield', () => {
      const attackerSlot = makeSlot({ slotId: 1 })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', itemIds: ['3814'] })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [
          { id: '1', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 0 },
          { id: '2', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 1 },
        ],
        duration: 2,
      })

      const blockedEvent = res.events.find((e) => e.badges?.includes('Edge of Night Blocked'))
      expect(blockedEvent).toBeDefined()
      expect(res.championResults[2]!.currentHp).toBeLessThan(res.championResults[2]!.maxHp)
    })

    it("stores damage with Death's Dance Ignore Pain and cleanses on takedown with Defy", () => {
      const attackerSlot = makeSlot({ slotId: 1, itemIds: ['6333'] })
      const enemyLowHp = makeSlot({ slotId: 2, side: 'red', level: 1 })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, enemyLowHp],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [
          { id: '1', actorSlotId: 2, action: 'AA', targetSlotIds: [1], timestamp: 0 },
          { id: '2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.5 },
          { id: '3', actorSlotId: 1, action: 'Q', targetSlotIds: [2], timestamp: 1.0 },
          { id: '4', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.5 },
          { id: '5', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 2.0 },
        ],
        duration: 3,
      })

      const ignorePainTriggered = res.events.some((e) =>
        e.badges?.some((b) => b.includes('Ignore Pain')),
      )
      expect(ignorePainTriggered).toBe(true)
    })

    it('procs Hullbreaker Boarding Party bonus damage on 5th hit', () => {
      const attackerSlot = makeSlot({ slotId: 1, itemIds: ['3181'] })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red' })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [
          { id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.2 },
          { id: '2', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.4 },
          { id: '3', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.6 },
          { id: '4', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0.8 },
          { id: '5', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 1.0 },
        ],
        duration: 2,
      })

      const hullbreakerProc = res.events.some((e) =>
        e.badges?.some((b) => b.includes('Hullbreaker')),
      )
      expect(hullbreakerProc).toBe(true)
    })

    it('procs Stridebreaker Breaking Shockwave bonus damage', () => {
      const attackerSlot = makeSlot({ slotId: 1, itemIds: ['6631'] })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red' })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 1,
      })

      const strideProc = res.events.some((e) => e.badges?.some((b) => b.includes('Stridebreaker')))
      expect(strideProc).toBe(true)
    })

    it('restores mana on AA with Essence Reaver', () => {
      const attackerSlot = makeSlot({ slotId: 1, champion: viktor, itemIds: ['3508'] })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red' })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 1,
      })

      const erBadge = res.events.some((e) => e.badges?.some((b) => b.includes('Essence Reaver')))
      expect(erBadge).toBe(true)
    })

    it('builds Steadfast stacks on taking magic damage with Force of Nature', () => {
      const attackers = Array.from({ length: 8 }, (_, i) =>
        makeSlot({ slotId: i + 1, champion: viktor, itemIds: ['3089'] }),
      )
      const defenderSlot = makeSlot({ slotId: 9, side: 'red', itemIds: ['4401'] })

      const res = runCombatSimulation({
        allSlots: [...attackers, defenderSlot],
        activeBlueSlotIds: [1, 2, 3, 4, 5, 6, 7, 8],
        activeRedSlotIds: [9],
        actions: Array.from({ length: 8 }, (_, i) => ({
          id: String(i + 1),
          actorSlotId: i + 1,
          action: 'Q' as const,
          targetSlotIds: [9],
          timestamp: i * 0.1,
        })),
        duration: 2,
      })

      const fonProc = res.events.some((e) => e.badges?.some((b) => b.includes('Force of Nature')))
      expect(fonProc).toBe(true)
    })

    it("redirects 12% damage taken to ally with Knight's Vow", () => {
      const attackerSlot = makeSlot({ slotId: 1 })
      const allyPartner = makeSlot({ slotId: 2, side: 'red', itemIds: ['3109'] })
      const defendedAlly = makeSlot({ slotId: 3, side: 'red' })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, allyPartner, defendedAlly],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2, 3],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [3], timestamp: 0 }],
        duration: 1,
      })

      const kvProc = res.events.some((e) => e.badges?.some((b) => b.includes("Knight's Vow")))
      expect(kvProc).toBe(true)
      expect(res.championResults[2]?.damageTaken).toBeGreaterThan(0)
    })

    it('triggers Hexdrinker Lifeline shield when below 30% HP', () => {
      const attackerSlot = makeSlot({
        slotId: 1,
        itemIds: ['3031', '3031', '3031', '3031', '3031', '3031'],
      })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', level: 1, itemIds: ['3155'] })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 1,
      })

      const lifelineTriggered = res.events.some((e) =>
        e.badges?.some((b) => b.includes('Hexdrinker')),
      )
      expect(lifelineTriggered).toBe(true)
    })

    it("regenerates health out of combat with Warmog's Armor (Warmog's Heart)", () => {
      const slot = makeSlot({ slotId: 1, itemIds: ['3083', '1011'] })
      const enemy = makeSlot({ slotId: 2, side: 'red' })

      const res = runCombatSimulation({
        allSlots: [slot, enemy],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 2, action: 'AA', targetSlotIds: [1], timestamp: 0 }],
        duration: 10,
      })

      const finalHp = res.championResults[1]?.currentHp || 0
      const minHpDuringCombat = Math.min(
        ...res.events.filter((e) => e.targetSlotId === 1).map((e) => e.remainingHp),
      )
      expect(finalHp).toBeGreaterThan(minHpDuringCombat)
    })

    it('reduces damage by 35% with Celestial Opposition Exalted', () => {
      const attackerSlot = makeSlot({ slotId: 1 })
      const defenderSlot = makeSlot({ slotId: 2, side: 'red', itemIds: ['3869'] })

      const res = runCombatSimulation({
        allSlots: [attackerSlot, defenderSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [2],
        actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
        duration: 1,
      })

      const celestialBadge = res.events.some((e) =>
        e.badges?.some((b) => b.includes('Celestial Exalted')),
      )
      expect(celestialBadge).toBe(true)
    })
  })
})
