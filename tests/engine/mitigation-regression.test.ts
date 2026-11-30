import { describe, expect, it } from 'vitest'
import { parseItemStatsFromDescription, parseStatsFromDescription } from '@/data/itemService'
import { runCombatSimulation } from '@/engine/combat/combatSimulationService'
import {
  computeDamageMultiplier,
  computeEffectiveResistance,
  computeEffectiveResistanceValue,
  computeMitigationMultiplier,
} from '@/engine/mitigation'
import type { DraftSlot } from '@/types/draft'
import type { Item } from '@/types/items'

function makeItem(name: string, id: string, desc: string): Item {
  return {
    id,
    name,
    description: desc,
    colloq: '',
    image: { full: `${id}.png`, sprite: '', group: 'item', x: 0, y: 0, w: 48, h: 48 },
    gold: { base: 3000, total: 3000, sell: 2100, purchasable: true },
    tags: [],
    stats: {},
    maps: {},
  }
}

const champ = (id: string): DraftSlot['champion'] => ({
  id,
  key: '1',
  name: id,
  title: '',
  image: { full: `${id}.png`, sprite: '', group: 'champion', x: 0, y: 0, w: 48, h: 48 },
  tags: ['Fighter'],
  partype: 'None',
  stats: {
    hp: 2000,
    hpperlevel: 0,
    mp: 0,
    mpperlevel: 0,
    movespeed: 345,
    armor: 40,
    armorperlevel: 0,
    spellblock: 40,
    spellblockperlevel: 0,
    attackrange: 175,
    hpregen: 0,
    hpregenperlevel: 0,
    mpregen: 0,
    mpregenperlevel: 0,
    crit: 0,
    critperlevel: 0,
    attackdamage: 60,
    attackdamageperlevel: 0,
    attackspeedperlevel: 0,
    attackspeed: 0.65,
  },
  spells: [],
  passive: { name: '', description: '' },
})

const slot = (id: number, side: 'blue' | 'red', items: (Item | null)[]): DraftSlot => ({
  id,
  side,
  role: 'Top',
  champion: champ(side === 'blue' ? 'Garen' : 'Darius'),
  items: [...items, null, null, null, null, null, null].slice(0, 6),
  itemStacks: [],
  level: 1,
  runes: [],
  primaryPath: null,
  primaryKeystone: null,
  primaryRune1: null,
  primaryRune2: null,
  primaryRune3: null,
  secondaryPath: null,
  secondaryRune1: null,
  secondaryRune2: null,
})

const PEN_ITEM = () => makeItem('Pen Test', '9001', '<attention>40</attention> Magic Penetration')
const THORNMAIL = () => makeItem('Thornmail', '3075', '')

function thornDamage(attackerItems: (Item | null)[], defenderItems: (Item | null)[]): number {
  const res = runCombatSimulation({
    allSlots: [slot(1, 'blue', attackerItems), slot(2, 'red', defenderItems)],
    activeBlueSlotIds: [1],
    activeRedSlotIds: [2],
    actions: [{ id: '1', actorSlotId: 1, action: 'AA', targetSlotIds: [2], timestamp: 0 }],
    duration: 1,
  })
  const ev = res.events.find((e) => e.action.includes('Thornmail Reflect'))
  expect(ev).toBeDefined()
  return ev!.amount
}

describe('Thornmail reflect mitigation', () => {
  it("attacker's own magic pen does not increase reflected damage", () => {
    expect(thornDamage([PEN_ITEM()], [THORNMAIL()])).toBe(thornDamage([], [THORNMAIL()]))
  })

  it("Thornmail holder's magic pen penetrates the attacker's MR", () => {
    expect(thornDamage([], [THORNMAIL(), PEN_ITEM()])).toBeGreaterThan(
      thornDamage([], [THORNMAIL()]),
    )
  })
})

describe('Negative resistance and Riot 4-step order', () => {
  it('amplifies damage for R < 0', () => {
    expect(computeDamageMultiplier(-25)).toBeCloseTo(2 - 100 / 125, 10)
    expect(computeMitigationMultiplier(5, 10)).toBeGreaterThan(1)
  })

  it('pen/% effects do not apply once flat shred drives R <= 0', () => {
    expect(computeEffectiveResistanceValue(5, 10, 0.3, 0.4, 20)).toBe(-5)
  })

  it('flat pen never reduces below 0', () => {
    expect(computeEffectiveResistanceValue(30, 0, 0, 0, 50)).toBe(0)
  })

  it('matches computeEffectiveResistance for the full 4-step order', () => {
    const ref = computeEffectiveResistance(200, {
      flatShred: 20,
      percentShreds: [0.3],
      percentPens: [0.4],
      flatPen: 18,
    })
    expect(computeEffectiveResistanceValue(200, 20, 0.3, 0.4, 18)).toBeCloseTo(
      ref.effectiveResistance,
      10,
    )
    expect(ref.effectiveResistance).toBeCloseTo((200 - 20) * 0.7 * 0.6 - 18, 10)
  })
})

describe('item description parsing', () => {
  const desc =
    '<stats><attention>40</attention> Magic Penetration<br><attention>20</attention> Ability Haste<br><attention>80</attention> Ability Power</stats>'

  it('parseItemStatsFromDescription maps attention-wrapped stats', () => {
    const s = parseItemStatsFromDescription(desc)
    expect(s.rFlatMagicPenetrationMod).toBe(40)
    expect(s.FlatMagicDamageMod).toBe(80)
  })

  it('parseStatsFromDescription extracts attention and bare values', () => {
    const s = parseStatsFromDescription(`${desc} +30% Armor Penetration`)
    expect(s.magicPenFlat).toBe(40)
    expect(s.abilityHaste).toBe(20)
    expect(s.armorPenPercent).toBe(30)
    expect(parseStatsFromDescription('').lethality).toBe(0)
  })
})
