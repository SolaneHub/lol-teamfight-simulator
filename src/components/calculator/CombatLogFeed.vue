<template>
        <!-- 5. COMBAT EXCHANGE & DAMAGE LOG (DAMAGE & EVENT LOG IN CENTER) -->
        <div
          v-if="centerViewTab === 'all' || centerViewTab === 'log'"
          class="bg-[#131926] border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 font-mono text-base"
        >
          <div
            class="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2"
          >
            <div class="flex items-center gap-2.5">
              <h2 class="text-base font-bold text-amber-400 uppercase tracking-wider">
                ðŸ“œ Combat Damage & Event Log
              </h2>
              <span
                class="text-base text-slate-400 bg-slate-950 px-2.5 py-0.5 rounded-lg border border-slate-800"
              >
                {{ filteredEvents.length }} Events
              </span>
            </div>

            <!-- Event Filters -->
            <div class="flex items-center gap-2 text-xs sm:text-sm flex-wrap">
              <button
                type="button"
                :aria-pressed="eventFilter === 'all'"
                @click="eventFilter = 'all'"
                class="px-3 py-1 rounded-lg border cursor-pointer font-bold transition-all shadow-sm"
                :class="
                  eventFilter === 'all'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-amber-950/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                "
              >
                All ({{ combatResults.events.length }})
              </button>
              <button
                type="button"
                :aria-pressed="eventFilter === 'blue'"
                @click="eventFilter = 'blue'"
                class="px-3 py-1 rounded-lg border cursor-pointer font-bold transition-all shadow-sm"
                :class="
                  eventFilter === 'blue'
                    ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500 shadow-cyan-950/40'
                    : 'bg-slate-950 text-cyan-400/80 border-slate-800 hover:text-cyan-300 hover:border-cyan-800'
                "
              >
                ðŸŸ¦ Blue
              </button>
              <button
                type="button"
                :aria-pressed="eventFilter === 'red'"
                @click="eventFilter = 'red'"
                class="px-3 py-1 rounded-lg border cursor-pointer font-bold transition-all shadow-sm"
                :class="
                  eventFilter === 'red'
                    ? 'bg-rose-950/80 text-rose-300 border-rose-500 shadow-rose-950/40'
                    : 'bg-slate-950 text-rose-400/80 border-slate-800 hover:text-rose-300 hover:border-rose-800'
                "
              >
                ðŸŸ¥ Red
              </button>
              <button
                type="button"
                :aria-pressed="eventFilter === 'dot'"
                @click="eventFilter = 'dot'"
                class="px-3 py-1 rounded-lg border cursor-pointer font-bold transition-all shadow-sm"
                :class="
                  eventFilter === 'dot'
                    ? 'bg-purple-950/80 text-purple-300 border-purple-500 shadow-purple-950/40'
                    : 'bg-slate-950 text-purple-300/80 border-slate-800 hover:text-purple-300 hover:border-purple-800'
                "
              >
                ðŸ”¥ DoTs
              </button>
            </div>
          </div>

          <!-- Chronological Combat Events Feed (Vertical Scrollable) -->
          <div
            v-if="filteredEvents.length > 0"
            class="flex flex-col gap-2.5 text-sm max-h-[550px] overflow-y-auto pr-1"
          >
            <div
              v-for="(evt, idx) in filteredEvents"
              :key="idx"
              class="p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all flex-wrap"
              :class="
                evt.isDot
                  ? 'bg-purple-950/20 border-purple-900/40 hover:border-purple-800/60'
                  : evt.actorSide === 'blue'
                    ? 'bg-cyan-950/20 border-cyan-900/40 hover:border-cyan-800/60'
                    : 'bg-rose-950/20 border-rose-900/40 hover:border-rose-800/60'
              "
            >
              <!-- Left: Timestamp, Actor, Action, Target -->
              <div class="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  @click="actionCreatorTime = Math.round(evt.timestamp * 10) / 10"
                  title="Click to set this timestamp in the Action Creator"
                  class="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 hover:text-amber-300 font-mono font-bold text-xs sm:text-sm border border-slate-800 hover:border-amber-500/50 cursor-pointer transition-all"
                >
                  {{ evt.timestamp.toFixed(1) }}s
                </button>
                <span
                  class="font-bold text-base"
                  :class="evt.actorSide === 'blue' ? 'text-cyan-400' : 'text-rose-400'"
                >
                  {{ evt.actorName }}
                </span>
                <span
                  class="px-2.5 py-0.5 rounded-lg text-base font-bold font-mono border shadow-sm"
                  :class="
                    evt.isDot
                      ? 'bg-purple-950/80 text-purple-300 border-purple-700/60 shadow-purple-950/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-amber-950/30'
                  "
                >
                  {{ evt.action }}
                </span>
                <span
                  v-if="evt.badges?.includes('ðŸŽ¶ Echo') && !evt.action.includes('Echo')"
                  class="px-2.5 py-0.5 rounded-lg text-base font-bold font-mono border bg-pink-950/80 text-pink-300 border-pink-700/60 shadow-sm shadow-pink-950/40 inline-flex items-center gap-1.5"
                >
                  <img
                    :src="getBadgeDisplay('ðŸŽ¶ Echo').iconUrl"
                    alt="Echo"
                    width="16"
                    height="16"
                    class="w-4 h-4 rounded object-cover shrink-0 border border-pink-500/40"
                  />
                  <span>Echo</span>
                </span>
                <span class="text-slate-500 text-base font-bold">âž”</span>
                <span
                  class="font-bold text-base"
                  :class="evt.targetSide === 'blue' ? 'text-cyan-300' : 'text-rose-300'"
                >
                  {{ evt.targetName }}
                </span>
              </div>

              <!-- Right: Damage Amount, Target Rem. HP & Badges -->
              <div class="flex items-center gap-2.5 flex-wrap justify-end">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span
                    v-for="(badge, bIdx) in (evt.badges || []).filter((b: string) => b !== 'ðŸŽ¶ Echo')"
                    :key="bIdx"
                    class="text-base bg-amber-950/60 text-amber-300 border border-amber-800/50 px-2 py-0.5 rounded-lg font-mono font-bold shadow-sm shadow-amber-950/30 inline-flex items-center gap-1.5"
                  >
                    <img
                      v-if="getBadgeDisplay(badge).iconUrl"
                      :src="getBadgeDisplay(badge).iconUrl"
                      :alt="getBadgeDisplay(badge).label"
                      width="16"
                      height="16"
                      class="w-4 h-4 rounded object-cover shrink-0 border border-amber-500/40"
                    />
                    <span>{{ getBadgeDisplay(badge).label }}</span>
                  </span>
                </div>
                <!-- Combined Shield & Heal for W cast -->
                <template v-if="evt.shieldAmount !== undefined || evt.healAmount !== undefined">
                  <span
                    v-if="evt.shieldAmount && evt.shieldAmount > 0"
                    class="text-base font-extrabold font-mono px-2.5 py-0.5 rounded-lg border bg-sky-950/80 text-sky-200 border-sky-600/60 shadow-sm shadow-sky-950/40"
                  >
                    +{{ evt.shieldAmount }} SHIELD
                  </span>
                  <span
                    v-if="evt.healAmount && evt.healAmount > 0"
                    class="text-base font-extrabold font-mono px-2.5 py-0.5 rounded-lg border bg-emerald-950/80 text-emerald-300 border-emerald-700/60 shadow-sm shadow-emerald-950/40"
                  >
                    +{{ evt.healAmount }} HP
                  </span>
                </template>

                <!-- Standard badge for damage or standalone events -->
                <span
                  v-else
                  class="text-base font-extrabold font-mono px-2.5 py-0.5 rounded-lg border shadow-sm"
                  :class="
                    evt.dmgType === 'physical'
                      ? 'bg-orange-950/80 text-orange-400 border-orange-800/60 shadow-orange-950/40'
                      : evt.dmgType === 'magic'
                        ? 'bg-cyan-950/80 text-cyan-300 border-cyan-800/60 shadow-cyan-950/40'
                        : evt.dmgType === 'shield'
                          ? 'bg-sky-950/80 text-sky-200 border-sky-600/60 shadow-sky-950/40'
                          : evt.dmgType === 'heal'
                            ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60 shadow-emerald-950/40'
                            : 'bg-slate-950/90 text-slate-100 border-slate-600/70 shadow-slate-500/10'
                  "
                >
                  <template v-if="evt.dmgType === 'shield'"> +{{ evt.amount }} SHIELD </template>
                  <template v-else-if="evt.dmgType === 'heal'"> +{{ evt.amount }} HP </template>
                  <template v-else> {{ evt.amount }} {{ evt.dmgType.toUpperCase() }} </template>
                </span>
                <span class="text-base text-slate-400">
                  HP:
                  <strong :class="evt.remainingHp === 0 ? 'text-rose-500' : 'text-slate-200'">{{
                    evt.remainingHp
                  }}</strong>
                  <span
                    v-if="evt.remainingShield && evt.remainingShield > 0"
                    class="text-white font-bold ml-1"
                  >
                    (+{{ evt.remainingShield }})
                  </span>
                </span>
                <span
                  v-if="evt.isKo"
                  class="text-base bg-rose-950/90 text-rose-300 border border-rose-600/70 font-extrabold font-mono px-2.5 py-0.5 rounded-lg shadow-sm shadow-rose-950/40 animate-pulse"
                >
                  â˜ ï¸ K.O.
                </span>
              </div>
            </div>
          </div>

          <div
            v-else
            class="py-14 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-base font-mono"
          >
            <span class="text-slate-300 font-bold">No combat events recorded.</span>
            <span class="text-slate-400 mt-2 text-base">
              Add actions to the sequence above to start the simulation!
            </span>
          </div>
        </div>

</template>

<script setup lang="ts">
import { getBadgeDisplay } from '@/utils/calculatorDisplay'

const eventFilter = defineModel<'all' | 'blue' | 'red' | 'dot'>('eventFilter', { required: true })

defineProps<{
  centerViewTab: 'all' | 'actions' | 'log'
  // biome-ignore lint/suspicious/noExplicitAny: combat event shape
  filteredEvents: any[]
  // biome-ignore lint/suspicious/noExplicitAny: combat results shape
  combatResults: any
  actionCreatorTime: number
}>()
</script>
