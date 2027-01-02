<template>
  <div class="flex-1 flex flex-col w-full">
    <div
      v-if="ddragon.isLoading && ddragon.allItems.length === 0"
      data-testid="bloodletter-loading"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-white/[0.08] bg-[#101624]/90 px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm text-slate-300"
      >
        <progress aria-label="Loading item data" class="w-24 h-1.5 accent-rose-400 shrink-0"></progress>
        <span>Loading item icons and data...</span>
      </div>
    </div>
    <div
      v-else-if="!ddragon.isLoading && !ddragon.error && ddragon.allItems.length === 0"
      data-testid="bloodletter-empty"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-2.5 text-xs sm:text-sm text-slate-400"
      >
        Item icons are currently unavailable; calculations remain active.
      </div>
    </div>

    <div
      data-testid="bloodletter-view"
      class="study-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
    >
    <BloodletterControlRail
      :form="form"
      :analysis="analysis"
      :active-role-config="activeRoleConfig"
      :item-icons="itemIcons"
    />

    <BloodletterComparisonCards
      :analysis="analysis"
      :active-role-config="activeRoleConfig"
      :form="form"
      :item-icons="itemIcons"
      :item-label="itemLabel"
      :short-item-label="shortItemLabel"
      :item-badge-class="itemBadgeClass"
    />

    <BloodletterCrossoverChart
      :pen-curves="penCurves"
      :analysis="analysis"
      :active-role-config="activeRoleConfig"
      :form="form"
      :short-item-label="shortItemLabel"
      :item-badge-class="itemBadgeClass"
    />

    <BloodletterDecisionMatrix
      :decision-matrix="decisionMatrix"
      :form="form"
      :select-matrix-scenario="selectMatrixScenario"
      :short-item-label="shortItemLabel"
      :matrix-cell-class="matrixCellClass"
    />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import BloodletterComparisonCards from '@/components/studies/bloodletter/BloodletterComparisonCards.vue'
import BloodletterControlRail from '@/components/studies/bloodletter/BloodletterControlRail.vue'
import BloodletterCrossoverChart from '@/components/studies/bloodletter/BloodletterCrossoverChart.vue'
import BloodletterDecisionMatrix from '@/components/studies/bloodletter/BloodletterDecisionMatrix.vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  type BloodletterInput,
  type BloodletterRecommendedItem,
  computeBloodletterAnalysis,
} from '@/engine/studies/bloodletter/analysis'
import { BLOODLETTER_ROLE_CONFIGS } from '@/engine/studies/bloodletter/constants'
import {
  computePenComparisonCurves,
  computePenDecisionMatrix,
} from '@/engine/studies/bloodletter/sweeps'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const form = reactive<BloodletterInput>({
  targetMr: 100,
  currentAp: 250,
  baseMagicDamage: 1000,
  vileDecayStacks: 4,
  alliedApSources: 1,
  fightDurationSec: 6,
  spellHitRatePct: 80,
  baseAbilityHaste: 30,
  flatMagicPen: 12,
  alliesHavePctPen: false,
  allyHasBloodletter: false,
  championRole: 'frontline_aura',
  includeUtilityValue: true,
})

const activeRoleConfig = computed(
  () => BLOODLETTER_ROLE_CONFIGS[form.championRole ?? 'frontline_aura'],
)

const analysis = computed(() => computeBloodletterAnalysis(form))
const penCurves = computed(() => computePenComparisonCurves(form))
const decisionMatrix = computed(() => computePenDecisionMatrix(form))

const selectMatrixScenario = (alliedAp: number, mr: number) => {
  form.alliedApSources = alliedAp
  form.targetMr = mr
}

const itemLabel = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return "Bloodletter's Curse" }
  if (item === 'CRYPTBLOOM') { return 'Cryptbloom' }
  return 'Void Staff'
}

const shortItemLabel = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'Bloodletter' }
  if (item === 'CRYPTBLOOM') { return 'Cryptbloom' }
  return 'Void Staff'
}

const itemBadgeClass = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'bg-rose-500/20 text-rose-200 ring-rose-400/50' }
  if (item === 'CRYPTBLOOM') { return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50' }
  return 'bg-purple-500/20 text-purple-200 ring-purple-400/50'
}

const matrixCellClass = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'bg-rose-500/15 border-rose-400/45 text-rose-200' }
  if (item === 'CRYPTBLOOM') { return 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200' }
  return 'bg-purple-500/15 border-purple-400/45 text-purple-200'
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed(() => ({
  bloodletter: findItemIcon('8010', 'bloodletter'),
  voidStaff: findItemIcon('3135', 'void staff'),
  cryptbloom: findItemIcon('3137', 'cryptbloom'),
}))
</script>
