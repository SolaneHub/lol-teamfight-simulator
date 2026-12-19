import { getChampionDefaultAdaptiveType } from '@/data/championService'
import { parseStatsFromDescription } from '@/data/itemService'
import type { DraftSlot } from '@/types/draft'
import type { Rune } from '@/types/runes'

const RABADON_AP_PCT_RE = /ability power by (\d+)%/iu
const SERAPH_BONUS_MANA_PCT_RE = /(\d+)%\s*(?:of\s*)?bonus\s*mana/iu
const MURAMANA_MAX_MANA_PCT_RE = /(\d+(?:\.\d+)?)%\s*(?:of\s*)?(?:max\s*|total\s*)?mana/iu
const BONUS_HEALTH_PCT_RE = /(\d+)%\s*(?:of\s*)?bonus\s*health/iu

/**
 * Formula ufficiale di Riot Games per il calcolo delle statistiche in base al livello.
 */
export const calculateStatForLevel = (base?: number, growth?: number, level = 1): number => {
  const safeBase = typeof base === 'number' && !Number.isNaN(base) ? base : 0
  const safeGrowth = typeof growth === 'number' && !Number.isNaN(growth) ? growth : 0
  if (level === 1) {
    return safeBase
  }
  const modifier = (level - 1) * (0.7025 + 0.0175 * (level - 1))
  return Math.round((safeBase + safeGrowth * modifier) * 100) / 100
}

/**
 * Calcola l'Attack Speed totale al livello specificato secondo la formula di Riot Games.
 */
// biome-ignore lint/complexity/useMaxParams: positional API signature
export const calculateAttackSpeedForLevel = (
  base?: number,
  ratio?: number,
  growth?: number,
  level = 1,
  bonus = 0,
): number => {
  const safeBase = typeof base === 'number' && !Number.isNaN(base) ? base : 0.625
  const safeRatio = typeof ratio === 'number' && !Number.isNaN(ratio) ? ratio : safeBase
  const safeGrowth = typeof growth === 'number' && !Number.isNaN(growth) ? growth : 0
  const safeBonus = typeof bonus === 'number' && !Number.isNaN(bonus) ? bonus : 0

  if (level === 1) {
    return Math.round((safeBase + safeBonus * safeRatio) * 1000) / 1000
  }
  const modifier = (level - 1) * (0.7025 + 0.0175 * (level - 1))
  const growthBonus = (safeGrowth / 100) * modifier
  const totalAs = safeBase + (safeBonus + growthBonus) * safeRatio
  return Math.round(totalAs * 1000) / 1000
}

/**
 * Calcola l'incremento di una statistica ottenuto salendo a un determinato livello (es. da 9 a 10).
 */
export const calculateStatIncreaseForLevel = (growth?: number, level = 1): number => {
  if (level < 2) {
    return 0
  }
  const safeGrowth = typeof growth === 'number' && !Number.isNaN(growth) ? growth : 0
  const coef = 0.65 + 0.035 * level
  return Math.round(safeGrowth * coef * 100) / 100
}

/**
 * Calcola le statistiche totali per un DraftSlot.
 */
export const calculateStats = (slot: DraftSlot) => {
  if (!slot.champion) {
    return null
  }

  const champ = slot.champion
  const stats = champ.stats || {}
  const lvl = slot.level || 1

  const usesMana = champ.partype === 'Mana'

  // Calculate Base Stats at Level L using the custom formulas
  const baseHp = calculateStatForLevel(stats.hp, stats.hpperlevel, lvl)
  const baseMp = usesMana ? calculateStatForLevel(stats.mp, stats.mpperlevel, lvl) : stats.mp || 0
  const baseArmor = calculateStatForLevel(stats.armor, stats.armorperlevel, lvl)
  const baseMr = calculateStatForLevel(
    stats.spellblock ?? stats.magicResist,
    stats.spellblockperlevel ?? stats.magicResistPerLevel,
    lvl,
  )
  const baseAd = calculateStatForLevel(stats.attackdamage, stats.attackdamageperlevel, lvl)
  const baseAs = calculateAttackSpeedForLevel(
    stats.attackspeed,
    stats.attackspeedratio ?? stats.attackspeed,
    stats.attackspeedperlevel,
    lvl,
    0,
  )
  const baseMs = stats.movespeed || 330
  const baseRange = stats.attackrange || 125

  // Sum Item Bonuses
  let bonusHp = 0
  let bonusMp = 0
  let bonusArmor = 0
  let bonusMr = 0
  let bonusAd = 0
  let bonusAp = 0
  let bonusAsPercent = 0
  let bonusMsFlat = 0
  let bonusMsPercent = 0

  // Advanced Stats
  let bonusCrit = 0
  let bonusLethality = 0
  let bonusArmorPen = 0
  let bonusMagicPenFlat = 0
  let bonusMagicPenPercent = 0
  let bonusHaste = 0
  let bonusLifeSteal = 0
  let bonusOmnivamp = 0
  let bonusTenacity = 0
  let bonusHealShieldPower = 0

  for (let i = 0; i < slot.items.length; i++) {
    const item = slot.items[i]
    if (!item) {
      continue
    }
    const isMasterwork = slot.masterworkItems && slot.masterworkItems[i] === true
    const s = item.stats || {}

    if (s.FlatHPPoolMod) {
      bonusHp += s.FlatHPPoolMod + (isMasterwork ? 150 : 0)
    }
    if (usesMana && s.FlatMPPoolMod) {
      bonusMp += s.FlatMPPoolMod
    }
    if (s.FlatArmorMod) {
      bonusArmor += s.FlatArmorMod + (isMasterwork ? 15 : 0)
    }
    if (s.FlatSpellBlockMod) {
      bonusMr += s.FlatSpellBlockMod + (isMasterwork ? 15 : 0)
    }
    if (s.FlatPhysicalDamageMod) {
      bonusAd += s.FlatPhysicalDamageMod + (isMasterwork ? 15 : 0)
    }
    if (s.FlatMagicDamageMod) {
      bonusAp += s.FlatMagicDamageMod + (isMasterwork ? 25 : 0)
    }
    if (s.PercentAttackSpeedMod) {
      const asVal = s.PercentAttackSpeedMod
      bonusAsPercent += (asVal > 1 ? asVal / 100 : asVal) + (isMasterwork ? 0.15 : 0)
    }
    if (s.FlatMovementSpeedMod) {
      bonusMsFlat += s.FlatMovementSpeedMod
    }
    if (s.PercentMovementSpeedMod) {
      const msVal = s.PercentMovementSpeedMod
      bonusMsPercent += msVal > 1 ? msVal / 100 : msVal
    }

    // Dark Seal / Mejai's Soulstealer Stacks calculation
    const name = item.name.toLowerCase()
    const itemId = String(item.id || '')
    const isDarkSeal =
      name.includes('dark seal') ||
      name.includes('sigillo oscuro') ||
      itemId === '1082' ||
      itemId === '221082'
    const isMejai = name.includes('mejai') || itemId === '3041' || itemId === '223041'
    const isRoA =
      name.includes('rod of ages') ||
      name.includes('bastone delle ere') ||
      itemId === '6657' ||
      itemId === '226657'

    if (isDarkSeal || isMejai) {
      const defaultStacks = isMejai ? 25 : 10
      const currentStacks = Math.min(
        defaultStacks,
        Math.max(0, slot.itemStacks?.[i] ?? defaultStacks),
      )
      const apPerStack = isMejai ? 5 : 4
      bonusAp += currentStacks * apPerStack

      if (isMejai && currentStacks >= 10) {
        bonusMsPercent += 0.1
      }
    }

    // Rod of Ages (Timeless: +10 HP, +30 Mana, +3 AP per stack, up to 10 stacks)
    if (isRoA) {
      const defaultStacks = 10
      const currentStacks = Math.min(
        defaultStacks,
        Math.max(0, slot.itemStacks?.[i] ?? defaultStacks),
      )
      bonusHp += currentStacks * 10
      if (usesMana) {
        bonusMp += currentStacks * 30
      }
      bonusAp += currentStacks * 3
    }

    // Heartsteel (Colossus stacks: +1 HP per stack)
    const isHeartsteel =
      name.includes('heartsteel') ||
      name.includes("cuore d'acciaio") ||
      itemId === '3084' ||
      itemId === '223084'
    if (isHeartsteel) {
      const defaultStacks = 300
      const currentStacks = Math.min(2000, Math.max(0, slot.itemStacks?.[i] ?? defaultStacks))
      bonusHp += currentStacks
    }

    // Hubris (Eminence stacks: +15 + 2 * stacks Bonus AD)
    const isHubris =
      name.includes('hubris') ||
      name.includes('superbia') ||
      itemId === '6697' ||
      itemId === '226697'
    if (isHubris) {
      const defaultStacks = 5
      const currentStacks = Math.min(50, Math.max(0, slot.itemStacks?.[i] ?? defaultStacks))
      bonusAd += 15 + currentStacks * 2
    }

    // Tear of the Goddess / Winter's Approach (Mana Charge stacks: +1 Mana per stack)
    const isTearOrWinter =
      name.includes('tear of the goddess') ||
      name.includes('lacrima della dea') ||
      name.includes("winter's approach") ||
      name.includes("approccio dell'inverno") ||
      itemId === '3070' ||
      itemId === '3119'
    if (isTearOrWinter && usesMana) {
      const defaultStacks = 360
      const currentStacks = Math.min(360, Math.max(0, slot.itemStacks?.[i] ?? defaultStacks))
      bonusMp += currentStacks
    }

    // Parse advanced stats from description
    const parsed = parseStatsFromDescription(item.description)
    bonusCrit += s.FlatCritChanceMod ? s.FlatCritChanceMod * 100 : parsed.critChance
    bonusLethality += s.rFlatArmorPenetrationMod ? s.rFlatArmorPenetrationMod : parsed.lethality
    const itemArmorPenPct = s.rPercentArmorPenetrationMod
      ? s.rPercentArmorPenetrationMod <= 1
        ? s.rPercentArmorPenetrationMod * 100
        : s.rPercentArmorPenetrationMod
      : parsed.armorPenPercent
    if (itemArmorPenPct > 0) {
      // Riot multiplicative stacking: 1 - (1 - a)(1 - b)
      bonusArmorPen = (1 - (1 - bonusArmorPen / 100) * (1 - itemArmorPenPct / 100)) * 100
    }
    bonusMagicPenFlat += s.rFlatMagicPenetrationMod
      ? s.rFlatMagicPenetrationMod
      : parsed.magicPenFlat
    const itemMagicPenPct = s.rPercentMagicPenetrationMod
      ? s.rPercentMagicPenetrationMod <= 1
        ? s.rPercentMagicPenetrationMod * 100
        : s.rPercentMagicPenetrationMod
      : parsed.magicPenPercent
    if (itemMagicPenPct > 0) {
      bonusMagicPenPercent =
        (1 - (1 - bonusMagicPenPercent / 100) * (1 - itemMagicPenPct / 100)) * 100
    }
    bonusHaste += parsed.abilityHaste + (isMasterwork && parsed.abilityHaste > 0 ? 10 : 0)
    bonusLifeSteal += s.PercentLifeStealMod ? s.PercentLifeStealMod * 100 : parsed.lifeSteal
    bonusOmnivamp += parsed.omnivamp
    bonusHealShieldPower += parsed.healShieldPower
  }

  // Sum Shards
  let shardHp = 0
  let shardArmor = 0
  let shardMr = 0
  let shardAd = 0
  let shardAp = 0
  let shardHaste = 0
  let shardMsPct = 0
  let shardTenacity = 0
  let bonusBasicHaste = 0

  const statShards: (string | null | undefined)[] = [
    slot.shardOffensive,
    slot.shardFlex,
    slot.shardDefensive,
    ...(slot.statShards || []),
  ]

  for (const shard of statShards) {
    if (!shard) {
      continue
    }
    if (shard === 'flat_hp' || shard === 'health') {
      shardHp += 65
    } else if (shard === 'scaling_hp' || shard === 'scalingHealth') {
      shardHp += 10 + (lvl - 1) * 10
    } else if (shard === 'armor') {
      shardArmor += 6
    } else if (shard === 'magicResist') {
      shardMr += 8
    } else if (shard === 'adaptive') {
      shardAd += 5.4
      shardAp += 9
    } else if (shard === 'as' || shard === 'attackSpeed') {
      bonusAsPercent += 0.1
    } else if (shard === 'haste' || shard === 'abilityHaste') {
      shardHaste += 8
    } else if (shard === 'ms' || shard === 'moveSpeed') {
      shardMsPct += 0.02
    } else if (shard === 'tenacity') {
      shardTenacity += 10
    }
  }

  bonusHp += shardHp
  bonusArmor += shardArmor
  bonusMr += shardMr
  bonusHaste += shardHaste
  bonusMsPercent += shardMsPct
  bonusTenacity += shardTenacity

  // Determine Adaptive Type (AP vs AD)
  let isApAdaptive = false
  if (bonusAp > bonusAd) {
    isApAdaptive = true
  } else if (bonusAd > bonusAp) {
    isApAdaptive = false
  } else if (slot.champion) {
    isApAdaptive = getChampionDefaultAdaptiveType(slot.champion.id, slot.champion.tags) === 'AP'
  }

  if (isApAdaptive) {
    bonusAp += shardAp
  } else {
    bonusAd += shardAd
  }

  // Sum Rune Passives
  let hasOvergrowth = false
  const activeRunes: (Rune | null | undefined)[] = [
    slot.primaryKeystone,
    slot.primaryRune1,
    slot.primaryRune2,
    slot.primaryRune3,
    slot.secondaryRune1,
    slot.secondaryRune2,
    ...(slot.runes || []),
  ]

  for (const rune of activeRunes) {
    if (!rune) {
      continue
    }
    const runeName = (rune.name || '').toLowerCase()
    const isMelee = (stats.attackrange || 125) <= 225

    if (runeName.includes('grasp of the undying') || runeName.includes('graspoftheundying')) {
      const graspStacks = Math.max(0, slot.runeStacks?.['grasp'] ?? 0)
      bonusHp += graspStacks * (isMelee ? 7 : 4)
    } else if (runeName.includes('overgrowth')) {
      const ogStacks = slot.runeStacks?.['overgrowth'] ?? 15
      bonusHp += ogStacks * 3
      if (ogStacks >= 15) {
        hasOvergrowth = true
      }
    } else if (runeName.includes('conditioning') && lvl >= 12) {
      bonusArmor += 8
      bonusMr += 8
      bonusArmor *= 1.03
      bonusMr *= 1.03
    } else if (runeName.includes('legend: alacrity') || runeName.includes('alacrity')) {
      const alacrityStacks = Math.min(10, Math.max(0, slot.runeStacks?.['legendAlacrity'] ?? 10))
      bonusAsPercent += 0.03 + alacrityStacks * 0.015
    } else if (runeName.includes('legend: bloodline') || runeName.includes('bloodline')) {
      const bloodlineStacks = Math.min(15, Math.max(0, slot.runeStacks?.['legendBloodline'] ?? 15))
      bonusLifeSteal += bloodlineStacks * 0.35
      if (bloodlineStacks >= 15) {
        bonusHp += 85
      }
    } else if (
      runeName.includes('legend: haste') ||
      (runeName.includes('haste') && runeName.includes('legend'))
    ) {
      const hasteStacks = Math.min(10, Math.max(0, slot.runeStacks?.['legendHaste'] ?? 10))
      bonusBasicHaste += hasteStacks * 1.5
    } else if (
      runeName.includes('eyeball collection') ||
      runeName.includes('zombie ward') ||
      runeName.includes('ghost poro')
    ) {
      const ebStacks = Math.min(10, Math.max(0, slot.runeStacks?.['eyeball'] ?? 10))
      if (ebStacks >= 10) {
        if (isApAdaptive) {
          bonusAp += 30
        } else {
          bonusAd += 18
        }
      } else if (isApAdaptive) {
        bonusAp += ebStacks * 2
      } else {
        bonusAd += ebStacks * 1.2
      }
    } else if (runeName.includes('absolute focus')) {
      const apVal = 1.8 + (lvl - 1) * (16.2 / 17)
      const adVal = 1.08 + (lvl - 1) * (9.72 / 17)
      if (isApAdaptive) {
        bonusAp += apVal
      } else {
        bonusAd += adVal
      }
    } else if (runeName.includes('gathering storm')) {
      const gsMin =
        slot.runeStacks?.['gatheringStorm'] ?? (lvl >= 16 ? 30 : lvl >= 11 ? 20 : lvl >= 6 ? 10 : 0)
      const intervals = Math.floor(gsMin / 10)
      const apBonus =
        intervals === 1
          ? 8
          : intervals === 2
            ? 24
            : intervals === 3
              ? 48
              : intervals === 4
                ? 80
                : intervals >= 5
                  ? 120
                  : 0
      if (isApAdaptive) {
        bonusAp += apBonus
      } else {
        bonusAd += apBonus * 0.6
      }
    } else if (runeName.includes('conqueror')) {
      const stacks = Math.min(
        12,
        Math.max(0, slot.runeStacks?.['conqueror'] ?? slot.conquerorStacks ?? 12),
      )
      const adaptivePerStack = 1.8 + (lvl - 1) * (1.8 / 17)
      const totalAdaptive = stacks * adaptivePerStack
      if (isApAdaptive) {
        bonusAp += totalAdaptive * 1.0
      } else {
        bonusAd += totalAdaptive * 0.6
      }
      if (stacks >= 12) {
        bonusOmnivamp += isMelee ? 8 : 5
      }
    } else if (runeName.includes('lethal tempo')) {
      const stacks = Math.min(
        6,
        Math.max(0, slot.runeStacks?.['lethalTempo'] ?? slot.lethalTempoStacks ?? 6),
      )
      const asPerStack = 0.05 + (lvl - 1) * (0.11 / 17)
      bonusAsPercent += stacks * asPerStack
    } else if (runeName.includes('hail of blades') || runeName.includes('hailofblades')) {
      const isActive = slot.hailOfBladesActive ?? true
      if (isActive) {
        bonusAsPercent += isMelee ? 1.1 : 0.8
      }
    } else if (runeName.includes('jack of all trades') || runeName.includes('jackofalltrades')) {
      const joatStacks = Math.min(10, Math.max(0, slot.runeStacks?.['jackOfAllTrades'] ?? 5))
      bonusHaste += joatStacks
      if (joatStacks >= 10) {
        if (isApAdaptive) {
          bonusAp += 20
        } else {
          bonusAd += 12
        }
      } else if (joatStacks >= 5) {
        if (isApAdaptive) {
          bonusAp += 8
        } else {
          bonusAd += 4.8
        }
      }
    } else if (runeName.includes('celerity')) {
      bonusMsPercent += 0.01
    } else if (runeName.includes('magical footwear')) {
      bonusMsFlat += 10
    } else if (runeName.includes('transcendence') && lvl >= 8) {
      bonusHaste += 10
    } else if (runeName.includes('revitalize')) {
      bonusHealShieldPower += 5
    }
  }

  // --- APPLY ITEM PASSIVES (Parsed from DDragon descriptions) ---
  let apMultiplier = 1.0
  let bonusApFromMana = 0
  let bonusAdFromMana = 0
  let bonusApFromHp = 0
  let bonusAdFromHp = 0

  for (const item of slot.items) {
    if (!item) {
      continue
    }
    const name = (item.name || '').toLowerCase()
    const desc = (item.description || '').toLowerCase()
    const itemId = String(item.id || '')

    // 1. Rabadon's Deathcap: Increases AP by X%
    if (name.includes("rabadon's deathcap")) {
      const match = desc.match(RABADON_AP_PCT_RE)
      const percent = match ? Number.parseInt(match[1] || '30', 10) : 30
      apMultiplier += percent / 100
    }

    // 2. Seraph's Embrace / Archangel's Staff: AP from bonus mana
    if (usesMana && (name.includes("seraph's embrace") || name.includes("archangel's staff"))) {
      const match = desc.match(SERAPH_BONUS_MANA_PCT_RE)
      const pct = match ? Number.parseInt(match[1] || '0', 10) : name.includes('seraph') ? 2 : 1
      bonusApFromMana += bonusMp * (pct / 100)
    }

    // 3. Muramana / Manamune: AD from max mana
    if (usesMana && (name.includes('muramana') || name.includes('manamune'))) {
      const match = desc.match(MURAMANA_MAX_MANA_PCT_RE)
      const pct = match ? Number.parseFloat(match[1] || '2.5') : 2.5
      const maxMana = baseMp + bonusMp
      bonusAdFromMana += maxMana * (pct / 100)
    }

    // 4. Overlord's Bloodmail (Tyranny): AD from bonus health
    if (name.includes("overlord's bloodmail")) {
      const match = desc.match(BONUS_HEALTH_PCT_RE)
      const pct = match ? Number.parseInt(match[1] || '2', 10) : 2
      bonusAdFromHp += bonusHp * (pct / 100)
    }

    // 5. Riftmaker: AP from bonus health
    if (name.includes('riftmaker')) {
      const match = desc.match(BONUS_HEALTH_PCT_RE)
      const pct = match ? Number.parseInt(match[1] || '2', 10) : 2
      bonusApFromHp += bonusHp * (pct / 100)
    }

    // 6. Titanic Hydra: AD from max health
    if (name.includes('titanic hydra')) {
      const maxHp = baseHp + bonusHp
      bonusAdFromHp += maxHp * 0.015
    }

    // 7. Dawncore: AP & Heal and Shield Power from Base Mana Regen (10 AP and 2% Heal & Shield Power per 100% Base Mana Regen)
    if (name.includes('dawncore')) {
      let totalManaRegenPct = 0
      for (const it of slot.items) {
        if (!it) {
          continue
        }
        const p = parseStatsFromDescription(it.description)
        totalManaRegenPct += p.manaRegenPercent
      }
      const stacks = Math.floor(totalManaRegenPct / 100)
      bonusAp += stacks * 10
      bonusHealShieldPower += stacks * 2
    }

    // 8. Jak'Sho, The Protean: +30% bonus Armor & MR
    if (name.includes("jak'sho")) {
      bonusArmor *= 1.3
      bonusMr *= 1.3
    }

    // 9. Sterak's Gage: The Claws That Catch (+50% base AD as bonus AD)
    if (
      name.includes("sterak's gage") ||
      name.includes('guanto di sterak') ||
      name.includes('sterak') ||
      itemId === '3053' ||
      itemId === '223053'
    ) {
      bonusAd += baseAd * 0.5
    }

    // 10. Fimbulwinter: Awe (+8% total mana as bonus HP)
    if ((name.includes('fimbulwinter') || itemId === '3121' || itemId === '223121') && usesMana) {
      const maxMana = baseMp + bonusMp
      bonusHp += Math.round(maxMana * 0.08)
    }

    // 11. Bloodthirster: Ichorshield (+15 bonus AD while above 70% HP)
    if (
      name.includes('bloodthirster') ||
      name.includes('sanguinaria') ||
      itemId === '3072' ||
      itemId === '223072'
    ) {
      bonusAd += 15
    }

    // 12. Opportunity: Preparation (+10 Lethality)
    if (name.includes('opportunity') || itemId === '6700' || itemId === '226700') {
      bonusLethality += 10
    }

    // 13. Fallback Armor Pen only when description/stats omitted it (respects real CDragon values)
    if (bonusArmorPen === 0) {
      if (name.includes('lord dominik') || itemId === '3036' || itemId === '223036') {
        bonusArmorPen = 35
      } else if (name.includes('mortal reminder') || itemId === '3033' || itemId === '223033') {
        bonusArmorPen = 30
      } else if (name.includes('serylda') || itemId === '6694' || itemId === '226694') {
        bonusArmorPen = 30
      }
    }

    // Blackfire Torch AP bonus is applied dynamically in combat (CalculatorView) per target affected
  }

  bonusAp += bonusApFromMana + bonusApFromHp
  bonusAd += bonusAdFromMana + bonusAdFromHp

  // Calculate HP/MP Regen
  const baseHpRegen = calculateStatForLevel(stats.hpregen, stats.hpregenperlevel, lvl)
  const baseMpRegen = usesMana
    ? calculateStatForLevel(stats.mpregen, stats.mpregenperlevel, lvl)
    : 0
  let bonusHpRegenPct = 0
  let bonusMpRegenPct = 0

  for (const item of slot.items) {
    if (!item) {
      continue
    }
    const parsed = parseStatsFromDescription(item.description)
    bonusHpRegenPct += parsed.hpRegenPercent
    if (usesMana) {
      bonusMpRegenPct += parsed.manaRegenPercent
    }
  }

  const totalHpRegen = Math.round(baseHpRegen * (1 + bonusHpRegenPct / 100) * 10) / 10
  const totalMpRegen = usesMana
    ? Math.round(baseMpRegen * (1 + bonusMpRegenPct / 100) * 10) / 10
    : 0

  // Mid Lane Quest Reward (Pandemonium / Patch 26.11): +8% Bonus AD and +8% AP
  if (slot.role === 'Mid' && slot.questCompleted) {
    bonusAd *= 1.08
    bonusAp *= 1.08
  }

  // Calculate Totals
  let totalHp = Math.round(baseHp + bonusHp)
  if (hasOvergrowth) {
    totalHp = Math.round(totalHp * 1.035)
  }
  const totalMp = Math.round(baseMp + bonusMp)
  const totalArmor = Math.round(baseArmor + bonusArmor)
  const totalMr = Math.round(baseMr + bonusMr)
  const totalAd = Math.round(baseAd + bonusAd)
  const totalAp = Math.round((0 + bonusAp) * apMultiplier)
  const totalAs = calculateAttackSpeedForLevel(
    stats.attackspeed,
    stats.attackspeedratio ?? stats.attackspeed,
    stats.attackspeedperlevel,
    lvl,
    bonusAsPercent,
  )

  // Move Speed soft caps (LoL mechanics: >415 = 80%, >490 = 50%)
  const rawMs = (baseMs + bonusMsFlat) * (1 + bonusMsPercent)
  let totalMs = Math.round(rawMs)
  if (rawMs > 490) {
    totalMs = Math.round(rawMs * 0.5 + 230)
  } else if (rawMs > 415) {
    totalMs = Math.round(rawMs * 0.8 + 83)
  }

  const totalRange = baseRange
  const totalCrit = Math.min(100, Math.round(bonusCrit))
  const totalLethality = Math.round(bonusLethality)
  const totalArmorPen = Math.round(bonusArmorPen)
  const totalMagicPenFlat = Math.round(bonusMagicPenFlat)
  const totalMagicPenPercent = Math.round(bonusMagicPenPercent)
  const totalHaste = Math.round(bonusHaste)
  const totalBasicHaste = Math.round(bonusBasicHaste)
  const cdrPercent = Math.round((totalHaste / (totalHaste + 100)) * 100)
  const grandTotalBasicHaste = totalHaste + totalBasicHaste
  const basicCdrPercent = Math.round((grandTotalBasicHaste / (grandTotalBasicHaste + 100)) * 100)
  const totalLifeSteal = Math.round(bonusLifeSteal)
  const totalOmnivamp = Math.round(bonusOmnivamp)
  const totalTenacity = Math.round(bonusTenacity)
  const totalHealShieldPower = Math.round(bonusHealShieldPower)

  return {
    partype: champ.partype,
    hp: { base: baseHp, bonus: bonusHp, total: totalHp },
    mp: { base: baseMp, bonus: bonusMp, total: totalMp },
    armor: { base: baseArmor, bonus: bonusArmor, total: totalArmor },
    mr: { base: baseMr, bonus: bonusMr, total: totalMr },
    ad: { base: baseAd, bonus: bonusAd, total: totalAd },
    ap: { base: 0, bonus: bonusAp, total: totalAp },
    as: { base: baseAs, bonus: totalAs - baseAs, total: totalAs },
    ms: { base: baseMs, bonus: totalMs - baseMs, total: totalMs, raw: Math.round(rawMs) },
    range: { base: baseRange, bonus: 0, total: totalRange },
    crit: { base: 0, bonus: bonusCrit, total: totalCrit },
    lethality: { base: 0, bonus: bonusLethality, total: totalLethality },
    armorPen: { base: 0, bonus: bonusArmorPen, total: totalArmorPen },
    magicPenFlat: { base: 0, bonus: bonusMagicPenFlat, total: totalMagicPenFlat },
    magicPenPercent: { base: 0, bonus: bonusMagicPenPercent, total: totalMagicPenPercent },
    abilityHaste: {
      base: 0,
      bonus: bonusHaste,
      total: totalHaste,
      cdrPercent,
      basicAbilityHaste: totalBasicHaste,
      basicCdrPercent,
    },
    hpRegen: { base: baseHpRegen, bonusPercent: bonusHpRegenPct, total: totalHpRegen },
    mpRegen: { base: baseMpRegen, bonusPercent: bonusMpRegenPct, total: totalMpRegen },
    lifeSteal: { base: 0, bonus: bonusLifeSteal, total: totalLifeSteal },
    omnivamp: { base: 0, bonus: bonusOmnivamp, total: totalOmnivamp },
    tenacity: { base: 0, bonus: bonusTenacity, total: totalTenacity },
    healShieldPower: { base: 0, bonus: bonusHealShieldPower, total: totalHealShieldPower },
  }
}
