<template>
  <div class="flex flex-col gap-6">
    <!-- Search and filter section -->
    <div
      class="bg-[#131926] border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div>
        <div class="flex items-center gap-2 mb-1">
          <span
            class="w-3 h-3 rounded-full"
            :class="selectedSlot?.side === 'blue' ? 'bg-sky-400' : 'bg-rose-400'"
          ></span>
          <h1 class="type-heading font-extrabold text-white uppercase tracking-wide">
            Select Champion for
            {{ selectedSlot?.side === 'blue' ? 'Blue Team' : 'Red Team' }} ({{
              selectedSlot?.role || 'Slot'
            }})
          </h1>
        </div>
        <p class="text-sm text-slate-400">
          Click a portrait to draft. Already picked champions are hidden.
        </p>
      </div>
      <div class="relative w-full md:w-72 lg:w-80 shrink-0">
        <input
          id="champion-search-input"
          name="champion-search"
          v-model="searchQuery"
          type="search"
          aria-label="Search champion"
          placeholder="Search champion..."
          class="w-full bg-slate-950 border border-slate-800 rounded-lg pl-4 pr-10 py-2 text-sm text-slate-200 placeholder-slate-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all"
        />
        <button
          v-if="searchQuery"
          @click="searchQuery = ''"
          type="button"
          aria-label="Clear search"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
          title="Clear search"
        >
          <svg
            aria-hidden="true"
            class="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Loading State (min-height reserves layout space to prevent CLS on mobile/tablet) -->
    <div
      v-if="isLoadingChampions"
      class="flex flex-col items-center justify-center min-h-[34rem] py-20 text-slate-400 rounded-xl bg-slate-950/20"
    >
      <div
        class="h-10 w-10 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin mb-4"
      ></div>
      <p class="text-sm font-medium">Loading champion images...</p>
    </div>

    <!-- Error State -->
    <div
      v-else-if="ddragonError"
      role="alert"
      class="flex flex-col items-center justify-center gap-4 min-h-[20rem] py-16 px-6 text-center rounded-xl border border-rose-800/60 bg-rose-950/20 text-rose-200"
    >
      <p class="text-base font-medium">{{ ddragonError }}</p>
      <button
        type="button"
        @click="ddragonStore.loadData()"
        class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold transition-colors cursor-pointer"
      >
        Retry
      </button>
    </div>

    <!-- Champion Grid -->
    <div
      v-else
      class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 auto-rows-max max-h-184 overflow-y-auto p-2.5 sm:p-3 custom-scrollbar rounded-xl bg-slate-950/20"
    >
      <button
        v-for="(champ, idx) in filteredChampions"
        :key="champ.id"
        type="button"
        :aria-label="champ.name"
        @click="assignChampion(champ)"
        :class="[
          'group relative z-0 hover:z-10 w-full aspect-square p-0 text-left bg-slate-900 border-2 rounded-xl overflow-hidden transition-all duration-200 cursor-pointer',
          isChampionImplemented(champ.id)
            ? 'border-slate-800 hover:scale-105 hover:border-cyan-400 hover:ring-2 hover:ring-cyan-400/40 hover:shadow-xl hover:shadow-cyan-500/25'
            : 'border-slate-800/50 opacity-60 hover:opacity-100 hover:scale-105 hover:border-slate-600 hover:shadow-lg',
        ]"
        :title="
          isChampionImplemented(champ.id)
            ? champ.name
            : `${champ.name} (Untested / No custom logic)`
        "
      >
        <!-- Image -->
        <img
          :src="getChampionIconUrl(champ)"
          alt=""
          width="64"
          height="64"
          :fetchpriority="idx === 0 ? 'high' : undefined"
          :loading="idx < 24 ? undefined : 'lazy'"
          :class="[
            'w-full h-full object-cover select-none transition-all duration-500 group-hover:scale-110',
            isChampionImplemented(champ.id) ? '' : 'grayscale contrast-125 brightness-90',
          ]"
        />
        <!-- Name overlay on hover with marquee animation for long names -->
        <div
          aria-hidden="true"
          class="absolute inset-0 bg-linear-to-t from-black/95 via-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-1.5 overflow-hidden pointer-events-none"
        >
          <!-- Short names: centered -->
          <span
            v-if="champ.name.length <= 6"
            class="text-base font-bold tracking-tight text-white text-center font-mono w-full truncate drop-shadow"
          >
            {{ champ.name }}
          </span>

          <!-- Long names: animated horizontal marquee on hover so full name is readable -->
          <div v-else class="w-full overflow-hidden whitespace-nowrap flex items-center">
            <div
              class="champion-name-marquee inline-flex items-center gap-3 text-base font-bold font-mono text-white drop-shadow"
            >
              <span>{{ champ.name }}</span>
              <span class="text-cyan-400 font-bold">•</span>
              <span>{{ champ.name }}</span>
              <span class="text-cyan-400 font-bold">•</span>
            </div>
          </div>
        </div>
      </button>
    </div>

    <!-- Empty state -->
    <div
      v-if="!isLoadingChampions && !ddragonError && filteredChampions.length === 0"
      class="text-center py-20 text-slate-500 border border-dashed border-slate-800 rounded-xl bg-slate-900/10"
    >
      <p class="text-base font-mono">No champions found matching "{{ searchQuery }}"</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { getChampionIconUrl } from '@/data/championService'
import { isChampionImplemented } from '@/engine/formulas/championStatusService'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'

const draftStore = useDraftStore()
const { activeCustomizerSlot, blueDraft, redDraft, selectedSlotId } = storeToRefs(draftStore)
const { assignChampion } = draftStore

const ddragonStore = useDDragonStore()
const {
  allChampions,
  error: ddragonError,
  isLoading: isLoadingChampions,
} = storeToRefs(ddragonStore)

const searchQuery = ref('')

const selectedSlot = computed(() => (
    activeCustomizerSlot.value ||
    [...blueDraft.value, ...redDraft.value].find((s) => s.id === selectedSlotId.value) ||
    blueDraft.value[0]
  ))

const filteredChampions = computed(() => {
  const pickedIds = new Set([
    ...blueDraft.value.map((s) => s.champion?.id).filter(Boolean),
    ...redDraft.value.map((s) => s.champion?.id).filter(Boolean),
  ])

  const list = allChampions.value.filter((c) => !pickedIds.has(c.id))

  if (!searchQuery.value.trim()) { return list }
  const q = searchQuery.value.toLowerCase().trim()
  return list.filter((c) => c.name.toLowerCase().includes(q))
})
</script>

<style scoped>
@keyframes champion-name-scroll {
  0%,
  15% {
    transform: translateX(0%);
  }
  85%,
  100% {
    transform: translateX(-50%);
  }
}

.champion-name-marquee {
  display: inline-flex;
  white-space: nowrap;
  will-change: transform;
}

.group:hover .champion-name-marquee {
  animation: champion-name-scroll 3.5s linear infinite;
}
</style>
