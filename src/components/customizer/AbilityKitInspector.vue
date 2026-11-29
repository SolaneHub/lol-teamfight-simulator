<template>
          <!-- Champion Ability Kit -->
          <div
            v-if="activeChampion"
            class="workbench-ability-shell flex flex-col gap-3 mt-6 border-t border-slate-800/80 pt-6"
          >
            <h2 class="type-subheading text-slate-200 uppercase tracking-wider font-bold">
              Champion Ability Kit
            </h2>
            <div
              class="workbench-ability-grid bg-slate-950/60 border border-slate-900 rounded-xl p-3 sm:p-4"
            >
              <!-- LEFT COLUMN: Vertical Spells & Passive List -->
              <div
                class="workbench-ability-list flex flex-col gap-2.5 border-b border-slate-900/80 pb-4"
              >
                <!-- Passive Button/Row -->
                <button
                  type="button"
                  :aria-pressed="selectedSpellIndex === 'passive'"
                  @click="selectedSpellIndex = 'passive'"
                  :class="[
                    'group relative p-2.5 sm:p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 text-left w-full',
                    selectedSpellIndex === 'passive'
                      ? 'bg-slate-900/90 border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/50',
                  ]"
                >
                  <div
                    class="relative h-11 w-11 rounded-lg overflow-hidden border border-slate-800 shrink-0"
                  >
                    <img
                      :src="getChampionPassiveUrl(activeCustomizerSlot?.champion)"
                      alt=""
                      width="44"
                      height="44"
                      class="h-full w-full object-cover select-none pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      class="absolute bottom-0 right-0 bg-slate-950/90 text-xs text-amber-400 font-bold px-1.5 font-mono rounded-tl border-t border-l border-slate-800 leading-none py-0.5"
                      >P</span
                    >
                  </div>

                  <div class="flex flex-col min-w-0 grow">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-sm font-bold text-white truncate leading-snug">
                        {{ activeChampion?.passive.name }}
                      </h3>
                      <span class="text-xs font-mono font-bold text-amber-400 shrink-0">P</span>
                    </div>
                    <span class="text-xs text-slate-400 mt-0.5">Innate Passive</span>
                  </div>
                </button>

                <!-- Spells Buttons/Rows (Q, W, E, R) -->
                <div
                  v-for="(spell, idx) in activeChampion?.spells"
                  :key="spell.id"
                  :class="[
                    'group relative p-2.5 sm:p-3 rounded-xl border transition-all flex flex-col gap-2',
                    selectedSpellIndex === idx
                      ? 'bg-slate-900/90 border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/50',
                  ]"
                >
                  <button
                    type="button"
                    :aria-pressed="selectedSpellIndex === idx"
                    @click="selectedSpellIndex = idx"
                    class="flex items-center gap-3 text-left w-full cursor-pointer"
                  >
                    <!-- Icon + Key Badge -->
                    <div
                      class="relative h-11 w-11 rounded-lg overflow-hidden border border-slate-800 shrink-0"
                    >
                      <img
                        :src="getChampionSpellUrl(activeCustomizerSlot?.champion, idx)"
                        alt=""
                        width="44"
                        height="44"
                        class="h-full w-full object-cover select-none pointer-events-none"
                      />
                      <span
                        aria-hidden="true"
                        class="absolute bottom-0 right-0 bg-slate-950/90 text-xs text-cyan-400 font-bold px-1.5 font-mono rounded-tl border-t border-l border-slate-800 leading-none py-0.5"
                      >
                        {{ ['Q', 'W', 'E', 'R'][idx] }}
                      </span>
                    </div>

                    <!-- Spell Name, CD & Cost -->
                    <div class="flex flex-col min-w-0 grow">
                      <div class="flex items-center justify-between gap-2">
                        <h3 class="text-sm font-bold text-white truncate leading-snug">
                          {{ spell.name }}
                        </h3>
                        <span class="text-xs font-mono font-bold text-cyan-400 shrink-0">
                          {{ ['Q', 'W', 'E', 'R'][idx] }}
                        </span>
                      </div>

                      <!-- Cooldown & Cost -->
                      <div
                        class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono text-slate-400 mt-0.5"
                      >
                        <span class="whitespace-nowrap"
                          >CD:
                          <strong class="text-rose-400 font-semibold"
                            >{{ spell.cooldown?.[getSpellRank(idx) - 1] ?? '?' }}s</strong
                          ></span
                        >
                        <span class="whitespace-nowrap"
                          >Cost:
                          <strong class="text-sky-300 font-semibold">{{
                            spell.cost?.[getSpellRank(idx) - 1] ?? 0
                          }}</strong></span
                        >
                      </div>
                    </div>
                  </button>

                  <!-- Rank Control Buttons (1-5 for Q/W/E, 1-3 for R) -->
                  <div
                    class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/80 pt-2"
                  >
                    <span class="text-xs uppercase tracking-wider text-slate-400 font-bold"
                      >Rank</span
                    >
                    <fieldset
                      :aria-label="`${['Q', 'W', 'E', 'R'][idx]} rank`"
                      class="flex items-center gap-1.5 border-0 p-0 m-0"
                    >
                      <button
                        v-for="r in idx === 3 ? 3 : 5"
                        :key="r"
                        type="button"
                        :aria-label="`Set ${['Q', 'W', 'E', 'R'][idx]} rank to ${r}`"
                        :aria-pressed="getSpellRank(idx) === r"
                        @click="setSpellRank(idx, r)"
                        :class="[
                          'min-h-8 min-w-8 px-2 rounded text-xs font-bold font-mono transition-all flex items-center justify-center cursor-pointer',
                          getSpellRank(idx) === r
                            ? 'bg-cyan-500 text-slate-950 font-black shadow-sm scale-105'
                            : r <= getSpellRank(idx)
                              ? 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
                              : 'bg-slate-900/80 text-slate-400 hover:bg-slate-800',
                        ]"
                      >
                        {{ r }}
                      </button>
                    </fieldset>
                  </div>
                </div>
              </div>

              <!-- RIGHT COLUMN: Detailed Ability Card -->
              <div class="flex flex-col justify-start min-w-0">
                <!-- If Passive is selected -->
                <template v-if="selectedSpellIndex === 'passive'">
                  <div class="flex flex-col gap-2.5">
                    <div class="flex items-center gap-2 border-b border-slate-900/50 pb-2">
                      <span
                        class="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider"
                        >Passive</span
                      >
                      <h3 class="type-heading font-bold text-white leading-tight">
                        {{ activeChampion?.passive.name }}
                      </h3>
                    </div>
                    <p
                      v-if="activeChampion"
                      class="text-sm text-slate-200 leading-relaxed max-w-[65ch] text-start"
                      v-html="
                        interpolatePassiveDescription(
                          activeChampion.passive,
                          activeLevel,
                          activeCustomizerStats,
                          activeChampion.id,
                          activeCustomizerSlot?.role,
                        )
                      "
                    ></p>
                  </div>
                </template>

                <!-- If active spell is selected -->
                <template
                  v-else-if="
                    typeof selectedSpellIndex === 'number' &&
                    activeChampion?.spells[selectedSpellIndex]
                  "
                >
                  <div class="flex flex-col gap-3">
                    <div
                      class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/50 pb-2.5"
                    >
                      <div class="flex items-center gap-2">
                        <span
                          class="text-xs text-cyan-400 font-mono font-bold uppercase tracking-wider"
                        >
                          {{ ['Q', 'W', 'E', 'R'][selectedSpellIndex] }}
                        </span>
                        <h3 class="type-heading font-bold text-white leading-tight">
                          {{ activeChampion?.spells[selectedSpellIndex]?.name }}
                        </h3>
                      </div>

                      <!-- Cooldown & Cost Details -->
                      <div
                        class="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-400 font-mono"
                      >
                        <span v-if="activeChampion?.spells[selectedSpellIndex]?.cooldown">
                          CD:
                          <span class="text-rose-400 font-semibold">
                            {{
                              activeChampion?.spells[selectedSpellIndex]?.cooldown?.[
                                getSpellRank(selectedSpellIndex) - 1
                              ]
                            }}s
                          </span>
                          <span v-if="getSpellHaste(selectedSpellIndex) > 0" class="text-slate-400">
                            →
                            <span class="text-cyan-400 font-semibold">
                              {{
                                Math.round(
                                  (activeChampion?.spells[selectedSpellIndex]?.cooldown?.[
                                    getSpellRank(selectedSpellIndex) - 1
                                  ] ?? 0) *
                                    (100 / (100 + getSpellHaste(selectedSpellIndex))) *
                                    10,
                                ) / 10
                              }}s
                            </span>
                            <span class="text-xs">
                              ({{ getSpellHaste(selectedSpellIndex) }} AH)</span
                            >
                          </span>
                        </span>

                        <span v-if="activeChampion?.spells[selectedSpellIndex]?.cost">
                          Cost:
                          <span class="text-cyan-300 font-semibold">
                            {{
                              activeChampion?.spells[selectedSpellIndex]?.cost?.[
                                getSpellRank(selectedSpellIndex) - 1
                              ]
                            }}
                          </span>
                          {{ activeChampion?.partype || 'Mana' }}
                        </span>

                        <span
                          class="bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs px-2 py-0.5 rounded font-mono font-bold"
                        >
                          Rank {{ getSpellRank(selectedSpellIndex) }}/{{
                            selectedSpellIndex === 3 ? 3 : 5
                          }}
                        </span>
                      </div>
                    </div>

                    <p
                      v-if="activeChampion && typeof selectedSpellIndex === 'number'"
                      class="text-sm text-slate-200 leading-relaxed max-w-[65ch] text-start"
                      v-html="
                        interpolateSpellTooltip(
                          activeChampion.spells[selectedSpellIndex],
                          activeLevel,
                          activeCustomizerStats,
                          activeChampion.id,
                        )
                      "
                    ></p>
                  </div>
                </template>
              </div>
            </div>
          </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { formatTooltipTags, getChampionPassiveUrl, getChampionSpellUrl } from '@/data/championService'
import type { calculateStats } from '@/engine/formulas/draftService'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'
import type { ChampionPassive, ChampionSpells } from '@/types'

const props = defineProps<{
  stats: ReturnType<typeof calculateStats>
}>()

const draftStore = useDraftStore()
const { activeCustomizerSlot } = storeToRefs(draftStore)
const { setSpellRank } = draftStore

const ddragonStore = useDDragonStore()
const { spellFormulasData } = storeToRefs(ddragonStore)

const activeCustomizerStats = computed(() => props.stats)
const activeLevel = computed(() => activeCustomizerSlot.value?.level ?? 1)
const activeChampion = computed(() => activeCustomizerSlot.value?.champion || null)

const selectedSpellIndex = ref<number | 'passive'>('passive')

watch(
  () => activeCustomizerSlot.value?.champion?.id,
  () => {
    selectedSpellIndex.value = 'passive'
  },
)


const getSpellRank = (spellIdx: number): number => {
  if (!activeCustomizerSlot.value) { return 1 }
  if (!activeCustomizerSlot.value.spellRanks) {
    activeCustomizerSlot.value.spellRanks = { q: 1, w: 1, e: 1, r: 1 }
  }
  const ranks = activeCustomizerSlot.value.spellRanks
  const keys: ('q' | 'w' | 'e' | 'r')[] = ['q', 'w', 'e', 'r']
  const key = keys[spellIdx] || 'q'
  return ranks[key] ?? 1
}

const getSpellHaste = (spellIdx: number): number => {
  if (!activeCustomizerStats.value) { return 0 }
  const baseHaste = activeCustomizerStats.value.abilityHaste.total || 0
  const basicHaste = activeCustomizerStats.value.abilityHaste.basicAbilityHaste || 0
  if (spellIdx === 3) {
    const hasUltimateHunter = [
      activeCustomizerSlot.value?.primaryRune1,
      activeCustomizerSlot.value?.primaryRune2,
      activeCustomizerSlot.value?.primaryRune3,
      activeCustomizerSlot.value?.secondaryRune1,
      activeCustomizerSlot.value?.secondaryRune2,
    ].some((r) => r?.key === 'UltimateHunter')
    return baseHaste + (hasUltimateHunter ? 31 : 0)
  }
  return baseHaste + basicHaste
}

const HOT_KEY_RE = /(^|_)hot($|_)/u
const SPELL_LOC_PREFIX_RE = /^\{\{\s*Spell_/iu
const CALC_PREFIX_RE = /^calc_/u
const EF_INDEX_RE = /^[ef]([0-9]+)$/iu

const getStatValue = (
  stats: ReturnType<typeof calculateStats> | null | undefined,
  statKey: string,
): number => {
  if (!stats) { return 0 }
  switch (statKey) {
    case 'totalAp':
      return stats.ap?.total || 0
    case 'bonusAd':
      return stats.ad?.bonus || 0
    case 'totalAd':
      return stats.ad?.total || 0
    case 'bonusHp':
      return stats.hp?.bonus || 0
    case 'totalHp':
      return stats.hp?.total || 0
    case 'healShieldPower':
      return stats.healShieldPower?.total || 0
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
  if (tagShieldRegex.test(rawTooltip)) { return 'shield' }
  if (tagHealingRegex.test(rawTooltip)) { return 'heal' }

  if (k.includes('shield') || k.includes('shielding')) { return 'shield' }
  const withoutHealth = k.replace(/health/gu, '')
  if (withoutHealth.includes('heal') || withoutHealth.includes('healing')) { return 'heal' }
  if (HOT_KEY_RE.test(k) || k.startsWith('totalhot') || k.includes('hotheal')) { return 'heal' }

  return false
}

const interpolateSpellTooltip = (
  spell: ChampionSpells | Record<string, unknown> | undefined | null,
  _lvl: number,
  stats: ReturnType<typeof calculateStats> | null | undefined,
  champId: string,
): string => {
  if (!spell) { return '' }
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

  const spellIdx =
    activeCustomizerSlot.value?.champion?.spells.findIndex((s) => s.id === sp.id) ?? 0
  const rank = getSpellRank(spellIdx)

  const champFormulas =
    spellFormulasData.value[champId] || spellFormulasData.value[champId.toLowerCase()]
  const spellConfig = (champFormulas ? champFormulas[sp.id] : null) as Record<
    string,
    unknown
  > | null

  // Find all {{ placeholder }} occurrences in the tooltip
  const placeholdersInTooltip = Array.from(tooltip.matchAll(/\{\{\s*([^}]+?)\s*\}\}/gu))

  for (const match of placeholdersInTooltip) {
    const rawPlaceholder = match[1]?.trim()
    if (!rawPlaceholder) { continue }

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
        if (multVal < 0) { isNegativeMultiplier = true }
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
          if (isNegativeMultiplier) { val = Math.abs(val) }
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
          if (isNegativeMultiplier) { base = Math.abs(base) }

          const scalings =
            ((config as Record<string, unknown>)['scalings'] as Array<{
              ratio: number | number[]
              stat: string
            }>) || []
          const dmgType = ((config as Record<string, unknown>)['type'] as string) || ''

          let colorClass = 'text-slate-200'
          if (dmgType === 'magic') { colorClass = 'text-cyan-400' }
          else if (dmgType === 'physical') { colorClass = 'text-orange-400' }
          else if (dmgType === 'true') { colorClass = 'text-white font-bold' }
          else if (dmgType === 'cc' || dmgType === 'status') { colorClass = 'text-purple-400' }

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
              if (isNegativeMultiplier) { ratioPct = Math.abs(ratioPct) }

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
            if (isNegativeMultiplier) { totalValue = Math.abs(totalValue) }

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
          if (isNegativeMultiplier) { val = Math.abs(val) }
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
            if (isNegativeMultiplier) { val = Math.abs(val) }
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
          if (varMatch['link'] === 'bonusattackdamage') { stat = 'bonusAd' }
          else if (varMatch['link'] === 'attackdamage') { stat = 'totalAd' }
          else if (varMatch['link'] === 'bonushealth') { stat = 'bonusHp' }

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
          if (effectType === 'shield') { colorClass = 'text-slate-100 font-semibold' }
          else if (effectType === 'heal') { colorClass = 'text-emerald-400 font-semibold' }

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

  return tooltip
}

const getExtrapolatedValueAtLevel = (arr: number[], targetLvl: number): number => {
  if (!arr || arr.length === 0) { return 0 }
  if (targetLvl <= arr.length) { return arr[targetLvl - 1] ?? arr.at(-1) ?? 0 }
  if (arr.length === 1) { return arr[0] ?? 0 }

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
const interpolatePassiveDescription = (
  passive: ChampionPassive | Record<string, unknown>,
  lvl: number,
  stats: ReturnType<typeof calculateStats> | null,
  champId: string,
  role?: string,
): string => {
  if (!passive) { return '' }
  let text = (passive as { description?: string })?.description || ''

  // Format all Riot HTML tags with vibrant Tailwind classes
  text = formatTooltipTags(text)

  const champFormulas = spellFormulasData.value[champId]
  if (champFormulas?.['passive']) {
    const passiveConfig = champFormulas['passive'] as Record<string, unknown>
    const statItems: string[] = []

    for (const [key, config] of Object.entries(passiveConfig)) {
      if (key.startsWith('{')) { continue }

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
          (!((((((isCooldown ||
          isRatio ) ||
          keyLower.includes('damage') ) ||
          keyLower.includes('timer') ) ||
          keyLower.includes('vamp') ) ||
          keyLower.includes('delay') ) ||
          keyLower.includes('cooldown') ) &&
          (keyLower.includes('shield') ||
            keyLower.replace(/health/gu, '').includes('heal') ||
            keyLower.replace(/health/gu, '').includes('healing') ||
            keyLower.startsWith('totalhot')) &&
          (stats?.healShieldPower?.total || 0) > 0
            ? 1 + (stats?.healShieldPower?.total || 0) / 100
            : 1)

        const isPassiveShieldOrHeal =
          !((((((isCooldown ||
          isRatio ) ||
          keyLower.includes('damage') ) ||
          keyLower.includes('timer') ) ||
          keyLower.includes('vamp') ) ||
          keyLower.includes('delay') ) ||
          keyLower.includes('cooldown') ) &&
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
          if (isPct) { return Math.round(num * 100) / 100 }
          return Math.round(num * 100) / 100
        }

        displayVal = formatNumber(displayVal, isRatio)
        const formattedBase = formatNumber(
          isRatio && base <= 1.05 && base > 0 ? base * 100 : base,
          isRatio,
        )

        let colorClass = 'text-cyan-400'
        if (dmgType === 'physical') { colorClass = 'text-orange-400' }
        else if (dmgType === 'true') { colorClass = 'text-white font-bold' }
        else if (dmgType === 'cc' || dmgType === 'status') { colorClass = 'text-purple-400' }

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
      text += `<br /><div class="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-mono"><span class="text-amber-400/90 font-bold">Lv. ${lvl}:</span> ${statItems.join(' <span class="text-slate-700">|</span> ')}</div>`
    }
  }

  return text
}
</script>
