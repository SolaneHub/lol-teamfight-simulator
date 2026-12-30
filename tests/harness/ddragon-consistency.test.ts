import { describe, expect, it } from 'vitest'
import {
  BOTRK_AD,
  BOTRK_AS,
  BOTRK_GOLD,
  IE_AD,
  IE_CRIT,
  IE_GOLD,
  KRAKEN_AD,
  KRAKEN_AS,
  KRAKEN_GOLD,
  YUNTAL_AD,
  YUNTAL_AS,
  YUNTAL_GOLD,
} from '@/engine/studies/adcFirstItemMath'
import {
  COLLECTOR_AD,
  COLLECTOR_GOLD,
  LDR_AD,
  LDR_GOLD,
  MORTAL_AD,
  MORTAL_GOLD,
} from '@/engine/studies/armorPenMath'
import {
  BLOODLETTER_AP,
  BLOODLETTER_HP,
  CRYPTBLOOM_AP,
  computeBloodletterBuildStats,
  VOID_STAFF_AP,
} from '@/engine/studies/bloodletter/constants'
import { HELIA_SYNERGY_ITEMS } from '@/engine/studies/helia/constants'
import { SERAPHINE_BOOT_OPTIONS } from '@/engine/studies/seraphine/constants'
import { SERAPHINE_ITEMS } from '@/engine/studies/seraphine/items'
import { loadDDragonDataset } from '../helpers/ddragonFixture'

describe('Harness: DDragon <-> Study Labs Consistency Oracle', () => {
  const dataset = loadDDragonDataset()

  it('Bloodletter Study Lab constants match DDragon item.json (8010, 3135, 3137)', () => {
    const bloodletter = dataset.items['8010']!
    expect(bloodletter, 'Bloodletter (8010) missing from DDragon').toBeDefined()
    expect(bloodletter.gold.total).toBe(2900)
    expect(bloodletter.stats.FlatMagicDamageMod ?? 0).toBe(BLOODLETTER_AP)
    expect(bloodletter.stats.FlatHPPoolMod ?? 0).toBe(BLOODLETTER_HP)

    const voidStaff = dataset.items['3135']!
    expect(voidStaff, 'Void Staff (3135) missing from DDragon').toBeDefined()
    expect(voidStaff.gold.total).toBe(3000)
    expect(voidStaff.stats.FlatMagicDamageMod ?? 0).toBe(VOID_STAFF_AP)

    const cryptbloom = dataset.items['3137']!
    expect(cryptbloom, 'Cryptbloom (3137) missing from DDragon').toBeDefined()
    expect(cryptbloom.gold.total).toBe(3000)
    expect(cryptbloom.stats.FlatMagicDamageMod ?? 0).toBe(CRYPTBLOOM_AP)
  })

  it('Bloodletter synergy items match DDragon item.json (6653, 2503, 8020, 4645, 3020)', () => {
    const baseStats = computeBloodletterBuildStats({
      liandrysTorment: false,
      blackfireTorch: false,
      abyssalMask: false,
      shadowflame: false,
      sorcerersShoes: false,
    })

    const liandrys = dataset.items['6653']!
    expect(liandrys, "Liandry's Torment (6653) missing from DDragon").toBeDefined()
    expect(liandrys.gold.total).toBe(3000)
    const withLiandrys = computeBloodletterBuildStats({
      liandrysTorment: true,
      blackfireTorch: false,
      abyssalMask: false,
      shadowflame: false,
      sorcerersShoes: false,
    })
    expect(liandrys.stats.FlatMagicDamageMod ?? 0).toBe(withLiandrys.bonusAp - baseStats.bonusAp)
    expect(liandrys.stats.FlatHPPoolMod ?? 0).toBe(withLiandrys.bonusHp - baseStats.bonusHp)

    const blackfire = dataset.items['2503']!
    expect(blackfire, 'Blackfire Torch (2503) missing from DDragon').toBeDefined()
    expect(blackfire.gold.total).toBe(2800)
    const withBlackfire = computeBloodletterBuildStats({
      liandrysTorment: false,
      blackfireTorch: true,
      abyssalMask: false,
      shadowflame: false,
      sorcerersShoes: false,
    })
    expect(blackfire.stats.FlatMagicDamageMod ?? 0).toBe(withBlackfire.bonusAp - baseStats.bonusAp)

    const abyssal = dataset.items['8020']!
    expect(abyssal, 'Abyssal Mask (8020) missing from DDragon').toBeDefined()
    expect(abyssal.gold.total).toBe(2650)
    const withAbyssal = computeBloodletterBuildStats({
      liandrysTorment: false,
      blackfireTorch: false,
      abyssalMask: true,
      shadowflame: false,
      sorcerersShoes: false,
    })
    expect(abyssal.stats.FlatHPPoolMod ?? 0).toBe(withAbyssal.bonusHp - baseStats.bonusHp)

    const shadowflame = dataset.items['4645']!
    expect(shadowflame, 'Shadowflame (4645) missing from DDragon').toBeDefined()
    expect(shadowflame.gold.total).toBe(3200)
    const withShadowflame = computeBloodletterBuildStats({
      liandrysTorment: false,
      blackfireTorch: false,
      abyssalMask: false,
      shadowflame: true,
      sorcerersShoes: false,
    })
    expect(shadowflame.stats.FlatMagicDamageMod ?? 0).toBe(
      withShadowflame.bonusAp - baseStats.bonusAp,
    )

    const sorcs = dataset.items['3020']!
    expect(sorcs, "Sorcerer's Shoes (3020) missing from DDragon").toBeDefined()
    expect(sorcs.gold.total).toBe(1100)
  })

  it('Helia Study Lab primary item matches DDragon item.json (6620)', () => {
    const helia = dataset.items['6620']!
    expect(helia, 'Echoes of Helia (6620) missing from DDragon').toBeDefined()
    expect(helia.gold.total).toBe(2200)
    expect(helia.stats.FlatMagicDamageMod ?? 0).toBe(35)
    expect(helia.stats.FlatHPPoolMod ?? 0).toBe(200)
  })

  it('ArmorPen Study Lab constants match DDragon item.json (3036, 6676, 3033)', () => {
    const ldr = dataset.items['3036']!
    expect(ldr, "Lord Dominik's Regards (3036) missing from DDragon").toBeDefined()
    expect(ldr.gold.total).toBe(LDR_GOLD)
    expect(ldr.stats.FlatPhysicalDamageMod ?? 0).toBe(LDR_AD)
    expect(ldr.stats.FlatCritChanceMod ?? 0).toBe(0.25)

    const collector = dataset.items['6676']!
    expect(collector, 'The Collector (6676) missing from DDragon').toBeDefined()
    expect(collector.gold.total).toBe(COLLECTOR_GOLD)
    expect(collector.stats.FlatPhysicalDamageMod ?? 0).toBe(COLLECTOR_AD)
    expect(collector.stats.FlatCritChanceMod ?? 0).toBe(0.25)

    const mortal = dataset.items['3033']!
    expect(mortal, 'Mortal Reminder (3033) missing from DDragon').toBeDefined()
    expect(mortal.gold.total).toBe(MORTAL_GOLD)
    expect(mortal.stats.FlatPhysicalDamageMod ?? 0).toBe(MORTAL_AD)
    expect(mortal.stats.FlatCritChanceMod ?? 0).toBe(0.25)
  })

  it('AdcFirstItem Study Lab constants match DDragon item.json (3032, 6672, 3153, 3031)', () => {
    const yuntal = dataset.items['3032']!
    expect(yuntal, 'Yun Tal Wildarrows (3032) missing from DDragon').toBeDefined()
    expect(yuntal.gold.total).toBe(YUNTAL_GOLD)
    expect(yuntal.stats.FlatPhysicalDamageMod ?? 0).toBe(YUNTAL_AD)
    expect(yuntal.stats.PercentAttackSpeedMod ?? 0).toBe(YUNTAL_AS)

    const kraken = dataset.items['6672']!
    expect(kraken, 'Kraken Slayer (6672) missing from DDragon').toBeDefined()
    expect(kraken.gold.total).toBe(KRAKEN_GOLD)
    expect(kraken.stats.FlatPhysicalDamageMod ?? 0).toBe(KRAKEN_AD)
    expect(kraken.stats.PercentAttackSpeedMod ?? 0).toBe(KRAKEN_AS)

    const botrk = dataset.items['3153']!
    expect(botrk, 'Blade of the Ruined King (3153) missing from DDragon').toBeDefined()
    expect(botrk.gold.total).toBe(BOTRK_GOLD)
    expect(botrk.stats.FlatPhysicalDamageMod ?? 0).toBe(BOTRK_AD)
    expect(botrk.stats.PercentAttackSpeedMod ?? 0).toBe(BOTRK_AS)

    const ie = dataset.items['3031']!
    expect(ie, 'Infinity Edge (3031) missing from DDragon').toBeDefined()
    expect(ie.gold.total).toBe(IE_GOLD)
    expect(ie.stats.FlatPhysicalDamageMod ?? 0).toBe(IE_AD)
    expect(ie.stats.FlatCritChanceMod ?? 0).toBe(IE_CRIT)
  })

  it('Helia Study Lab synergy items match DDragon item.json', () => {
    // Staff of Flowing Water (6616) includes +40 AP from Rapids passive in study lab specs.
    const passiveApBonus: Record<string, number> = { '6616': 40 }
    for (const [id, spec] of Object.entries(HELIA_SYNERGY_ITEMS)) {
      const item = dataset.items[id]
      expect(item, `Helia synergy item ${spec.name} (${id}) missing from DDragon`).toBeDefined()
      expect(
        (item!.stats.FlatMagicDamageMod ?? 0) + (passiveApBonus[id] ?? 0),
        `${spec.name} (${id}) AP`,
      ).toBe(spec.ap ?? 0)
      expect(item!.stats.FlatHPPoolMod ?? 0, `${spec.name} (${id}) HP`).toBe(spec.hp ?? 0)
      expect(item!.stats.FlatMPPoolMod ?? 0, `${spec.name} (${id}) Mana`).toBe(spec.mana ?? 0)
    }
  })

  it('Seraphine Study Lab items and boots match DDragon item.json', () => {
    const passiveApBonus: Record<string, number> = { '6616': 40 }
    for (const [id, spec] of Object.entries(SERAPHINE_ITEMS)) {
      const item = dataset.items[id]
      expect(item, `Seraphine item ${spec.name} (${id}) missing from DDragon`).toBeDefined()
      expect(item!.gold.total, `${spec.name} (${id}) gold`).toBe(spec.gold)
      expect(
        (item!.stats.FlatMagicDamageMod ?? 0) + (passiveApBonus[id] ?? 0),
        `${spec.name} (${id}) AP`,
      ).toBe(spec.ap ?? 0)
      expect(item!.stats.FlatHPPoolMod ?? 0, `${spec.name} (${id}) HP`).toBe(spec.hp ?? 0)
      expect(item!.stats.FlatMPPoolMod ?? 0, `${spec.name} (${id}) Mana`).toBe(spec.mana ?? 0)
    }

    for (const boot of SERAPHINE_BOOT_OPTIONS) {
      if (boot.id === 'none') {
        continue
      }
      const item = dataset.items[boot.id]
      expect(item, `Seraphine boot ${boot.name} (${boot.id}) missing from DDragon`).toBeDefined()
      expect(item!.gold.total, `${boot.name} (${boot.id}) gold`).toBe(boot.gold)
      expect(item!.stats.FlatMovementSpeedMod ?? 0, `${boot.name} (${boot.id}) MS`).toBe(
        boot.moveSpeed,
      )
    }
  })
})
