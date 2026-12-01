import { describe, expect, it } from 'vitest'
import {
  computeSeraphineAnalysis,
  computeSeraphineWAuraTable,
} from '@/engine/studies/seraphine/analysis'
import {
  clampSeraphineRanks,
  createDefaultSeraphineInput,
  createDefaultSeraphineRunePage,
  createEmptySeraphineItems,
  deriveSeraphineLevel,
} from '@/engine/studies/seraphine/constants'
import { runSeraphineCycleSimulation } from '@/engine/studies/seraphine/cycleSim'
import {
  computeSeraphineCycleCurves,
  computeSeraphineLevelCurves,
} from '@/engine/studies/seraphine/sweeps'

const AP_CARRY_ITEMS = {
  ...createEmptySeraphineItems(),
  blackfireTorch: true,
  liandrysTorment: true,
  rabadonsDeathcap: true,
}

const ENCHANTER_ITEMS = {
  ...createEmptySeraphineItems(),
  echoesOfHelia: true,
  moonstoneRenewer: true,
  dawncore: true,
}

describe('Seraphine Study Lab — Damage & Healing/Shielding Engine', () => {
  it('starts with a clean slate (Lv 1 Q1, Echo QQ, R off, no default items, boots, runes, or shards)', () => {
    const def = createDefaultSeraphineInput()
    const analysis = computeSeraphineAnalysis(def)
    expect(analysis.stats.level).toBe(1)
    expect(def.spellRanks).toEqual({ q: 1, w: 0, e: 0, r: 0 })
    expect(def.echoEnabled).toBe(true)
    expect(def.echoChoice).toBe('QQ')
    expect(def.includeUltimate).toBe(false)
    expect(def.bootId).toBe('none')
    expect(Object.values(def.items).every((v) => v === false)).toBe(true)
    expect(analysis.stats.totalAp).toBe(0)
    expect(analysis.stats.totalAh).toBe(0)
    expect(analysis.stats.totalHspPct).toBe(0)
    expect(analysis.stats.totalGold).toBe(0)
  })

  it('clamps manual Q/W/E/R ranks, derives champion level from rank sum, and toggles Echo double cast on/off', () => {
    expect(clampSeraphineRanks({ q: 5, w: 0, e: 7, r: 4 })).toEqual({ q: 5, w: 0, e: 5, r: 3 })
    expect(clampSeraphineRanks({ q: -1, w: 3, e: 2, r: 0 })).toEqual({ q: 0, w: 3, e: 2, r: 0 })
    expect(deriveSeraphineLevel({ q: 1, w: 5, e: 3, r: 2 })).toBe(11)
    expect(deriveSeraphineLevel({ q: 5, w: 5, e: 5, r: 3 })).toBe(18)
    expect(deriveSeraphineLevel({ q: 0, w: 0, e: 0, r: 0 })).toBe(1)

    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 5, w: 5, e: 3, r: 2 },
      echoChoice: 'QQ' as const,
      echoEnabled: true,
    }
    const withEchoQ = computeSeraphineAnalysis(base)
    expect(withEchoQ.stats.level).toBe(15)
    const withoutEchoQ = computeSeraphineAnalysis({ ...base, echoEnabled: false })
    expect(withEchoQ.damage.qEchoPostMit).toBeGreaterThan(0)
    expect(withoutEchoQ.damage.qEchoPostMit).toBe(0)
    expect(withEchoQ.damage.totalComboPostMit).toBeGreaterThan(
      withoutEchoQ.damage.totalComboPostMit,
    )

    const withEchoW = computeSeraphineAnalysis({ ...base, echoChoice: 'WW', echoEnabled: true })
    const withoutEchoW = computeSeraphineAnalysis({
      ...base,
      echoChoice: 'WW',
      echoEnabled: false,
      alreadyShielded: false,
    })
    expect(withEchoW.healing.wTeamHealTotal).toBeGreaterThan(0)
    expect(withoutEchoW.healing.wTeamHealTotal).toBe(0)
  })

  it('models Q missing-HP execute amp (+75% max), R/E before Q ordering, and sequential HP drop on Echo QQ', () => {
    const pureQ = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 5, w: 0, e: 0, r: 0 },
      includeUltimate: false,
      echoEnabled: true,
      echoChoice: 'QQ' as const,
      items: { ...AP_CARRY_ITEMS },
    }
    const fullHp = computeSeraphineAnalysis({ ...pureQ, targetMissingHpPct: 0 })
    const lowHp = computeSeraphineAnalysis({ ...pureQ, targetMissingHpPct: 75 })

    // At 75% missing HP (25% remaining), Q deals +75% execute damage (official LoL Wiki)
    expect(lowHp.damage.qFirstPostMit).toBeCloseTo(fullHp.damage.qFirstPostMit * 1.75, 1)
    // On Echo QQ starting from 100% HP, the 2nd Q hits a lower-HP target and deals strictly more than the 1st Q
    expect(fullHp.damage.qEchoPostMit).toBeGreaterThan(fullHp.damage.qFirstPostMit)

    // Casting E before Q lowers target HP first and amplifies Q1 damage
    const withEBeforeQ = computeSeraphineAnalysis({
      ...pureQ,
      spellRanks: { q: 5, w: 0, e: 5, r: 0 },
      targetMissingHpPct: 0,
    })
    expect(withEBeforeQ.damage.qFirstPostMit).toBeGreaterThan(fullHp.damage.qFirstPostMit)
  })

  it('triggers W missing-HP heal on Echo WW or pre-shielded state, and applies Grievous Wounds only to heals', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 5, e: 3, r: 2 },
      echoChoice: 'QQ' as const,
      alreadyShielded: false,
      grievousWoundsPct: 0,
    }
    const noHeal = computeSeraphineAnalysis(base)
    expect(noHeal.healing.wTeamHealTotal).toBe(0)
    expect(noHeal.healing.wTeamShieldTotal).toBeGreaterThan(0)

    const echoWW = computeSeraphineAnalysis({ ...base, echoChoice: 'WW' })
    expect(echoWW.healing.wTeamHealTotal).toBeGreaterThan(0)
    expect(echoWW.healing.wTeamShieldTotal).toBeGreaterThan(noHeal.healing.wTeamShieldTotal)

    const withGw = computeSeraphineAnalysis({
      ...base,
      echoChoice: 'WW',
      grievousWoundsPct: 40,
    })
    // Grievous Wounds reduces W heal by 40% but leaves W shield completely untouched
    expect(withGw.healing.wTeamShieldTotal).toBe(echoWW.healing.wTeamShieldTotal)
    expect(withGw.healing.wTeamHealTotal).toBeCloseTo(echoWW.healing.wTeamHealTotal * 0.6, 1)
  })

  it('shows AP Carry items winning burst damage while Enchanter/Diadem items win team sustain', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 5, e: 3, r: 2 },
      echoChoice: 'WW' as const,
      includeUltimate: true,
    }
    const apCarry = computeSeraphineAnalysis({
      ...base,
      spellRanks: { q: 5, w: 1, e: 3, r: 2 },
      echoEnabled: true,
      echoChoice: 'QQ',
      items: { ...AP_CARRY_ITEMS },
    })
    const enchanter = computeSeraphineAnalysis({
      ...base,
      items: { ...ENCHANTER_ITEMS },
    })
    const diadem = computeSeraphineAnalysis({
      ...base,
      items: { ...ENCHANTER_ITEMS, diademOfSongs: true, dawncore: false },
    })

    expect(apCarry.damage.totalComboPostMit).toBeGreaterThan(enchanter.damage.totalComboPostMit)
    expect(enchanter.healing.totalTeamSustainPerW).toBeGreaterThan(
      apCarry.healing.totalTeamSustainPerW,
    )
    expect(diadem.healing.diademConsonanceHps).toBeGreaterThan(0)
    expect(diadem.healing.sustainedHealPerSec).toBeGreaterThan(apCarry.healing.sustainedHealPerSec)
  })

  it('generates monotonic Lv 1–18 level curves with valid SVG polylines', () => {
    const curves = computeSeraphineLevelCurves({
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 5, e: 3, r: 2 },
      echoChoice: 'WW',
      items: { ...ENCHANTER_ITEMS },
    })
    expect(curves.points.length).toBeGreaterThanOrEqual(10)
    expect(curves.damagePolyline.split(' ').length).toBe(curves.points.length)
    expect(curves.sustainPolyline.split(' ').length).toBe(curves.points.length)
    expect(curves.points.at(-1)!.comboDamage).toBeGreaterThan(curves.points[0]!.comboDamage)
    expect(curves.points.at(-1)!.teamSustain).toBeGreaterThan(curves.points[0]!.teamSustain)
  })

  it('applies custom rune pages & stat shards to damage, healing, mana, and ability haste', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 5, e: 3, r: 2 },
      echoChoice: 'WW' as const,
      includeUltimate: true,
      items: { ...ENCHANTER_ITEMS },
    }
    const enchanterRunes = {
      primaryTreeId: 8200,
      keystoneId: 8214, // Summon Aery
      primarySlot1Id: 8226, // Manaflow Band
      primarySlot2Id: 8210, // Transcendence
      primarySlot3Id: 8236, // Gathering Storm
      secondaryTreeId: 8400,
      secondaryRune1Id: 8463, // Font of Life
      secondaryRune2Id: 8453, // Revitalize
      shardOffense: 'ah' as const,
      shardFlex: 'ap' as const,
      shardDefense: 'hp_scale' as const,
    }

    const burstRunes = {
      primaryTreeId: 8200,
      keystoneId: 8229, // Arcane Comet
      primarySlot1Id: 8224, // Axiom Arcanist (+12% R dmg)
      primarySlot2Id: 8233, // Absolute Focus (+AP)
      primarySlot3Id: 8237, // Scorch
      secondaryTreeId: 8100,
      secondaryRune1Id: 8126, // Cheap Shot (true dmg on CC)
      secondaryRune2Id: 8106, // Ultimate Hunter
      shardOffense: 'ap' as const,
      shardFlex: 'ap' as const,
      shardDefense: 'hp_flat' as const,
    }

    const withEnchanterRunes = computeSeraphineAnalysis({
      ...base,
      alliesLowHp: true, // triggers Revitalize +15% HSP (<40% HP)
      runes: enchanterRunes,
    })
    const withBurstRunes = computeSeraphineAnalysis({
      ...base,
      alliesLowHp: true,
      runes: burstRunes,
    })

    // Enchanter page has higher HSP (Revitalize +15%), more Mana (Manaflow +250), and more sustain (Aery shield + Font of Life)
    expect(withEnchanterRunes.stats.totalHspPct).toBeGreaterThan(withBurstRunes.stats.totalHspPct)
    expect(withEnchanterRunes.stats.maxMana).toBe(withBurstRunes.stats.maxMana + 250)
    expect(withEnchanterRunes.healing.totalTeamSustainPerW).toBeGreaterThan(
      withBurstRunes.healing.totalTeamSustainPerW,
    )

    // Burst page deals strictly more R damage (Axiom Arcanist + AP) and more total combo damage (Comet + Scorch + Cheap Shot)
    expect(withBurstRunes.damage.rPostMit).toBeGreaterThan(withEnchanterRunes.damage.rPostMit)
    expect(withBurstRunes.damage.totalComboPostMit).toBeGreaterThan(
      withEnchanterRunes.damage.totalComboPostMit,
    )

    // Gathering Storm manual stacks: 0 -> 0 AP, 2 (20m) -> +24 AP, 4 (40m) -> +80 AP
    const gs0 = computeSeraphineAnalysis({
      ...base,
      items: createDefaultSeraphineInput().items,
      runes: { ...enchanterRunes, shardFlex: 'none', gatheringStormStacks: 0 },
    })
    const gs2 = computeSeraphineAnalysis({
      ...base,
      items: createDefaultSeraphineInput().items,
      runes: { ...enchanterRunes, shardFlex: 'none', gatheringStormStacks: 2 },
    })
    const gs4 = computeSeraphineAnalysis({
      ...base,
      items: createDefaultSeraphineInput().items,
      runes: { ...enchanterRunes, shardFlex: 'none', gatheringStormStacks: 4 },
    })
    expect(gs0.stats.totalAp).toBe(0)
    expect(gs2.stats.totalAp).toBe(24)
    expect(gs4.stats.totalAp).toBe(80)
  })

  it('models dedicated Boots slot across Tier 1, Tier 2, and Tier 3 upgrades', () => {
    const base = createDefaultSeraphineInput()

    const noBoots = computeSeraphineAnalysis({ ...base, bootId: 'none' })
    const lucidityT2 = computeSeraphineAnalysis({ ...base, bootId: '3158' })
    const crimsonT3 = computeSeraphineAnalysis({ ...base, bootId: '3171' })
    const sorcsT2 = computeSeraphineAnalysis({ ...base, bootId: '3020' })
    const spellslingerT3 = computeSeraphineAnalysis({ ...base, bootId: '3175' })
    const swiftmarchT3 = computeSeraphineAnalysis({ ...base, bootId: '3170' })
    const gunmetalT3 = computeSeraphineAnalysis({ ...base, bootId: '3172' })

    // Tier 2 Lucidity (+10 AH) -> Tier 3 Crimson Lucidity (+20 AH) shortens W cooldown
    expect(lucidityT2.stats.totalAh).toBe(noBoots.stats.totalAh + 10)
    expect(crimsonT3.stats.totalAh).toBe(noBoots.stats.totalAh + 20)
    expect(crimsonT3.healing.wCooldownSec).toBeLessThan(lucidityT2.healing.wCooldownSec)

    // Tier 2 Sorc's (+12 Flat Pen) -> Tier 3 Spellslinger's (+20 Flat + 8% Pen) strictly increases combo damage
    expect(sorcsT2.damage.totalComboPostMit).toBeGreaterThan(noBoots.damage.totalComboPostMit)
    expect(spellslingerT3.damage.totalComboPostMit).toBeGreaterThan(
      sorcsT2.damage.totalComboPostMit,
    )

    // Tier 3 Swiftmarch converts 5% of Move Speed into AP
    expect(swiftmarchT3.stats.moveSpeed).toBeGreaterThan(noBoots.stats.moveSpeed)
    expect(swiftmarchT3.stats.totalAp).toBeGreaterThan(noBoots.stats.totalAp)

    // Tier 3 Gunmetal Greaves boosts Attack Speed and shrinks windup
    expect(gunmetalT3.stats.attackSpeed).toBeGreaterThan(noBoots.stats.attackSpeed)
    expect(gunmetalT3.stats.windupSec).toBeLessThan(noBoots.stats.windupSec)
  })

  it('computes W Surround Sound aura breakdown across 1 (Solo Sera) to 5 (Full Team) allies', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 5, e: 3, r: 2 },
      echoChoice: 'WW' as const,
      items: { ...ENCHANTER_ITEMS },
    }
    const analysis = computeSeraphineAnalysis(base)
    expect(analysis.healing.wEffectiveMissingHpHealPct).toBeGreaterThan(16)
    expect(analysis.healing.wHealPer1000MissingHp).toBeCloseTo(
      analysis.healing.wEffectiveMissingHpHealPct * 10,
      1,
    )

    const rows = computeSeraphineWAuraTable(base)
    expect(rows).toHaveLength(5)
    expect(rows.map((r) => r.allies)).toEqual([1, 2, 3, 4, 5])
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.teamShieldTotal).toBeGreaterThan(rows[i - 1]!.teamShieldTotal)
      expect(rows[i]!.teamHealTotal).toBeGreaterThan(rows[i - 1]!.teamHealTotal)
      expect(rows[i]!.totalTeamSustain).toBeGreaterThan(rows[i - 1]!.totalTeamSustain)
    }
  })

  it('runs deterministic ability + AA weaving combat cycles with Echo stacks, Notes, Helia, and Diadem', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 5, w: 5, e: 3, r: 2 },
      includeUltimate: true,
      echoEnabled: true,
      echoChoice: 'WW' as const,
      items: { ...ENCHANTER_ITEMS },
    }
    const sim15s = runSeraphineCycleSimulation(base, 15)
    expect(sim15s.durationSec).toBe(15)
    expect(sim15s.counts.r).toBe(1)
    expect(sim15s.counts.q).toBeGreaterThanOrEqual(2)
    expect(sim15s.counts.w).toBeGreaterThanOrEqual(2) // Echo WW counts as 2 W casts
    expect(sim15s.counts.e).toBeGreaterThanOrEqual(1)
    expect(sim15s.counts.aa).toBeGreaterThanOrEqual(5)
    expect(sim15s.counts.echoes).toBeGreaterThanOrEqual(1)
    expect(sim15s.counts.notesFired).toBeGreaterThan(0)
    expect(sim15s.totalPostMitDamage).toBeGreaterThan(0)
    expect(sim15s.totalTeamShield).toBeGreaterThan(0)
    expect(sim15s.totalTeamHeal).toBeGreaterThan(0)
    expect(sim15s.totalHeliaHeal).toBeGreaterThan(0)

    // Longer fight window produces strictly more cumulative damage and actions
    const sim30s = runSeraphineCycleSimulation(base, 30)
    expect(sim30s.totalPostMitDamage).toBeGreaterThan(sim15s.totalPostMitDamage)
    expect(sim30s.counts.aa).toBeGreaterThan(sim15s.counts.aa)

    // Empowered AA fires right after R opener (t = 0.5s) to consume Notes immediately without overcapping
    expect(sim15s.events[0]!.action).toBe('R')
    expect(sim15s.events[1]!.action).toBe('AA')
    expect(sim15s.events[1]!.notesConsumed).toBeGreaterThan(0)

    // With Diadem of Songs, Helia drains every 1s dramatically reducing overcap waste and boosting total heal
    const simDiadem = runSeraphineCycleSimulation(
      { ...base, items: { ...ENCHANTER_ITEMS, diademOfSongs: true, dawncore: false } },
      15,
    )
    expect(simDiadem.totalHeliaOvercap).toBeLessThan(sim15s.totalHeliaOvercap)
    expect(simDiadem.totalTeamHeal).toBeGreaterThan(sim15s.totalTeamHeal)

    // Exact pill-sum and breakdown synchronization at 30s (even with high-AS Gunmetal Greaves + Diadem)
    const sim30Full = runSeraphineCycleSimulation(
      {
        ...base,
        bootId: '3172',
        items: { ...ENCHANTER_ITEMS, diademOfSongs: true, blackfireTorch: true },
      },
      30,
    )
    const pillDmgSum = sim30Full.events.reduce((acc, e) => acc + e.postMitDamage, 0)
    const pillShieldSum = sim30Full.events.reduce((acc, e) => acc + e.teamShield, 0)
    const pillHealSum = sim30Full.events.reduce((acc, e) => acc + e.teamHeal, 0)
    const breakdownDmgSum =
      sim30Full.breakdown.qDamage +
      sim30Full.breakdown.eDamage +
      sim30Full.breakdown.rDamage +
      sim30Full.breakdown.aaNotesAndProcsDamage

    expect(sim30Full.events.at(-1)!.timeSec).toBeGreaterThanOrEqual(29)
    expect(pillDmgSum).toBeCloseTo(sim30Full.totalPostMitDamage, 0)
    expect(breakdownDmgSum).toBeCloseTo(sim30Full.totalPostMitDamage, 0)
    expect(pillShieldSum).toBeCloseTo(sim30Full.totalTeamShield, 0)
    expect(pillHealSum).toBeCloseTo(sim30Full.totalTeamHeal, 0)
  })

  it('models expanded AP & Support items including Seraphs+Diadem mana synergy, Shadowflame, Cryptbloom, and Ardent', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 5, w: 5, e: 3, r: 2 },
      echoChoice: 'WW' as const,
      includeUltimate: true,
    }
    const diademOnly = computeSeraphineAnalysis({
      ...base,
      items: { ...createEmptySeraphineItems(), diademOfSongs: true },
    })
    const diademSeraphs = computeSeraphineAnalysis({
      ...base,
      items: { ...createEmptySeraphineItems(), diademOfSongs: true, seraphsEmbrace: true },
    })
    // Seraph's +1000 Mana adds +5% Harmony HSP on Diadem AND +40 AP from Awe (2% of 2000 bonus mana)
    expect(diademSeraphs.stats.totalHspPct).toBeCloseTo(diademOnly.stats.totalHspPct + 5, 1)
    expect(diademSeraphs.stats.totalAp).toBeGreaterThan(70)

    const ardentRedemption = computeSeraphineAnalysis({
      ...base,
      items: {
        ...createEmptySeraphineItems(),
        ardentCenser: true,
        redemption: true,
        mikaelsBlessing: true,
      },
    })
    expect(ardentRedemption.stats.totalHspPct).toBe(32) // 10 + 10 + 12
    expect(ardentRedemption.stats.onHitMagicDmg).toBe(20)
    expect(ardentRedemption.stats.attackSpeed).toBeGreaterThan(diademOnly.stats.attackSpeed)

    const shadowflameHighHp = computeSeraphineAnalysis({
      ...base,
      targetMissingHpPct: 20,
      items: { ...createEmptySeraphineItems(), shadowflame: true, cryptbloom: true },
    })
    const shadowflameLowHp = computeSeraphineAnalysis({
      ...base,
      targetMissingHpPct: 65,
      items: { ...createEmptySeraphineItems(), shadowflame: true, cryptbloom: true },
    })
    expect(shadowflameLowHp.damage.ePostMit).toBeCloseTo(shadowflameHighHp.damage.ePostMit * 1.2, 1)
  })

  it('stacks Blackfire Torch (+4% per target) ADDITIVELY with Rabadon (+30%) and generates 1–5 target alt curves', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 5, w: 5, e: 3, r: 2 },
      echoChoice: 'WW' as const,
      items: {
        ...createEmptySeraphineItems(),
        blackfireTorch: true,
        rabadonsDeathcap: true,
      },
    }
    // Raw AP = 80 (Blackfire) + 130 (Rabadon) = 210
    // Additive stacking: 1 target => 210 * 1.34 = 281.4 AP; 5 targets => 210 * 1.50 = 315 AP
    const bf1 = computeSeraphineAnalysis({ ...base, blackfireBurningTargets: 1 })
    const bf5 = computeSeraphineAnalysis({ ...base, blackfireBurningTargets: 5 })
    expect(bf1.stats.totalAp).toBeCloseTo(210 * 1.34, 2)
    expect(bf5.stats.totalAp).toBeCloseTo(210 * 1.5, 2)

    const curves = computeSeraphineCycleCurves(base, 15)
    expect(curves.blackfireRows).toHaveLength(5)
    expect(curves.blackfireRows[0]!.deltaDamage).toBe(0)
    expect(curves.blackfireRows[0]!.deltaShield).toBe(0)
    for (let i = 1; i < 5; i++) {
      expect(curves.blackfireRows[i]!.totalDamage).toBeGreaterThan(
        curves.blackfireRows[i - 1]!.totalDamage,
      )
      expect(curves.blackfireRows[i]!.totalTeamShield).toBeGreaterThan(
        curves.blackfireRows[i - 1]!.totalTeamShield,
      )
    }

    // Without Blackfire Torch, blackfireRows is empty
    const noBfCurves = computeSeraphineCycleCurves(createDefaultSeraphineInput(), 15)
    expect(noBfCurves.blackfireRows).toHaveLength(0)
  })

  it('models Blackfire Torch Baleful Blaze as 6 periodic 0.5s proc ticks (1 on hit + 5 over 2.5s) triggered only by damaging spells', () => {
    const bfItems = { ...createEmptySeraphineItems(), blackfireTorch: true }

    // 1) Single Q cast (no Echo, 6.67s CD with 20 AH) over 5s => exact 6 ticks = 60 + 6% AP pre-mit
    const singleQ = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 0, e: 0, r: 0 },
      echoEnabled: false,
      includeUltimate: false,
      items: bfItems,
    }
    const sim5s = runSeraphineCycleSimulation(singleQ, 5)
    const bfEv5s = sim5s.events.find((e) => e.label.startsWith('Baleful Blaze'))
    expect(bfEv5s).toBeDefined()
    expect(bfEv5s!.label).toBe('Baleful Blaze (6 ticks)')
    const expectedAp = 80 * 1.04 // 83.2 AP at 1 burning target
    expect(bfEv5s!.preMitDamage).toBeCloseTo(60 + 0.06 * expectedAp, 1)

    // 2) Only W ranked (0 damaging abilities): W and basic attacks NEVER trigger Baleful Blaze
    const wOnly = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 0, w: 1, e: 0, r: 0 },
      echoEnabled: false,
      includeUltimate: false,
      items: bfItems,
    }
    const simWOnly = runSeraphineCycleSimulation(wOnly, 15)
    expect(simWOnly.events.find((e) => e.label.startsWith('Baleful Blaze'))).toBeUndefined()
    expect(computeSeraphineAnalysis(wOnly).damage.itemBurnPostMit).toBe(0)

    // 3) Lv 1 Q1 Echo QQ over 15s (6.67s CD): burn is NOT active 100% of 15s (strictly < 30 ticks)
    const lv1EchoQ = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 0, e: 0, r: 0 },
      echoEnabled: true,
      echoChoice: 'QQ' as const,
      includeUltimate: false,
      items: bfItems,
    }
    const sim15s = runSeraphineCycleSimulation(lv1EchoQ, 15)
    const bfEv15s = sim15s.events.find((e) => e.label.startsWith('Baleful Blaze'))
    expect(bfEv15s).toBeDefined()
    const match = bfEv15s!.label.match(/\((\d+) ticks\)/)
    const ticks = Number(match?.[1] ?? 0)
    expect(ticks).toBeGreaterThanOrEqual(15)
    expect(ticks).toBeLessThan(25)
  })

  it('models Banshees Veil (105 AP) and Lich Bane (100 AP, 10 AH, +6% MS, 1.5s Spellblade) in stats and cycle sim', () => {
    const base = createDefaultSeraphineInput()
    const banshee = computeSeraphineAnalysis({
      ...base,
      items: { ...createEmptySeraphineItems(), bansheesVeil: true },
    })
    expect(banshee.stats.totalAp).toBe(105)
    expect(banshee.stats.totalGold).toBe(3000)

    const lich = computeSeraphineAnalysis({
      ...base,
      items: { ...createEmptySeraphineItems(), lichBane: true },
    })
    expect(lich.stats.totalAp).toBe(100)
    expect(lich.stats.totalAh).toBe(10)
    expect(lich.stats.moveSpeed).toBe(Math.round(330 * 1.06))
    expect(lich.stats.totalGold).toBe(2900)

    const simLich = runSeraphineCycleSimulation(
      { ...base, items: { ...createEmptySeraphineItems(), lichBane: true } },
      15,
    )
    const simBanshee = runSeraphineCycleSimulation(
      { ...base, items: { ...createEmptySeraphineItems(), bansheesVeil: true } },
      15,
    )
    expect(simLich.events.some((e) => e.label.includes('Lich'))).toBe(true)
    expect(simLich.totalPostMitDamage).toBeGreaterThan(simBanshee.totalPostMitDamage)
  })

  it('models Liandrys Torment (60 AP, Torment 6-tick burn, Suffering +2%/s to +6%) and Rabadon 3500g', () => {
    const base = createDefaultSeraphineInput()
    const rab = computeSeraphineAnalysis({
      ...base,
      items: { ...createEmptySeraphineItems(), rabadonsDeathcap: true },
    })
    expect(rab.stats.totalGold).toBe(3500)

    const liandryInput = {
      ...base,
      spellRanks: { q: 1, w: 0, e: 0, r: 0 },
      echoEnabled: false,
      includeUltimate: false,
      targetMaxHp: 2000,
      items: { ...createEmptySeraphineItems(), liandrysTorment: true },
    }
    const liandryAnalysis = computeSeraphineAnalysis(liandryInput)
    expect(liandryAnalysis.stats.totalAp).toBe(60)
    expect(liandryAnalysis.stats.bonusHp).toBe(300)

    const sim5s = runSeraphineCycleSimulation(liandryInput, 5)
    const ltEv = sim5s.events.find((e) => e.label.startsWith("Liandry's Torment"))
    expect(ltEv).toBeDefined()
    expect(ltEv!.label).toBe("Liandry's Torment (6 ticks)")
    // 6 ticks of 1% of 2000 HP (= 20 each): t=0.5s(0%), 1.0s(+2%), 1.5s(+2%), 2.0s(+4%), 2.5s(+4%), 3.0s(+6%)
    // => 20 * (1 + 1.02 + 1.02 + 1.04 + 1.04 + 1.06) = 123.6 pre-mit
    expect(ltEv!.preMitDamage).toBeCloseTo(123.6, 1)

    // W-only: 0 Liandry ticks
    const wOnlySim = runSeraphineCycleSimulation(
      { ...liandryInput, spellRanks: { q: 0, w: 1, e: 0, r: 0 } },
      15,
    )
    expect(wOnlySim.events.find((e) => e.label.startsWith("Liandry's Torment"))).toBeUndefined()
  })

  it('matches official LoL Wiki notes for Revitalize recursion, Axiom AoE +8%, Jack of All Trades, Celerity, Cheap Shot & First Strike 3s', () => {
    const base = createDefaultSeraphineInput()

    // 1) Revitalize alone below 40% HP: +15.5% heal (1.05*1.10) & +16.025% shield (1.05*1.105)
    const revInput = {
      ...base,
      spellRanks: { q: 0, w: 1, e: 0, r: 0 },
      echoEnabled: false,
      alreadyShielded: true,
      alliesInAura: 1,
      avgAllyMissingHp: 1000,
      alliesLowHp: true,
      runes: { ...createDefaultSeraphineRunePage(), secondaryRune1Id: 8453 },
    }
    const revRes = computeSeraphineAnalysis(revInput)
    expect(revRes.healing.wShieldPerAlly).toBeCloseTo(60 * 1.16025, 2)
    expect(revRes.healing.wHealPerAlly).toBeCloseTo(1000 * 0.08 * 1.155, 2)

    // 2) Axiom Arcanist on AoE R Encore: exact +8% (1.08x)
    const rBase = computeSeraphineAnalysis({
      ...base,
      spellRanks: { q: 1, w: 0, e: 0, r: 1 },
      includeUltimate: true,
    })
    const rAxiom = computeSeraphineAnalysis({
      ...base,
      spellRanks: { q: 1, w: 0, e: 0, r: 1 },
      includeUltimate: true,
      runes: { ...createDefaultSeraphineRunePage(), primarySlot1Id: 8224 },
    })
    expect(rAxiom.damage.rPostMit).toBeCloseTo(rBase.damage.rPostMit * 1.08, 1)

    // 3) Jack of All Trades: 0 items => 0 AH & 0 AP; Echoes of Helia (AP, AH, HP, BMR) + Lucidity (flatMs) => 5 stacks => +5 AH & +10 AP
    const jackEmpty = computeSeraphineAnalysis({
      ...base,
      runes: { ...createDefaultSeraphineRunePage(), secondaryRune1Id: 8316 },
    })
    expect(jackEmpty.stats.runeBonuses.bonusAh).toBe(0)
    expect(jackEmpty.stats.runeBonuses.bonusAp).toBe(0)
    const jack5 = computeSeraphineAnalysis({
      ...base,
      bootId: '3158',
      items: { ...createEmptySeraphineItems(), echoesOfHelia: true },
      runes: { ...createDefaultSeraphineRunePage(), secondaryRune1Id: 8316 },
    })
    expect(jack5.stats.runeBonuses.bonusAh).toBe(5)
    expect(jack5.stats.runeBonuses.bonusAp).toBe(10)

    // 4) Celerity (+1% MS + 7% flat bonus MS)
    const cel = computeSeraphineAnalysis({
      ...base,
      bootId: '3009', // +55 MS
      runes: { ...createDefaultSeraphineRunePage(), primarySlot2Id: 8234 },
    })
    expect(cel.stats.moveSpeed).toBe(Math.round((330 + 55 * 1.07) * 1.01))

    // 5) Cheap Shot requires CC (0 without E/R/Rylai's)
    const cheapNoCc = computeSeraphineAnalysis({
      ...base,
      spellRanks: { q: 1, w: 0, e: 0, r: 0 },
      runes: { ...createDefaultSeraphineRunePage(), primarySlot1Id: 8126 },
    })
    expect(cheapNoCc.stats.runeBonuses.comboBonusTrueDmg).toBe(0)

    // 6) First Strike emits a dedicated 3s true-damage proc badge
    const fsSim = runSeraphineCycleSimulation(
      {
        ...base,
        runes: { ...createDefaultSeraphineRunePage(), keystoneId: 8369 },
      },
      15,
    )
    expect(fsSim.events.some((e) => e.label === 'First Strike (3s)')).toBe(true)
  })

  it('simulates Summon Aery event-driven on AA, spells & W with physical travel+2s linger return time', () => {
    const aeryRunes = { ...createDefaultSeraphineRunePage(), keystoneId: 8214 }

    // 1) Pure Auto-Attacks (0 spells ranked) still trigger Summon Aery every ~3.2s (~4-5 procs in 15s)
    const aaOnlySim = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        spellRanks: { q: 0, w: 0, e: 0, r: 0 },
        echoEnabled: false,
        alliesInAura: 1,
        runes: aeryRunes,
      },
      15,
    )
    const aeryEv = aaOnlySim.events.find((e) => e.procKey === 'aery')
    expect(aeryEv).toBeDefined()
    expect(aeryEv!.postMitDamage).toBeGreaterThan(0)
    expect(aeryEv!.teamShield).toBe(0)
    const dmgMatch = aeryEv!.label.match(/\((\d+)×\)/)
    expect(Number(dmgMatch?.[1] ?? 0)).toBeGreaterThanOrEqual(4)
    expect(Number(dmgMatch?.[1] ?? 0)).toBeLessThanOrEqual(5)

    // 2) W cast with allies > 1 triggers Aery ally shield when Aery is available at t=0
    const wAllySim = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        spellRanks: { q: 0, w: 1, e: 0, r: 0 },
        echoEnabled: false,
        alliesInAura: 3,
        runes: aeryRunes,
      },
      5,
    )
    const aeryW = wAllySim.events.find((e) => e.procKey === 'aery_shield')
    expect(aeryW).toBeDefined()
    expect(aeryW!.teamShield).toBeGreaterThan(0)
  })

  it('simulates Patch 16.23.1 Arcane Comet (15..100+5%AP x2, 20..8s CD) and Deathfire Touch (3..12+2.5%AP/s, 2s AoE, +75% >3s)', () => {
    // 1) Arcane Comet Lv 1 (20s CD, no hit CDR): 1 proc in 15s = 15 * 2 = 30 pre-mit
    const cometLv1 = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        spellRanks: { q: 1, w: 0, e: 0, r: 0 },
        echoEnabled: false,
        runes: { ...createDefaultSeraphineRunePage(), keystoneId: 8229 },
      },
      15,
    )
    const cometEv1 = cometLv1.events.find((e) => e.procKey === 'comet')
    expect(cometEv1).toBeDefined()
    expect(cometEv1!.label).toBe('Arcane Comet (1×)')
    expect(cometEv1!.preMitDamage).toBeCloseTo(30, 1)

    // 2) Arcane Comet Lv 18 (8s CD): 2 procs in 15s (t=0s and t>=8s), 100 * 2 = 200 pre-mit each
    const cometLv18 = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        level: 18,
        spellRanks: { q: 5, w: 0, e: 5, r: 0 },
        echoEnabled: false,
        runes: { ...createDefaultSeraphineRunePage(), keystoneId: 8229 },
      },
      15,
    )
    const cometEv18 = cometLv18.events.find((e) => e.procKey === 'comet')
    expect(cometEv18).toBeDefined()
    expect(cometEv18!.label).toBe('Arcane Comet (2×)')
    expect(cometEv18!.preMitDamage).toBeCloseTo(400, 1)

    // 3) Deathfire Touch Lv 1 single Q (AoE 2.0s burn = 4 ticks, 3 DPS -> 6 pre-mit, no ramp)
    const dftLv1 = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        spellRanks: { q: 1, w: 0, e: 0, r: 0 },
        echoEnabled: false,
        runes: { ...createDefaultSeraphineRunePage(), keystoneId: 8992 },
      },
      5,
    )
    const dftEv1 = dftLv1.events.find((e) => e.procKey === 'dft')
    expect(dftEv1).toBeDefined()
    expect(dftEv1!.label).toBe('Deathfire Touch (4 ticks)')
    expect(dftEv1!.preMitDamage).toBeCloseTo(6, 1)

    // 4) Deathfire Touch high-haste Q+E continuous refresh ramps +75% after 3s
    const dftRamped = runSeraphineCycleSimulation(
      {
        ...createDefaultSeraphineInput(),
        level: 18,
        spellRanks: { q: 5, w: 0, e: 5, r: 0 },
        bonusAbilityHaste: 120,
        runes: { ...createDefaultSeraphineRunePage(), keystoneId: 8992 },
      },
      15,
    )
    const dftEvRamp = dftRamped.events.find((e) => e.procKey === 'dft')
    expect(dftEvRamp).toBeDefined()
    expect(dftEvRamp!.label).toContain('⚡')
  })

  it('models Patch 16.23.1 Imperial Mandate (+20 CC AH, +7% Vulnerable 4s) and Solstice Sleigh (2x near allies, 0 solo)', () => {
    const base = {
      ...createDefaultSeraphineInput(),
      spellRanks: { q: 1, w: 0, e: 1, r: 0 },
      echoEnabled: false,
      alliesInAura: 3,
    }
    // Imperial Mandate: E CD drops with 15 base AH + 20 Control AH = 35 AH (11 / 1.35 = 8.15s => 2 E casts in 15s)
    // and Command marks target 7% Vulnerable for 4s
    const simMandate = runSeraphineCycleSimulation(
      { ...base, items: { ...createEmptySeraphineItems(), imperialMandate: true } },
      15,
    )
    expect(simMandate.counts.e).toBe(2)
    expect(simMandate.events.some((e) => e.procKey === 'mandate')).toBe(false)

    // Solstice Sleigh: 0 heal when Solo Sera (allies === 1), 2x 7% max HP heal when allies >= 2
    const sleighSolo = runSeraphineCycleSimulation(
      {
        ...base,
        alliesInAura: 1,
        items: { ...createEmptySeraphineItems(), solsticeSleigh: true },
      },
      15,
    )
    const sleighAlly = runSeraphineCycleSimulation(
      {
        ...base,
        alliesInAura: 2,
        items: { ...createEmptySeraphineItems(), solsticeSleigh: true },
      },
      15,
    )
    expect(sleighSolo.totalTeamHeal).toBe(0)
    expect(sleighAlly.totalTeamHeal).toBeGreaterThan(100)
  })
})
