import {
  clampSeraphineRanks,
  createDefaultSeraphineRunePage,
  deriveSeraphineLevel,
  getSeraphineBootOption,
  round2,
  SERA_AS_PER_LEVEL,
  SERA_BASE_AS,
  SERA_BASE_MANA,
  SERA_MANA_PER_LEVEL,
  SERA_WINDUP_PCT,
  type SeraphineBootOption,
  type SeraphineBuildItems,
  type SeraphineInput,
  type SeraphineRunePage,
  W_SHIELD_AP_RATIO,
  W_SHIELD_BASE,
} from './constants'
import { SERAPHINE_ITEM_LIST } from './items'

export interface SeraphineRuneBonusSummary {
  bonusAp: number
  bonusAh: number
  basicAh: number
  bonusAsPct: number
  bonusHp: number
  bonusMana: number
  bonusHspPct: number
  damageAmpMult: number
  ultDamageAmpMult: number
  revitalizeLowHp: boolean
  hasCoupDeGrace: boolean
  hasCutDown: boolean
  hasFirstStrike: boolean
  hasSummonAery: boolean
  aeryDmgBase: number
  aeryShieldBase: number
  hasArcaneComet: boolean
  cometDmgBase: number
  cometCdSec: number
  hasDeathfireTouch: boolean
  dftDpsBase: number
  comboBonusMagicDmg: number
  comboBonusTrueDmg: number
  sustainedBonusMagicDps: number
  sustainedBonusTrueDps: number
  runeShieldPerW: number
  runeHealPerW: number
}

export interface SeraphineComputedStats {
  level: number
  totalAp: number
  totalAh: number
  totalHspPct: number
  flatMagicPen: number
  magicPenPct: number
  mrShredPct: number
  mrFlatShred: number
  onHitMagicDmg: number
  moveSpeed: number
  bonusHp: number
  maxMana: number
  totalBmrPct: number
  attackSpeed: number
  windupSec: number
  totalGold: number
  ranks: { q: number; w: number; e: number; r: number }
  runeBonuses: SeraphineRuneBonusSummary
}

function resolveSeraphineLevel(input: SeraphineInput): number {
  if (input.level !== undefined && Number.isFinite(input.level)) {
    return Math.max(1, Math.min(18, Math.round(input.level)))
  }
  return deriveSeraphineLevel(input.spellRanks)
}

function hasRune(runes: SeraphineRunePage, id: number): boolean {
  return (
    runes.keystoneId === id ||
    runes.primarySlot1Id === id ||
    runes.primarySlot2Id === id ||
    runes.primarySlot3Id === id ||
    runes.secondaryRune1Id === id ||
    runes.secondaryRune2Id === id
  )
}

function countJackOfAllTradesStacks(items: SeraphineBuildItems, boot: SeraphineBootOption): number {
  const stats = new Set<string>()
  if (boot.moveSpeed > 0) stats.add('flatMs')
  if (boot.abilityHaste) stats.add('ah')
  if (boot.flatMagicPen) stats.add('flatMpen')
  if (boot.magicPenPct) stats.add('pctMpen')
  if (boot.attackSpeedPct) stats.add('as')
  if (boot.id === '3047' || boot.id === '3174') stats.add('armor')
  if (boot.id === '3111' || boot.id === '3173') {
    stats.add('mr')
    stats.add('tenacity')
  }
  if (boot.id === '3008' || boot.id === '3168') stats.add('omnivamp')
  if (boot.id === '3172') stats.add('lifesteal')
  for (const spec of SERAPHINE_ITEM_LIST) {
    if (!items[spec.key]) continue
    for (const s of spec.joatStats) stats.add(s)
  }
  return stats.size
}

function computeRuneStatBonuses(
  runes: SeraphineRunePage,
  lvl: number,
  alliesLowHp: boolean,
  jackStacks: number,
): {
  bonusAp: number
  bonusAh: number
  basicAh: number
  bonusAsPct: number
  bonusHp: number
  bonusMana: number
  bonusHspPct: number
  damageAmpMult: number
  ultDamageAmpMult: number
  revitalizeLowHp: boolean
  hasCoupDeGrace: boolean
  hasCutDown: boolean
  hasFirstStrike: boolean
} {
  let bonusAp = 0
  let bonusAh = 0
  let basicAh = 0
  let bonusAsPct = 0
  let bonusHp = 0
  let bonusMana = 0
  let bonusHspPct = 0
  let damageAmpMult = 1.0
  let ultDamageAmpMult = 1.0

  // Stat Shards (Offense / Flex / Defense)
  const scalingHpShard = Math.round(10 + ((180 - 10) / 17) * (lvl - 1))
  if (runes.shardOffense === 'ap') {
    bonusAp += 9
  } else if (runes.shardOffense === 'as') {
    bonusAsPct += 10
  } else if (runes.shardOffense === 'ah') {
    bonusAh += 8
  }

  if (runes.shardFlex === 'ap') {
    bonusAp += 9
  } else if (runes.shardFlex === 'hp_scale') {
    bonusHp += scalingHpShard
  }

  if (runes.shardDefense === 'hp_flat') {
    bonusHp += 65
  } else if (runes.shardDefense === 'hp_scale') {
    bonusHp += scalingHpShard
  }

  // Keystones (stat/amp portion)
  if (hasRune(runes, 8010)) {
    // Conqueror (12 stacks): 21.6..48 AP
    bonusAp += 21.6 + ((48 - 21.6) / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8008)) {
    // Lethal Tempo (ranged, 6 stacks): +24% AS
    bonusAsPct += 24
  }
  if (hasRune(runes, 8005)) {
    // Press the Attack: +8% damage amp until leaving combat
    damageAmpMult *= 1.08
  }
  const hasFirstStrike = hasRune(runes, 8369)

  // Sorcery minor runes
  if (hasRune(runes, 8224)) {
    // Official Wiki V25.05: Axiom Arcanist grants +8% for AoE ultimates (Seraphine R Encore is AoE; +12% is single-target)
    ultDamageAmpMult *= 1.08
  }
  if (hasRune(runes, 8226)) {
    // Manaflow Band: +250 bonus mana
    bonusMana += 250
  }
  if (hasRune(runes, 8210)) {
    // Transcendence: +5 AH at Lv 5+, +10 AH at Lv 8+
    if (lvl >= 8) {
      bonusAh += 10
    } else if (lvl >= 5) {
      bonusAh += 5
    }
  }
  if (hasRune(runes, 8233)) {
    // Absolute Focus: +3..30 AP
    bonusAp += 3 + (27 / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8232)) {
    // Waterwalking: +13..30 AP in river
    bonusAp += 13 + (17 / 17) * (lvl - 1)
  }
  if (hasRune(runes, 8236)) {
    // Gathering Storm: 4 * n * (n + 1) AP for n stacks (0m: 0, 10m: 8, 20m: 24, 30m: 48, 40m: 80, 50m: 120, 60m: 168)
    const n = Math.max(0, Math.min(6, Math.round(runes.gatheringStormStacks ?? 0)))
    bonusAp += 4 * n * (n + 1)
  }

  // Resolve minor runes
  const hasRevitalize = hasRune(runes, 8453)
  if (hasRevitalize) {
    // Official Wiki: +5% base HSP; the +10% below 40% HP stacks multiplicatively on heals
    // and recursively on shields (handled via revitalizeLowHp flag)
    bonusHspPct += 5
  }
  if (hasRune(runes, 8451)) {
    // Overgrowth: ~+120 bonus HP
    bonusHp += 120
  }

  // Precision minor runes
  if (hasRune(runes, 9105)) {
    // Legend: Haste: +15 Basic Ability Haste
    basicAh += 15
  }
  if (hasRune(runes, 9104)) {
    // Legend: Alacrity: +18% AS
    bonusAsPct += 18
  }
  const hasCoupDeGrace = hasRune(runes, 8014)
  const hasCutDown = hasRune(runes, 8017)
  if (hasRune(runes, 8299)) {
    // Last Stand: ~+5% average amp
    damageAmpMult *= 1.05
  }

  // Inspiration minor runes
  if (hasRune(runes, 8316)) {
    // DDragon: Jack Of All Trades grants +1 AH per unique innate item/boot stat,
    // +8 Adaptive Force (+8 AP) at 5+ stacks, and +20 Adaptive Force (+20 AP) at 10+ stacks.
    bonusAh += jackStacks
    if (jackStacks >= 10) {
      bonusAp += 20
    } else if (jackStacks >= 5) {
      bonusAp += 8
    }
  }
  if (hasRune(runes, 8345)) {
    // Biscuit Delivery: +90 bonus HP
    bonusHp += 90
  }

  return {
    bonusAp: round2(bonusAp),
    bonusAh,
    basicAh,
    bonusAsPct,
    bonusHp,
    bonusMana,
    bonusHspPct,
    damageAmpMult,
    ultDamageAmpMult,
    revitalizeLowHp: hasRevitalize && alliesLowHp,
    hasCoupDeGrace,
    hasCutDown,
    hasFirstStrike,
  }
}

export function computeSeraphineStats(input: SeraphineInput): SeraphineComputedStats {
  const lvl = resolveSeraphineLevel(input)
  const items = input.items
  const ranks = clampSeraphineRanks(input.spellRanks)
  const runes = input.runes ?? createDefaultSeraphineRunePage()
  const boot = getSeraphineBootOption(input.bootId)
  const jackStacks = hasRune(runes, 8316) ? countJackOfAllTradesStacks(items, boot) : 0
  const runeStats = computeRuneStatBonuses(runes, lvl, input.alliesLowHp, jackStacks)
  let msPctBonus = runes.shardFlex === 'ms' ? 2 : 0
  let itemBonusAsPct = boot.attackSpeedPct ?? 0
  let onHitMagicDmg = 0
  let flatMagicPen = boot.flatMagicPen ?? 0
  let magicPenPct = boot.magicPenPct ?? 0
  let mrShredPct = 0
  let mrFlatShred = 0

  let rawAp = runeStats.bonusAp
  let totalAh =
    Math.max(0, Number.isFinite(input.bonusAbilityHaste) ? input.bonusAbilityHaste : 0) +
    runeStats.bonusAh +
    (boot.abilityHaste ?? 0)
  let totalBmrPct = 0
  let bonusHp = runeStats.bonusHp
  let bonusMana = runeStats.bonusMana
  let totalGold = boot.gold
  let totalHspPct = runeStats.bonusHspPct

  for (const spec of SERAPHINE_ITEM_LIST) {
    if (!items[spec.key]) continue
    rawAp += spec.ap ?? 0
    totalAh += spec.ah ?? 0
    bonusHp += spec.hp ?? 0
    bonusMana += spec.mana ?? 0
    totalBmrPct += spec.bmrPct ?? 0
    totalHspPct += spec.hspPct ?? 0
    msPctBonus += spec.msPct ?? 0
    itemBonusAsPct += spec.asPct ?? 0
    onHitMagicDmg += spec.onHitMagicDmg ?? 0
    flatMagicPen += spec.flatMpen ?? 0
    totalGold += spec.gold
    if (spec.pctMpen) {
      magicPenPct = round2((1 - (1 - magicPenPct / 100) * (1 - spec.pctMpen / 100)) * 100)
    }
    if (spec.mrShredPct) {
      mrShredPct = spec.mrShredPct
    }
    if (spec.mrFlatShredOnUlt && input.includeUltimate && ranks.r > 0) {
      mrFlatShred += spec.mrFlatShredOnUlt
    }
  }

  // Cross-item passive scalings (evaluated after all bonusMana, totalBmrPct, and MS are summed)
  // Official Wiki: Celerity grants +1% MS, +7% flat bonus MS, and +7% additive MS% when other additive MS% > 5%
  const hasCelerity = hasRune(runes, 8234)
  const flatBonusMs = boot.moveSpeed * (hasCelerity ? 1.07 : 1)
  const effectiveMsPct = hasCelerity
    ? msPctBonus > 5
      ? (msPctBonus + 1) * 1.07
      : msPctBonus + 1
    : msPctBonus
  const moveSpeed = Math.round((330 + flatBonusMs) * (1 + effectiveMsPct / 100))
  if (boot.msToApRatio) {
    rawAp += moveSpeed * boot.msToApRatio
  }
  if (items.seraphsEmbrace) {
    // Awe: +2% bonus Mana as AP
    rawAp += bonusMana * 0.02
  }
  if (items.diademOfSongs) {
    // Harmony: +0.5% HSP per 100 bonus Mana (stacks with Seraph's, Blackfire, Luden's, Manaflow)
    totalHspPct += (bonusMana / 100) * 0.5
  }
  if (items.dawncore) {
    // First Light: +15 AP and +2% HSP per 100% total BMR
    rawAp += (totalBmrPct / 100) * 15
    totalHspPct += (totalBmrPct / 100) * 2
  }

  // Official Wiki: Blackfire Torch (+4% AP per burning champion, 1..5) stacks ADDITIVELY
  // with other % AP multipliers such as Rabadon's Deathcap Magical Opus (+30% AP).
  const bfTargets = Math.max(1, Math.min(5, Math.round(input.blackfireBurningTargets ?? 1)))
  const pctApBonus =
    (items.blackfireTorch ? 0.04 * bfTargets : 0) + (items.rabadonsDeathcap ? 0.3 : 0)
  const totalAp = rawAp * (1 + pctApBonus)

  const baseMana = SERA_BASE_MANA + SERA_MANA_PER_LEVEL * (lvl - 1) * (0.7025 + 0.0175 * (lvl - 1))
  const maxMana = Math.round(baseMana + bonusMana)

  const lvlAsBonusPct = SERA_AS_PER_LEVEL * (lvl - 1) * (0.7025 + 0.0175 * (lvl - 1))
  const attackSpeed = Math.min(
    2.5,
    SERA_BASE_AS * (1 + (lvlAsBonusPct + runeStats.bonusAsPct + itemBonusAsPct) / 100),
  )
  const windupSec = SERA_WINDUP_PCT / attackSpeed

  // Proc-based keystone & minor rune outputs (computed using final totalAp & bonusHp)
  let comboBonusMagicDmg = 0
  let comboBonusTrueDmg = 0
  let sustainedBonusMagicDps = 0
  let sustainedBonusTrueDps = 0
  let runeShieldPerW = 0
  let runeHealPerW = 0

  const hasCc = ranks.e > 0 || (input.includeUltimate && ranks.r > 0) || items.rylaisCrystalScepter

  const hasSummonAery = hasRune(runes, 8214)
  const hasArcaneComet = hasRune(runes, 8229)
  const hasDeathfireTouch = hasRune(runes, 8992)
  let aeryDmgBase = 0
  let aeryShieldBase = 0
  let cometDmgBase = 0
  let cometCdSec = 20
  let dftDpsBase = 0

  if (hasSummonAery) {
    // Official Wiki V26.11: Summon Aery: 10..50 + 5% AP offensive; 20..100 + 22.5% AP ally shield
    aeryDmgBase = 10 + (40 / 17) * (lvl - 1) + 0.05 * totalAp
    aeryShieldBase = 20 + (80 / 17) * (lvl - 1) + 0.225 * totalAp
    comboBonusMagicDmg += aeryDmgBase
    sustainedBonusMagicDps += aeryDmgBase / 3.5
    runeShieldPerW += aeryShieldBase
  } else if (hasArcaneComet) {
    // Official Patch 16.23.1 (V26.09): 15..100 + 5% AP, up to +100% (2x) at >= 750 range; 20..8s CD (hit CDR removed)
    cometDmgBase = (15 + (85 / 17) * (lvl - 1) + 0.05 * totalAp) * 2
    cometCdSec = 20 - (12 / 17) * (lvl - 1)
    comboBonusMagicDmg += cometDmgBase
    sustainedBonusMagicDps += cometDmgBase / cometCdSec
  } else if (hasDeathfireTouch) {
    // Official Patch 16.23.1: 3..12 + 2.5% AP magic DPS; 2s duration on AoE (Q/E/R), +75% after 3s continuous burn
    dftDpsBase = 3 + (9 / 17) * (lvl - 1) + 0.025 * totalAp
    comboBonusMagicDmg += dftDpsBase * 2
    sustainedBonusMagicDps += dftDpsBase
  } else if (hasRune(runes, 8112)) {
    // Electrocute: 70..240 + 5% AP
    const elecDmg = 70 + (170 / 17) * (lvl - 1) + 0.05 * totalAp
    comboBonusMagicDmg += elecDmg
    sustainedBonusMagicDps += elecDmg / 20
  } else if (hasRune(runes, 8128)) {
    // Dark Harvest: 30 + 11 * ~8 stacks + 10% AP
    const dhDmg = 30 + 88 + 0.1 * totalAp
    comboBonusMagicDmg += dhDmg
    sustainedBonusMagicDps += dhDmg / 35
  } else if (hasRune(runes, 8465)) {
    // Guardian: 45..150 + 15% AP + 5% bonus HP on Seraphine + 1 ally (2x)
    const guardShield = 45 + (105 / 17) * (lvl - 1) + 0.15 * totalAp + 0.05 * bonusHp
    runeShieldPerW += guardShield * 2
  } else if (hasRune(runes, 8005)) {
    // Press the Attack proc: 40..160
    const ptaDmg = 40 + (120 / 17) * (lvl - 1)
    comboBonusMagicDmg += ptaDmg
    sustainedBonusMagicDps += ptaDmg / 8
  }

  if (hasRune(runes, 8237)) {
    // Scorch: 20..40 magic damage on 10s CD
    const scorchDmg = 20 + (20 / 17) * (lvl - 1)
    comboBonusMagicDmg += scorchDmg
    sustainedBonusMagicDps += scorchDmg / 10
  }
  if (hasRune(runes, 8126) && hasCc) {
    // Official Wiki: Cheap Shot (10..45 true damage, 4s CD) requires impaired movement/actions (E/R/Rylai's)
    const cheapDmg = 10 + (35 / 17) * (lvl - 1)
    comboBonusTrueDmg += cheapDmg
    sustainedBonusTrueDps += cheapDmg / 4
  }
  // Sudden Impact (8143): requires dash/leap/blink/teleport/stealth — Seraphine has none in her kit (0 bonus)
  if (hasRune(runes, 8463) && hasCc) {
    // Official Wiki: Font of Life (ranged 70% = 7..35 heal to user + 1 ally, 20s CD) triggers on slow/immobilize
    const folSingle = (10 + (40 / 17) * (lvl - 1)) * 0.7
    runeHealPerW += input.alliesInAura > 1 ? folSingle * 2 : folSingle
  }
  if (hasRune(runes, 8401) && (ranks.w > 0 || hasRune(runes, 8465))) {
    // Official Wiki: Shield Bash triggers only when gaining a shield (W or Guardian)
    const estShield =
      ranks.w > 0 ? (W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp : 0
    const sbDmg = 5 + (25 / 17) * (lvl - 1) + 0.015 * bonusHp + 0.085 * estShield
    comboBonusMagicDmg += sbDmg
  }

  return {
    level: lvl,
    totalAp: round2(totalAp),
    totalAh: Math.round(totalAh),
    totalHspPct: round2(totalHspPct),
    flatMagicPen,
    magicPenPct,
    mrShredPct,
    mrFlatShred,
    onHitMagicDmg,
    moveSpeed,
    bonusHp,
    maxMana,
    totalBmrPct,
    attackSpeed: round2(attackSpeed),
    windupSec: round2(windupSec),
    totalGold,
    ranks,
    runeBonuses: {
      ...runeStats,
      damageAmpMult:
        runeStats.damageAmpMult *
        (1 + (boot.damageAmpPct ?? 0) / 100) *
        (items.bloodsong ? 1.08 : 1.0) *
        (items.imperialMandate && (ranks.e > 0 || (input.includeUltimate && ranks.r > 0))
          ? 1.07
          : 1.0),
      hasSummonAery,
      aeryDmgBase: round2(aeryDmgBase),
      aeryShieldBase: round2(aeryShieldBase),
      hasArcaneComet,
      cometDmgBase: round2(cometDmgBase),
      cometCdSec: round2(cometCdSec),
      hasDeathfireTouch,
      dftDpsBase: round2(dftDpsBase),
      comboBonusMagicDmg: round2(comboBonusMagicDmg),
      comboBonusTrueDmg: round2(comboBonusTrueDmg),
      sustainedBonusMagicDps: round2(sustainedBonusMagicDps),
      sustainedBonusTrueDps: round2(sustainedBonusTrueDps),
      runeShieldPerW: round2(runeShieldPerW),
      runeHealPerW: round2(runeHealPerW),
    },
  }
}
