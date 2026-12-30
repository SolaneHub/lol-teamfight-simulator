import { describe, expect, it } from 'vitest'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import type { Champion, ChampionPassive, ChampionStats } from '@/types/champions'
import { loadChampionsData } from '../helpers/ddragonFixture'

const champions = loadChampionsData()

describe('Universal Spell Calculator Service', () => {
  const dummyAttacker = {
    ad: 100,
    baseAd: 60,
    ap: 0,
    crit: 0,
    level: 10,
    hp: 1500,
    maxHp: 1500,
    mana: 500,
    armorPen: 0,
    lethality: 0,
    magicPenPercent: 0,
    magicPenFlat: 0,
    adaptiveType: 'AD' as const,
  }

  const dummyDefender = {
    currentHp: 1000,
    maxHp: 1000,
    armor: 50,
    mr: 30,
    blackCleaverStacks: 0,
    vileDecayStacks: 0,
  }

  const jarvanChamp = champions['JarvanIV']!

  it('calculates distinct Jarvan IV spell damage for Q, W, E, R, P', () => {
    // Passive: 8% of defender current HP (1000 HP * 0.08 = 80 physical dmg)
    const resP = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'P',
      attacker: dummyAttacker,
      defender: dummyDefender,
    })
    expect(resP.rawDmg).toBe(80)
    expect(resP.dmgType).toBe('physical')

    // Q (Rank 5): physical damage scaling with bonus AD
    const resQ = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })
    const resQHighAd = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: dummyAttacker.ad + 100 },
      defender: dummyDefender,
    })
    expect(resQ.rawDmg).toBeGreaterThan(0)
    expect(resQ.dmgType).toBe('physical')
    expect(resQHighAd.rawDmg).toBeGreaterThan(resQ.rawDmg)

    // W: Utility/Shield (0 damage)
    const resW = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'W',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })
    expect(resW.rawDmg).toBe(0)
    expect(resW.isUtilityOrShield).toBe(true)

    // E: Magic damage
    const resE = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'E',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })
    expect(resE.rawDmg).toBeGreaterThan(0)
    expect(resE.dmgType).toBe('magic')

    // R: Physical damage scaling with bonus AD
    const resR = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })
    const resRHighAd = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: dummyAttacker.ad + 100 },
      defender: dummyDefender,
    })
    expect(resR.rawDmg).toBeGreaterThan(0)
    expect(resR.dmgType).toBe('physical')
    expect(resRHighAd.rawDmg).toBeGreaterThan(resR.rawDmg)
  })

  it('calculates distinct damage for any unregistered champion via Universal Engine', () => {
    const genericChamp: Champion = {
      id: 'RandomChamp',
      key: '999',
      name: 'Random Champion',
      stats: {} as ChampionStats,
      spells: [
        {
          id: 'Q',
          name: 'Q Spell',
          description: 'deals physical damage',
          tooltip: '<physicalDamage>70</physicalDamage>',
        },
        {
          id: 'W',
          name: 'W Spell',
          description: 'deals physical damage',
          tooltip: '<physicalDamage>60</physicalDamage>',
        },
        {
          id: 'E',
          name: 'E Spell',
          description: 'deals physical damage',
          tooltip: '<physicalDamage>65</physicalDamage>',
        },
        {
          id: 'R',
          name: 'R Spell',
          description: 'deals physical damage',
          tooltip: '<physicalDamage>150</physicalDamage>',
        },
      ],
      passive: {} as ChampionPassive,
    }

    const resQ = calculateSpellDamage({
      champion: genericChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })

    const resW = calculateSpellDamage({
      champion: genericChamp,
      action: 'W',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })

    const resR = calculateSpellDamage({
      champion: genericChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })

    expect(resQ.rawDmg).not.toBe(resW.rawDmg)
    expect(resR.rawDmg).toBeGreaterThan(resQ.rawDmg)
  })

  it('correctly amplifies utility and shield spells with healShieldPower', () => {
    const baseW = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'W',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: dummyAttacker,
      defender: dummyDefender,
    })

    const boostedW = calculateSpellDamage({
      champion: jarvanChamp,
      action: 'W',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: {
        ...dummyAttacker,
        healShieldPower: 20,
      },
      defender: dummyDefender,
    })

    expect(baseW.isUtilityOrShield).toBe(true)
    expect(baseW.shieldAmount).toBe(75)
    expect(boostedW.shieldAmount).toBe(90)
  })
})
