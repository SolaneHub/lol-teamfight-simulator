<template>
        <!-- 4. VERTICAL ACTIONS SEQUENCE (CHAMPION ACTIONS IN VERTICAL SEQUENCE) -->
        <div
          v-if="centerViewTab === 'all' || centerViewTab === 'actions'"
          class="bg-[#131926] border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 font-mono text-base"
        >
          <div
            class="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2"
          >
            <div class="flex items-center gap-2.5 flex-wrap">
              <h2 class="text-base font-bold text-amber-400 uppercase tracking-wider">
                âš¡ Champion Action Sequence
              </h2>
              <span
                class="text-base text-slate-300 bg-slate-950 px-2.5 py-0.5 rounded-lg border border-slate-800 whitespace-nowrap"
              >
                {{ teamfightActions.length }} Scheduled
              </span>
            </div>

            <span class="text-base text-slate-500 hidden sm:inline">
              Executed in chronological order during combat
            </span>
          </div>

          <!-- Vertical List of Actions -->
          <div v-if="teamfightActions.length > 0" class="flex flex-col gap-3">
            <div
              v-for="(act, aIdx) in teamfightActions"
              :key="act.id"
              class="p-4 rounded-xl border bg-slate-950 border-slate-800 hover:border-slate-700 transition-all flex items-center justify-between gap-3 flex-wrap"
            >
              <!-- Left: Step number & Time -->
              <div class="flex items-center gap-3">
                <div
                  class="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 text-base font-extrabold text-slate-400"
                >
                  #{{ aIdx + 1 }}
                </div>
                <span
                  class="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400 font-extrabold text-base border border-slate-800"
                >
                  â±ï¸ {{ (act.timestamp ?? 0).toFixed(1) }}s
                </span>
              </div>

              <!-- Center: Champion âž” Spell âž” Targets -->
              <div class="flex items-center gap-2.5 flex-wrap">
                <!-- Champion -->
                <div
                  class="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-base font-bold"
                  :class="
                    act.actorSlotId <= 5
                      ? 'bg-cyan-950/70 text-cyan-300 border-cyan-800/70'
                      : 'bg-rose-950/70 text-rose-300 border-rose-800/70'
                  "
                >
                  <img
                    v-if="getSlotById(act.actorSlotId)?.champion"
                    :src="getChampionIconUrl(getSlotById(act.actorSlotId)?.champion as NonNullable<DraftSlot['champion']>)"
                    alt=""
                    width="20"
                    height="20"
                    class="w-5 h-5 rounded-md object-cover"
                  />
                  <span>
                    {{ act.actorSlotId <= 5 ? 'ðŸŸ¦' : 'ðŸŸ¥' }}
                    {{ getSlotById(act.actorSlotId)?.champion?.name || 'Champion' }}
                  </span>
                </div>

                <!-- Spell Badge -->
                <div
                  class="px-3 py-1 rounded-lg font-extrabold text-base border"
                  :class="
                    act.action === 'AA'
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                      : act.action === 'P'
                        ? 'bg-purple-950/80 text-purple-300 border-purple-700/60'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  "
                >
                  {{
                    act.action === 'AA'
                      ? 'Basic Attack (AA)'
                      : act.action === 'P'
                        ? 'Passive'
                        : `Ability ${act.action}`
                  }}
                </div>

                <span class="text-slate-500 text-base font-bold">âž”</span>

                <!-- Targets -->
                <div class="flex items-center gap-1.5 flex-wrap">
                  <div
                    v-for="targetSlot in getTargetSlots(act.targetSlotIds)"
                    :key="targetSlot.id"
                    class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-base"
                    :class="
                      targetSlot.id <= 5
                        ? 'bg-cyan-950/40 text-cyan-300 border-cyan-800/40'
                        : 'bg-rose-950/40 text-rose-300 border-rose-800/40'
                    "
                  >
                    <img
                      v-if="targetSlot.champion"
                      :src="getChampionIconUrl(targetSlot.champion)"
                      alt=""
                      width="16"
                      height="16"
                      class="w-4 h-4 rounded-md object-cover"
                    />
                    <span>{{ targetSlot.champion?.name || targetSlot.role }}</span>
                  </div>
                  <span
                    v-if="act.targetSlotIds.length > 1"
                    class="text-base font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-lg border border-amber-800/40"
                  >
                    AOE ({{ act.targetSlotIds.length }})
                  </span>
                </div>
              </div>

              <!-- Right: Reorder & Delete -->
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Move action earlier"
                  @click="moveActionUp(aIdx)"
                  :disabled="aIdx === 0"
                  class="p-1.5 px-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-base font-bold"
                  title="Move earlier (up)"
                >
                  <span aria-hidden="true">â–²</span>
                </button>
                <button
                  type="button"
                  aria-label="Move action later"
                  @click="moveActionDown(aIdx)"
                  :disabled="aIdx === teamfightActions.length - 1"
                  class="p-1.5 px-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-base font-bold"
                  title="Move later (down)"
                >
                  <span aria-hidden="true">â–¼</span>
                </button>
                <button
                  type="button"
                  aria-label="Remove action"
                  @click="removeTeamfightAction(aIdx)"
                  class="p-1.5 px-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-900 border border-rose-900/60 text-rose-300 hover:text-white cursor-pointer text-base font-bold ml-1"
                  title="Remove action"
                >
                  <span aria-hidden="true">âœ•</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Empty Actions Placeholder -->
          <div
            v-else
            class="py-10 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-base text-center p-6 gap-2"
          >
            <span class="text-lg font-bold text-slate-300">âš¡ No actions scheduled.</span>
            <span class="text-slate-400 max-w-lg text-base">
              Select a champion and ability above, then click
              <strong>Add Action to Sequence</strong> to start simulating combat!
            </span>
          </div>
        </div>

</template>

<script setup lang="ts">
import { getChampionIconUrl } from '@/data/championService'
import type { DraftSlot } from '@/types/draft'

defineProps<{
  centerViewTab: 'all' | 'actions' | 'log'
  // biome-ignore lint/suspicious/noExplicitAny: action item shape
  teamfightActions: any[]
  getSlotById: (slotId: number) => DraftSlot | undefined
  getTargetSlots: (targetIds: number[]) => DraftSlot[]
}>()

const emit = defineEmits<{
  moveUp: [index: number]
  moveDown: [index: number]
  remove: [index: number]
}>()

const moveActionUp = (index: number) => emit('moveUp', index)
const moveActionDown = (index: number) => emit('moveDown', index)
const removeTeamfightAction = (index: number) => emit('remove', index)
</script>
