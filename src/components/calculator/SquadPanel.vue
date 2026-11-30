<template>
      <div :class="['xl:col-span-3 flex flex-col gap-5 min-w-0', isBlue ? 'order-2 xl:order-1' : 'order-3 xl:order-3']">
        <!-- {{ squadTitle }} Header & Roster Picker -->
        <div
          class="bg-[#131926] border  rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-xl"
        >
          <div class="flex items-center justify-between border-b border-slate-800 pb-3">
            <div class="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                class="h-3.5 w-3.5 rounded-full  animate-pulse"
              ></span>
              <h2 class="type-heading font-bold uppercase tracking-wider ">
                {{ squadTitle }}
              </h2>
            </div>
            <span
              class="text-xs font-mono "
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

        <!-- Blue Participating Champions Cards (Stacked Vertically) -->
        <div
          v-for="slot in selectedSlots"
          :key="slot.id"
          class="bg-[#131926] border border-slate-800  rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-lg transition-all"
        >
          <!-- Champion Header -->
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <img
                v-if="slot.champion"
                :src="getChampionIconUrl(slot.champion)"
                alt=""
                width="48"
                height="48"
                class="h-12 w-12 rounded-xl border border-cyan-500/50 object-cover shadow shrink-0"
              />
              <div
                v-else
                class="h-12 w-12 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center text-slate-400 text-xs shrink-0"
              >
                Empty
              </div>
              <div class="min-w-0">
                <h3 class="type-subheading font-bold text-white leading-tight truncate">
                  {{ slot.champion?.name || 'Unassigned' }}
                </h3>
                <span class="text-xs font-mono  font-semibold whitespace-nowrap">
                  BLUE {{ slot.role }} Â· Lvl {{ slot.level }}
                </span>
              </div>
            </div>
            <button
              type="button"
              @click="openWorkbenchForSlot(slot.id)"
              class="text-xs  hover:text-white px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-500 transition-all cursor-pointer font-semibold whitespace-nowrap shrink-0"
              title="Edit build in Workbench"
            >
              âš™ï¸ Build
            </button>
          </div>

          <!-- Live HP Bar & Status -->
          <div
            class="flex flex-col gap-1.5 font-mono text-base bg-slate-950 p-3 rounded-xl border border-slate-800"
          >
            <div class="flex items-center justify-between font-bold">
              <span class="text-slate-400">Health</span>
              <span
                :class="
                  getChampionEndState(slot.id).isKo
                    ? 'text-rose-500 font-extrabold'
                    : getChampionEndState(slot.id).currentShield > 0
                      ? 'text-white font-extrabold'
                      : 'text-emerald-400'
                "
              >
                {{ getChampionEndState(slot.id).currentHp }}
                <span
                  v-if="getChampionEndState(slot.id).currentShield > 0"
                  class="text-white font-bold"
                >
                  (+{{ getChampionEndState(slot.id).currentShield }})
                </span>
                / {{ getChampionEndState(slot.id).maxHp }}
                <span
                  class="font-black"
                  :class="
                    getChampionEndState(slot.id).hpPct > 100
                      ? 'text-white font-extrabold'
                      : getChampionEndState(slot.id).currentShield > 0
                        ? 'text-slate-200'
                        : ''
                  "
                >
                  ({{ getChampionEndState(slot.id).hpPct }}%)
                </span>
              </span>
            </div>
            <div
              class="h-3.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800 relative flex"
            >
              <!-- Base Health Bar (Green / Yellow / Red) -->
              <div
                class="h-full transition-all duration-300"
                :class="
                  getChampionEndState(slot.id).currentHp / getChampionEndState(slot.id).maxHp > 0.5
                    ? 'bg-linear-to-r from-emerald-500 to-green-400'
                    : getChampionEndState(slot.id).currentHp / getChampionEndState(slot.id).maxHp >
                        0.2
                      ? 'bg-linear-to-r from-amber-500 to-yellow-400'
                      : 'bg-linear-to-r from-rose-600 to-red-500'
                "
                :style="{
                  width:
                    Math.min(
                      100,
                      Math.round(
                        (getChampionEndState(slot.id).currentHp /
                          Math.max(
                            getChampionEndState(slot.id).maxHp,
                            getChampionEndState(slot.id).currentHp +
                              getChampionEndState(slot.id).currentShield,
                          )) *
                          100,
                      ),
                    ) + '%',
                }"
              ></div>
              <!-- Shield Bar (Silver / White / Platinum - NOT GREEN!) -->
              <div
                v-if="getChampionEndState(slot.id).currentShield > 0"
                class="h-full bg-linear-to-r from-slate-200 via-white to-slate-300 border-l border-white shadow-md transition-all duration-300"
                :title="getChampionEndState(slot.id).currentShield + ' Shield'"
                :style="{
                  width:
                    Math.min(
                      100,
                      Math.round(
                        (getChampionEndState(slot.id).currentShield /
                          Math.max(
                            getChampionEndState(slot.id).maxHp,
                            getChampionEndState(slot.id).currentHp +
                              getChampionEndState(slot.id).currentShield,
                          )) *
                          100,
                      ),
                    ) + '%',
                }"
              ></div>
            </div>
          </div>

          <!-- DPS & Total Damage Card -->
          <div
            class="flex flex-col gap-2 font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 text-base"
          >
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-base uppercase">Damage Dealt</span>
              <span class="text-amber-400 font-extrabold text-lg">
                ðŸ”¥ {{ getChampionEndState(slot.id).dps }} DPS
              </span>
            </div>
            <div class="flex items-center justify-between text-base">
              <span class="text-white font-bold">
                {{ getChampionEndState(slot.id).totalDamageDealt.toLocaleString() }} Total
              </span>
              <span class="text-slate-400">
                Taken: {{ getChampionEndState(slot.id).damageTaken.toLocaleString() }}
              </span>
            </div>

            <!-- Damage Breakdown Badges -->
            <div class="flex items-center gap-1.5 flex-wrap text-base font-bold font-mono pt-1">
              <span
                v-if="getChampionEndState(slot.id).damageDealtByType.physical > 0"
                class="bg-orange-950/80 text-orange-400 border border-orange-800/60 shadow-sm shadow-orange-950/50 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1"
              >
                {{ getChampionEndState(slot.id).damageDealtByType.physical }} Phys
              </span>
              <span
                v-if="getChampionEndState(slot.id).damageDealtByType.magic > 0"
                class="bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 shadow-sm shadow-cyan-950/50 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1"
              >
                {{ getChampionEndState(slot.id).damageDealtByType.magic }} Mag
              </span>
              <span
                v-if="getChampionEndState(slot.id).damageDealtByType.true > 0"
                class="bg-slate-950/90 text-slate-100 border border-slate-600/70 shadow-sm shadow-slate-500/20 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1"
              >
                {{ getChampionEndState(slot.id).damageDealtByType.true }} True
              </span>
              <span
                v-if="getChampionEndState(slot.id).damageDealtByType.dot > 0"
                class="bg-purple-950/80 text-purple-300 border border-purple-800/60 shadow-sm shadow-purple-950/50 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1"
              >
                ðŸ”¥ {{ getChampionEndState(slot.id).damageDealtByType.dot }} DoT
              </span>
            </div>
          </div>

          <!-- Active DoTs on this champion -->
          <div
            v-if="getChampionEndState(slot.id).activeDoTs.length > 0"
            class="flex items-center gap-2 flex-wrap font-mono text-base"
          >
            <span
              v-for="dot in getChampionEndState(slot.id).activeDoTs"
              :key="dot.id"
              class="bg-rose-950/80 text-rose-300 border border-rose-700/60 shadow-sm shadow-rose-950/50 px-2.5 py-0.5 rounded-lg font-mono font-bold inline-flex items-center gap-1.5 animate-pulse"
            >
              <img
                v-if="getDoTIconUrl(dot)"
                :src="getDoTIconUrl(dot) ?? ''"
                :alt="dot.name"
                width="16"
                height="16"
                class="w-4 h-4 rounded object-cover shrink-0 border border-rose-500/40"
              />
              <span v-else>ðŸ©¸</span>
              <span>{{ dot.name }} ({{ dot.remainingDuration.toFixed(1) }}s)</span>
            </span>
          </div>

          <!-- Stats Grid -->
          <div
            v-if="getCalculatedStatsForSlot(slot)"
            class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-base font-mono bg-slate-950 p-3 rounded-xl border border-slate-800"
          >
            <div>
              <span class="text-slate-400 block text-base font-semibold">AD</span>
              <span class="text-orange-400 font-bold text-lg">
                {{ getCalculatedStatsForSlot(slot)?.ad }}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-base font-semibold">AP</span>
              <span class=" font-bold text-lg">
                {{ getCalculatedStatsForSlot(slot)?.ap }}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-base font-semibold">AS</span>
              <span class="text-emerald-400 font-bold text-lg">
                {{ getCalculatedStatsForSlot(slot)?.as }}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-base font-semibold">Armor</span>
              <span class="text-amber-400 font-bold text-lg">
                {{ getChampionEndState(slot.id).effectiveArmor }}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-base font-semibold">MR</span>
              <span class="text-purple-400 font-bold text-lg">
                {{ getChampionEndState(slot.id).effectiveMr }}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-base font-semibold">Crit</span>
              <span class="text-amber-300 font-bold text-lg">
                {{ getCalculatedStatsForSlot(slot)?.crit }}%
              </span>
            </div>
          </div>

          <!-- Items Row -->
          <div class="flex items-center gap-2 flex-wrap">
            <div
              v-for="(item, idx) in slot.items"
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
              <span v-else class="text-base text-slate-700">-</span>
            </div>
          </div>
        </div>
      </div>

</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getChampionIconUrl } from '@/data/championService'
import { getItemIconUrl } from '@/data/itemService'
import type { DraftSlot } from '@/types/draft'
import { getDoTIconUrl } from '@/utils/calculatorDisplay'

const props = defineProps<{
  side: 'blue' | 'red'
  draft: DraftSlot[]
  selectedSlotIds: number[]
  selectedSlots: DraftSlot[]
  // biome-ignore lint/suspicious/noExplicitAny: calculated stats shape
  getCalculatedStatsForSlot: (slot: DraftSlot) => any
  // biome-ignore lint/suspicious/noExplicitAny: end state shape
  getChampionEndState: (slotId: number) => any
}>()

const emit = defineEmits<{
  toggleSlot: [slotId: number]
  openWorkbench: [slotId: number]
}>()

const isBlue = computed(() => props.side === 'blue')
const squadTitle = computed(() => (isBlue.value ? '{{ squadTitle }}' : 'Red Squad'))
const toggleSlot = (id: number) => emit('toggleSlot', id)
const openWorkbenchForSlot = (id: number) => emit('openWorkbench', id)
</script>

