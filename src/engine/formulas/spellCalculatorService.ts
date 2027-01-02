import { computeEffectiveResistance } from '@/engine/mitigation'
import type { Champion } from '@/types/champions'

export interface SpellDamageInput {
  champion?: Champion | null
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'
  spellRanks?: { q: number; w: number; e: number; r: number }
  attacker: {
    ad: number
    baseAd?: number
    ap: number
    crit: number
    level: number
    hp: number
    maxHp: number
    mana: number
    armorPen: number
    lethality: number
    magicPenPercent: number
    magicPenFlat: number
    adaptiveType: 'AD' | 'AP'
    armor?: number
    healShieldPower?: number
  }
  defender: {
    currentHp: number
    maxHp: number
    armor: number
    mr: number
    blackCleaverStacks: number
    vileDecayStacks: number
    extraArmorShredPct?: number
    extraMrShredPct?: number
  }
  options?: {
    aatroxQSeq?: number
    isTargetAblaze?: boolean
    isTargetPoisoned?: boolean
    isJinxFishbones?: boolean
    isTargetIsolated?: boolean
    isAkaliE2?: boolean
    syndraSphereCount?: number
    hasAbyssalMask?: boolean
    hasHorizonFocus?: boolean
    hasCoupDeGrace?: boolean
    hasLastStand?: boolean
    hasCutDown?: boolean
    hasInfinityEdge?: boolean
    hasRanduins?: boolean
    isGuaranteedCrit?: boolean
    shojinMultiplier?: number
    hasBloodsong?: boolean
  }
}

export interface SpellDamageResult {
  rawDmg: number
  dmgType: 'physical' | 'magic' | 'true'
  hitMult: number
  effArmor: number
  effMr: number
  physMult: number
  magicMult: number
  isUtilityOrShield?: boolean
  shieldAmount?: number
  isCoupDeGraceProc?: boolean
  isCutDownProc?: boolean
  lastStandBonusPct?: number
}

/**
 * Universal Champion Spell Damage Calculator.
 * Dynamically parses DDragon & CommunityDragon data with full support for:
 * - Dynamic Current HP & Missing HP (Execute) Scaling during teamfight combat
 * - Resistant Shredding & Penetration Multipliers
 * - Multi-target & Special Spell Modifiers
 */
export function calculateSpellDamage(input: SpellDamageInput): SpellDamageResult {
  const { champion, action, spellRanks, attacker, defender, options } = input
  const isApAttacker = attacker.adaptiveType === 'AP'

  const attAd = attacker.ad || 0
  const attAp = attacker.ap || 0
  const attLevel = attacker.level || 1
  const defArmor = defender.armor || 0
  const defMr = defender.mr || 0
  const defMaxHp = Math.max(1, defender.maxHp || 1000)
  const defCurrentHp = Math.max(0, defender.currentHp)
  const missingHp = Math.max(0, defMaxHp - defCurrentHp)
  const missingHpPct = Math.max(0, Math.min(100, (missingHp / defMaxHp) * 100))

  // Precision Row Runes (Coup de Grace, Cut Down, Last Stand)
  let runeMultiplier = 1.0
  let isCoupDeGraceProc = false
  let isCutDownProc = false
  let lastStandBonusPct = 0

  const defHpPct = (defCurrentHp / defMaxHp) * 100
  if (options?.hasCoupDeGrace && defHpPct < 40) {
    runeMultiplier *= 1.08
    isCoupDeGraceProc = true
  }

  if (options?.hasCutDown && defHpPct > 60) {
    runeMultiplier *= 1.08
    isCutDownProc = true
  }

  const attHp = attacker.hp
  const attMaxHp = Math.max(1, attacker.maxHp || 1000)
  const attHpPct = (attHp / attMaxHp) * 100
  if (options?.hasLastStand && attHpPct < 60) {
    const bonusPct = Math.round(5 + Math.min(6, ((60 - attHpPct) / 30) * 6))
    lastStandBonusPct = bonusPct
    runeMultiplier *= 1 + bonusPct / 100
  }

  // Default spell ranks
  const qRank =
    spellRanks?.q ?? (attLevel >= 9 ? 5 : Math.max(1, Math.min(5, Math.ceil(attLevel / 2))))
  const wRank =
    spellRanks?.w ?? (attLevel >= 13 ? 5 : Math.max(1, Math.min(5, Math.ceil(attLevel / 3))))
  const eRank =
    spellRanks?.e ?? (attLevel >= 18 ? 5 : Math.max(1, Math.min(5, Math.ceil(attLevel / 3))))
  const rRank = spellRanks?.r ?? (attLevel >= 16 ? 3 : attLevel >= 11 ? 2 : attLevel >= 6 ? 1 : 1)

  // Darius E (Apprehend) passive percent armor penetration: +20/25/30/35/40%
  const dariusPassiveArmorPen =
    champion?.id === 'Darius' && eRank >= 1
      ? ([0.2, 0.25, 0.3, 0.35, 0.4][Math.min(5, eRank) - 1] ?? 0.2)
      : 0

  // Calculate post-shred effective resists using exact Riot 4-step mitigation order
  const armorPercentShreds: number[] = []
  if ((defender.blackCleaverStacks || 0) > 0) {
    armorPercentShreds.push((defender.blackCleaverStacks || 0) * 0.05)
  }
  if ((defender.extraArmorShredPct || 0) > 0) {
    armorPercentShreds.push(defender.extraArmorShredPct || 0)
  }
  const armorPercentPens: number[] = []
  if ((attacker.armorPen || 0) > 0) {
    armorPercentPens.push((attacker.armorPen || 0) / 100)
  }
  if (dariusPassiveArmorPen > 0) {
    armorPercentPens.push(dariusPassiveArmorPen)
  }

  const armorMit = computeEffectiveResistance(defArmor, {
    percentShreds: armorPercentShreds,
    percentPens: armorPercentPens,
    flatPen: attacker.lethality || 0,
  })
  const effArmor = armorMit.effectiveResistance
  const horizonMult = options?.hasHorizonFocus ? 1.1 : 1.0
  const bloodsongMult = options?.hasBloodsong ? 1.1 : 1.0
  const physMult = armorMit.damageMultiplier * runeMultiplier * horizonMult * bloodsongMult

  const mrPercentShreds: number[] = []
  if ((defender.vileDecayStacks || 0) > 0) {
    mrPercentShreds.push((defender.vileDecayStacks || 0) * 0.075)
  }
  if ((defender.extraMrShredPct || 0) > 0) {
    mrPercentShreds.push(defender.extraMrShredPct || 0)
  }
  const mrMit = computeEffectiveResistance(defMr, {
    percentShreds: mrPercentShreds,
    percentPens: (attacker.magicPenPercent || 0) > 0 ? [(attacker.magicPenPercent || 0) / 100] : [],
    flatPen: attacker.magicPenFlat || 0,
  })
  const effMr = mrMit.effectiveResistance
  const magicMult =
    mrMit.damageMultiplier *
    (options?.hasAbyssalMask ? 1.12 : 1.0) *
    runeMultiplier *
    horizonMult *
    bloodsongMult

  const attackerBaseAd = attacker.baseAd ?? attAd * 0.6
  const bonusAd = Math.max(0, attAd - attackerBaseAd)

  let rawDmg = 0
  let dmgType: 'physical' | 'magic' | 'true' = isApAttacker ? 'magic' : 'physical'
  let hitMult = isApAttacker ? magicMult : physMult
  let isUtilityOrShield = false
  let shieldAmount = 0

  // 1. Auto Attack
  if (action === 'AA') {
    const isCrit = attacker.crit > 0 || Boolean(options?.isGuaranteedCrit)
    const critMult = options?.hasInfinityEdge ? 2.15 : 1.75
    let attackDmg = attAd * (isCrit ? critMult : 1.0)
    if (isCrit && options?.hasRanduins) {
      attackDmg = attAd + (attackDmg - attAd) * 0.7
    }
    if (options?.isJinxFishbones) {
      attackDmg *= 1.1
    }
    rawDmg = attackDmg
    dmgType = 'physical'
    hitMult = physMult
    return {
      rawDmg,
      dmgType,
      hitMult,
      effArmor,
      effMr,
      physMult,
      magicMult,
      isCoupDeGraceProc,
      isCutDownProc,
      lastStandBonusPct,
    }
  }

  // 2. Champion Passives (P) Dynamic HP Calculations
  if (action === 'P') {
    if (champion?.id === 'JarvanIV') {
      // Martello Marziale: 8% current HP physical damage
      rawDmg = Math.max(20, defCurrentHp * 0.08)
      dmgType = 'physical'
      hitMult = physMult
    } else if (champion?.id === 'Aatrox') {
      // Deathbringer Stance: 4-12% max HP physical damage
      const hpPct = 0.04 + (attLevel - 1) * 0.0047
      rawDmg = attAd + defMaxHp * hpPct
      dmgType = 'physical'
      hitMult = physMult
    } else if (champion?.id === 'Riven') {
      // Runic Blade: 30%-60% Total AD bonus physical damage scaling with level
      const pct = 0.3 + (attLevel - 1) * (0.3 / 17)
      rawDmg = attAd * pct
      dmgType = 'physical'
      hitMult = physMult
    } else if (champion?.id === 'Akali') {
      // Assassin's Mark: level-scaled base (35-182) + 60% Bonus AD + 55% AP magic damage
      const baseDmg = 35 + (attLevel - 1) * (147 / 17)
      rawDmg = baseDmg + bonusAd * 0.6 + attAp * 0.55
      dmgType = 'magic'
      hitMult = magicMult
    } else if (champion?.id === 'Fiora') {
      // Duelist's Dance: 3% + 4% per 100 bonus AD target max HP true damage
      const hpPct = 0.03 + 0.0004 * bonusAd
      rawDmg = defMaxHp * hpPct
      dmgType = 'true'
      hitMult = 1.0
    } else if (champion?.id === 'Khazix') {
      // Unseen Threat: 15-134 (level-scaled) + 50% bonus AD magic damage
      rawDmg = 15 + (attLevel - 1) * 7 + bonusAd * 0.5
      dmgType = 'magic'
      hitMult = magicMult
    } else {
      rawDmg = isApAttacker ? 20 + attLevel * 4 + attAp * 0.2 : 15 + attLevel * 3 + attAd * 0.15
      dmgType = isApAttacker ? 'magic' : 'physical'
      hitMult = isApAttacker ? magicMult : physMult
    }
    return {
      rawDmg,
      dmgType,
      hitMult,
      effArmor,
      effMr,
      physMult,
      magicMult,
      isUtilityOrShield,
      shieldAmount,
    }
  }

  // 3. Dynamic DDragon & CommunityDragon Data Engine (For ALL Champion Spells Q, W, E, R)
  const spellIndexMap = { Q: 0, W: 1, E: 2, R: 3, P: -1, AA: -2 }
  const sIdx = spellIndexMap[action]

  if (sIdx >= 0 && champion?.spells?.[sIdx]) {
    const spell = champion.spells[sIdx]
    const tooltip = (spell.tooltip || spell.description || '').toLowerCase()

    // Detect damage type from DDragon/CDragon tooltip tags
    if (tooltip.includes('truedamage') || tooltip.includes('true damage')) {
      dmgType = 'true'
      hitMult = 1.0
    } else if (
      tooltip.includes('magicdamage') ||
      tooltip.includes('magic damage') ||
      isApAttacker
    ) {
      dmgType = 'magic'
      hitMult = magicMult
    } else {
      dmgType = 'physical'
      hitMult = physMult
    }

    // Detect utility / shield spells
    if (
      (champion.id === 'Riven' && action === 'E') ||
      (champion.id === 'Garen' && action === 'W') ||
      ((tooltip.includes('shield') || tooltip.includes('heal')) && !tooltip.includes('damage'))
    ) {
      isUtilityOrShield = true
      rawDmg = 0
      const hspMult = 1 + (attacker.healShieldPower || 0) / 100
      if (champion.id === 'Seraphine' && action === 'W') {
        shieldAmount = Math.round((60 + (wRank - 1) * 20 + attAp * 0.2) * hspMult)
      } else if (champion.id === 'JarvanIV' && action === 'W') {
        shieldAmount = Math.round((60 + (wRank - 1) * 20 + defMaxHp * 0.015) * hspMult)
      } else if (champion.id === 'Riven' && action === 'E') {
        const baseShield = [70, 95, 120, 145, 170][Math.min(5, Math.max(1, eRank)) - 1] ?? 70
        shieldAmount = Math.round((baseShield + bonusAd * 1.1) * hspMult)
      } else if (champion.id === 'Garen' && action === 'W') {
        const baseShield = [65, 85, 105, 125, 145][Math.min(5, Math.max(1, wRank)) - 1] ?? 65
        const baseHp = champion.stats.hp
        const bonusHp = Math.max(0, attacker.maxHp - baseHp)
        shieldAmount = Math.round((baseShield + bonusHp * 0.18) * hspMult)
      }
    } else {
      let baseDmg = 0
      const currentRank =
        action === 'Q' ? qRank : action === 'W' ? wRank : action === 'E' ? eRank : rRank

      // Extract exact base damage array from DDragon spell.effect array
      if (spell.effect && Array.isArray(spell.effect)) {
        let chosenEff: number[] | null = null
        for (let i = 1; i < spell.effect.length; i++) {
          const effArr = spell.effect[i]
          if (effArr && Array.isArray(effArr)) {
            const maxVal = effArr.at(-1) || effArr[0] || 0
            if (maxVal >= 30) {
              chosenEff = effArr as number[]
              break
            }
          }
        }
        if (!chosenEff) {
          for (let i = 1; i < spell.effect.length; i++) {
            if (
              spell.effect[i] &&
              Array.isArray(spell.effect[i]) &&
              spell.effect[i]?.some((v) => typeof v === 'number' && v > 0)
            ) {
              chosenEff = spell.effect[i] as number[]
              break
            }
          }
        }
        if (chosenEff) {
          baseDmg = chosenEff[currentRank - 1] || chosenEff[0] || 0
        }
      }

      // Extract scaling from DDragon spell.vars array
      let scalingDmg = 0
      let hasParsedVars = false
      if (spell.vars && Array.isArray(spell.vars) && spell.vars.length > 0) {
        for (const v of spell.vars as Record<string, unknown>[]) {
          if (!v) {
            continue
          }
          const rawCoeff = v['coeff']
          const coeff = Array.isArray(rawCoeff)
            ? Number(rawCoeff[0])
            : typeof rawCoeff === 'number'
              ? rawCoeff
              : 0
          const link = String(v['link'] || '')
          if (link === 'bonusattackdamage') {
            scalingDmg += bonusAd * coeff
            hasParsedVars = true
          } else if (link === 'attackdamage') {
            scalingDmg += attAd * coeff
            hasParsedVars = true
          } else if (link === 'spellpower') {
            scalingDmg += attAp * coeff
            hasParsedVars = true
          } else if (link === 'health') {
            scalingDmg += (attacker.hp || 1500) * coeff
            hasParsedVars = true
          }
        }
      }

      // Fallback base and scaling if DDragon effect/vars are omitted for this spell slot
      if (baseDmg === 0) {
        baseDmg =
          action === 'Q'
            ? 70 + qRank * 35
            : action === 'W'
              ? 60 + wRank * 30
              : action === 'E'
                ? 65 + eRank * 30
                : 150 + rRank * 125
      }
      if (!hasParsedVars) {
        scalingDmg = isApAttacker
          ? attAp * (action === 'R' ? 0.95 : 0.65)
          : attAd * (action === 'R' ? 1.1 : 0.7)
      }

      rawDmg = baseDmg + scalingDmg

      // --- DYNAMIC HP & EXECUTION AMPLIFICATION MODIFIERS ---

      // Seraphine Q: Up to +75% bonus damage based on target missing HP
      if (champion.id === 'Seraphine' && action === 'Q') {
        const missingAmp = (Math.min(75, missingHpPct) / 75) * 0.75
        rawDmg *= 1 + missingAmp
      }
      // Garen R: True damage base + missing HP execute scaling
      else if (champion.id === 'Garen' && action === 'R') {
        const executePct = [0.25, 0.3, 0.35][rRank - 1] || 0.25
        rawDmg = baseDmg + missingHp * executePct
        dmgType = 'true'
        hitMult = 1.0
      }
      // Veigar R: Up to +100% bonus damage based on missing HP
      else if (champion.id === 'Veigar' && action === 'R') {
        const amp = Math.min(1.0, missingHpPct / 66.7)
        rawDmg *= 1 + amp
      }
      // Jinx R: Base + 25-35% missing HP physical damage
      else if (champion.id === 'Jinx' && action === 'R') {
        const executePct = [0.25, 0.3, 0.35][rRank - 1] || 0.25
        rawDmg += missingHp * executePct
      }
      // Akali R2: Up to +200% bonus damage based on missing HP
      else if (champion.id === 'Akali' && action === 'R') {
        const amp = Math.min(2.0, (missingHpPct / 70) * 2.0)
        rawDmg *= 1 + amp
      }
      // Riven R2: Up to +200% bonus damage based on missing HP
      else if (champion.id === 'Riven' && action === 'R') {
        const amp = Math.min(2.0, (missingHpPct / 75) * 2.0)
        rawDmg *= 1 + amp
      }
      // Riven Q (Broken Wings): [45, 75, 105, 135, 165] + [60/65/70/75/80%] Total AD physical damage
      else if (champion.id === 'Riven' && action === 'Q') {
        const qBase = [45, 75, 105, 135, 165][Math.min(5, Math.max(1, qRank)) - 1] ?? 45
        const qRatio = [0.6, 0.65, 0.7, 0.75, 0.8][Math.min(5, Math.max(1, qRank)) - 1] ?? 0.6
        rawDmg = qBase + attAd * qRatio
        dmgType = 'physical'
        hitMult = physMult
      }
      // Akali E (Shuriken Flip): E1 [21..105] + 30% AD + 33% AP; E2 [49..245] + 70% AD + 77% AP magic damage
      else if (champion.id === 'Akali' && action === 'E') {
        const idx = Math.min(5, Math.max(1, eRank)) - 1
        if (options?.isAkaliE2) {
          const e2Base = [49, 98, 147, 196, 245][idx] ?? 49
          rawDmg = e2Base + attAd * 0.7 + attAp * 0.77
        } else {
          const e1Base = [21, 42, 63, 84, 105][idx] ?? 21
          rawDmg = e1Base + attAd * 0.3 + attAp * 0.33
        }
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Zed Q (Razor Shuriken): [80, 120, 160, 200, 240] + 100% Total AD physical damage
      else if (champion.id === 'Zed' && action === 'Q') {
        const qBase = [80, 120, 160, 200, 240][Math.min(5, Math.max(1, qRank)) - 1] ?? 80
        rawDmg = qBase + attAd
        dmgType = 'physical'
        hitMult = physMult
      }
      // Zed E (Shadow Slash): [70, 92.5, 115, 137.5, 160] + 70% Total AD physical damage
      else if (champion.id === 'Zed' && action === 'E') {
        const eBase = [70, 92.5, 115, 137.5, 160][Math.min(5, Math.max(1, eRank)) - 1] ?? 70
        rawDmg = eBase + attAd * 0.7
        dmgType = 'physical'
        hitMult = physMult
      }
      // Aatrox Q: Sweetspot sequence multiplier
      else if (champion.id === 'Aatrox' && action === 'Q' && options?.aatroxQSeq) {
        const seqMult = options.aatroxQSeq === 2 ? 1.25 : options.aatroxQSeq === 3 ? 1.5 : 1.0
        rawDmg = rawDmg * seqMult * 1.6
      }
      // Brand W (Pillar of Flame): +25% bonus damage if target is Ablaze
      else if (champion.id === 'Brand' && action === 'W' && options?.isTargetAblaze) {
        rawDmg *= 1.25
      }
      // Brand E (Conflagration): [55, 80, 105, 130, 155] + 60% AP magic damage
      else if (champion.id === 'Brand' && action === 'E') {
        const eBase = [55, 80, 105, 130, 155][Math.min(5, Math.max(1, eRank)) - 1] ?? 55
        rawDmg = eBase + attAp * 0.6
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Brand R (Pyroclasm): [100, 175, 250] + 30% AP magic damage per bounce
      else if (champion.id === 'Brand' && action === 'R') {
        const rBase = [100, 175, 250][Math.min(3, Math.max(1, rRank)) - 1] ?? 100
        rawDmg = rBase + attAp * 0.3
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Malzahar W (Void Swarm): 2 base voidlings, level base + rank bonus + 40% bonus AD + 20% AP magic damage each
      else if (champion.id === 'Malzahar' && action === 'W') {
        const levelBase =
          [
            17, 22.5, 28, 33.5, 39, 42.5, 46, 49.5, 53, 56.5, 60, 63.5, 67, 70.5, 74, 77.5, 81,
            84.5,
          ][Math.min(18, Math.max(1, attacker.level)) - 1] ?? 17
        const rankBonus = (Math.min(5, Math.max(1, wRank)) - 1) * 5
        rawDmg = (levelBase + rankBonus + bonusAd * 0.4 + attAp * 0.2) * 2
        dmgType = 'magic'
        hitMult = magicMult
        isUtilityOrShield = false
      }
      // Malzahar R (Nether Grasp): [125, 200, 275] + 80% AP tether magic damage
      else if (champion.id === 'Malzahar' && action === 'R') {
        const rBase = [125, 200, 275][Math.min(3, Math.max(1, rRank)) - 1] ?? 125
        rawDmg = rBase + attAp * 0.8
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Teemo R (Noxious Trap): [200, 325, 450] + 50% AP total magic damage over 4s
      else if (champion.id === 'Teemo' && action === 'R') {
        const rBase = [200, 325, 450][Math.min(3, Math.max(1, rRank)) - 1] ?? 200
        rawDmg = rBase + attAp * 0.5
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Darius W (Crippling Strike): empowered physical AA (140/145/150/155/160% Total AD)
      else if (champion.id === 'Darius' && action === 'W') {
        const wMult = [1.4, 1.45, 1.5, 1.55, 1.6][Math.min(5, Math.max(1, wRank)) - 1] ?? 1.4
        rawDmg = attAd * wMult
        dmgType = 'physical'
        hitMult = physMult
      }
      // Garen Q (Decisive Strike): empowered physical AA (30/60/90/120/150 + 150% Total AD)
      else if (champion.id === 'Garen' && action === 'Q') {
        const qBonusBase = [30, 60, 90, 120, 150][Math.min(5, Math.max(1, qRank)) - 1] ?? 30
        rawDmg = qBonusBase + attAd * 1.5
        dmgType = 'physical'
        hitMult = physMult
      }
      // Cassiopeia E (Twin Fang): bonus magic damage on poisoned targets (+20/45/70/95/120 + 60% AP)
      else if (champion.id === 'Cassiopeia' && action === 'E' && options?.isTargetPoisoned) {
        const poisonBonusBase = [20, 45, 70, 95, 120][Math.min(5, Math.max(1, eRank)) - 1] ?? 20
        rawDmg += poisonBonusBase + attAp * 0.6
      }
      // Ahri W (Fox-Fire): 3 flames on same target (100% + 30% + 30% = 1.6x single-flame damage)
      else if (champion.id === 'Ahri' && action === 'W') {
        const singleFlameBase = [40, 60, 80, 100, 120][Math.min(5, Math.max(1, wRank)) - 1] ?? 40
        rawDmg = (singleFlameBase + attAp * 0.4) * 1.6
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Vayne E (Condemn): base + 50% Total AD physical damage
      else if (champion.id === 'Vayne' && action === 'E') {
        const eBase = [50, 85, 120, 155, 190][Math.min(5, Math.max(1, eRank)) - 1] ?? 50
        rawDmg = eBase + attAd * 0.5
        dmgType = 'physical'
        hitMult = physMult
      }
      // Kog'Maw Q (Caustic Spittle): base + 90% AP magic damage
      else if (champion.id === 'KogMaw' && action === 'Q') {
        const qBase = [80, 125, 170, 215, 260][Math.min(5, Math.max(1, qRank)) - 1] ?? 80
        rawDmg = qBase + attAp * 0.9
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Kog'Maw R (Living Artillery): magic damage amplified up to 2x below 40% target HP
      else if (champion.id === 'KogMaw' && action === 'R') {
        const rBase = [100, 140, 180][Math.min(3, Math.max(1, rRank)) - 1] ?? 100
        const rApRatio = [0.35, 0.4, 0.45][Math.min(3, Math.max(1, rRank)) - 1] ?? 0.35
        const baseCalc = rBase + attAd * 0.75 + attAp * rApRatio
        const amp = defHpPct <= 40 ? 1.0 : Math.min(1.0, missingHpPct / 60)
        rawDmg = baseCalc * (1 + amp)
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Kai'Sa Q (Icathian Rain): single-target multi-missile (1st 100% + 5 additional at 25% = 2.25x)
      else if (champion.id === 'Kaisa' && action === 'Q') {
        const qBase = [40, 55, 70, 85, 100][Math.min(5, Math.max(1, qRank)) - 1] ?? 40
        const singleMissile = qBase + attAd * 0.55 + attAp * 0.2
        rawDmg = singleMissile * (1 + 5 * 0.25)
        dmgType = 'physical'
        hitMult = physMult
      }
      // Kai'Sa W (Void Seeker): base + 130% Total AD + 45% AP magic damage
      else if (champion.id === 'Kaisa' && action === 'W') {
        const wBase = [30, 55, 80, 105, 130][Math.min(5, Math.max(1, wRank)) - 1] ?? 30
        rawDmg = wBase + attAd * 1.3 + attAp * 0.45
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Fiora Q (Lunge): [70, 80, 90, 100, 110] + [90%, 95%, 100%, 105%, 110%] bonus AD physical damage
      else if (champion.id === 'Fiora' && action === 'Q') {
        const qBase = [70, 80, 90, 100, 110][Math.min(5, Math.max(1, qRank)) - 1] ?? 70
        const qRatio = [0.9, 0.95, 1, 1.05, 1.1][Math.min(5, Math.max(1, qRank)) - 1] ?? 0.9
        rawDmg = qBase + bonusAd * qRatio
        dmgType = 'physical'
        hitMult = physMult
      }
      // Kha'Zix Q (Taste Their Fear): [80, 105, 130, 155, 180] + 105% bonus AD; 2.1x (+110%) when isolated
      else if (champion.id === 'Khazix' && action === 'Q') {
        const qBase = [80, 105, 130, 155, 180][Math.min(5, Math.max(1, qRank)) - 1] ?? 80
        rawDmg = qBase + bonusAd * 1.05
        if (options?.isTargetIsolated) {
          rawDmg *= 2.1
        }
        dmgType = 'physical'
        hitMult = physMult
      }
      // Syndra Q (Dark Sphere): [90, 125, 160, 195, 230] + 70% AP magic damage
      else if (champion.id === 'Syndra' && action === 'Q') {
        const qBase = [90, 125, 160, 195, 230][Math.min(5, Math.max(1, qRank)) - 1] ?? 90
        rawDmg = qBase + attAp * 0.7
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Syndra R (Unleashed Power): ([80, 120, 160] + 20% AP) * (3 base + up to 4 extra spheres)
      else if (champion.id === 'Syndra' && action === 'R') {
        const rBasePerSphere = [80, 120, 160][Math.min(3, Math.max(1, rRank)) - 1] ?? 80
        const extraSpheres = Math.max(0, Math.min(4, options?.syndraSphereCount ?? 0))
        const totalSpheres = 3 + extraSpheres
        rawDmg = (rBasePerSphere + attAp * 0.2) * totalSpheres
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Malphite E (Ground Slam): [60, 95, 130, 165, 200] + 40% Armor + 60% AP magic damage
      else if (champion.id === 'Malphite' && action === 'E') {
        const eBase = [60, 95, 130, 165, 200][Math.min(5, Math.max(1, eRank)) - 1] ?? 60
        const attArmor = attacker.armor ?? champion.stats.armor
        rawDmg = eBase + attArmor * 0.4 + attAp * 0.6
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Malphite R (Unstoppable Force): [200, 300, 400] + 90% AP magic damage
      else if (champion.id === 'Malphite' && action === 'R') {
        const rBase = [200, 300, 400][Math.min(3, Math.max(1, rRank)) - 1] ?? 200
        rawDmg = rBase + attAp * 0.9
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Thresh R (The Box): [200, 350, 500] + 100% AP magic damage
      else if (champion.id === 'Thresh' && action === 'R') {
        const rBase = [200, 350, 500][Math.min(3, Math.max(1, rRank)) - 1] ?? 200
        rawDmg = rBase + attAp
        dmgType = 'magic'
        hitMult = magicMult
      }
      // Generic Dynamic Tooltip Missing HP Scaling
      else if (
        tooltip.includes('missing health') ||
        tooltip.includes('missing hp') ||
        tooltip.includes('health missing')
      ) {
        const dynamicAmp = (Math.min(75, missingHpPct) / 75) * 0.5
        rawDmg *= 1 + dynamicAmp
      }
    }
  } else {
    rawDmg = isApAttacker ? 140 + attAp * 0.6 : 130 + attAd * 0.65
    dmgType = isApAttacker ? 'magic' : 'physical'
    hitMult = isApAttacker ? magicMult : physMult
  }

  if (
    options?.shojinMultiplier &&
    options.shojinMultiplier > 1 &&
    ['Q', 'W', 'E', 'R', 'P'].includes(action)
  ) {
    rawDmg *= options.shojinMultiplier
  }

  return {
    rawDmg,
    dmgType,
    hitMult,
    effArmor,
    effMr,
    physMult,
    magicMult,
    isUtilityOrShield,
    shieldAmount,
    isCoupDeGraceProc,
    isCutDownProc,
    lastStandBonusPct,
  }
}
