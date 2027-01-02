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

  it('amplifies KogMaw R (Living Artillery) magic damage up to 2x below 40% target HP', () => {
    const kogChamp = champions['KogMaw']!
    const fullHpRes = calculateSpellDamage({
      champion: kogChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ad: 200, ap: 100 },
      defender: { ...dummyDefender, currentHp: 1000, maxHp: 1000 },
    })
    const lowHpRes = calculateSpellDamage({
      champion: kogChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ad: 200, ap: 100 },
      defender: { ...dummyDefender, currentHp: 350, maxHp: 1000 },
    })

    expect(fullHpRes.dmgType).toBe('magic')
    expect(lowHpRes.dmgType).toBe('magic')
    expect(lowHpRes.rawDmg).toBeCloseTo(fullHpRes.rawDmg * 2, 1)
  })

  it('models Kaisa Q (Icathian Rain) single-target multi-missile (100% + 5x 25%)', () => {
    const kaisaChamp = champions['Kaisa']!
    const resQ = calculateSpellDamage({
      champion: kaisaChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 200, ap: 50 },
      defender: dummyDefender,
    })

    const singleMissile = 100 + 200 * 0.55 + 50 * 0.2
    expect(resQ.dmgType).toBe('physical')
    expect(resQ.rawDmg).toBeCloseTo(singleMissile * (1 + 5 * 0.25), 2)
  })

  it('models Fiora Passive (Duelist Dance) true damage and Q (Lunge) bonus AD scaling', () => {
    const fioraChamp = champions['Fiora']!
    const resP = calculateSpellDamage({
      champion: fioraChamp,
      action: 'P',
      attacker: { ...dummyAttacker, ad: 200, baseAd: 100 },
      defender: { ...dummyDefender, maxHp: 2000, currentHp: 2000 },
    })
    // bonusAd = 100 -> 3% + 4% = 7% max HP true damage = 140
    expect(resP.dmgType).toBe('true')
    expect(resP.hitMult).toBe(1.0)
    expect(resP.rawDmg).toBeCloseTo(2000 * 0.07, 2)

    const resQ = calculateSpellDamage({
      champion: fioraChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 200, baseAd: 100 },
      defender: dummyDefender,
    })
    expect(resQ.dmgType).toBe('physical')
    expect(resQ.rawDmg).toBeCloseTo(110 + 100 * 1.1, 2)
  })

  it('models Khazix Q isolation multiplier (2.1x) and Unseen Threat passive magic damage', () => {
    const khazixChamp = champions['Khazix']!
    const nonIso = calculateSpellDamage({
      champion: khazixChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 220, baseAd: 120 },
      defender: dummyDefender,
    })
    const iso = calculateSpellDamage({
      champion: khazixChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 220, baseAd: 120 },
      defender: dummyDefender,
      options: { isTargetIsolated: true },
    })
    expect(nonIso.dmgType).toBe('physical')
    expect(nonIso.rawDmg).toBeCloseTo(180 + 100 * 1.05, 2)
    expect(iso.rawDmg).toBeCloseTo(nonIso.rawDmg * 2.1, 2)

    const passiveRes = calculateSpellDamage({
      champion: khazixChamp,
      action: 'P',
      attacker: { ...dummyAttacker, level: 11, ad: 220, baseAd: 120 },
      defender: dummyDefender,
    })
    // 15 + (11 - 1) * 7 + 100 * 0.5 = 85 + 50 = 135
    expect(passiveRes.dmgType).toBe('magic')
    expect(passiveRes.rawDmg).toBeCloseTo(135, 2)
  })

  it('models Syndra Q and R scaling by sphere count (3 base, capped at 7 total)', () => {
    const syndraChamp = champions['Syndra']!
    const resQ = calculateSpellDamage({
      champion: syndraChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ap: 300 },
      defender: dummyDefender,
    })
    expect(resQ.dmgType).toBe('magic')
    expect(resQ.rawDmg).toBeCloseTo(230 + 300 * 0.7, 2)

    const rBase = calculateSpellDamage({
      champion: syndraChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ap: 300 },
      defender: dummyDefender,
      options: { syndraSphereCount: 0 },
    })
    const rFive = calculateSpellDamage({
      champion: syndraChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ap: 300 },
      defender: dummyDefender,
      options: { syndraSphereCount: 2 },
    })
    const rCapped = calculateSpellDamage({
      champion: syndraChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ap: 300 },
      defender: dummyDefender,
      options: { syndraSphereCount: 10 },
    })
    const perSphere = 160 + 300 * 0.2
    expect(rBase.dmgType).toBe('magic')
    expect(rBase.rawDmg).toBeCloseTo(perSphere * 3, 2)
    expect(rFive.rawDmg).toBeCloseTo(perSphere * 5, 2)
    expect(rCapped.rawDmg).toBeCloseTo(perSphere * 7, 2)
  })

  it('models Malphite E (Ground Slam) armor + AP scaling and R (Unstoppable Force) damage', () => {
    const malphiteChamp = champions['Malphite']!
    const eRank1 = calculateSpellDamage({
      champion: malphiteChamp,
      action: 'E',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, armor: 200, ap: 100 },
      defender: dummyDefender,
    })
    const eRank5 = calculateSpellDamage({
      champion: malphiteChamp,
      action: 'E',
      spellRanks: { q: 1, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, armor: 200, ap: 100 },
      defender: dummyDefender,
    })
    expect(eRank1.dmgType).toBe('magic')
    expect(eRank1.rawDmg).toBeCloseTo(60 + 200 * 0.4 + 100 * 0.6, 2)
    expect(eRank5.dmgType).toBe('magic')
    expect(eRank5.rawDmg).toBeCloseTo(200 + 200 * 0.4 + 100 * 0.6, 2)

    const rRank1 = calculateSpellDamage({
      champion: malphiteChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, ap: 150 },
      defender: dummyDefender,
    })
    const rRank3 = calculateSpellDamage({
      champion: malphiteChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 5, r: 3 },
      attacker: { ...dummyAttacker, ap: 150 },
      defender: dummyDefender,
    })
    expect(rRank1.dmgType).toBe('magic')
    expect(rRank1.rawDmg).toBeCloseTo(200 + 150 * 0.9, 2)
    expect(rRank3.rawDmg).toBeCloseTo(400 + 150 * 0.9, 2)
  })

  it('models Thresh R (The Box) magic damage base + AP scaling', () => {
    const threshChamp = champions['Thresh']!
    const rRank1 = calculateSpellDamage({
      champion: threshChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ap: 120 },
      defender: dummyDefender,
    })
    const rRank3 = calculateSpellDamage({
      champion: threshChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 3 },
      attacker: { ...dummyAttacker, ap: 120 },
      defender: dummyDefender,
    })
    expect(rRank1.dmgType).toBe('magic')
    expect(rRank1.rawDmg).toBeCloseTo(200 + 120, 2)
    expect(rRank3.rawDmg).toBeCloseTo(500 + 120, 2)
  })

  it('models Riven Q (Broken Wings) per-rank Total AD scaling and preserves R2 execute scaling', () => {
    const rivenChamp = champions['Riven']!
    const qRank1 = calculateSpellDamage({
      champion: rivenChamp,
      action: 'Q',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 120 },
      defender: dummyDefender,
    })
    const qRank5 = calculateSpellDamage({
      champion: rivenChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 120 },
      defender: dummyDefender,
    })
    expect(qRank1.dmgType).toBe('physical')
    expect(qRank1.rawDmg).toBeCloseTo(45 + 120 * 0.6, 2)
    expect(qRank5.rawDmg).toBeCloseTo(165 + 120 * 0.8, 2)

    const rFullHp = calculateSpellDamage({
      champion: rivenChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 120 },
      defender: { ...dummyDefender, currentHp: 1000, maxHp: 1000 },
    })
    const rLowHp = calculateSpellDamage({
      champion: rivenChamp,
      action: 'R',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 120 },
      defender: { ...dummyDefender, currentHp: 200, maxHp: 1000 },
    })
    expect(rLowHp.rawDmg).toBeGreaterThan(rFullHp.rawDmg * 2)
  })

  it("models Akali P (Assassin's Mark) and E1/E2 (Shuriken Flip) magic damage scaling", () => {
    const akaliChamp = champions['Akali']!
    const pLvl18 = calculateSpellDamage({
      champion: akaliChamp,
      action: 'P',
      attacker: { ...dummyAttacker, ad: 120, baseAd: 60, ap: 100, level: 18, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(pLvl18.dmgType).toBe('magic')
    expect(pLvl18.rawDmg).toBeCloseTo(182 + 60 * 0.6 + 100 * 0.55, 2)

    const e1 = calculateSpellDamage({
      champion: akaliChamp,
      action: 'E',
      spellRanks: { q: 1, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, ad: 100, ap: 100, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    const e2 = calculateSpellDamage({
      champion: akaliChamp,
      action: 'E',
      spellRanks: { q: 1, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, ad: 100, ap: 100, adaptiveType: 'AP' },
      defender: dummyDefender,
      options: { isAkaliE2: true },
    })
    expect(e1.dmgType).toBe('magic')
    expect(e2.dmgType).toBe('magic')
    expect(e1.rawDmg).toBeCloseTo(105 + 100 * 0.3 + 100 * 0.33, 2)
    expect(e2.rawDmg).toBeCloseTo(245 + 100 * 0.7 + 100 * 0.77, 2)
  })

  it('models Zed Q (Razor Shuriken) and E (Shadow Slash) physical damage scaling', () => {
    const zedChamp = champions['Zed']!
    const qRank1 = calculateSpellDamage({
      champion: zedChamp,
      action: 'Q',
      spellRanks: { q: 1, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 150 },
      defender: dummyDefender,
    })
    const qRank5 = calculateSpellDamage({
      champion: zedChamp,
      action: 'Q',
      spellRanks: { q: 5, w: 1, e: 1, r: 1 },
      attacker: { ...dummyAttacker, ad: 150 },
      defender: dummyDefender,
    })
    expect(qRank1.dmgType).toBe('physical')
    expect(qRank1.rawDmg).toBeCloseTo(80 + 150, 2)
    expect(qRank5.rawDmg).toBeCloseTo(240 + 150, 2)

    const eRank5 = calculateSpellDamage({
      champion: zedChamp,
      action: 'E',
      spellRanks: { q: 5, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, ad: 150 },
      defender: dummyDefender,
    })
    expect(eRank5.dmgType).toBe('physical')
    expect(eRank5.rawDmg).toBeCloseTo(160 + 150 * 0.7, 2)
  })

  it('models Brand E (Conflagration) and R (Pyroclasm) official magic damage scaling', () => {
    const brandChamp = champions['Brand']!
    const eRes = calculateSpellDamage({
      champion: brandChamp,
      action: 'E',
      spellRanks: { q: 1, w: 1, e: 5, r: 1 },
      attacker: { ...dummyAttacker, ap: 100, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(eRes.dmgType).toBe('magic')
    expect(eRes.rawDmg).toBeCloseTo(155 + 100 * 0.6, 2)

    const rRes = calculateSpellDamage({
      champion: brandChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 5, r: 2 },
      attacker: { ...dummyAttacker, ap: 100, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(rRes.dmgType).toBe('magic')
    expect(rRes.rawDmg).toBeCloseTo(175 + 100 * 0.3, 2)
  })

  it('models Malzahar W (Void Swarm) and R (Nether Grasp) official magic damage scaling', () => {
    const malzChamp = champions['Malzahar']!
    const wRes = calculateSpellDamage({
      champion: malzChamp,
      action: 'W',
      spellRanks: { q: 1, w: 3, e: 1, r: 1 },
      attacker: { ...dummyAttacker, level: 10, ad: 100, baseAd: 60, ap: 200, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(wRes.dmgType).toBe('magic')
    expect(wRes.isUtilityOrShield).toBe(false)
    // Level 10 base = 56.5, W rank 3 bonus = +10, bonusAd = 40 * 0.4 = 16, ap = 200 * 0.2 = 40, x2 voidlings
    expect(wRes.rawDmg).toBeCloseTo((56.5 + 10 + 16 + 40) * 2, 2)

    const rRes = calculateSpellDamage({
      champion: malzChamp,
      action: 'R',
      spellRanks: { q: 1, w: 3, e: 1, r: 2 },
      attacker: { ...dummyAttacker, ap: 200, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(rRes.dmgType).toBe('magic')
    expect(rRes.rawDmg).toBeCloseTo(200 + 200 * 0.8, 2)
  })

  it('models Teemo R (Noxious Trap) official magic damage scaling', () => {
    const teemoChamp = champions['Teemo']!
    const rRes = calculateSpellDamage({
      champion: teemoChamp,
      action: 'R',
      spellRanks: { q: 1, w: 1, e: 1, r: 2 },
      attacker: { ...dummyAttacker, ap: 200, adaptiveType: 'AP' },
      defender: dummyDefender,
    })
    expect(rRes.dmgType).toBe('magic')
    expect(rRes.rawDmg).toBeCloseTo(325 + 200 * 0.5, 2)
  })
})
