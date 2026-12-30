import { describe, expect, it } from 'vitest'
import { calculateSpellDamage } from '@/engine/formulas/spellCalculatorService'
import { loadChampionsData } from '../helpers/ddragonFixture'

const champions = loadChampionsData()

describe('Dynamic HP Scaling & Execute Damage Tests', () => {
  const seraphine = champions['Seraphine']!
  const jarvan = champions['JarvanIV']!
  const garen = champions['Garen']!

  const attackerAp = {
    ad: 60,
    baseAd: 60,
    ap: 200,
    crit: 0,
    level: 11,
    hp: 1500,
    maxHp: 1500,
    mana: 500,
    armorPen: 0,
    lethality: 0,
    magicPenPercent: 0,
    magicPenFlat: 0,
    adaptiveType: 'AP' as const,
  }

  const defenderFullHp = {
    currentHp: 2000,
    maxHp: 2000,
    armor: 50,
    mr: 50,
    blackCleaverStacks: 0,
    vileDecayStacks: 0,
  }

  const defenderLowHp = {
    currentHp: 500, // 75% missing HP
    maxHp: 2000,
    armor: 50,
    mr: 50,
    blackCleaverStacks: 0,
    vileDecayStacks: 0,
  }

  it('verifies that Seraphine Q damage increases dynamically as target HP drops', () => {
    // Cast 1: Target at 100% HP (0% missing HP)
    // Raw Dmg = (60 + 200 * 0.6) * (1 + 0) = 180
    const resFull = calculateSpellDamage({
      champion: seraphine,
      action: 'Q',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: attackerAp,
      defender: defenderFullHp,
    })

    // Cast 2: Target at 25% HP (75% missing HP -> +75% max bonus damage)
    // Raw Dmg = (60 + 200 * 0.6) * (1 + 0.75) = 180 * 1.75 = 315
    const resLow = calculateSpellDamage({
      champion: seraphine,
      action: 'Q',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: attackerAp,
      defender: defenderLowHp,
    })

    expect(resFull.rawDmg).toBeGreaterThan(0)
    expect(resLow.rawDmg).toBeGreaterThan(resFull.rawDmg)
    expect(resLow.rawDmg).toBeCloseTo(resFull.rawDmg * 1.75, 0)
  })

  it('verifies that Jarvan IV Passive damage decreases dynamically as target HP drops', () => {
    // Hit 1: Target at 2000 HP -> 8% of 2000 = 160
    const hit1 = calculateSpellDamage({
      champion: jarvan,
      action: 'P',
      attacker: attackerAp,
      defender: defenderFullHp,
    })

    // Hit 2: Target at 500 HP -> 8% of 500 = 40
    const hit2 = calculateSpellDamage({
      champion: jarvan,
      action: 'P',
      attacker: attackerAp,
      defender: defenderLowHp,
    })

    expect(hit1.rawDmg).toBe(160)
    expect(hit2.rawDmg).toBe(40)
    expect(hit1.rawDmg).toBeGreaterThan(hit2.rawDmg)
  })

  it('verifies that Garen R execute damage scales dynamically with missing HP', () => {
    // Cast at Full HP: 150 + 0 missing HP = 150 true damage
    const resFull = calculateSpellDamage({
      champion: garen,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: attackerAp,
      defender: defenderFullHp,
    })

    // Cast at 500 HP (1500 missing HP): 150 + 25% of 1500 = 150 + 375 = 525 true damage
    const resLow = calculateSpellDamage({
      champion: garen,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: attackerAp,
      defender: defenderLowHp,
    })

    expect(resFull.rawDmg).toBeGreaterThan(0)
    expect(resFull.dmgType).toBe('true')
    expect(resLow.rawDmg).toBe(resFull.rawDmg + 375)
    expect(resLow.dmgType).toBe('true')
  })
})
