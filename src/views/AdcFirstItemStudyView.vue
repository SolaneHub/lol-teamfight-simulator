<template>
  <div class="flex-1 flex flex-col w-full">
    <div
      v-if="ddragon.isLoading && ddragon.allItems.length === 0"
      data-testid="adc-first-item-loading"
      role="status"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-white/[0.08] bg-[#101624]/90 px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm text-slate-300"
      >
        <progress aria-label="Loading item data" class="w-24 h-1.5 accent-violet-400 shrink-0"></progress>
        <span>Loading item icons and data...</span>
      </div>
    </div>
    <div
      v-else-if="!ddragon.isLoading && !ddragon.error && ddragon.allItems.length === 0"
      data-testid="adc-first-item-empty"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-2.5 text-xs sm:text-sm text-slate-400"
      >
        Item icons are currently unavailable; calculations remain active.
      </div>
    </div>

    <div
      data-testid="adc-first-item-view"
      class="study-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
    >
    <AdcStudyControlsRail
      :form="form"
      :analysis="analysis"
      :item-icons="itemIcons"
      :switch-mode="switchMode"
      :build-stage-presets="BUILD_STAGE_PRESETS"
      :active-stage-id="activeStageId"
      :apply-stage-preset="applyStagePreset"
    />

    <AdcStudyComparisonCards
      :form="form"
      :analysis="analysis"
      :item-icons="itemIcons"
      :item-label="itemLabel"
      :item-badge-class="itemBadgeClass"
    />

    <AdcStudyCrossoverChart
      :form="form"
      :analysis="analysis"
      :curves="curves"
      :chart-hp-ticks="chartHpTicks"
      :chart-hp-grid-ticks="chartHpGridTicks"
    />

    <AdcStudyDecisionMatrix
      :form="form"
      :decision-matrix="decisionMatrix"
      :select-matrix-scenario="selectMatrixScenario"
      :short-item-label="shortItemLabel"
      :matrix-cell-class="matrixCellClass"
    />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AdcStudyComparisonCards from '@/components/studies/adc/AdcStudyComparisonCards.vue'
import AdcStudyControlsRail from '@/components/studies/adc/AdcStudyControlsRail.vue'
import AdcStudyCrossoverChart from '@/components/studies/adc/AdcStudyCrossoverChart.vue'
import AdcStudyDecisionMatrix from '@/components/studies/adc/AdcStudyDecisionMatrix.vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  type AdcFirstItemId,
  type AdcFirstItemInput,
  type AdcStudyMode,
  computeAdcFirstItemAnalysis,
  computeAdcFirstItemCurves,
  computeAdcFirstItemDecisionMatrix,
  mapHpToChartX,
} from '@/engine/studies/adcFirstItemMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

interface StagePreset {
  id: 'first' | 'two_ie' | 'three_pen'
  label: string
  sub: string
  level: number
  baseAd: number
  existingBonusAsPct: number
  existingCritPct: number
  hasInfinityEdge: boolean
  armorPenPct: number
  yunTalStacked: boolean
}

const BUILD_STAGE_PRESETS: readonly StagePreset[] = [
  {
    id: 'first',
    label: '1st Item',
    sub: 'Lv9 · 0% Pen',
    level: 9,
    baseAd: 95,
    existingBonusAsPct: 35,
    existingCritPct: 0,
    hasInfinityEdge: false,
    armorPenPct: 0,
    yunTalStacked: false,
  },
  {
    id: 'two_ie',
    label: '2 Items + IE',
    sub: 'Lv13 · Crit',
    level: 13,
    baseAd: 170,
    existingBonusAsPct: 45,
    existingCritPct: 25,
    hasInfinityEdge: true,
    armorPenPct: 0,
    yunTalStacked: true,
  },
  {
    id: 'three_pen',
    label: '3 Items + Pen',
    sub: 'Lv15 · 30%',
    level: 15,
    baseAd: 220,
    existingBonusAsPct: 55,
    existingCritPct: 50,
    hasInfinityEdge: true,
    armorPenPct: 30,
    yunTalStacked: true,
  },
] as const

const activeStageId = ref<StagePreset['id']>('two_ie')

const form = reactive<AdcFirstItemInput>({
  mode: 'two_item_core',
  championLevel: 13,
  baseAd: 105,
  existingBonusAsPct: 40,
  existingCritPct: 0,
  hasInfinityEdge: false,
  armorPenPct: 0,
  yunTalStacked: true,
  isRanged: true,
  targetMaxHp: 2600,
  targetArmor: 120,
  fightDurationSec: 6,
})

const switchMode = (mode: AdcStudyMode) => {
  form.mode = mode
  if (mode === 'two_item_core') {
    activeStageId.value = 'two_ie'
    form.championLevel = 13
    form.baseAd = 105
    form.existingBonusAsPct = 40
    form.existingCritPct = 0
    form.armorPenPct = 0
    form.yunTalStacked = true
  } else {
    activeStageId.value = 'first'
    form.championLevel = 9
    form.baseAd = 95
    form.existingBonusAsPct = 35
    form.existingCritPct = 0
    form.hasInfinityEdge = false
    form.armorPenPct = 0
    form.yunTalStacked = false
  }
}

const applyStagePreset = (stage: StagePreset) => {
  activeStageId.value = stage.id
  form.championLevel = stage.level
  form.baseAd = form.mode === 'two_item_core' ? (stage.id === 'three_pen' ? 145 : 105) : stage.baseAd
  form.existingBonusAsPct = stage.existingBonusAsPct
  form.existingCritPct = form.mode === 'two_item_core' ? (stage.id === 'three_pen' ? 25 : 0) : stage.existingCritPct
  form.hasInfinityEdge = stage.hasInfinityEdge
  form.armorPenPct = stage.armorPenPct
  form.yunTalStacked = stage.yunTalStacked
}

const chartHpTicks = [1600, 2400, 3300, 4200, 5000].map((hp) => ({
  hp,
  x: mapHpToChartX(hp),
  anchor: hp === 1600 ? 'start' : hp === 5000 ? 'end' : 'middle',
  edge: hp === 1600 || hp === 5000,
}))
const chartHpGridTicks = chartHpTicks.filter((t) => !t.edge)

const analysis = computed(() => computeAdcFirstItemAnalysis(form))
const curves = computed(() => computeAdcFirstItemCurves(form))
const decisionMatrix = computed(() => computeAdcFirstItemDecisionMatrix(form))

const selectMatrixScenario = (maxHp: number, armor: number) => {
  form.targetMaxHp = maxHp
  form.targetArmor = armor
}

const itemLabel = (item: AdcFirstItemId): string => {
  if (form.mode === 'two_item_core') {
    if (item === 'YUN_TAL') { return 'Yun Tal + Infinity Edge' }
    if (item === 'KRAKEN') { return 'Kraken + BotRK' }
    return 'BotRK + Infinity Edge'
  }
  if (item === 'YUN_TAL') { return 'Yun Tal Wildarrows' }
  if (item === 'KRAKEN') { return 'Kraken Slayer' }
  return 'Blade of the Ruined King'
}

const shortItemLabel = (item: AdcFirstItemId): string => {
  if (form.mode === 'two_item_core') {
    if (item === 'YUN_TAL') { return 'YT + IE' }
    if (item === 'KRAKEN') { return 'Kr + BotRK' }
    return 'BotRK + IE'
  }
  if (item === 'YUN_TAL') { return 'Yun Tal' }
  if (item === 'KRAKEN') { return 'Kraken' }
  return 'BotRK'
}

const itemBadgeClass = (item: AdcFirstItemId): string => {
  if (item === 'YUN_TAL') { return 'bg-violet-500/20 text-violet-200 ring-violet-400/50' }
  if (item === 'KRAKEN') { return 'bg-sky-500/20 text-sky-200 ring-sky-400/50' }
  return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50'
}

const matrixCellClass = (item: AdcFirstItemId): string => {
  if (item === 'YUN_TAL') { return 'bg-violet-500/15 border-violet-400/45 text-violet-200' }
  if (item === 'KRAKEN') { return 'bg-sky-500/15 border-sky-400/45 text-sky-200' }
  return 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed(() => ({
  yunTal: findItemIcon('3032', 'yun tal'),
  kraken: findItemIcon('6672', 'kraken slayer'),
  botrk: findItemIcon('3153', 'ruined king'),
}))
</script>
