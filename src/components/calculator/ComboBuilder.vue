<template>
        <!-- 2. ACTION & COMBO CREATOR (COOLDOWN-AWARE SCHEDULER) -->
        <div
          class="bg-[#131926] border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-5"
        >
          <div
            class="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2"
          >
            <div class="flex items-center gap-2.5">
              <h2 class="type-heading font-bold text-amber-400 uppercase tracking-wider">
                âš¡ Action &amp; Combo Scheduler
              </h2>
            </div>

            <!-- Clear Actions Button -->
            <div class="flex items-center gap-2 flex-wrap">
              <button
                v-if="teamfightActionsCount > 0"
                type="button"
                @click="clearActionsAndResetTime"
                class="px-3 py-1.5 bg-rose-950/40 text-rose-300 hover:bg-rose-900 border border-rose-900/60 rounded-xl text-sm font-bold transition-all cursor-pointer"
              >
                ðŸ—‘ï¸ Clear ({{ teamfightActionsCount }})
              </button>
            </div>
          </div>

          <!-- 1. 3-COLUMN ARENA: BLUE TEAM (LEFT) | ABILITIES VERTICAL (CENTER) | RED TEAM (RIGHT) -->
          <div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 items-stretch">
            <!-- LEFT: BLUE TEAM -->
            <div class="flex flex-col gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div class="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div class="flex items-center gap-2">
                  <span aria-hidden="true" class="w-3 h-3 rounded-full bg-cyan-400"></span>
                  <span class="text-sm font-extrabold text-cyan-400 uppercase tracking-wide">
                    Blue Team
                  </span>
                </div>
                <span class="text-xs font-mono text-slate-400 font-bold">
                  {{ selectedAttackerSlots.length }} Active
                </span>
              </div>

              <!-- Blue Champions List -->
              <div class="flex flex-col gap-2">
                <button
                  v-for="s in selectedAttackerSlots"
                  :key="s.id"
                  type="button"
                  :aria-pressed="actionCreatorActorId === s.id"
                  @click="actionCreatorActorId = s.id"
                  class="flex items-center p-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all text-left min-w-0"
                  :class="
                    actionCreatorActorId === s.id
                      ? 'bg-cyan-950/90 text-white border-cyan-400 shadow-lg shadow-cyan-950/50 ring-2 ring-cyan-400/80'
                      : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-cyan-700 hover:text-white'
                  "
                >
                  <div class="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      v-if="s.champion"
                      :src="getChampionIconUrl(s.champion)"
                      alt=""
                      width="40"
                      height="40"
                      class="w-10 h-10 rounded-lg object-cover border-2 shrink-0"
                      :class="
                        actionCreatorActorId === s.id ? 'border-cyan-400' : 'border-slate-800'
                      "
                    />
                    <div class="min-w-0 flex-1">
                      <div class="text-sm font-bold text-white truncate">
                        {{ s.champion ? s.champion.name : s.role }}
                      </div>
                      <div class="text-xs font-mono text-cyan-400 font-semibold truncate">
                        {{ s.role }} Â· Lvl {{ s.level }}
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <!-- CENTER: ABILITY / ACTION (VERTICAL ORDER FROM PASSIVE TO R, THEN AA) -->
            <div
              class="md:col-span-2 2xl:col-span-1 order-3 2xl:order-2 flex flex-col gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800"
            >
              <div class="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <span class="text-sm font-extrabold text-amber-400 uppercase tracking-wide">
                  âš¡ Ability / Action
                </span>
                <span v-if="selectedActorStats" class="text-xs font-mono text-purple-400 font-bold">
                  {{ selectedActorStats.abilityHaste }} AH
                </span>
              </div>

              <!-- Innate Passive Card (Always active / innate, not manually castable) -->
              <div
                v-if="selectedActorSlot?.champion?.passive"
                class="flex items-center gap-2.5 p-2 px-3 rounded-xl bg-slate-900/90 border border-slate-800 text-sm"
                :title="
                  selectedActorSlot.champion.passive.description ||
                  selectedActorSlot.champion.passive.name
                "
              >
                <span
                  class="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-black text-xs shrink-0 bg-purple-950 text-purple-300 border border-purple-800/60"
                >
                  P
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-sm font-bold text-white truncate">
                      {{ selectedActorSlot.champion.passive.name }}
                    </span>
                    <span class="text-xs font-bold text-purple-400 shrink-0"> Innate </span>
                  </div>
                  <p class="text-xs text-slate-400 truncate">
                    Triggers automatically on spells &amp; attacks
                  </p>
                </div>
              </div>

              <!-- Vertical Abilities: Q âž” W âž” E âž” R âž” AA -->
              <div class="flex flex-col gap-2 flex-1">
                <button
                  v-for="act in ['Q', 'W', 'E', 'R', 'AA'] as const"
                  :key="act"
                  type="button"
                  :aria-pressed="actionCreatorSpell === act"
                  @click="selectSpellAction(act)"
                  :title="getAbilityFullTooltip(act)"
                  class="flex items-center justify-between p-2 px-3 rounded-xl text-sm font-bold transition-all border cursor-pointer min-w-0 flex-1 min-h-[44px]"
                  :class="
                    actionCreatorSpell === act
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/30 font-black'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                  "
                >
                  <div class="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                    <span
                      class="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-black text-sm shrink-0"
                      :class="
                        actionCreatorSpell === act
                          ? 'bg-slate-950 text-amber-400'
                          : 'bg-slate-800 text-slate-300'
                      "
                    >
                      {{ act }}
                    </span>
                    <span class="text-sm font-bold truncate">
                      {{ getShortAbilityName(act) }}
                    </span>
                  </div>

                  <span
                    class="text-xs font-mono font-bold px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap"
                    :class="
                      actionCreatorSpell === act
                        ? 'bg-amber-600/30 text-slate-950 font-black'
                        : 'bg-slate-950 text-slate-400 border border-slate-800'
                    "
                  >
                    {{ getSpellBadgeInfo(act) }}
                  </span>
                </button>
              </div>
            </div>

            <!-- RIGHT: RED TEAM -->
            <div
              class="order-2 2xl:order-3 flex flex-col gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800"
            >
              <div class="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div class="flex items-center gap-2">
                  <span aria-hidden="true" class="w-3 h-3 rounded-full bg-rose-400"></span>
                  <span class="text-sm font-extrabold text-rose-400 uppercase tracking-wide">
                    Red Team
                  </span>
                </div>
                <span class="text-xs font-mono text-slate-400 font-bold">
                  {{ selectedDefenderSlots.length }} Active
                </span>
              </div>

              <!-- Red Champions List -->
              <div class="flex flex-col gap-2">
                <button
                  v-for="s in selectedDefenderSlots"
                  :key="s.id"
                  type="button"
                  :aria-pressed="actionCreatorActorId === s.id"
                  @click="actionCreatorActorId = s.id"
                  class="flex items-center p-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all text-left min-w-0"
                  :class="
                    actionCreatorActorId === s.id
                      ? 'bg-rose-950/90 text-white border-rose-400 shadow-lg shadow-rose-950/50 ring-2 ring-rose-400/80'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-rose-700 hover:text-white'
                  "
                >
                  <div class="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      v-if="s.champion"
                      :src="getChampionIconUrl(s.champion)"
                      alt=""
                      width="40"
                      height="40"
                      class="w-10 h-10 rounded-lg object-cover border-2 shrink-0"
                      :class="
                        actionCreatorActorId === s.id ? 'border-rose-400' : 'border-slate-800'
                      "
                    />
                    <div class="min-w-0 flex-1">
                      <div class="text-sm font-bold text-white truncate">
                        {{ s.champion ? s.champion.name : s.role }}
                      </div>
                      <div class="text-xs font-mono text-rose-400 font-semibold truncate">
                        {{ s.role }} Â· Lvl {{ s.level }}
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <!-- 2. OPPOSING TARGET(S) SELECTION ROW -->
          <div class="flex flex-col gap-2 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <span class="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-wide">
                ðŸŽ¯ Opposing Target(s) ({{ availableTargets.length }} Available):
              </span>
              <button
                type="button"
                @click="toggleSelectAllTargets"
                class="text-xs sm:text-sm text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer font-bold whitespace-nowrap"
              >
                {{ isAllTargetsSelected ? 'Deselect All' : 'Select All (AOE)' }}
              </button>
            </div>
            <div class="flex items-center gap-2.5 flex-wrap">
              <label
                v-for="s in availableTargets"
                :key="s.id"
                class="flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-bold border cursor-pointer transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan-400 has-[:focus-visible]:outline-offset-2"
                :class="
                  actionCreatorTargetIds.includes(s.id)
                    ? 'bg-amber-950 text-amber-300 border-amber-500 font-bold shadow-md shadow-amber-950/40'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                "
              >
                <input
                  type="checkbox"
                  :value="s.id"
                  v-model="actionCreatorTargetIds"
                  class="sr-only"
                />
                <img
                  v-if="s.champion"
                  :src="getChampionIconUrl(s.champion)"
                  alt=""
                  width="24"
                  height="24"
                  class="w-6 h-6 rounded-md object-cover"
                />
                <span>{{ s.champion ? s.champion.name : s.role }}</span>
              </label>
            </div>
          </div>

          <!-- Cooldown Warning / Status & Smart Snap -->
          <div
            v-if="isSelectedSpellOnCooldown"
            class="flex items-center justify-between gap-3 p-3 bg-rose-950/30 border border-rose-900/60 rounded-xl text-sm text-rose-300 flex-wrap"
          >
            <div class="flex items-center gap-2">
              <span aria-hidden="true">âš ï¸</span>
              <span>
                <strong
                  >{{ actionCreatorSpell }} is on Cooldown at
                  <span class="font-mono">{{ actionCreatorTime.toFixed(1) }}s</span>!</strong
                >
                Ready at
                <span class="font-mono">{{ nextReadyTimeForSelectedSpell.toFixed(1) }}s</span>
              </span>
            </div>
            <button
              type="button"
              @click="snapToReadyTime"
              class="px-3 py-1.5 bg-amber-500 text-slate-950 font-extrabold rounded-lg hover:bg-amber-400 transition-all cursor-pointer text-xs sm:text-sm font-mono"
            >
              â±ï¸ Snap to {{ nextReadyTimeForSelectedSpell.toFixed(1) }}s
            </button>
          </div>

          <!-- Step 4: Timestamp & Submit -->
          <div
            class="flex items-center justify-between gap-4 pt-2 border-t border-slate-800/80 flex-wrap text-sm"
          >
            <div class="flex items-center gap-2.5 flex-wrap">
              <label
                for="calc-timestamp-input"
                class="text-xs sm:text-sm font-bold text-slate-300 uppercase"
                >Timestamp:</label
              >
              <input
                id="calc-timestamp-input"
                type="number"
                min="0"
                step="0.1"
                v-model.number="actionCreatorTime"
                class="min-h-10 py-1.5 w-24 bg-slate-950 text-white font-mono font-bold text-center rounded-xl border border-slate-800 text-sm"
              />
              <button
                type="button"
                @click="actionCreatorTime = Math.round((actionCreatorTime + 0.5) * 10) / 10"
                class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm font-mono text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
              >
                +0.5s
              </button>
              <button
                v-if="lastCombatEventTime > 0"
                type="button"
                @click="snapToLastEventTime"
                :title="
                  lastCombatEventAction
                    ? `Set to last damage/event (${lastCombatEventAction} at ${lastCombatEventTime.toFixed(1)}s)`
                    : `Set to last event (${lastCombatEventTime.toFixed(1)}s)`
                "
                class="px-3 py-2 rounded-xl bg-cyan-950/80 border border-cyan-800/60 text-xs sm:text-sm font-mono text-cyan-300 hover:text-cyan-200 hover:bg-cyan-900/60 font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow-sm"
              >
                <span>â±ï¸ Last Damage ({{ lastCombatEventTime.toFixed(1) }}s)</span>
              </button>
            </div>

            <button
              type="button"
              @click="submitTeamfightAction"
              class="px-5 py-2.5 bg-linear-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold rounded-xl text-sm transition-all shadow-lg shadow-orange-500/20 cursor-pointer flex items-center gap-2"
            >
              <span>âž• Add Action to Sequence</span>
            </button>
          </div>
        </div>

</template>

<script setup lang="ts">
import { getChampionIconUrl } from '@/data/championService'
import type { DraftSlot } from '@/types'

defineProps<{
  selectedAttackerSlots: DraftSlot[]
  selectedDefenderSlots: DraftSlot[]
  availableTargets: DraftSlot[]
  selectedActorSlot?: DraftSlot
  // biome-ignore lint/suspicious/noExplicitAny: calculated stats shape
  selectedActorStats?: any
  teamfightActionsCount: number
  isSelectedSpellOnCooldown: boolean
  lastCastTimeForSelectedSpell: number | null
  nextReadyTimeForSelectedSpell: number
  isAllTargetsSelected: boolean
  lastCombatEventTime: number
  lastCombatEventAction: string | null
  getShortAbilityName: (act: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA') => string
  getAbilityFullTooltip: (act: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA') => string
  getSpellBadgeInfo: (act: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA') => string
}>()

const actionCreatorActorId = defineModel<number>('actorId', { required: true })
const actionCreatorSpell = defineModel<'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'>('spell', { required: true })
const actionCreatorTime = defineModel<number>('time', { required: true })
const actionCreatorTargetIds = defineModel<number[]>('targetIds', { required: true })
const _enforceCooldowns = defineModel<boolean>('enforceCooldowns', { required: true })

const emit = defineEmits<{
  selectSpell: [act: 'Q' | 'W' | 'E' | 'R' | 'AA' | 'P']
  snapToReady: []
  snapToLastEvent: []
  toggleSelectAllTargets: []
  submitAction: []
  clearActions: []
}>()

const selectSpellAction = (act: 'Q' | 'W' | 'E' | 'R' | 'AA' | 'P') => emit('selectSpell', act)
const snapToReadyTime = () => emit('snapToReady')
const snapToLastEventTime = () => emit('snapToLastEvent')
const toggleSelectAllTargets = () => emit('toggleSelectAllTargets')
const submitTeamfightAction = () => emit('submitAction')
const clearActionsAndResetTime = () => emit('clearActions')
</script>

