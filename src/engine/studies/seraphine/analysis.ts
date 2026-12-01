import { computeDamageMultiplier } from '@/engine/mitigation'
import { HELIA_CONVERSION_RATE } from '../helia/constants'
import { computeHeliaMaxCharges } from '../helia/coreMath'
import {
  E_AP_RATIO,
  E_BASE,
  E_COOLDOWN,
  Q_AP_RATIO,
  Q_BASE,
  Q_COOLDOWN,
  Q_EXECUTE_THRESHOLD,
  Q_MAX_EXECUTE_AMP,
  R_AP_RATIO,
  R_BASE,
  resolveSeraphineLevel,
  round2,
  SERA_BASE_AD,
  type SeraphineInput,
  W_COOLDOWN,
  W_MISSING_HP_HEAL_PCT,
  W_SHIELD_AP_RATIO,
  W_SHIELD_BASE,
} from './constants'
import { computeSeraphineStats, type SeraphineComputedStats } from './stats'

export interface SeraphineDamageBreakdown {
  qFirstPostMit: number
  qEchoPostMit: number
  ePostMit: number
  rPostMit: number
  notesAaPostMit: number
  itemBurnPostMit: number
  runeDamagePostMit: number
  totalComboPreMit: number
  totalComboPostMit: number
  sustainedPreMitDps: number
  sustainedPostMitDps: number
  notesCount: number
}

export interface SeraphineHealingBreakdown {
  wCooldownSec: number
  wShieldPerAlly: number
  wTeamShieldTotal: number
  wEffectiveMissingHpHealPct: number
  wHealPer1000MissingHp: number
  wHealPerAlly: number
  wTeamHealTotal: number
  heliaHealPerW: number
  runeSustainPerW: number
  diademConsonanceHps: number
  totalTeamSustainPerW: number
  sustainedShieldPerSec: number
  sustainedHealPerSec: number
  sustainedTotalSustainPerSec: number
}

export interface SeraphineAnalysisResult {
  stats: SeraphineComputedStats
  damage: SeraphineDamageBreakdown
  healing: SeraphineHealingBreakdown
  combinedCombatValue: number
}

function computeQExecuteMultiplier(missingHpPct01: number): number {
  const clamped = Math.max(0, Math.min(1, missingHpPct01))
  const progress = Math.min(1, clamped / Q_EXECUTE_THRESHOLD)
  return 1 + Q_MAX_EXECUTE_AMP * progress
}

export function computeSeraphineAnalysis(input: SeraphineInput): SeraphineAnalysisResult {
  const lvl = resolveSeraphineLevel(input)
  const stats = computeSeraphineStats(input)
  const {
    totalAp,
    totalAh,
    totalHspPct,
    flatMagicPen,
    magicPenPct,
    mrShredPct,
    mrFlatShred,
    onHitMagicDmg,
    maxMana,
    attackSpeed,
    windupSec,
    ranks,
    runeBonuses,
  } = stats
  const basicCdrDiv = 1 + (totalAh + runeBonuses.basicAh) / 100
  const dmgAmp = runeBonuses.damageAmpMult

  const targetMr = Math.max(0, Number.isFinite(input.targetMr) ? input.targetMr : 0)
  const shreddedMr = Math.max(0, targetMr * (1 - mrShredPct / 100) - mrFlatShred)
  const effectiveMr = Math.max(0, shreddedMr * (1 - magicPenPct / 100) - flatMagicPen)
  const shadowflameMult = input.items.shadowflame && input.targetMissingHpPct >= 60 ? 1.2 : 1.0
  const magicMult = computeDamageMultiplier(effectiveMr) * shadowflameMult
  const physMult = computeDamageMultiplier(Math.max(25, targetMr * 1.05))

  const targetMaxHp = Math.max(500, Number.isFinite(input.targetMaxHp) ? input.targetMaxHp : 2200)
  const startMissingPct =
    Math.max(
      0,
      Math.min(95, Number.isFinite(input.targetMissingHpPct) ? input.targetMissingHpPct : 0),
    ) / 100

  const allies = Math.max(1, Math.min(5, Math.round(input.alliesInAura || 1)))
  const avgAllyMissingHp = Math.max(
    0,
    Number.isFinite(input.avgAllyMissingHp) ? input.avgAllyMissingHp : 1000,
  )
  const gw = Math.max(0, Math.min(0.9, (input.grievousWoundsPct || 0) / 100))
  // Official Wiki: Revitalize's +10% below 40% HP stacks multiplicatively with Heal Power
  // and recursively with Shield Power: (1 + H) * (1 + 0.1 * (1 + H)) -> +16.025% alone.
  const baseHspMult = 1 + totalHspPct / 100
  const hspMult = runeBonuses.revitalizeLowHp ? baseHspMult * (1 + 0.1 * baseHspMult) : baseHspMult
  const healMult = baseHspMult * (runeBonuses.revitalizeLowHp ? 1.1 : 1) * (1 - gw)

  // --- DAMAGE CALCULATION (Optimal order: R -> E -> Q to maximize Q missing-HP execute) ---
  const isEchoQ = input.echoEnabled && input.echoChoice === 'QQ'
  const isEchoE = input.echoEnabled && input.echoChoice === 'EE'
  const isEchoW = input.echoEnabled && input.echoChoice === 'WW'

  // R — Encore (amplified by Axiom Arcanist when equipped)
  const rPreMit =
    input.includeUltimate && ranks.r > 0
      ? ((R_BASE[ranks.r - 1] ?? 150) + R_AP_RATIO * totalAp) *
        dmgAmp *
        runeBonuses.ultDamageAmpMult
      : 0
  const rPostMit = rPreMit * magicMult

  // E — Beat Drop (Double E if Echo EE enabled)
  const eSinglePreMit =
    ranks.e > 0 ? ((E_BASE[ranks.e - 1] ?? 70) + E_AP_RATIO * totalAp) * dmgAmp : 0
  const ePreMit = isEchoE ? eSinglePreMit * 2 : eSinglePreMit
  const ePostMit = ePreMit * magicMult

  // Q — High Note (cast last among damage spells so R + E lower target HP before Q execute)
  const preQMissingPct = Math.min(1, startMissingPct + (rPostMit + ePostMit) / targetMaxHp)
  const qBase = ranks.q > 0 ? (Q_BASE[ranks.q - 1] ?? 60) + Q_AP_RATIO * totalAp : 0
  const qFirstPreMit = qBase * computeQExecuteMultiplier(preQMissingPct) * dmgAmp
  const qFirstPostMit = qFirstPreMit * magicMult

  let qEchoPreMit = 0
  let qEchoPostMit = 0
  if (isEchoQ && ranks.q > 0) {
    const newMissingPct = Math.min(1, preQMissingPct + qFirstPostMit / targetMaxHp)
    qEchoPreMit = qBase * computeQExecuteMultiplier(newMissingPct) * dmgAmp
    qEchoPostMit = qEchoPreMit * magicMult
  }

  // Passive — Stage Presence (Notes) + 1 woven AA
  // Official Wiki: each ability cast grants +1 Note (max 4 per unit), R grants 4 Notes to allies hit;
  // Seraphine's own Notes deal 100% damage, while Notes from allies are reduced by 75% (deal 25% damage).
  const basicCastsInCombo =
    (ranks.q > 0 ? (isEchoQ ? 2 : 1) : 0) +
    (ranks.e > 0 ? (isEchoE ? 2 : 1) : 0) +
    (ranks.w > 0 ? (isEchoW ? 2 : 1) : 0)
  const rCastCount = input.includeUltimate && ranks.r > 0 ? 1 : 0
  const selfNotes = Math.min(4, basicCastsInCombo + rCastCount)
  const allyNotesEach = allies > 1 ? Math.min(4, basicCastsInCombo + (rCastCount > 0 ? 4 : 0)) : 0
  const notesCount = selfNotes + allyNotesEach * Math.max(0, allies - 1)
  const effectiveNotesMult = selfNotes + allyNotesEach * Math.max(0, allies - 1) * 0.25
  const singleNotePreMit = (4 + (21 / 17) * (lvl - 1) + 0.04 * totalAp) * dmgAmp
  const notesPreMit = singleNotePreMit * effectiveNotesMult
  const notesAaPreMit = SERA_BASE_AD * dmgAmp + notesPreMit + onHitMagicDmg * dmgAmp
  const notesAaPostMit =
    SERA_BASE_AD * dmgAmp * physMult + (notesPreMit + onHitMagicDmg * dmgAmp) * magicMult

  // Item burns & procs (Blackfire, Liandry, Luden, Malignance, Zaz'Zak, Imperial Mandate, Lich Bane)
  // Triggered strictly by damaging abilities (Q/E/R — not W or basic attacks)
  const hasDamagingSpell = ranks.q > 0 || ranks.e > 0 || (input.includeUltimate && ranks.r > 0)
  let blackfireBurnPreMit = 0
  let liandryBurnPreMit = 0
  let otherItemBurnPreMit = 0
  if (input.items.blackfireTorch && hasDamagingSpell) {
    // 6 periodic proc ticks of (10 + 1% AP) over 3s (1st tick on hit + 5 ticks every 0.5s)
    blackfireBurnPreMit = (60 + 0.06 * totalAp) * dmgAmp
  }
  if (input.items.liandrysTorment && hasDamagingSpell) {
    // Torment: 2% max HP/s for 3s (6% max HP over 6 ticks)
    liandryBurnPreMit = targetMaxHp * 0.06 * dmgAmp
  }
  if (input.items.ludensEcho && hasDamagingSpell) {
    otherItemBurnPreMit += 75 + 0.1 * totalAp
  }
  if (input.items.malignance && input.includeUltimate && ranks.r > 0) {
    otherItemBurnPreMit += 180 + 0.15 * totalAp
  }
  if (input.items.zazzaksRealmspike && hasDamagingSpell) {
    otherItemBurnPreMit += 10 + 0.2 * totalAp + targetMaxHp * 0.03
  }
  if (input.items.lichBane && (hasDamagingSpell || ranks.w > 0)) {
    // Lich Bane Spellblade: 75% Base AD + 45% AP bonus magic damage on-hit (1.5s CD)
    otherItemBurnPreMit += SERA_BASE_AD * 0.75 + totalAp * 0.45
  }
  otherItemBurnPreMit *= dmgAmp
  const itemBurnPreMit = blackfireBurnPreMit + liandryBurnPreMit + otherItemBurnPreMit
  const itemBurnPostMit = itemBurnPreMit * magicMult

  // Keystone & Minor Rune proc damage
  const runeComboPreMit = runeBonuses.comboBonusMagicDmg + runeBonuses.comboBonusTrueDmg
  const runeDamagePostMit =
    runeBonuses.comboBonusMagicDmg * magicMult + runeBonuses.comboBonusTrueDmg

  const totalComboPreMit =
    qFirstPreMit +
    qEchoPreMit +
    ePreMit +
    rPreMit +
    notesAaPreMit +
    itemBurnPreMit +
    runeComboPreMit
  const totalComboPostMit =
    qFirstPostMit +
    qEchoPostMit +
    ePostMit +
    rPostMit +
    notesAaPostMit +
    itemBurnPostMit +
    runeDamagePostMit

  // Sustained DPS (optimal AA weaving with Seraphine's 18.7% windup + 0.25s cast times)
  // Imperial Mandate (16.23.1 Control): +20 AH for immobilizing abilities (Seraphine E & R)
  const eCdrDiv = 1 + (totalAh + runeBonuses.basicAh + (input.items.imperialMandate ? 20 : 0)) / 100
  const qCd = ranks.q > 0 ? Math.max(1.5, (Q_COOLDOWN[ranks.q - 1] ?? 8) / basicCdrDiv) : 99
  const eCd = ranks.e > 0 ? Math.max(1.5, E_COOLDOWN / eCdrDiv) : 99
  const wCd = Math.max(1.5, W_COOLDOWN / basicCdrDiv)

  const castTime = 0.25
  const backswing = Math.max(0, 1 / attackSpeed - windupSec)
  const activeCds = [ranks.q > 0 ? qCd : 0, ranks.e > 0 ? eCd : 0, ranks.w > 0 ? wCd : 0].filter(
    (c) => c > 0,
  )
  let castBusy = 0
  let castOverflow = 0
  for (const cd of activeCds) {
    castBusy += castTime / (cd + castTime)
    if (castTime > backswing) {
      castOverflow += (castTime - backswing) / (cd + castTime)
    }
  }
  const optimalAaPerSec = Math.min(
    attackSpeed * (1 - Math.min(0.6, castOverflow)),
    (1 - Math.min(0.6, castBusy)) / windupSec,
  )

  const qEchoMult = isEchoQ ? 1.33 : 1.0
  const eEchoMult = isEchoE ? 1.33 : 1.0
  const qSustainedPreDps = ranks.q > 0 ? (qFirstPreMit * qEchoMult) / (qCd + castTime) : 0
  const eSustainedPreDps = ranks.e > 0 ? (eSinglePreMit * eEchoMult) / (eCd + castTime) : 0
  const effectiveNotesPerCast = 1 + Math.max(0, allies - 1) * 0.25
  const notesPerSec = effectiveNotesPerCast * (1 / (qCd + castTime) + 1 / (eCd + castTime)) * 0.75
  const notesSustainedPreDps = singleNotePreMit * notesPerSec
  const aaSustainedPreDps = SERA_BASE_AD * dmgAmp * optimalAaPerSec
  const fastestDamagingCd = Math.min(qCd, eCd)
  const burnUptime = hasDamagingSpell ? Math.min(1, 3 / Math.max(0.5, fastestDamagingCd)) : 0
  const sufferingMult = input.items.liandrysTorment ? 1.06 : 1.0
  const burnSustainedPreDps =
    ((blackfireBurnPreMit + liandryBurnPreMit) / 3) * burnUptime + otherItemBurnPreMit / 3.5

  const sustainedPreMitDps =
    (qSustainedPreDps +
      eSustainedPreDps +
      notesSustainedPreDps +
      aaSustainedPreDps +
      burnSustainedPreDps) *
      sufferingMult +
    runeBonuses.sustainedBonusMagicDps +
    runeBonuses.sustainedBonusTrueDps
  const sustainedPostMitDps =
    ((qSustainedPreDps + eSustainedPreDps + notesSustainedPreDps + burnSustainedPreDps) *
      sufferingMult +
      runeBonuses.sustainedBonusMagicDps) *
      magicMult +
    aaSustainedPreDps * sufferingMult * physMult +
    runeBonuses.sustainedBonusTrueDps

  // --- HEALING & SHIELDING CALCULATION ---
  const moonstoneShieldBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.35 : 0
  const moonstoneHealBounce = input.items.moonstoneRenewer && allies >= 2 ? 0.3 : 0

  const wSingleShieldBase =
    ranks.w > 0 ? ((W_SHIELD_BASE[ranks.w - 1] ?? 60) + W_SHIELD_AP_RATIO * totalAp) * hspMult : 0
  // Official Wiki: Surround Sound's shield stacks up to 2 times on Echo WW
  const wShieldPerAlly = isEchoW ? wSingleShieldBase * 2 : wSingleShieldBase
  const wTeamShieldTotal = wShieldPerAlly * allies + wSingleShieldBase * moonstoneShieldBounce

  const triggersWHeal = ranks.w > 0 && (isEchoW || input.alreadyShielded)
  const wMissingHealPct = ranks.w > 0 ? (W_MISSING_HP_HEAL_PCT[ranks.w - 1] ?? 0.08) : 0
  const wEffectiveMissingHpHealPct = triggersWHeal ? wMissingHealPct * healMult * 100 : 0
  const wHealPer1000MissingHp = triggersWHeal ? 1000 * wMissingHealPct * healMult : 0
  const wHealPerAlly = triggersWHeal ? avgAllyMissingHp * wMissingHealPct * healMult : 0
  const wTeamHealTotal = wHealPerAlly * allies + wHealPerAlly * moonstoneHealBounce

  // Keystone & Minor Rune Shields/Heals (Aery shield, Guardian shield, Font of Life heal)
  const runeShieldEffective = runeBonuses.runeShieldPerW * hspMult * (1 + moonstoneShieldBounce)
  const runeHealEffective = runeBonuses.runeHealPerW * healMult * (1 + moonstoneHealBounce)
  const runeSustainPerW = runeShieldEffective + runeHealEffective

  // Echoes of Helia Soul Charges discharged on W (or every 1s with Diadem of Songs)
  let heliaHealPerW = 0
  if (input.items.echoesOfHelia) {
    const maxCharges = computeHeliaMaxCharges(lvl)
    const moonstoneHeliaMult = input.items.moonstoneRenewer ? 1.3 : 1.0
    if (input.items.diademOfSongs) {
      // Diadem drains Soul Charges every 1.0s with zero overcap
      const chargesPerSec = Math.min(maxCharges, sustainedPreMitDps * HELIA_CONVERSION_RATE)
      heliaHealPerW = chargesPerSec * healMult * moonstoneHeliaMult * wCd
    } else {
      const cycleCharges = Math.min(maxCharges, sustainedPreMitDps * wCd * HELIA_CONVERSION_RATE)
      heliaHealPerW = cycleCharges * healMult * moonstoneHeliaMult
    }
  }

  // Diadem of Songs Consonance passive HPS (0.8% max mana / sec)
  const diademConsonanceHps = input.items.diademOfSongs
    ? maxMana * 0.008 * healMult * (input.items.moonstoneRenewer ? 1.3 : 1.0)
    : 0

  const totalTeamSustainPerW = wTeamShieldTotal + wTeamHealTotal + heliaHealPerW + runeSustainPerW
  const sustainedShieldPerSec = (wTeamShieldTotal + runeShieldEffective) / wCd
  const sustainedHealPerSec =
    (wTeamHealTotal + heliaHealPerW + runeHealEffective) / wCd + diademConsonanceHps
  const sustainedTotalSustainPerSec = sustainedShieldPerSec + sustainedHealPerSec

  return {
    stats,
    damage: {
      qFirstPostMit: round2(qFirstPostMit),
      qEchoPostMit: round2(qEchoPostMit),
      ePostMit: round2(ePostMit),
      rPostMit: round2(rPostMit),
      notesAaPostMit: round2(notesAaPostMit),
      itemBurnPostMit: round2(itemBurnPostMit),
      runeDamagePostMit: round2(runeDamagePostMit),
      totalComboPreMit: round2(totalComboPreMit),
      totalComboPostMit: round2(totalComboPostMit),
      sustainedPreMitDps: round2(sustainedPreMitDps),
      sustainedPostMitDps: round2(sustainedPostMitDps),
      notesCount,
    },
    healing: {
      wCooldownSec: round2(wCd),
      wShieldPerAlly: round2(wShieldPerAlly),
      wTeamShieldTotal: round2(wTeamShieldTotal),
      wEffectiveMissingHpHealPct: round2(wEffectiveMissingHpHealPct),
      wHealPer1000MissingHp: round2(wHealPer1000MissingHp),
      wHealPerAlly: round2(wHealPerAlly),
      wTeamHealTotal: round2(wTeamHealTotal),
      heliaHealPerW: round2(heliaHealPerW),
      runeSustainPerW: round2(runeSustainPerW),
      diademConsonanceHps: round2(diademConsonanceHps),
      totalTeamSustainPerW: round2(totalTeamSustainPerW),
      sustainedShieldPerSec: round2(sustainedShieldPerSec),
      sustainedHealPerSec: round2(sustainedHealPerSec),
      sustainedTotalSustainPerSec: round2(sustainedTotalSustainPerSec),
    },
    combinedCombatValue: round2(totalComboPostMit + totalTeamSustainPerW),
  }
}

export interface SeraphineWAuraRow {
  allies: number
  label: string
  shieldPerAlly: number
  teamShieldTotal: number
  healPerAlly: number
  teamHealTotal: number
  heliaAndRuneSustain: number
  totalTeamSustain: number
  sustainPerSec: number
}

export function computeSeraphineWAuraTable(input: SeraphineInput): SeraphineWAuraRow[] {
  const labels = ['Solo Sera', 'Sera + 1', 'Sera + 2', 'Sera + 3', 'Sera + 4']
  return [1, 2, 3, 4, 5].map((allies, idx) => {
    const res = computeSeraphineAnalysis({ ...input, alliesInAura: allies })
    return {
      allies,
      label: labels[idx] ?? `${allies} Allies`,
      shieldPerAlly: res.healing.wShieldPerAlly,
      teamShieldTotal: res.healing.wTeamShieldTotal,
      healPerAlly: res.healing.wHealPerAlly,
      teamHealTotal: res.healing.wTeamHealTotal,
      heliaAndRuneSustain: round2(res.healing.heliaHealPerW + res.healing.runeSustainPerW),
      totalTeamSustain: res.healing.totalTeamSustainPerW,
      sustainPerSec: res.healing.sustainedTotalSustainPerSec,
    }
  })
}
