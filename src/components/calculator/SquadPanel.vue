<template>
  <div
    :class="[
      'xl:col-span-3 flex flex-col gap-5 min-w-0',
      isBlue ? 'order-2 xl:order-1' : 'order-3 xl:order-3',
    ]"
  >
    <!-- Squad Header & Roster Picker -->
    <div
      class="bg-[#131926] border rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-xl"
      :class="isBlue ? 'border-cyan-900/60' : 'border-rose-900/60'"
    >
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            class="h-3.5 w-3.5 rounded-full animate-pulse"
            :class="isBlue ? 'bg-cyan-400' : 'bg-rose-400'"
          ></span>
          <h2
            class="type-heading font-bold uppercase tracking-wider"
            :class="isBlue ? 'text-cyan-400' : 'text-rose-400'"
          >
            {{ squadTitle }}
          </h2>
        </div>
        <span
          class="text-xs font-mono font-bold px-2 py-0.5 rounded-md border"
          :class="
            isBlue
              ? 'bg-cyan-950/80 text-cyan-300 border-cyan-800/60'
              : 'bg-rose-950/80 text-rose-300 border-rose-800/60'
          "
        >
          {{ selectedSlots.length }} Active
        </span>
      </div>

      <!-- Roster Slot Buttons -->
      <div class="flex items-center gap-2 flex-wrap">
        <button
          v-for="s in draft"
          :key="s.id"
          type="button"
          :aria-pressed="selectedSlotIds.includes(s.id)"
          @click="toggleSlot(s.id)"
          class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all"
          :class="
            selectedSlotIds.includes(s.id)
              ? isBlue
                ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold shadow'
                : 'bg-rose-950 text-rose-300 border-rose-500 font-bold shadow'
              : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
          "
          :title="s.champion ? s.champion.name : s.role"
        >
          <img
            v-if="s.champion"
            :src="getChampionIconUrl(s.champion)"
            alt=""
            width="24"
            height="24"
            class="w-6 h-6 rounded-md object-cover"
          />
          <span>{{ s.role }}</span>
          <span v-if="s.champion" class="text-white font-semibold truncate max-w-[100px]">
            {{ s.champion.name }}
          </span>
        </button>
      </div>
    </div>

    <!-- Participating Champions Cards (Stacked Vertically) -->
    <div
      v-for="card in cardItems"
      :key="card.slot.id"
      class="bg-[#131926] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-lg transition-all"
      :class="isBlue ? 'hover:border-cyan-900/70' : 'hover:border-rose-900/70'"
    >
      <!-- Champion Header -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-3 min-w-0">
          <img
            v-if="card.slot.champion"
            :src="getChampionIconUrl(card.slot.champion)"
            alt=""
            width="48"
            height="48"
            class="h-12 w-12 rounded-xl border object-cover shadow shrink-0"
            :class="isBlue ? 'border-cyan-500/50' : 'border-rose-500/50'"
          />
          <div
            v-else
            class="h-12 w-12 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center text-slate-400 text-xs shrink-0"
          >
            Empty
          </div>
          <div class="min-w-0">
            <h3 class="type-subheading font-bold text-white leading-tight truncate">
              {{ card.slot.champion?.name || 'Unassigned' }}
            </h3>
            <span
              class="text-xs font-mono font-semibold whitespace-nowrap"
              :class="isBlue ? 'text-cyan-400' : 'text-rose-400'"
            >
              {{ isBlue ? 'BLUE' : 'RED' }} {{ card.slot.role }} · Lvl {{ card.slot.level }}
            </span>
          </div>
        </div>
        <button
          type="button"
          @click="openWorkbenchForSlot(card.slot.id)"
          class="text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 transition-all cursor-pointer font-semibold whitespace-nowrap shrink-0"
          :class="isBlue ? 'hover:border-cyan-500' : 'hover:border-rose-500'"
          title="Edit build in Workbench"
        >
          ⚙️ Build
        </button>
      </div>

      <!-- Live HP Bar & Status -->
      <div
        class="flex flex-col gap-1.5 font-mono text-xs sm:text-sm bg-slate-950 p-3 rounded-xl border border-slate-800"
      >
        <div class="flex items-center justify-between font-bold gap-2">
          <span class="text-slate-400">Health</span>
          <span
            class="tabular-nums text-right"
            :class="
              card.endState.isKo
                ? 'text-rose-500 font-extrabold'
                : card.endState.currentShield > 0
                  ? 'text-white font-extrabold'
                  : 'text-emerald-400'
            "
          >
            {{ Math.round(card.endState.currentHp) }}
            <span v-if="card.endState.currentShield > 0" class="text-white font-bold">
              (+{{ Math.round(card.endState.currentShield) }})
            </span>
            / {{ Math.round(card.endState.maxHp) }}
            <span
              class="font-black"
              :class="
                card.endState.hpPct > 100
                  ? 'text-white font-extrabold'
                  : card.endState.currentShield > 0
                    ? 'text-slate-200'
                    : ''
              "
            >
              ({{ Math.round(card.endState.hpPct) }}%)
            </span>
          </span>
        </div>
        <div
          class="h-3 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800 relative flex"
        >
          <!-- Base Health Bar (Green / Yellow / Red) -->
          <div
            class="h-full transition-all duration-300"
            :class="
              card.hpRatio > 0.5
                ? 'bg-linear-to-r from-emerald-500 to-green-400'
                : card.hpRatio > 0.2
                  ? 'bg-linear-to-r from-amber-500 to-yellow-400'
                  : 'bg-linear-to-r from-rose-600 to-red-500'
            "
            :style="{ width: `${card.hpBarPct}%` }"
          ></div>
          <!-- Shield Bar -->
          <div
            v-if="card.endState.currentShield > 0"
            class="h-full bg-linear-to-r from-slate-200 via-white to-slate-300 border-l border-white shadow-md transition-all duration-300"
            :title="`${Math.round(card.endState.currentShield)} Shield`"
            :style="{ width: `${card.shieldBarPct}%` }"
          ></div>
        </div>
      </div>

      <!-- DPS & Total Damage Card -->
      <div
        class="flex flex-col gap-2 font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs sm:text-sm"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-slate-400 uppercase font-semibold">Damage Dealt</span>
          <span class="text-amber-400 font-extrabold text-sm sm:text-base tabular-nums">
            🔥 {{ card.endState.dps.toFixed(1) }} DPS
          </span>
        </div>
        <div class="flex items-center justify-between text-xs sm:text-sm tabular-nums">
          <span class="text-white font-bold">
            {{ Math.round(card.endState.totalDamageDealt).toLocaleString() }} Total
          </span>
          <span class="text-slate-400">
            Taken: {{ Math.round(card.endState.damageTaken).toLocaleString() }}
          </span>
        </div>

        <!-- Damage Breakdown Badges -->
        <div class="flex items-center gap-1.5 flex-wrap text-xs font-bold font-mono pt-1">
          <span
            v-if="card.endState.damageDealtByType.physical > 0"
            class="bg-orange-950/80 text-orange-400 border border-orange-800/60 shadow-sm shadow-orange-950/50 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
          >
            {{ Math.round(card.endState.damageDealtByType.physical) }} Phys
          </span>
          <span
            v-if="card.endState.damageDealtByType.magic > 0"
            class="bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 shadow-sm shadow-cyan-950/50 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
          >
            {{ Math.round(card.endState.damageDealtByType.magic) }} Mag
          </span>
          <span
            v-if="card.endState.damageDealtByType.true > 0"
            class="bg-slate-950/90 text-slate-100 border border-slate-600/70 shadow-sm shadow-slate-500/20 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
          >
            {{ Math.round(card.endState.damageDealtByType.true) }} True
          </span>
          <span
            v-if="card.endState.damageDealtByType.dot > 0"
            class="bg-purple-950/80 text-purple-300 border border-purple-800/60 shadow-sm shadow-purple-950/50 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
          >
            🔥 {{ Math.round(card.endState.damageDealtByType.dot) }} DoT
          </span>
        </div>
      </div>

      <!-- Active DoTs on this champion -->
      <div
        v-if="card.endState.activeDoTs.length > 0"
        class="flex items-center gap-2 flex-wrap font-mono text-xs"
      >
        <span
          v-for="dot in card.endState.activeDoTs"
          :key="dot.id"
          class="bg-rose-950/80 text-rose-300 border border-rose-700/60 shadow-sm shadow-rose-950/50 px-2 py-0.5 rounded-lg font-mono font-bold inline-flex items-center gap-1.5 animate-pulse"
        >
          <img
            v-if="getDoTIconUrl(dot)"
            :src="getDoTIconUrl(dot) ?? ''"
            :alt="dot.name"
            width="16"
            height="16"
            class="w-4 h-4 rounded object-cover shrink-0 border border-rose-500/40"
          />
          <span v-else aria-hidden="true">🩸</span>
          <span>{{ dot.name }} ({{ dot.remainingDuration.toFixed(1) }}s)</span>
        </span>
      </div>

      <!-- Stats Grid -->
      <div
        v-if="card.stats"
        class="grid grid-cols-3 gap-2 text-xs font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 tabular-nums"
      >
        <div>
          <span class="text-slate-400 block font-semibold">AD</span>
          <span class="text-orange-400 font-bold text-sm sm:text-base">
            {{ card.stats.ad }}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block font-semibold">AP</span>
          <span class="text-cyan-400 font-bold text-sm sm:text-base">
            {{ card.stats.ap }}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block font-semibold">AS</span>
          <span class="text-emerald-400 font-bold text-sm sm:text-base">
            {{ card.stats.as }}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block font-semibold">Armor</span>
          <span class="text-amber-400 font-bold text-sm sm:text-base">
            {{ Math.round(card.endState.effectiveArmor) }}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block font-semibold">MR</span>
          <span class="text-purple-400 font-bold text-sm sm:text-base">
            {{ Math.round(card.endState.effectiveMr) }}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block font-semibold">Crit</span>
          <span class="text-amber-300 font-bold text-sm sm:text-base">
            {{ card.stats.crit }}%
          </span>
        </div>
      </div>

      <!-- Items Row -->
      <div class="flex items-center gap-2 flex-wrap">
        <div
          v-for="(item, idx) in card.slot.items"
          :key="idx"
          class="h-10 w-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden"
        >
          <img
            v-if="item"
            :src="getItemIconUrl(item)"
            :alt="item.name"
            width="40"
            height="40"
            class="h-full w-full object-cover"
          />
          <span v-else class="text-sm text-slate-700">-</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getChampionIconUrl } from '@/data/championService'
import { getItemIconUrl } from '@/data/itemService'
import type { ChampionCombatResult } from '@/engine/combat/types'
import type { DraftSlot } from '@/types/draft'
import { type CalculatorSlotStats, getDoTIconUrl } from '@/utils/calculatorDisplay'

const props = defineProps<{
  side: 'blue' | 'red'
  draft: DraftSlot[]
  selectedSlotIds: number[]
  selectedSlots: DraftSlot[]
  getCalculatedStatsForSlot: (slot: DraftSlot) => CalculatorSlotStats | null
  getChampionEndState: (slotId: number) => ChampionCombatResult
}>()

const emit = defineEmits<{
  toggleSlot: [slotId: number]
  openWorkbench: [slotId: number]
}>()

const isBlue = computed(() => props.side === 'blue')
const squadTitle = computed(() => (isBlue.value ? 'Blue Squad' : 'Red Squad'))
const toggleSlot = (id: number) => emit('toggleSlot', id)
const openWorkbenchForSlot = (id: number) => emit('openWorkbench', id)

const cardItems = computed(() =>
  props.selectedSlots.map((slot) => {
    const endState = props.getChampionEndState(slot.id)
    const stats = props.getCalculatedStatsForSlot(slot)
    const safeMaxHp = Math.max(1, endState.maxHp)
    const denom = Math.max(safeMaxHp, endState.currentHp + endState.currentShield)
    const hpRatio = endState.currentHp / safeMaxHp
    const hpBarPct = Math.min(100, Math.max(0, Math.round((endState.currentHp / denom) * 100)))
    const shieldBarPct = Math.min(
      100,
      Math.max(0, Math.round((endState.currentShield / denom) * 100)),
    )
    return { slot, endState, stats, hpRatio, hpBarPct, shieldBarPct }
  }),
)
</script>
