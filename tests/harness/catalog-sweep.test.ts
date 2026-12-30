import { describe, expect, it } from 'vitest'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import {
  buildDraftSlot,
  createDefaultSideBuffs,
  loadDDragonDataset,
} from '../helpers/ddragonFixture'

const dataset = loadDDragonDataset()
const SPELL_ACTIONS = ['Q', 'W', 'E', 'R', 'AA'] as const

function assertFiniteStatBlock(
  stats: NonNullable<ReturnType<typeof calculateStats>>,
  label: string,
) {
  for (const key of ['hp', 'mp', 'armor', 'mr', 'ad', 'ap', 'as', 'ms', 'range'] as const) {
    const stat = stats[key]
    expect(Number.isFinite(stat.base), `${label}: ${key}.base finite`).toBe(true)
    expect(Number.isFinite(stat.bonus), `${label}: ${key}.bonus finite`).toBe(true)
    expect(Number.isFinite(stat.total), `${label}: ${key}.total finite`).toBe(true)
  }
}

describe('Harness: Active DDragon Catalog Sweep', () => {
  it('all active DDragon champions: calculateStats monotonicity (lvl 1 -> 18) and finite calculateSpellDamage (Q/W/E/R/AA)', () => {
    expect(dataset.championList.length).toBeGreaterThan(100)

    for (const champ of dataset.championList) {
      const slotLvl1 = buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: champ,
        level: 1,
        itemsMap: dataset.items,
      })
      const slotLvl18 = buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'MID',
        champion: champ,
        level: 18,
        itemsMap: dataset.items,
      })

      const stats1 = calculateStats(slotLvl1)
      const stats18 = calculateStats(slotLvl18)
      expect(stats1, `calculateStats returned null for ${champ.id} lvl 1`).not.toBeNull()
      expect(stats18, `calculateStats returned null for ${champ.id} lvl 18`).not.toBeNull()

      assertFiniteStatBlock(stats1!, `${champ.id} lvl 1`)
      assertFiniteStatBlock(stats18!, `${champ.id} lvl 18`)

      // Monotonicity lvl 1 -> lvl 18
      expect(stats18!.hp.total, `${champ.id}: hp lvl18 >= lvl1`).toBeGreaterThanOrEqual(
        stats1!.hp.total,
      )
      expect(stats18!.armor.total, `${champ.id}: armor lvl18 >= lvl1`).toBeGreaterThanOrEqual(
        stats1!.armor.total,
      )
      expect(stats18!.mr.total, `${champ.id}: mr lvl18 >= lvl1`).toBeGreaterThanOrEqual(
        stats1!.mr.total,
      )
      expect(stats18!.ad.total, `${champ.id}: ad lvl18 >= lvl1`).toBeGreaterThanOrEqual(
        stats1!.ad.total,
      )

      const attacker = {
        ad: stats18!.ad.total,
        baseAd: stats18!.ad.base,
        ap: stats18!.ap.total,
        crit: stats18!.crit.total,
        level: 18,
        hp: stats18!.hp.total,
        maxHp: stats18!.hp.total,
        mana: stats18!.mp.total,
        armorPen: stats18!.armorPen.total,
        lethality: stats18!.lethality.total,
        magicPenPercent: stats18!.magicPenPercent.total,
        magicPenFlat: stats18!.magicPenFlat.total,
        adaptiveType: (stats18!.ap.total > stats18!.ad.total ? 'AP' : 'AD') as 'AD' | 'AP',
        healShieldPower: stats18!.healShieldPower.total,
      }
      const defender = {
        currentHp: 1500,
        maxHp: 2500,
        armor: 100,
        mr: 80,
        blackCleaverStacks: 0,
        vileDecayStacks: 0,
      }

      for (const action of SPELL_ACTIONS) {
        const res = calculateSpellDamage({
          champion: champ,
          action,
          spellRanks: { q: 5, w: 5, e: 5, r: 3 },
          attacker,
          defender,
        })
        expect(Number.isFinite(res.rawDmg), `${champ.id} ${action}: rawDmg finite`).toBe(true)
        expect(Number.isFinite(res.hitMult), `${champ.id} ${action}: hitMult finite`).toBe(true)
        expect(res.rawDmg, `${champ.id} ${action}: rawDmg >= 0`).toBeGreaterThanOrEqual(0)
        expect(res.hitMult, `${champ.id} ${action}: hitMult >= 0`).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('all purchasable legendary items (gold >= 2200): calculateStats + short 1v1 combat simulation invariants', () => {
    const legendaryItemIds = Object.keys(dataset.items).filter((id) => {
      const item = dataset.items[id]
      return item?.gold?.purchasable && (item.gold?.total ?? 0) >= 2200
    })
    expect(legendaryItemIds.length).toBeGreaterThan(50)

    const attackerChamp = dataset.champions['Darius']!
    const defenderChamp = dataset.champions['Ornn']!
    expect(attackerChamp, 'Missing Darius in DDragon dataset').toBeDefined()
    expect(defenderChamp, 'Missing Ornn in DDragon dataset').toBeDefined()
    const buffs = createDefaultSideBuffs()

    for (const itemId of legendaryItemIds) {
      const blueSlot = buildDraftSlot({
        slotId: 1,
        side: 'blue',
        role: 'TOP',
        champion: attackerChamp,
        level: 11,
        itemIds: [itemId],
        itemsMap: dataset.items,
      })
      const redSlot = buildDraftSlot({
        slotId: 6,
        side: 'red',
        role: 'TOP',
        champion: defenderChamp,
        level: 11,
        itemIds: [itemId],
        itemsMap: dataset.items,
      })

      const blueStats = calculateStats(blueSlot)
      expect(blueStats, `calculateStats returned null for item ${itemId}`).not.toBeNull()
      assertFiniteStatBlock(blueStats!, `item ${itemId}`)

      const sim = runCombatSimulation({
        allSlots: [blueSlot, redSlot],
        activeBlueSlotIds: [1],
        activeRedSlotIds: [6],
        actions: [],
        duration: 3,
        enableAutoAttacks: true,
        autoCastSpells: true,
        enforceCooldowns: true,
        attackerBuffs: buffs,
        defenderBuffs: buffs,
      })

      expect(Number.isFinite(sim.blueTeamTotalDamage), `item ${itemId}: blue dmg finite`).toBe(true)
      expect(Number.isFinite(sim.redTeamTotalDamage), `item ${itemId}: red dmg finite`).toBe(true)

      for (const res of Object.values(sim.championResults)) {
        expect(Number.isFinite(res.currentHp), `item ${itemId}: currentHp finite`).toBe(true)
        expect(Number.isFinite(res.maxHp), `item ${itemId}: maxHp finite`).toBe(true)
        expect(res.currentHp, `item ${itemId}: currentHp >= 0`).toBeGreaterThanOrEqual(0)
        expect(res.currentHp, `item ${itemId}: currentHp <= maxHp`).toBeLessThanOrEqual(
          res.maxHp + 1e-6,
        )

        const baseTypesSum =
          res.damageDealtByType.physical + res.damageDealtByType.magic + res.damageDealtByType.true
        expect(Number.isFinite(baseTypesSum), `item ${itemId}: dmg sum finite`).toBe(true)
        expect(Number.isFinite(res.damageDealtByType.dot), `item ${itemId}: dot finite`).toBe(true)
        expect(baseTypesSum, `item ${itemId}: dmg sum matches totalDamageDealt`).toBeCloseTo(
          res.totalDamageDealt,
          1,
        )
      }
    }
  })
})
