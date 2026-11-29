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
  VOID_STAFF_AP,
} from '@/engine/studies/bloodletterMath'
import { loadDDragonDataset } from './helpers/ddragonLoader'

describe('Harness: DDragon <-> Study Labs Consistency Oracle', () => {
  const dataset = loadDDragonDataset()

  it('Bloodletter Study Lab constants match DDragon item.json (8010, 3135, 3137)', () => {
    const bloodletter = dataset.items['8010']
    expect(bloodletter, 'Bloodletter (8010) missing from DDragon').toBeDefined()
    expect(bloodletter?.gold.total).toBe(2900)
    expect(bloodletter?.stats.FlatMagicDamageMod ?? 0).toBe(BLOODLETTER_AP)
    expect(bloodletter?.stats.FlatHPPoolMod ?? 0).toBe(BLOODLETTER_HP)

    const voidStaff = dataset.items['3135']
    expect(voidStaff, 'Void Staff (3135) missing from DDragon').toBeDefined()
    expect(voidStaff?.gold.total).toBe(3000)
    expect(voidStaff?.stats.FlatMagicDamageMod ?? 0).toBe(VOID_STAFF_AP)

    const cryptbloom = dataset.items['3137']
    expect(cryptbloom, 'Cryptbloom (3137) missing from DDragon').toBeDefined()
    expect(cryptbloom?.gold.total).toBe(3000)
    expect(cryptbloom?.stats.FlatMagicDamageMod ?? 0).toBe(CRYPTBLOOM_AP)
  })

  it('ArmorPen Study Lab constants match DDragon item.json (3036, 6676, 3033)', () => {
    const ldr = dataset.items['3036']
    expect(ldr, "Lord Dominik's Regards (3036) missing from DDragon").toBeDefined()
    expect(ldr?.gold.total).toBe(LDR_GOLD)
    expect(ldr?.stats.FlatPhysicalDamageMod ?? 0).toBe(LDR_AD)
    expect(ldr?.stats.FlatCritChanceMod ?? 0).toBe(0.25)

    const collector = dataset.items['6676']
    expect(collector, 'The Collector (6676) missing from DDragon').toBeDefined()
    expect(collector?.gold.total).toBe(COLLECTOR_GOLD)
    expect(collector?.stats.FlatPhysicalDamageMod ?? 0).toBe(COLLECTOR_AD)
    expect(collector?.stats.FlatCritChanceMod ?? 0).toBe(0.25)

    const mortal = dataset.items['3033']
    expect(mortal, 'Mortal Reminder (3033) missing from DDragon').toBeDefined()
    expect(mortal?.gold.total).toBe(MORTAL_GOLD)
    expect(mortal?.stats.FlatPhysicalDamageMod ?? 0).toBe(MORTAL_AD)
    expect(mortal?.stats.FlatCritChanceMod ?? 0).toBe(0.25)
  })

  it('AdcFirstItem Study Lab constants match DDragon item.json (3032, 6672, 3153, 3031)', () => {
    const yuntal = dataset.items['3032']
    expect(yuntal, 'Yun Tal Wildarrows (3032) missing from DDragon').toBeDefined()
    expect(yuntal?.gold.total).toBe(YUNTAL_GOLD)
    expect(yuntal?.stats.FlatPhysicalDamageMod ?? 0).toBe(YUNTAL_AD)
    expect(yuntal?.stats.PercentAttackSpeedMod ?? 0).toBe(YUNTAL_AS)

    const kraken = dataset.items['6672']
    expect(kraken, 'Kraken Slayer (6672) missing from DDragon').toBeDefined()
    expect(kraken?.gold.total).toBe(KRAKEN_GOLD)
    expect(kraken?.stats.FlatPhysicalDamageMod ?? 0).toBe(KRAKEN_AD)
    expect(kraken?.stats.PercentAttackSpeedMod ?? 0).toBe(KRAKEN_AS)

    const botrk = dataset.items['3153']
    expect(botrk, 'Blade of the Ruined King (3153) missing from DDragon').toBeDefined()
    expect(botrk?.gold.total).toBe(BOTRK_GOLD)
    expect(botrk?.stats.FlatPhysicalDamageMod ?? 0).toBe(BOTRK_AD)
    expect(botrk?.stats.PercentAttackSpeedMod ?? 0).toBe(BOTRK_AS)

    const ie = dataset.items['3031']
    expect(ie, 'Infinity Edge (3031) missing from DDragon').toBeDefined()
    expect(ie?.gold.total).toBe(IE_GOLD)
    expect(ie?.stats.FlatPhysicalDamageMod ?? 0).toBe(IE_AD)
    expect(ie?.stats.FlatCritChanceMod ?? 0).toBe(IE_CRIT)
  })
})
