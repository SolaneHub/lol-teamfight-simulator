<template>
  <div
    class="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 py-4 sm:py-6 px-2.5 sm:px-4 xl:px-3 w-full max-w-none"
  >
    <!-- LEFT COLUMN: Blue Team (5 slots) -->
    <div class="xl:col-span-3">
      <TeamDraftPanel side="blue" mode="customizer" />
    </div>

    <!-- CENTER COLUMN: Active Workbench (6 cols) -->
    <div class="xl:col-span-6 flex flex-col gap-5 sm:gap-6 px-0 sm:px-2 min-w-0">
      <!-- Workbench Card -->
      <div
        v-if="activeCustomizerSlot"
        class="bg-[#131926] border border-slate-800 rounded-xl overflow-hidden shadow-xl flex flex-col"
      >
        <!-- Workbench Header with Champion Splash -->
        <div class="relative min-h-44 flex items-end p-4 sm:p-6 border-b border-slate-800">
          <img
            :src="getChampionSplashUrl(activeCustomizerSlot.champion?.id || '')"
            alt=""
            width="1215"
            height="717"
            fetchpriority="high"
            :class="[
              'absolute inset-0 w-full h-full object-cover select-none pointer-events-none brightness-50',
              activeCustomizerSlot.side === 'blue' ? '-scale-x-100' : '',
            ]"
            :style="{
              objectPosition: getChampionPosition(activeCustomizerSlot.champion?.id || ''),
            }"
          />
          <div
            aria-hidden="true"
            class="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-950/40 to-transparent"
          ></div>

          <div
            class="relative z-10 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 w-full"
          >
            <!-- Square Portrait -->
            <img
              :src="getChampionIconUrl(activeCustomizerSlot.champion)"
              :alt="activeCustomizerSlot.champion?.name || ''"
              width="64"
              height="64"
              class="h-14 w-14 sm:h-16 sm:w-16 rounded-lg border border-slate-700 shadow-md object-cover select-none shrink-0"
            />
            <div class="min-w-0">
              <h1 class="type-display font-bold text-white tracking-wide mb-1.5">
                {{ activeCustomizerSlot.champion?.name }}
              </h1>
              <div class="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                <span
                  :class="[
                    'text-xs sm:text-sm px-2.5 py-0.5 rounded border uppercase tracking-wider font-semibold',
                    activeCustomizerSlot.side === 'blue'
                      ? 'bg-sky-950 text-sky-400 border-sky-900/30'
                      : 'bg-rose-950 text-rose-400 border-rose-900/30',
                  ]"
                >
                  {{ activeCustomizerSlot.side === 'blue' ? 'Blue Team' : 'Red Team' }} -
                  {{ activeCustomizerSlot.role }}
                </span>

                <!-- Mid Lane Quest Toggle -->
                <button
                  v-if="activeCustomizerSlot.role === 'Mid'"
                  type="button"
                  :aria-pressed="activeCustomizerSlot.questCompleted"
                  @click="toggleQuestCompleted"
                  :class="[
                    'text-xs sm:text-sm px-2.5 py-1 rounded-md font-semibold border flex items-center gap-1.5 transition-all cursor-pointer',
                    activeCustomizerSlot.questCompleted
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.25)]'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-slate-100 hover:border-slate-500',
                  ]"
                  :title="
                    activeCustomizerSlot.questCompleted
                      ? 'Mid Quest completed (+8% Bonus AD & +8% AP active). Click to toggle.'
                      : 'Click to complete Mid Quest (+8% Bonus AD & +8% AP).'
                  "
                >
                  <span aria-hidden="true">⚔️</span>
                  <span>Mid Quest:</span>
                  <span
                    :class="
                      activeCustomizerSlot.questCompleted
                        ? 'text-amber-300 font-bold'
                        : 'text-slate-400'
                    "
                  >
                    {{
                      activeCustomizerSlot.questCompleted ? 'COMPLETED (+8% AD/AP)' : 'INCOMPLETE'
                    }}
                  </span>
                </button>

                <!-- Change / Clear Champion button -->
                <button
                  type="button"
                  @click="unassignSlot(activeCustomizerSlot)"
                  class="text-xs sm:text-sm px-2.5 py-1 rounded-md font-bold border border-rose-800/80 bg-rose-950/60 text-rose-300 hover:bg-rose-900 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                  title="Remove champion to pick a new one"
                >
                  <span aria-hidden="true" class="font-black">✕</span>
                  <span>Change Champion</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <BuildWorkbenchPanel
          @open-rune-builder="openRuneBuilder"
          @open-item-picker="openItemPicker"
          @show-rune-tooltip="showRuneTooltip"
          @hide-rune-tooltip="hideRuneTooltip"
          @show-item-tooltip="showItemTooltip"
          @hide-item-tooltip="hideItemTooltip"
        >
          <AbilityKitInspector v-if="activeCustomizerStats" :stats="activeCustomizerStats" />

          <!-- Real-Time Computed Stats Table -->
          <StatsTable :active-customizer-stats="activeCustomizerStats" />
        </BuildWorkbenchPanel>
      </div>

      <!-- If selected slot has NO champion: SHOW CHAMPION SELECTION GRID -->
      <ChampionSelectionGrid v-else />
    </div>

    <!-- RIGHT COLUMN: Red Team (5 slots) -->
    <div class="xl:col-span-3">
      <TeamDraftPanel side="red" mode="customizer" />
    </div>

    <!-- RUNE BUILDER INTERACTIVE MODAL -->
    <RuneBuilderModal
      v-if="isRuneBuilderOpen"
      :is-open="isRuneBuilderOpen"
      @close="isRuneBuilderOpen = false"
    />

    <!-- ITEM SELECTOR MODAL -->
    <ItemSelectorModal
      v-if="isItemPickerOpen"
      :is-open="isItemPickerOpen"
      :slot-idx="itemPickerSlotIndex"
      @close="isItemPickerOpen = false"
    />

    <!-- FLOATING RUNE TOOLTIP -->
    <RuneTooltip :rune="hoveredRune" :mouse-pos="mousePos" />

    <!-- FLOATING ITEM TOOLTIP -->
    <ItemTooltip :item="hoveredItem" :mouse-pos="mousePos" />
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref } from 'vue'
import AbilityKitInspector from '@/components/customizer/AbilityKitInspector.vue'
import BuildWorkbenchPanel from '@/components/customizer/BuildWorkbenchPanel.vue'
import ChampionSelectionGrid from '@/components/customizer/ChampionSelectionGrid.vue'
import ItemSelectorModal from '@/components/customizer/ItemSelectorModal.vue'
import ItemTooltip from '@/components/customizer/ItemTooltip.vue'
import RuneBuilderModal from '@/components/customizer/RuneBuilderModal.vue'
import RuneTooltip from '@/components/customizer/RuneTooltip.vue'
import StatsTable from '@/components/customizer/StatsTable.vue'
import TeamDraftPanel from '@/components/draft/TeamDraftPanel.vue'
import { getChampionIconUrl, getChampionPosition, getChampionSplashUrl } from '@/data/championService'
import { calculateStats } from '@/engine/formulas/draftService'
import { useDraftStore } from '@/stores/draft'
import type { Item, Rune, RuneKeystone } from '@/types'

const draftStore = useDraftStore()
const { activeCustomizerSlot, blueDraft, redDraft, selectedSlotId } = storeToRefs(draftStore)
const { unassignSlot, toggleQuestCompleted } = draftStore

onMounted(() => {
  if (!activeCustomizerSlot.value) {
    const current = [...blueDraft.value, ...redDraft.value].find(
      (s) => s.id === selectedSlotId.value,
    )
    if (current?.champion) {
      activeCustomizerSlot.value = current
    } else if (!selectedSlotId.value) {
      selectedSlotId.value = 1
    }
  }
})

const hoveredRune = ref<Rune | RuneKeystone | Record<string, unknown> | null>(null)
const hoveredItem = ref<Item | null>(null)
const mousePos = ref({ x: 0, y: 0 })

const shardInfoMap: Record<string, { name: string; icon: string; category: string; desc: string }> =
  {
    Adaptive: {
      name: 'Adaptive Force',
      icon: 'images/runes/stat-shards/adaptive.png',
      category: 'Shard',
      desc: 'Gain 9 Adaptive Force (5.4 Attack Damage or 9 Ability Power).',
    },
    AttackSpeed: {
      name: 'Attack Speed',
      icon: 'images/runes/stat-shards/attack-speed.png',
      category: 'Shard',
      desc: 'Gain 10% Attack Speed.',
    },
    AbilityHaste: {
      name: 'Ability Haste',
      icon: 'images/runes/stat-shards/ability-haste.png',
      category: 'Shard',
      desc: 'Gain 8 Ability Haste.',
    },
    MoveSpeed: {
      name: 'Move Speed',
      icon: 'images/runes/stat-shards/move-speed.png',
      category: 'Shard',
      desc: 'Gain 2.5% Move Speed.',
    },
    HealthScaling: {
      name: 'Health Scaling',
      icon: 'images/runes/stat-shards/health-scaling.png',
      category: 'Shard',
      desc: 'Gain 10-180 Health (based on level).',
    },
    HealthFlat: {
      name: 'Health',
      icon: 'images/runes/stat-shards/health.png',
      category: 'Shard',
      desc: 'Gain 65 Health.',
    },
    Tenacity: {
      name: 'Tenacity and Slow Resist',
      icon: 'images/runes/stat-shards/tenacity.png',
      category: 'Shard',
      desc: 'Gain 15% Tenacity and Slow Resist.',
    },
  }

const onMouseMove = (e: MouseEvent) => {
  mousePos.value = { x: e.clientX, y: e.clientY }
}

const showRuneTooltip = (rune: Rune | RuneKeystone | string | null, category: string) => {
  if (!rune) return
  if (typeof rune === 'string') {
    const info = shardInfoMap[rune]
    if (info) {
      hoveredRune.value = info
    }
  } else {
    hoveredRune.value = { ...rune, category }
  }
  window.addEventListener('mousemove', onMouseMove)
}

const hideRuneTooltip = () => {
  hoveredRune.value = null
  window.removeEventListener('mousemove', onMouseMove)
}

const showItemTooltip = (item: Item | null) => {
  if (!item) return
  hoveredItem.value = item
  window.addEventListener('mousemove', onMouseMove)
}

const hideItemTooltip = () => {
  hoveredItem.value = null
  window.removeEventListener('mousemove', onMouseMove)
}

const activeCustomizerStats = computed(() => {
  if (!activeCustomizerSlot.value) return null
  return calculateStats(activeCustomizerSlot.value)
})

const _activeLevel = computed(() => activeCustomizerSlot.value?.level ?? 1)
const _activeChampion = computed(() => activeCustomizerSlot.value?.champion || null)

const isItemPickerOpen = ref(false)
const itemPickerSlotIndex = ref(0)
const isRuneBuilderOpen = ref(false)

const openItemPicker = (slotIdx: number) => {
  itemPickerSlotIndex.value = slotIdx
  isItemPickerOpen.value = true
}

const openRuneBuilder = () => {
  isRuneBuilderOpen.value = true
}
</script>
