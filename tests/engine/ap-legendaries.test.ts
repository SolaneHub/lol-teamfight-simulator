import { describe, expect, it } from 'vitest'
import { parseItemStatsFromDescription } from '@/data/itemService'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import {
  calculateItemDamagePassives,
  detectItemPassives,
} from '@/engine/formulas/itemPassiveService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import type { DraftSlot } from '@/types/draft'
import { buildDraftSlot, loadDDragonDataset } from '../helpers/ddragonFixture'

const dataset = loadDDragonDataset()
const seraphine = dataset.champions['Seraphine']!
const jinx = dataset.champions['Jinx']!

function makeSlot(opts: {
  slotId?: number
  side?: 'blue' | 'red'
  champion?: typeof seraphine
  level?: number
  itemIds?: string[]
  itemStacks?: (number | undefined)[]
}): DraftSlot {
  const slot = buildDraftSlot({
    slotId: opts.slotId ?? 1,
    side: opts.side ?? 'blue',
    role: 'Mid',
    champion: opts.champion ?? seraphine,
    level: opts.level ?? 10,
    itemIds: opts.itemIds ?? [],
    itemsMap: dataset.items,
  })
  if (opts.itemStacks !== undefined) {
    slot.itemStacks = opts.itemStacks
  }
  return slot
}

function runTestSimulation({
  blueSlots,
  redSlots,
  actions,
}: {
  blueSlots: DraftSlot[]
  redSlots: DraftSlot[]
  actions: {
    actorSlotId: number
    action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'
    targetSlotIds: number[]
    timestamp: number
  }[]
}) {
  return runCombatSimulation({
    allSlots: [...blueSlots, ...redSlots],
    activeBlueSlotIds: blueSlots.map((s) => s.id),
    activeRedSlotIds: redSlots.map((s) => s.id),
    actions: actions.map((a, idx) => ({ id: `act-${idx}`, ...a })),
    duration: 3,
  })
}

describe('AP Legendary Items Full Implementation', () => {
  describe('Passive Detection (Remaining Non-Simulated AP Legendaries)', () => {
    it('detects passive flags for AP legendaries without standalone simulation tests', () => {
      const items = [
        dataset.items['2510'], // Dusk and Dawn
        dataset.items['4629'], // Cosmic Drive
        dataset.items['3157'], // Zhonya's Hourglass
        dataset.items['6616'], // Staff of Flowing Water
        dataset.items['6617'], // Moonstone Renewer
        dataset.items['2065'], // Shurelya's Battlesong
      ]

      const passives = detectItemPassives(items)
      expect(passives.hasDuskAndDawn).toBe(true)
      expect(passives.hasCosmicDrive).toBe(true)
      expect(passives.hasZhonyas).toBe(true)
      expect(passives.hasStaffOfFlowingWater).toBe(true)
      expect(passives.hasMoonstone).toBe(true)
      expect(passives.hasShurelyas).toBe(true)
    })
  })

  describe("Nashor's Tooth", () => {
    it('should compute on-hit magic damage scaling: 15 + 15% AP', () => {
      const passives = detectItemPassives([dataset.items['3115']])
      const results = calculateItemDamagePassives({
        action: 'AA',
        passives,
        attacker: {
          ad: 100,
          baseAd: 60,
          ap: 100,
          level: 10,
          hp: 2000,
          maxHp: 2000,
          mana: 500,
          isRanged: true,
        },
        defender: {
          currentHp: 2000,
          maxHp: 2000,
        },
      })
      const nashorDmg = results.find((r) => r.name.includes("Nashor's Tooth"))
      expect(nashorDmg).toBeDefined()
      expect(nashorDmg?.rawDmg).toBe(30)
    })

    it('should apply Nashors on-hit damage and badge in combat simulation', () => {
      const attackerSlot = makeSlot({ slotId: 1, champion: seraphine, itemIds: ['3115'] })
      const defenderSlot = makeSlot({ slotId: 6, side: 'red', champion: jinx })

      const result = runTestSimulation({
        blueSlots: [attackerSlot],
        redSlots: [defenderSlot],
        actions: [{ actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 }],
      })
      const aaEvent = result.events.find((e) => e.actorSlotId === 1 && e.action === 'AA')
      expect(aaEvent).toBeDefined()
      expect(aaEvent?.badges).toContain('🦷 Nashor')
    })
  })

  describe("Archangel's Staff & Seraph's Embrace", () => {
    it("should grant bonus AP from bonus mana via Awe passive (Archangel's Staff 1%)", () => {
      const item = dataset.items['3003']!
      const baseAp = item.stats.FlatMagicDamageMod ?? 0
      const baseMp = item.stats.FlatMPPoolMod ?? 0
      const stats = calculateStats(makeSlot({ itemIds: ['3003'] }))!
      expect(stats.ap.total).toBe(baseAp + Math.round(baseMp * 0.01))
    })

    it("should grant bonus AP from bonus mana via Awe passive (Seraph's Embrace 2%)", () => {
      const item = dataset.items['3040']!
      const baseAp = item.stats.FlatMagicDamageMod ?? 0
      const baseMp = item.stats.FlatMPPoolMod ?? 0
      const stats = calculateStats(makeSlot({ itemIds: ['3040'] }))!
      expect(stats.ap.total).toBe(baseAp + Math.round(baseMp * 0.02))
    })

    it("should trigger Lifeline shield when dropping below 30% HP with Seraph's Embrace", () => {
      const defender = makeSlot({
        slotId: 6,
        side: 'red',
        champion: seraphine,
        level: 1,
        itemIds: ['3040'],
      })
      const attacker = makeSlot({
        slotId: 1,
        side: 'blue',
        champion: jinx,
        level: 18,
        itemIds: ['3031', '3031', '3031', '3031', '3031', '3031'],
      })

      const result = runTestSimulation({
        blueSlots: [attacker],
        redSlots: [defender],
        actions: [
          { actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.0 },
          { actorSlotId: 1, action: 'AA', targetSlotIds: [6], timestamp: 0.5 },
        ],
      })
      const lifelineTriggered = result.events.some((e) =>
        e.badges?.some((b) => b.includes('Lifeline')),
      )
      expect(lifelineTriggered).toBe(true)
    })
  })

  describe('Rod of Ages', () => {
    it('should grant Timeless stacking stats: +10 HP, +30 Mana, +3 AP per stack (10 stacks default)', () => {
      const roa = dataset.items['6657']!
      const base = calculateStats(makeSlot({ level: 1 }))!
      const stats = calculateStats(makeSlot({ level: 1, itemIds: ['6657'] }))!
      expect(stats.hp.total).toBe(base.hp.total + (roa.stats.FlatHPPoolMod ?? 0) + 100)
      expect(stats.mp.total).toBe(base.mp.total + (roa.stats.FlatMPPoolMod ?? 0) + 300)
      expect(stats.ap.total).toBe((roa.stats.FlatMagicDamageMod ?? 0) + 30)
    })

    it('should scale dynamically when itemStacks is customized', () => {
      const roa = dataset.items['6657']!
      const base = calculateStats(makeSlot({ level: 1 }))!
      const stats = calculateStats(makeSlot({ level: 1, itemIds: ['6657'], itemStacks: [5] }))!
      expect(stats.hp.total).toBe(base.hp.total + (roa.stats.FlatHPPoolMod ?? 0) + 50)
      expect(stats.mp.total).toBe(base.mp.total + (roa.stats.FlatMPPoolMod ?? 0) + 150)
      expect(stats.ap.total).toBe((roa.stats.FlatMagicDamageMod ?? 0) + 15)
    })
  })

  describe("Mejai's Soulstealer", () => {
    it('should scale AP with Glory stacks and grant 10% MS at >= 10 stacks', () => {
      const mejaiAp = dataset.items['3041']!.stats.FlatMagicDamageMod ?? 0
      const statsMax = calculateStats(makeSlot({ level: 1, itemIds: ['3041'], itemStacks: [25] }))!
      expect(statsMax.ap.total).toBe(mejaiAp + 125)
      expect(statsMax.ms.total).toBeGreaterThan(seraphine.stats.movespeed)
    })

    it('should clamp stacks to a maximum limit of 25 for Mejai', () => {
      const mejaiAp = dataset.items['3041']!.stats.FlatMagicDamageMod ?? 0
      const statsOver = calculateStats(makeSlot({ level: 1, itemIds: ['3041'], itemStacks: [99] }))!
      expect(statsOver.ap.total).toBe(mejaiAp + 125)
    })
  })

  describe('Dark Seal', () => {
    it('should scale AP by 4 per Glory stack up to a maximum limit of 10', () => {
      const dsAp = dataset.items['1082']!.stats.FlatMagicDamageMod ?? 0
      expect(calculateStats(makeSlot({ level: 1, itemIds: ['1082'] }))!.ap.total).toBe(dsAp + 40)
      expect(
        calculateStats(makeSlot({ level: 1, itemIds: ['1082'], itemStacks: [5] }))!.ap.total,
      ).toBe(dsAp + 20)
      expect(
        calculateStats(makeSlot({ level: 1, itemIds: ['1082'], itemStacks: [50] }))!.ap.total,
      ).toBe(dsAp + 40)
      expect(
        calculateStats(makeSlot({ level: 1, itemIds: ['1082'], itemStacks: [0] }))!.ap.total,
      ).toBe(dsAp)
    })

    it('should recognize Italian localized name Sigillo Oscuro', () => {
      const baseDarkSeal = dataset.items['1082']!
      const dsAp = baseDarkSeal.stats.FlatMagicDamageMod ?? 0
      const slot = makeSlot({ level: 1, itemStacks: [8] })
      slot.items[0] = { ...baseDarkSeal, name: 'Sigillo oscuro' }
      const stats = calculateStats(slot)!
      expect(stats.ap.total).toBe(dsAp + 8 * 4)
    })
  })

  describe('Cryptbloom', () => {
    it('should parse 30% Magic Penetration from DDragon description', () => {
      const cryptbloom = dataset.items['3137']!
      const parsed = parseItemStatsFromDescription(cryptbloom.description)
      expect(parsed.rPercentMagicPenetrationMod).toBe(0.3)
    })

    it('should emit Life from Death healing nova on champion takedown in combat simulation', () => {
      const killer = makeSlot({
        slotId: 1,
        champion: seraphine,
        itemIds: ['3137', '3089', '3089', '3089'],
      })
      const woundedAlly = makeSlot({ slotId: 2, champion: seraphine })
      const enemy = makeSlot({ slotId: 6, side: 'red', champion: jinx, level: 1 })

      const result = runTestSimulation({
        blueSlots: [killer, woundedAlly],
        redSlots: [enemy],
        actions: [
          { actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
          { actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        ],
      })
      const cryptbloomEvents = result.events.filter((e) =>
        e.badges?.some((b) => b.includes('Cryptbloom Nova')),
      )
      expect(cryptbloomEvents.length).toBeGreaterThan(0)
    })
  })

  describe("Banshee's Veil", () => {
    it('should block the first hostile magic damage spell via Annul shield', () => {
      const defender = makeSlot({ slotId: 6, side: 'red', champion: jinx, itemIds: ['3102'] })
      const attacker = makeSlot({
        slotId: 1,
        champion: seraphine,
        itemIds: ['3089'],
      })

      const result = runTestSimulation({
        blueSlots: [attacker],
        redSlots: [defender],
        actions: [
          { actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 },
          { actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.5 },
        ],
      })
      const magicHits = result.events.filter((e) => e.actorSlotId === 1 && e.action === 'Q')
      expect(magicHits.length).toBeGreaterThanOrEqual(2)

      const firstHit = magicHits[0]!
      expect(firstHit.amount).toBe(0)
      expect(firstHit.badges).toContain('🛡️ Banshee Blocked')

      const secondHit = magicHits[1]!
      expect(secondHit.amount).toBeGreaterThan(0)
      expect(secondHit.badges || []).not.toContain('🛡️ Banshee Blocked')
    })
  })

  describe('Morellonomicon', () => {
    it('should apply Grievous Wounds on magic ability hit', () => {
      const attacker = makeSlot({ slotId: 1, champion: seraphine, itemIds: ['3165'] })
      const defender = makeSlot({ slotId: 6, side: 'red', champion: jinx })

      const result = runTestSimulation({
        blueSlots: [attacker],
        redSlots: [defender],
        actions: [{ actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      })
      const qHit = result.events.find((e) => e.actorSlotId === 1 && e.action === 'Q')
      expect(qHit).toBeDefined()
      expect(qHit?.badges).toContain('🩸 Grievous Wounds')
    })
  })

  describe('Horizon Focus & Actualizer', () => {
    it('should amplify damage by 10% via Horizon Focus in calculateSpellDamage', () => {
      const input = {
        champion: null,
        attacker: {
          ad: 50,
          ap: 200,
          level: 10,
          crit: 0,
          hp: 1000,
          maxHp: 1000,
          mana: 500,
          armorPen: 0,
          lethality: 0,
          magicPenPercent: 0,
          magicPenFlat: 0,
          adaptiveType: 'AP' as const,
        },
        defender: {
          armor: 40,
          mr: 40,
          maxHp: 1500,
          currentHp: 1500,
          blackCleaverStacks: 0,
          vileDecayStacks: 0,
        },
        action: 'Q' as const,
      }

      const withoutHorizon = calculateSpellDamage({
        ...input,
        options: { hasHorizonFocus: false },
      })
      const withHorizon = calculateSpellDamage({
        ...input,
        options: { hasHorizonFocus: true },
      })

      expect(withHorizon.hitMult).toBeCloseTo(withoutHorizon.hitMult * 1.1, 3)
    })

    it('should apply Horizon Focus +10% amp badge and Actualizer +15% spell amp badge in combat simulation', () => {
      const slotWithHorizon = makeSlot({
        slotId: 1,
        champion: seraphine,
        itemIds: ['4628', '2522'],
      })
      const defender = makeSlot({ slotId: 6, side: 'red', champion: jinx })

      const result = runTestSimulation({
        blueSlots: [slotWithHorizon],
        redSlots: [defender],
        actions: [{ actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      })
      const hit = result.events.find((e) => e.actorSlotId === 1 && e.action === 'Q')
      expect(hit?.badges).toContain('🎯 Horizon (+10%)')
      expect(hit?.badges).toContain('⚡ Actualizer (+15%)')
    })
  })

  describe('Utility & Hybrid AP Legendaries: Guinsoo, Gunblade, Rocketbelt, Mandate, Helia, Dawncore, Rylai, Ardent', () => {
    const baseAttacker = {
      ad: 100,
      baseAd: 60,
      ap: 200,
      level: 10,
      hp: 1500,
      maxHp: 1500,
      mana: 500,
      isRanged: true,
    }
    const baseDefender = { currentHp: 1500, maxHp: 1500 }

    it("should calculate Guinsoo's Wrath on-hit damage (30)", () => {
      const passives = detectItemPassives([dataset.items['3124']])
      const results = calculateItemDamagePassives({
        action: 'AA',
        passives,
        attacker: baseAttacker,
        defender: baseDefender,
      })
      const guinsooDmg = results.find((r) => r.name.includes("Guinsoo's Rageblade"))
      expect(guinsooDmg).toBeDefined()
      expect(guinsooDmg?.rawDmg).toBe(30)
    })

    it('should calculate Gunblade active burst (150 + 30% AP at level 10)', () => {
      const passives = detectItemPassives([dataset.items['3146']])
      const results = calculateItemDamagePassives({
        action: 'Q',
        passives,
        attacker: baseAttacker,
        defender: baseDefender,
      })
      const gunblade = results.find((r) => r.name.includes('Hextech Gunblade'))
      expect(gunblade).toBeDefined()
      expect(gunblade?.rawDmg).toBe(260)
    })

    it('should calculate Rocketbelt active burst (125 + 15% AP)', () => {
      const passives = detectItemPassives([dataset.items['3152']])
      const results = calculateItemDamagePassives({
        action: 'Q',
        passives,
        attacker: baseAttacker,
        defender: baseDefender,
      })
      const rocketbelt = results.find((r) => r.name.includes('Hextech Rocketbelt'))
      expect(rocketbelt).toBeDefined()
      expect(rocketbelt?.rawDmg).toBe(155)
    })

    it('should calculate Imperial Mandate, Echoes of Helia, and Rylai procs in combat simulation', () => {
      const slot = makeSlot({
        slotId: 1,
        champion: seraphine,
        itemIds: ['4005', '6620', '3116'],
      })
      const defender = makeSlot({ slotId: 6, side: 'red', champion: jinx })

      const result = runTestSimulation({
        blueSlots: [slot],
        redSlots: [defender],
        actions: [{ actorSlotId: 1, action: 'Q', targetSlotIds: [6], timestamp: 0.0 }],
      })
      const qEvent = result.events.find((e) => e.actorSlotId === 1 && e.action === 'Q')
      expect(qEvent?.badges).toContain('👑 Mandate')
      expect(qEvent?.badges).toContain('🌟 Helia')
      expect(qEvent?.badges).toContain('❄️ Rylai Slow')
    })

    it('should calculate Dawncore First Light conversion in calculateStats', () => {
      const dawncore = dataset.items['6621']!
      const redemption = dataset.items['3107']!
      const extractPct = (desc: string, label: string) => {
        const match = desc.match(new RegExp(`(\\d+)%\\s*</attention>\\s*${label}`, 'i'))
        return match ? Number(match[1]) : 0
      }
      const totalManaRegenPct =
        extractPct(dawncore.description, 'Base Mana Regen') +
        extractPct(redemption.description, 'Base Mana Regen')
      const stacks = Math.floor(totalManaRegenPct / 100)
      const baseAp =
        (dawncore.stats.FlatMagicDamageMod ?? 0) + (redemption.stats.FlatMagicDamageMod ?? 0)
      const baseHsp =
        extractPct(dawncore.description, 'Heal and Shield Power') +
        extractPct(redemption.description, 'Heal and Shield Power')

      const stats = calculateStats(makeSlot({ itemIds: ['6621', '3107'] }))!
      expect(stats.ap.total).toBe(baseAp + stacks * 10)
      expect(stats.healShieldPower.total).toBe(baseHsp + stacks * 2)
    })

    it('should add Ardent Censer Sanctify on-hit magic damage', () => {
      const passives = detectItemPassives([dataset.items['3504']])
      const results = calculateItemDamagePassives({
        action: 'AA',
        passives,
        attacker: { ...baseAttacker, ad: 60, ap: 100 },
        defender: baseDefender,
      })
      const ardent = results.find((r) => r.name.includes('Ardent Censer'))
      expect(ardent).toBeDefined()
      expect(ardent?.rawDmg).toBe(20)
    })
  })

  describe('calculateStats itemStacks clamping', () => {
    it('should clamp item stacks to 10 for Dark Seal, 25 for Mejai, and 10 for Rod of Ages', () => {
      const baseAp =
        (dataset.items['1082']!.stats.FlatMagicDamageMod ?? 0) +
        (dataset.items['3041']!.stats.FlatMagicDamageMod ?? 0) +
        (dataset.items['6657']!.stats.FlatMagicDamageMod ?? 0)

      const statsOver = calculateStats(
        makeSlot({ itemIds: ['1082', '3041', '6657'], itemStacks: [100, 999, 50] }),
      )!
      expect(statsOver.ap.total).toBe(baseAp + 10 * 4 + 25 * 5 + 10 * 3)

      const statsCustom = calculateStats(
        makeSlot({ itemIds: ['1082', '3041', '6657'], itemStacks: [6, 14, 0] }),
      )!
      expect(statsCustom.ap.total).toBe(baseAp + 6 * 4 + 14 * 5 + 0)
    })
  })
})
