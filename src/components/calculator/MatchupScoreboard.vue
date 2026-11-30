<template>
        <!-- 1. MATCHUP & SIMULATION CONTROLS (COMMON IN CENTER) -->
        <div
          class="bg-[#131926] border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-4"
        >
          <!-- Header: Blue vs Red Scores -->
          <div class="grid grid-cols-1 sm:grid-cols-3 items-center gap-4">
            <!-- Blue Summary -->
            <div class="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                class="h-3.5 w-3.5 rounded-full bg-cyan-400 animate-pulse shrink-0"
              ></div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-cyan-400 font-bold text-sm sm:text-base uppercase"
                    >Blue Squad</span
                  >
                  <span
                    class="text-xs bg-cyan-950 text-cyan-300 px-2 py-0.5 rounded-md border border-cyan-800/60 font-mono font-bold whitespace-nowrap"
                  >
                    {{ selectedAttackerSlots.length }} Champs
                  </span>
                </div>
                <div
                  class="text-xs sm:text-sm font-mono mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5"
                >
                  <span class="text-slate-300 font-semibold whitespace-nowrap"
                    >Dmg:
                    <strong class="text-cyan-300">{{
                      combatResults.blueTeamTotalDamage.toLocaleString()
                    }}</strong></span
                  >
                  <span class="text-slate-300 font-semibold whitespace-nowrap"
                    >DPS:
                    <strong class="text-amber-400"
                      >ðŸ”¥ {{ combatResults.blueTeamDps.toFixed(1) }}</strong
                    ></span
                  >
                </div>
              </div>
            </div>

            <!-- VS Badge & Dynamic Outcome -->
            <div class="flex flex-col items-center justify-center">
              <span class="text-xs text-slate-400 uppercase tracking-widest font-extrabold"
                >VS</span
              >
              <div
                v-if="combatResults.timeToKill !== null && combatResults.timeToKill !== undefined"
                class="flex items-center gap-1.5 text-xs sm:text-sm font-mono font-extrabold text-rose-300 bg-rose-950/90 px-3 py-1 rounded-xl border border-rose-800 shadow-lg shadow-rose-950/40 mt-1"
              >
                <span>ðŸ’€ TTK:</span>
                <span class="text-white text-sm sm:text-base font-black"
                  >{{ combatResults.timeToKill.toFixed(1) }}s</span
                >
                <span
                  class="text-xs uppercase bg-rose-600 text-white font-black px-1.5 py-0.5 rounded"
                  >K.O.</span
                >
              </div>
              <div
                v-else-if="combatResults.terminationReason === 'combo_complete'"
                class="flex items-center gap-1.5 text-xs sm:text-sm font-mono font-extrabold text-cyan-300 bg-cyan-950/90 px-3 py-1 rounded-xl border border-cyan-800 shadow mt-1"
              >
                <span>â±ï¸ Combo:</span>
                <span class="text-white text-sm sm:text-base font-black"
                  >{{ combatResults.duration.toFixed(1) }}s</span
                >
              </div>
              <div
                v-else
                class="flex items-center gap-1.5 text-xs sm:text-sm font-mono font-extrabold text-amber-300 bg-amber-950/90 px-3 py-1 rounded-xl border border-amber-800 shadow mt-1"
              >
                <span>â±ï¸ Combat:</span>
                <span class="text-white text-sm sm:text-base font-black"
                  >{{ combatResults.duration.toFixed(1) }}s</span
                >
              </div>
            </div>

            <!-- Red Summary -->
            <div class="flex items-center justify-start sm:justify-end gap-3 sm:text-right min-w-0">
              <div
                aria-hidden="true"
                class="h-3.5 w-3.5 rounded-full bg-rose-400 animate-pulse shrink-0 sm:order-2"
              ></div>
              <div class="min-w-0 sm:order-1">
                <div class="flex items-center sm:justify-end gap-2 flex-wrap">
                  <span class="text-rose-400 font-bold text-sm sm:text-base uppercase"
                    >Red Squad</span
                  >
                  <span
                    class="text-xs bg-rose-950 text-rose-300 px-2 py-0.5 rounded-md border border-rose-800/60 font-mono font-bold whitespace-nowrap"
                  >
                    {{ selectedDefenderSlots.length }} Champs
                  </span>
                </div>
                <div
                  class="text-xs sm:text-sm font-mono mt-1 flex flex-wrap sm:justify-end items-center gap-x-3 gap-y-0.5"
                >
                  <span class="text-slate-300 font-semibold whitespace-nowrap"
                    >Dmg:
                    <strong class="text-rose-300">{{
                      combatResults.redTeamTotalDamage.toLocaleString()
                    }}</strong></span
                  >
                  <span class="text-slate-300 font-semibold whitespace-nowrap"
                    >DPS:
                    <strong class="text-amber-400"
                      >ðŸ”¥ {{ combatResults.redTeamDps.toFixed(1) }}</strong
                    ></span
                  >
                </div>
              </div>
            </div>
          </div>

          <!-- Damage Share Progress Bar -->
          <div
            class="h-3 w-full bg-slate-950 rounded-full overflow-hidden flex border border-slate-800"
          >
            <div
              class="h-full bg-cyan-500 transition-all duration-300"
              :style="{ width: blueDamageSharePct + '%' }"
            ></div>
            <div
              class="h-full bg-rose-500 transition-all duration-300"
              :style="{ width: 100 - blueDamageSharePct + '%' }"
            ></div>
          </div>
        </div>

</template>

<script setup lang="ts">
import type { DraftSlot } from '@/types/draft'

defineProps<{
  // biome-ignore lint/suspicious/noExplicitAny: combat results shape
  combatResults: any
  blueDamageSharePct: number
  selectedAttackerSlots: DraftSlot[]
  selectedDefenderSlots: DraftSlot[]
}>()
</script>
