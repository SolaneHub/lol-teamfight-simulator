<template>
  <div class="flex-1 flex flex-col w-full">
    <div
      v-if="ddragon.isLoading && ddragon.allItems.length === 0"
      data-testid="armor-pen-loading"
      role="status"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-white/[0.08] bg-[#101624]/90 px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm text-slate-300"
      >
        <progress aria-label="Loading item data" class="w-24 h-1.5 accent-amber-400 shrink-0"></progress>
        <span>Loading item icons and data...</span>
      </div>
    </div>
    <div
      v-else-if="!ddragon.isLoading && !ddragon.error && ddragon.allItems.length === 0"
      data-testid="armor-pen-empty"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-2.5 text-xs sm:text-sm text-slate-400"
      >
        Item icons are currently unavailable; calculations remain active.
      </div>
    </div>

    <div
      data-testid="armor-pen-view"
      class="study-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
    >
    <ArmorPenControlsRail :form="form" :analysis="analysis" :item-icons="itemIcons" />

    <ArmorPenComparisonCards
      :form="form"
      :analysis="analysis"
      :item-icons="itemIcons"
      :item-label="itemLabel"
      :short-item-label="shortItemLabel"
      :item-badge-class="itemBadgeClass"
    />

    <ArmorPenCrossoverChart
      :form="form"
      :analysis="analysis"
      :curves="curves"
      :chart-armor-ticks="chartArmorTicks"
      :chart-armor-grid-ticks="chartArmorGridTicks"
    />

    <ArmorPenDecisionMatrix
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
import { computed, reactive } from 'vue'
import ArmorPenComparisonCards from '@/components/studies/armorPen/ArmorPenComparisonCards.vue'
import ArmorPenControlsRail from '@/components/studies/armorPen/ArmorPenControlsRail.vue'
import ArmorPenCrossoverChart from '@/components/studies/armorPen/ArmorPenCrossoverChart.vue'
import ArmorPenDecisionMatrix from '@/components/studies/armorPen/ArmorPenDecisionMatrix.vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  type ArmorPenInput,
  type ArmorPenRecommendedItem,
  computeArmorPenAnalysis,
  computeArmorPenComparisonCurves,
  computeArmorPenDecisionMatrix,
  mapArmorToChartX,
} from '@/engine/studies/armorPenMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const chartArmorTicks = [40, 100, 165, 235, 300].map((armor) => ({
  armor,
  x: mapArmorToChartX(armor),
  anchor: armor === 40 ? 'start' : armor === 300 ? 'end' : 'middle',
  edge: armor === 40 || armor === 300,
}))
const chartArmorGridTicks = chartArmorTicks.filter((t) => !t.edge)

const form = reactive<ArmorPenInput>({
  currentAd: 220,
  existingCritPct: 50,
  hasInfinityEdge: true,
  targetArmor: 120,
  targetBonusHp: 500,
  attackCount: 6,
  equalizeGold: true,
  allyHasGrievousWounds: false,
  includeCollectorExecute: true,
})

const analysis = computed(() => computeArmorPenAnalysis(form))
const curves = computed(() => computeArmorPenComparisonCurves(form))
const decisionMatrix = computed(() => computeArmorPenDecisionMatrix(form))

const selectMatrixScenario = (bonusHp: number, armor: number) => {
  form.targetBonusHp = bonusHp
  form.targetArmor = armor
}

const itemLabel = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') { return "Lord Dominik's Regards" }
  if (item === 'COLLECTOR') { return 'The Collector' }
  return 'Mortal Reminder'
}

const shortItemLabel = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') { return 'LDR' }
  if (item === 'COLLECTOR') { return 'Collector' }
  return 'Mortal'
}

const itemBadgeClass = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') { return 'bg-sky-500/20 text-sky-200 ring-sky-400/50' }
  if (item === 'COLLECTOR') { return 'bg-amber-500/20 text-amber-200 ring-amber-400/50' }
  return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50'
}

const matrixCellClass = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') { return 'bg-sky-500/15 border-sky-400/45 text-sky-200' }
  if (item === 'COLLECTOR') { return 'bg-amber-500/15 border-amber-400/45 text-amber-200' }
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
  ldr: findItemIcon('3036', 'dominik'),
  collector: findItemIcon('6676', 'collector'),
  mortal: findItemIcon('3033', 'mortal reminder'),
}))
</script>
