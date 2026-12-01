import type { calculateStats } from '@/engine/formulas/draftService'
import type { ChampionPassive, ChampionSpells } from '@/types/champions'
import { formatTooltipTags, sanitizeTooltipHtml } from '@/utils/tooltipFormatter'

export type CalculatedStats = ReturnType<typeof calculateStats>

const HOT_KEY_RE = /(^|_)hot($|_)/u
const SPELL_LOC_PREFIX_RE = /^\{\{\s*Spell_/iu
const CALC_PREFIX_RE = /^calc_/u
const EF_INDEX_RE = /^[ef]([0-9]+)$/iu

const getStatValue = (
  stats: ReturnType<typeof calculateStats> | null | undefined,
  statKey: string,
): number => {
  if (!stats) {
    return 0
  }
  switch (statKey) {
    case 'totalAp':
      return stats.ap.total || 0
    case 'bonusAd':
      return stats.ad.bonus || 0
    case 'totalAd':
      return stats.ad.total || 0
    case 'bonusHp':
      return stats.hp.bonus || 0
    case 'totalHp':
      return stats.hp.total || 0
    case 'healShieldPower':
      return stats.healShieldPower.total || 0
    default:
      return 0
  }
}

const getStatLabel = (statKey: string): string => {
  switch (statKey) {
    case 'totalAp':
      return 'AP'
    case 'bonusAd':
      return 'bonus AD'
    case 'totalAd':
      return 'total AD'
    case 'bonusHp':
      return 'bonus HP'
    case 'totalHp':
      return 'max HP'
    case 'lifesteal':
      return 'LS'
    case 'abilityHaste':
      return 'AH'
    case 'healShieldPower':
      return 'H&S Power'
    default:
      return ''
  }
}

const getStatColorClass = (statKey: string): string => {
  switch (statKey) {
    case 'totalAp':
      return 'text-cyan-400 font-semibold'
    case 'bonusAd':
    case 'totalAd':
      return 'text-orange-400 font-semibold'
    case 'bonusHp':
    case 'totalHp':
      return 'text-emerald-400 font-semibold'
    case 'armor':
      return 'text-yellow-400 font-semibold'
    case 'magicResist':
      return 'text-teal-300 font-semibold'
    case 'abilityHaste':
      return 'text-teal-300 font-semibold'
    case 'healShieldPower':
      return 'text-teal-300 font-semibold'
    default:
      return 'text-slate-300 font-semibold'
  }
}

const isShieldOrHealFormula = (
  rawTooltip: string,
  keyName: string,
  matchedKey?: string,
): 'shield' | 'heal' | false => {
  const k = (matchedKey || keyName).toLowerCase().replace(/[*0-9\s-]/g, '')
  if (
    k.includes('duration') ||
    k.includes('cooldown') ||
    k.includes('delay') ||
    k.includes('breakpoint') ||
    k.includes('reduction') ||
    k.includes('steal') ||
    k.includes('damage') ||
    k.includes('timer') ||
    k.includes('vamp') ||
    k.includes('healandshieldpower') ||
    k.includes('frequency') ||
    k.includes('seconds') ||
    k.includes('bonushealth') ||
    k.includes('cost') ||
    k.includes('threshold') ||
    k.includes('speed')
  ) {
    return false
  }

  const escapedKey = keyName.replace(/[-/\\^$*+?.()|[\]{}]/gu, '\\$&')
  const tagShieldRegex = new RegExp(
    `<shield>[^<]*?\\{\\{\\s*${escapedKey}\\s*\\}\\}[^<]*?<\\/shield>`,
    'i',
  )
  const tagHealingRegex = new RegExp(
    `<(healing|heal)>[^<]*?\\{\\{\\s*${escapedKey}\\s*\\}\\}[^<]*?<\\/(healing|heal)>`,
    'i',
  )
  if (tagShieldRegex.test(rawTooltip)) {
    return 'shield'
  }
  if (tagHealingRegex.test(rawTooltip)) {
    return 'heal'
  }

  if (k.includes('shield') || k.includes('shielding')) {
    return 'shield'
  }
  const withoutHealth = k.replace(/health/gu, '')
  if (withoutHealth.includes('heal') || withoutHealth.includes('healing')) {
    return 'heal'
  }
  if (HOT_KEY_RE.test(k) || k.startsWith('totalhot') || k.includes('hotheal')) {
    return 'heal'
  }

  return false
}

export const interpolateSpellTooltip = (
  spell: ChampionSpells | Record<string, unknown> | undefined | null,
  stats: ReturnType<typeof calculateStats> | null | undefined,
  rank = 1,
): string => {
  if (!spell) {
    return ''
  }
  const sp = spell as ChampionSpells
  const rawTooltip = sp.tooltip || sp.description || ''
  let tooltip = rawTooltip

  // Fallback to description if tooltip is a raw nested localization key
  if (SPELL_LOC_PREFIX_RE.test(tooltip.trim())) {
    tooltip = sp.description || tooltip
  }
  tooltip = tooltip.replace(/\{\{\s*Spell_[^}]+\}\}/giu, '')

  // Format all Riot HTML tags with vibrant Tailwind classes
  tooltip = formatTooltipTags(tooltip)

  const spellConfig = null as Record<string, unknown> | null

  // Find all {{ placeholder }} occurrences in the tooltip
  const placeholdersInTooltip = Array.from(tooltip.matchAll(/\{\{\s*([^}]+?)\s*\}\}/gu))

  for (const match of placeholdersInTooltip) {
    const rawPlaceholder = match[1]?.trim()
    if (!rawPlaceholder) {
      continue
    }

    // Skip known empty system placeholders
    if (
      [
        'spellmodifierdescriptionappend',
        'specialabilityoverride',
        'spellmodifierdescription',
      ].includes(rawPlaceholder.toLowerCase())
    ) {
      continue
    }

    let multiplier = 1
    let cleanName = rawPlaceholder
    let isNegativeMultiplier = false

    // Check for multiplier (e.g. {{ wslowpercentage * -100 }} or {{ e1*100 }})
    if (cleanName.includes('*')) {
      const parts = cleanName.split('*')
      cleanName = parts[0]?.trim() || cleanName
      const multVal = Number.parseFloat(parts[1]?.trim() || '1')
      if (!Number.isNaN(multVal)) {
        multiplier = multVal
        if (multVal < 0) {
          isNegativeMultiplier = true
        }
      }
    }

    const calcEffectiveMultiplier = (val: number): number => {
      let m = multiplier
      // Avoid double 100x multiplication if val is already scaled (>= 1 or <= -1)
      if (Math.abs(multiplier) === 100 && Math.abs(val) >= 1) {
        m = multiplier < 0 ? -1 : 1
      }
      return m
    }

    let replacementValue: string | null = null
    let effectType = isShieldOrHealFormula(rawTooltip, cleanName)
    const hsp = stats?.healShieldPower?.total || 0
    let hspMult = effectType && hsp > 0 ? 1 + hsp / 100 : 1

    // 1. Search in spellFormulas.json config
    if (spellConfig) {
      const candidateKeys = [
        rawPlaceholder,
        cleanName,
        cleanName.toLowerCase(),
        `calc_${cleanName.toLowerCase()}`,
        cleanName.toLowerCase().replace(CALC_PREFIX_RE, ''),
      ]

      let matchedKey = Object.keys(spellConfig).find(
        (k) => candidateKeys.includes(k) || candidateKeys.includes(k.toLowerCase()),
      )

      // Positional fallback: e1 / f1 maps to 1st calc, e2 / f2 maps to 2nd calc in spellConfig
      if (!matchedKey) {
        const efMatch = cleanName.match(EF_INDEX_RE)
        if (efMatch) {
          const posIdx = Number.parseInt(efMatch[1] || '1', 10) - 1
          const keys = Object.keys(spellConfig)
          if (keys[posIdx]) {
            matchedKey = keys[posIdx]
          }
        }
      }

      const matchedType = isShieldOrHealFormula(rawTooltip, cleanName, matchedKey)
      if (matchedType) {
        effectType = matchedType
        hspMult = hsp > 0 ? 1 + hsp / 100 : 1
      }

      if (matchedKey && spellConfig[matchedKey]) {
        const config = spellConfig[matchedKey]
        if (typeof config === 'string' || typeof config === 'number') {
          const num = Number.parseFloat(config.toString())
          const effM = calcEffectiveMultiplier(num)
          let val = Math.round(num * effM * (effectType ? hspMult : 1) * 100) / 100
          if (isNegativeMultiplier) {
            val = Math.abs(val)
          }
          replacementValue = val.toString()
        } else if (config && typeof config === 'object') {
          const baseArr = ((config as Record<string, unknown>)['base'] as number[]) || []
          const baseRaw = baseArr[rank - 1] ?? baseArr.at(-1) ?? 0
          const effM = calcEffectiveMultiplier(baseRaw)

          const keyLower = cleanName.toLowerCase()
          const isRatio =
            keyLower.includes('vamp') ||
            keyLower.includes('lifesteal') ||
            keyLower.includes('ratio') ||
            keyLower.includes('percent') ||
            keyLower.includes('pct') ||
            (Math.abs(baseRaw) > 0 && Math.abs(baseRaw) < 1.0)

          let base = baseRaw * effM
          let suffix = ''
          if (isRatio && Math.abs(baseRaw) < 1.0 && Math.abs(effM) === 1) {
            base *= 100
            suffix = '%'
          }
          base = Math.round(base)
          if (isNegativeMultiplier) {
            base = Math.abs(base)
          }

          const scalings =
            ((config as Record<string, unknown>)['scalings'] as Array<{
              ratio: number | number[]
              stat: string
            }>) || []
          const dmgType = ((config as Record<string, unknown>)['type'] as string) || ''

          let colorClass = 'text-slate-200'
          if (dmgType === 'magic') {
            colorClass = 'text-cyan-400'
          } else if (dmgType === 'physical') {
            colorClass = 'text-orange-400'
          } else if (dmgType === 'true') {
            colorClass = 'text-white font-bold'
          } else if (dmgType === 'cc' || dmgType === 'status') {
            colorClass = 'text-purple-400'
          }

          if (effectType === 'shield') {
            colorClass = 'text-slate-100 font-semibold'
          } else if (effectType === 'heal') {
            colorClass = 'text-emerald-400 font-semibold'
          }

          if (scalings.length === 0) {
            let finalVal = base
            let hspDetail = ''
            if (effectType && hsp > 0 && !isRatio) {
              finalVal = Math.round(base * hspMult)
              hspDetail = ` <span class="text-slate-400 font-normal text-base">(${base}${suffix} + <span class="text-teal-300 font-semibold">${hsp}% H&S Power</span>)</span>`
            }
            replacementValue = `<span class="${colorClass} font-semibold">${finalVal}${suffix}</span>${hspDetail}`
          } else {
            let scalingBonus = 0
            const scalingDetails: string[] = []

            for (const scale of scalings) {
              const rawRatio = Array.isArray(scale.ratio)
                ? (scale.ratio[rank - 1] ?? scale.ratio.at(-1) ?? 0)
                : (scale.ratio ?? 0)
              const ratioVal = rawRatio * effM

              const statValue = getStatValue(stats, scale.stat)
              scalingBonus += statValue * ratioVal

              let statLabel = getStatLabel(scale.stat)
              const statColor = getStatColorClass(scale.stat)
              let ratioPct = Math.round(ratioVal * 10_000) / 100
              if (isNegativeMultiplier) {
                ratioPct = Math.abs(ratioPct)
              }

              if (
                (scale.stat === 'bonusHp' || scale.stat === 'totalHp') &&
                ratioVal > 0 &&
                ratioVal < 0.005
              ) {
                ratioPct = Math.round(ratioVal * 1_000_000) / 100
                statLabel = `per 100 ${statLabel}`
              }

              scalingDetails.push(`<span class="${statColor}">${ratioPct}% ${statLabel}</span>`)
            }

            const rawTotal =
              (baseRaw * effM + scalingBonus) * (effectType && !isRatio ? hspMult : 1)
            let totalValue = Math.round(
              rawTotal * (isRatio && Math.abs(baseRaw) < 1.0 && Math.abs(effM) === 1 ? 100 : 1),
            )
            if (isNegativeMultiplier) {
              totalValue = Math.abs(totalValue)
            }

            const primaryStatColor = scalings[0] ? getStatColorClass(scalings[0].stat) : colorClass
            let detailsText =
              base > 0 ? `<span class="${primaryStatColor}">${base}${suffix}</span>` : ''
            if (scalingDetails.length > 0) {
              detailsText += (detailsText ? ' + ' : '') + scalingDetails.join(' + ')
            }
            if (effectType && hsp > 0 && !isRatio) {
              detailsText +=
                (detailsText ? ' + ' : '') +
                `<span class="text-teal-300 font-semibold">${hsp}% H&S Power</span>`
            }

            replacementValue = `<span class="${colorClass} font-semibold">${totalValue}${suffix}</span>`
            if (detailsText) {
              replacementValue += ` <span class="text-slate-400 font-normal text-base">(${detailsText})</span>`
            }
          }
        }
      }
    }

    // 2. Fallback: DDragon Native effect / vars / effectBurn vectors
    if (!replacementValue) {
      const rawSp = sp as unknown as Record<string, unknown>
      const efMatch = cleanName.match(EF_INDEX_RE)
      if (efMatch) {
        const effIndex = Number.parseInt(efMatch[1] || '0', 10)
        const effArr = sp.effect ? sp.effect[effIndex] : null
        const effectBurn = rawSp['effectBurn'] as string[] | undefined

        if (Array.isArray(effArr) && effArr.length > 0) {
          const rawVal = effArr[rank - 1] ?? effArr[0] ?? 0
          const effM = calcEffectiveMultiplier(rawVal)
          let val = Math.round(rawVal * effM * 100) / 100
          if (isNegativeMultiplier) {
            val = Math.abs(val)
          }
          replacementValue = `<span class="text-cyan-400 font-semibold">${val}</span>`
        } else if (effectBurn?.[effIndex]) {
          const burnParts = effectBurn[effIndex].split('/')
          const burnVal = burnParts[rank - 1] ?? burnParts[0] ?? effectBurn[effIndex]
          const numVal = Number.parseFloat(burnVal)
          if (Number.isNaN(numVal)) {
            replacementValue = `<span class="text-cyan-400 font-semibold">${burnVal}</span>`
          } else {
            const effM = calcEffectiveMultiplier(numVal)
            let val = Math.round(numVal * effM * 100) / 100
            if (isNegativeMultiplier) {
              val = Math.abs(val)
            }
            replacementValue = `<span class="text-cyan-400 font-semibold">${val}</span>`
          }
        }
      }

      if (!replacementValue && sp.vars) {
        const varMatch = sp.vars.find(
          (v) => typeof v['key'] === 'string' && v['key'].toLowerCase() === cleanName.toLowerCase(),
        )
        if (varMatch) {
          let stat = 'totalAp'
          if (varMatch['link'] === 'bonusattackdamage') {
            stat = 'bonusAd'
          } else if (varMatch['link'] === 'attackdamage') {
            stat = 'totalAd'
          } else if (varMatch['link'] === 'bonushealth') {
            stat = 'bonusHp'
          }

          const rawCoeff = Array.isArray(varMatch['coeff'])
            ? (varMatch['coeff'][rank - 1] ?? varMatch['coeff'][0] ?? 0)
            : (varMatch['coeff'] ?? 0)
          const ratioVal = rawCoeff * multiplier

          const baseArr = sp.effect ? sp.effect[1] : null
          const baseRaw = baseArr ? (baseArr[rank - 1] ?? baseArr[0] ?? 0) : 0

          const keyLower = cleanName.toLowerCase()
          const isRatio =
            keyLower.includes('vamp') ||
            keyLower.includes('lifesteal') ||
            keyLower.includes('ratio') ||
            keyLower.includes('percent') ||
            keyLower.includes('pct') ||
            (Math.abs(baseRaw) > 0 && Math.abs(baseRaw) < 1.0)

          let base = baseRaw * multiplier
          let suffix = ''
          if (isRatio && Math.abs(baseRaw) < 1.0 && Math.abs(multiplier) === 1) {
            base *= 100
            suffix = '%'
          }
          base = Math.round(base)

          const statValue = getStatValue(stats, stat)
          const bonusVal = statValue * ratioVal
          const rawCalculated =
            (baseRaw * multiplier + bonusVal) * (effectType && !isRatio ? hspMult : 1)
          const totalVal = Math.round(
            rawCalculated *
              (isRatio && Math.abs(baseRaw) < 1.0 && Math.abs(multiplier) === 1 ? 100 : 1),
          )
          const statLabel = getStatLabel(stat)
          const statColor = getStatColorClass(stat)
          const ratioPct = Math.round(ratioVal * 10_000) / 100

          let detailsText = base > 0 ? `<span class="${statColor}">${base}${suffix}</span>` : ''
          if (ratioPct > 0) {
            detailsText +=
              (detailsText ? ' + ' : '') +
              `<span class="${statColor}">${ratioPct}% ${statLabel}</span>`
          }
          if (effectType && hsp > 0 && !isRatio) {
            detailsText +=
              (detailsText ? ' + ' : '') +
              `<span class="text-teal-300 font-semibold">${hsp}% H&S Power</span>`
          }

          let colorClass = 'text-cyan-400 font-semibold'
          if (effectType === 'shield') {
            colorClass = 'text-slate-100 font-semibold'
          } else if (effectType === 'heal') {
            colorClass = 'text-emerald-400 font-semibold'
          }

          replacementValue = `<span class="${colorClass}">${totalVal}${suffix}</span>`
          if (detailsText) {
            replacementValue += ` <span class="text-slate-400 font-normal text-base">(${detailsText})</span>`
          }
        }
      }

      // 3. Fallback to first effectBurn array value if still not replaced
      if (!replacementValue) {
        const fallbackSp = sp as unknown as Record<string, unknown>
        const effectBurn = fallbackSp['effectBurn'] as string[] | undefined
        if (effectBurn?.[1]) {
          const burnParts = effectBurn[1].split('/')
          const burnVal = burnParts[rank - 1] ?? burnParts[0] ?? effectBurn[1]
          replacementValue = `<span class="text-cyan-400 font-semibold">${burnVal}</span>`
        }
      }
    }

    if (replacementValue) {
      tooltip = tooltip.split(match[0]).join(replacementValue)
    }
  }

  // Clean up remaining empty system placeholders
  tooltip = tooltip.replace(
    /\{\{\s*(spellmodifierdescriptionappend|specialabilityoverride|spellmodifierdescription)\s*\}\}/giu,
    '',
  )

  // Final safety fallback: try extracting from effectBurn before stripping
  tooltip = tooltip.replace(/\{\{\s*([ef])([0-9]+)\s*\}\}/giu, (_match, _p1, p2) => {
    const rawSp = sp as unknown as Record<string, unknown>
    const effectBurn = rawSp['effectBurn'] as string[] | undefined
    const idx = Number.parseInt(p2, 10)
    if (effectBurn?.[idx]) {
      const parts = effectBurn[idx].split('/')
      return `<span class="text-cyan-400 font-semibold">${parts[rank - 1] ?? parts[0]}</span>`
    }
    return ''
  })

  return sanitizeTooltipHtml(tooltip)
}

const getExtrapolatedValueAtLevel = (arr: number[], targetLvl: number): number => {
  if (arr.length === 0) {
    return 0
  }
  if (targetLvl <= arr.length) {
    return arr[targetLvl - 1] ?? arr.at(-1) ?? 0
  }
  if (arr.length === 1) {
    return arr[0] ?? 0
  }

  // If array covers standard levels 1-18 and champion reaches lvl 19 or 20 (Top Lane Quest)
  if (arr.length === 18 && targetLvl > 18) {
    const last = arr[17] ?? 0
    const prev = arr[16] ?? 0
    const diff = last - prev
    // Only continue progressive scaling if there was an active increment at level 18
    if (Math.abs(diff) > 0.0001) {
      return last + diff * (targetLvl - 18)
    }
    // If it hit a plateau at or before level 18 (like Annie's stun 1.75s from lvl 11+), it stays at max cap
    return last
  }

  return arr.at(-1) ?? 0
}

// biome-ignore lint/complexity/useMaxParams: positional API signature
export const interpolatePassiveDescription = (
  passive: ChampionPassive | Record<string, unknown>,
  lvl: number,
  stats: ReturnType<typeof calculateStats> | null,
  _champId: string,
  role?: string,
): string => {
  if (!passive) {
    return ''
  }
  let text = (passive as { description?: string }).description || ''

  // Format all Riot HTML tags with vibrant Tailwind classes
  text = formatTooltipTags(text)

  const champFormulas = undefined as Record<string, unknown> | undefined
  if (champFormulas?.['passive']) {
    const passiveConfig = champFormulas['passive'] as Record<string, unknown>
    const statItems: string[] = []

    for (const [key, config] of Object.entries(passiveConfig)) {
      if (key.startsWith('{')) {
        continue
      }

      const cleanKey =
        (key.startsWith('P') || key.startsWith('p')) &&
        key.length > 2 &&
        key[1] &&
        key[1] === key[1].toUpperCase()
          ? key.substring(1)
          : key
      const label = cleanKey.replace(/_/gu, ' ').replace(/([a-z])([A-Z])/gu, '$1 $2')

      if (config && typeof config === 'object') {
        const baseArr = ((config as Record<string, unknown>)['base'] as number[]) || []
        const base = getExtrapolatedValueAtLevel(baseArr, lvl)
        const scalings =
          ((config as Record<string, unknown>)['scalings'] as Array<{
            ratio: number | number[]
            stat: string
          }>) || []
        const dmgType = ((config as Record<string, unknown>)['type'] as string) || ''

        let scalingBonus = 0
        const scalingDetails: string[] = []

        for (const scale of scalings) {
          const ratioVal = Array.isArray(scale.ratio)
            ? getExtrapolatedValueAtLevel(scale.ratio, lvl)
            : (scale.ratio ?? 0)

          const statValue = getStatValue(stats, scale.stat)
          scalingBonus += statValue * ratioVal

          let statLabel = getStatLabel(scale.stat)
          let ratioPct = Math.round(ratioVal * 100)

          if (
            (scale.stat === 'bonusHp' || scale.stat === 'totalHp') &&
            ratioVal > 0 &&
            ratioVal < 0.05
          ) {
            ratioPct = Math.round(ratioVal * 10_000) / 100
            statLabel = `per 100 ${statLabel}`
          }

          scalingDetails.push(`${ratioPct}% ${statLabel}`)
        }

        const keyLower = key.toLowerCase()
        const isCooldown =
          keyLower.includes('cooldown') ||
          keyLower.includes('duration') ||
          keyLower.includes('stunduration')
        const isRatio =
          !isCooldown &&
          (keyLower.includes('ratio') ||
            keyLower.includes('percent') ||
            keyLower.includes('pct') ||
            keyLower.includes('chance') ||
            keyLower.includes('reduction') ||
            keyLower.includes('pdamage') ||
            (base > 0 && base < 1))

        const rawVal =
          (base + scalingBonus) *
          (!(
            isCooldown ||
            isRatio ||
            keyLower.includes('damage') ||
            keyLower.includes('timer') ||
            keyLower.includes('vamp') ||
            keyLower.includes('delay') ||
            keyLower.includes('cooldown')
          ) &&
          (keyLower.includes('shield') ||
            keyLower.replace(/health/gu, '').includes('heal') ||
            keyLower.replace(/health/gu, '').includes('healing') ||
            keyLower.startsWith('totalhot')) &&
          (stats?.healShieldPower?.total || 0) > 0
            ? 1 + (stats?.healShieldPower?.total || 0) / 100
            : 1)

        const isPassiveShieldOrHeal =
          !(
            isCooldown ||
            isRatio ||
            keyLower.includes('damage') ||
            keyLower.includes('timer') ||
            keyLower.includes('vamp') ||
            keyLower.includes('delay') ||
            keyLower.includes('cooldown')
          ) &&
          (keyLower.includes('shield') ||
            keyLower.replace(/health/gu, '').includes('heal') ||
            keyLower.replace(/health/gu, '').includes('healing') ||
            keyLower.startsWith('totalhot'))

        const hsp = stats?.healShieldPower?.total || 0
        if (isPassiveShieldOrHeal && hsp > 0) {
          scalingDetails.push(`${hsp}% H&S Power`)
        }

        let displayVal = rawVal
        let unitSuffix = ''

        if (isRatio) {
          unitSuffix = '%'
          if (displayVal <= 1.05 && displayVal > 0) {
            displayVal *= 100
          }
        } else if (isCooldown) {
          unitSuffix = 's'
        }

        // Keep up to 2 decimal places for cooldowns/durations and small numbers (e.g. Annie stun 1.25s / 1.5s / 1.75s)
        const formatNumber = (num: number, isPct: boolean): number => {
          if (isPct) {
            return Math.round(num * 100) / 100
          }
          return Math.round(num * 100) / 100
        }

        displayVal = formatNumber(displayVal, isRatio)
        const formattedBase = formatNumber(
          isRatio && base <= 1.05 && base > 0 ? base * 100 : base,
          isRatio,
        )

        let colorClass = 'text-cyan-400'
        if (dmgType === 'physical') {
          colorClass = 'text-orange-400'
        } else if (dmgType === 'true') {
          colorClass = 'text-white font-bold'
        } else if (dmgType === 'cc' || dmgType === 'status') {
          colorClass = 'text-purple-400'
        }

        if (isPassiveShieldOrHeal && keyLower.includes('shield')) {
          colorClass = 'text-slate-100 font-semibold'
        } else if (isPassiveShieldOrHeal) {
          colorClass = 'text-emerald-400 font-semibold'
        }

        let valHtml = `<span class="${colorClass} font-semibold">${displayVal}${unitSuffix}</span>`
        const skipRangeKeys = ['damage', 'pdamage', 'cooldown', 'monsterdamagecap']
        const cleanKeyLower = cleanKey.toLowerCase()

        if (
          baseArr.length > 1 &&
          !skipRangeKeys.includes(cleanKeyLower) &&
          !skipRangeKeys.includes(keyLower)
        ) {
          const firstVal = baseArr[0] ?? 0
          const maxLevelCap = role === 'Top' ? 20 : 18
          const lastVal = getExtrapolatedValueAtLevel(baseArr, maxLevelCap)
          if (Math.abs(firstVal - lastVal) > 0.0001) {
            let formFirst = firstVal
            let formLast = lastVal
            if (isRatio) {
              formFirst = firstVal <= 1.05 && firstVal > 0 ? firstVal * 100 : firstVal
              formLast = lastVal <= 1.05 && lastVal > 0 ? lastVal * 100 : lastVal
            }
            formFirst = formatNumber(formFirst, isRatio)
            formLast = formatNumber(formLast, isRatio)
            valHtml += ` <span class="text-slate-500 font-normal">(${formFirst}${unitSuffix} - ${formLast}${unitSuffix})</span>`
          }
        }

        if (scalingDetails.length > 0) {
          valHtml += ` <span class="text-slate-500 text-base">(${formattedBase}${unitSuffix} + ${scalingDetails.join(' + ')})</span>`
        }

        statItems.push(`<span class="text-slate-400">${label}:</span> ${valHtml}`)
      }
    }

    if (statItems.length > 0) {
      text += `<br /><span class="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-mono"><span class="text-amber-400/90 font-bold">Lv. ${lvl}:</span> ${statItems.join(' <span class="text-slate-700">|</span> ')}</span>`
    }
  }

  return sanitizeTooltipHtml(text)
}
