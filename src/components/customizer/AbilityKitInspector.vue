<template>
          <!-- Champion Ability Kit -->
          <div
            v-if="activeChampion"
            class="workbench-ability-shell flex flex-col gap-3 mt-6 border-t border-slate-800/80 pt-6"
          >
            <h2 class="type-subheading text-slate-200 uppercase tracking-wider font-bold">
              Champion Ability Kit
            </h2>
            <div
              class="workbench-ability-grid bg-slate-950/60 border border-slate-900 rounded-xl p-3 sm:p-4"
            >
              <!-- LEFT COLUMN: Vertical Spells & Passive List -->
              <div
                class="workbench-ability-list flex flex-col gap-2.5 border-b border-slate-900/80 pb-4"
              >
                <!-- Passive Button/Row -->
                <button
                  type="button"
                  :aria-pressed="selectedSpellIndex === 'passive'"
                  @click="selectedSpellIndex = 'passive'"
                  :class="[
                    'group relative p-2.5 sm:p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 text-left w-full',
                    selectedSpellIndex === 'passive'
                      ? 'bg-slate-900/90 border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/50',
                  ]"
                >
                  <div
                    class="relative h-11 w-11 rounded-lg overflow-hidden border border-slate-800 shrink-0"
                  >
                    <img
                      :src="getChampionPassiveUrl(activeCustomizerSlot?.champion)"
                      alt=""
                      width="44"
                      height="44"
                      class="h-full w-full object-cover select-none pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      class="absolute bottom-0 right-0 bg-slate-950/90 text-xs text-amber-400 font-bold px-1.5 font-mono rounded-tl border-t border-l border-slate-800 leading-none py-0.5"
                      >P</span
                    >
                  </div>

                  <div class="flex flex-col min-w-0 grow">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-sm font-bold text-white truncate leading-snug">
                        {{ activeChampion?.passive.name }}
                      </h3>
                      <span class="text-xs font-mono font-bold text-amber-400 shrink-0">P</span>
                    </div>
                    <span class="text-xs text-slate-400 mt-0.5">Innate Passive</span>
                  </div>
                </button>

                <!-- Spells Buttons/Rows (Q, W, E, R) -->
                <div
                  v-for="(spell, idx) in activeChampion?.spells"
                  :key="spell.id"
                  :class="[
                    'group relative p-2.5 sm:p-3 rounded-xl border transition-all flex flex-col gap-2',
                    selectedSpellIndex === idx
                      ? 'bg-slate-900/90 border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/50',
                  ]"
                >
                  <button
                    type="button"
                    :aria-pressed="selectedSpellIndex === idx"
                    @click="selectedSpellIndex = idx"
                    class="flex items-center gap-3 text-left w-full cursor-pointer"
                  >
                    <!-- Icon + Key Badge -->
                    <div
                      class="relative h-11 w-11 rounded-lg overflow-hidden border border-slate-800 shrink-0"
                    >
                      <img
                        :src="getChampionSpellUrl(activeCustomizerSlot?.champion, idx)"
                        alt=""
                        width="44"
                        height="44"
                        class="h-full w-full object-cover select-none pointer-events-none"
                      />
                      <span
                        aria-hidden="true"
                        class="absolute bottom-0 right-0 bg-slate-950/90 text-xs text-cyan-400 font-bold px-1.5 font-mono rounded-tl border-t border-l border-slate-800 leading-none py-0.5"
                      >
                        {{ ['Q', 'W', 'E', 'R'][idx] }}
                      </span>
                    </div>

                    <!-- Spell Name, CD & Cost -->
                    <div class="flex flex-col min-w-0 grow">
                      <div class="flex items-center justify-between gap-2">
                        <h3 class="text-sm font-bold text-white truncate leading-snug">
                          {{ spell.name }}
                        </h3>
                        <span class="text-xs font-mono font-bold text-cyan-400 shrink-0">
                          {{ ['Q', 'W', 'E', 'R'][idx] }}
                        </span>
                      </div>

                      <!-- Cooldown & Cost -->
                      <div
                        class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono text-slate-400 mt-0.5"
                      >
                        <span class="whitespace-nowrap"
                          >CD:
                          <strong class="text-rose-400 font-semibold"
                            >{{ spell.cooldown?.[getSpellRank(idx) - 1] ?? '?' }}s</strong
                          ></span
                        >
                        <span class="whitespace-nowrap"
                          >Cost:
                          <strong class="text-sky-300 font-semibold">{{
                            spell.cost?.[getSpellRank(idx) - 1] ?? 0
                          }}</strong></span
                        >
                      </div>
                    </div>
                  </button>

                  <!-- Rank Control Buttons (1-5 for Q/W/E, 1-3 for R) -->
                  <div
                    class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/80 pt-2"
                  >
                    <span class="text-xs uppercase tracking-wider text-slate-400 font-bold"
                      >Rank</span
                    >
                    <fieldset
                      :aria-label="`${['Q', 'W', 'E', 'R'][idx]} rank`"
                      class="flex items-center gap-1.5 border-0 p-0 m-0"
                    >
                      <button
                        v-for="r in idx === 3 ? 3 : 5"
                        :key="r"
                        type="button"
                        :aria-label="`Set ${['Q', 'W', 'E', 'R'][idx]} rank to ${r}`"
                        :aria-pressed="getSpellRank(idx) === r"
                        @click="setSpellRank(idx, r)"
                        :class="[
                          'min-h-8 min-w-8 px-2 rounded text-xs font-bold font-mono transition-all flex items-center justify-center cursor-pointer',
                          getSpellRank(idx) === r
                            ? 'bg-cyan-500 text-slate-950 font-black shadow-sm scale-105'
                            : r <= getSpellRank(idx)
                              ? 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
                              : 'bg-slate-900/80 text-slate-400 hover:bg-slate-800',
                        ]"
                      >
                        {{ r }}
                      </button>
                    </fieldset>
                  </div>
                </div>
              </div>

              <!-- RIGHT COLUMN: Detailed Ability Card -->
              <div class="flex flex-col justify-start min-w-0">
                <!-- If Passive is selected -->
                <template v-if="selectedSpellIndex === 'passive'">
                  <div class="flex flex-col gap-2.5">
                    <div class="flex items-center gap-2 border-b border-slate-900/50 pb-2">
                      <span
                        class="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider"
                        >Passive</span
                      >
                      <h3 class="type-heading font-bold text-white leading-tight">
                        {{ activeChampion?.passive.name }}
                      </h3>
                    </div>
                    <p
                      v-if="activeChampion"
                      class="text-sm text-slate-200 leading-relaxed max-w-[65ch] text-start"
                      v-html="
                        sanitizeTooltipHtml(
                          interpolatePassiveDescription(
                            activeChampion.passive,
                            activeLevel,
                            activeCustomizerStats,
                            activeChampion.id,
                            activeCustomizerSlot?.role,
                          ),
                        )
                      "
                    ></p>
                  </div>
                </template>

                <!-- If active spell is selected -->
                <template
                  v-else-if="
                    typeof selectedSpellIndex === 'number' &&
                    activeChampion?.spells[selectedSpellIndex]
                  "
                >
                  <div class="flex flex-col gap-3">
                    <div
                      class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/50 pb-2.5"
                    >
                      <div class="flex items-center gap-2">
                        <span
                          class="text-xs text-cyan-400 font-mono font-bold uppercase tracking-wider"
                        >
                          {{ ['Q', 'W', 'E', 'R'][selectedSpellIndex] }}
                        </span>
                        <h3 class="type-heading font-bold text-white leading-tight">
                          {{ activeChampion?.spells[selectedSpellIndex]?.name }}
                        </h3>
                      </div>

                      <!-- Cooldown & Cost Details -->
                      <div
                        class="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-400 font-mono"
                      >
                        <span v-if="activeChampion?.spells[selectedSpellIndex]?.cooldown">
                          CD:
                          <span class="text-rose-400 font-semibold">
                            {{
                              activeChampion?.spells[selectedSpellIndex]?.cooldown?.[
                                getSpellRank(selectedSpellIndex) - 1
                              ]
                            }}s
                          </span>
                          <span v-if="getSpellHaste(selectedSpellIndex) > 0" class="text-slate-400">
                            →
                            <span class="text-cyan-400 font-semibold">
                              {{
                                Math.round(
                                  (activeChampion?.spells[selectedSpellIndex]?.cooldown?.[
                                    getSpellRank(selectedSpellIndex) - 1
                                  ] ?? 0) *
                                    (100 / (100 + getSpellHaste(selectedSpellIndex))) *
                                    10,
                                ) / 10
                              }}s
                            </span>
                            <span class="text-xs">
                              ({{ getSpellHaste(selectedSpellIndex) }} AH)</span
                            >
                          </span>
                        </span>

                        <span v-if="activeChampion?.spells[selectedSpellIndex]?.cost">
                          Cost:
                          <span class="text-cyan-300 font-semibold">
                            {{
                              activeChampion?.spells[selectedSpellIndex]?.cost?.[
                                getSpellRank(selectedSpellIndex) - 1
                              ]
                            }}
                          </span>
                          {{ activeChampion?.partype || 'Mana' }}
                        </span>

                        <span
                          class="bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs px-2 py-0.5 rounded font-mono font-bold"
                        >
                          Rank {{ getSpellRank(selectedSpellIndex) }}/{{
                            selectedSpellIndex === 3 ? 3 : 5
                          }}
                        </span>
                      </div>
                    </div>

                    <p
                      v-if="activeChampion && typeof selectedSpellIndex === 'number'"
                      class="text-sm text-slate-200 leading-relaxed max-w-[65ch] text-start"
                      v-html="
                        sanitizeTooltipHtml(
                          interpolateSpellTooltip(
                            activeChampion.spells[selectedSpellIndex],
                            activeCustomizerStats,
                            getSpellRank(selectedSpellIndex),
                          ),
                        )
                      "
                    ></p>
                  </div>
                </template>
              </div>
            </div>
          </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getChampionPassiveUrl, getChampionSpellUrl } from '@/data/championService'
import type { calculateStats } from '@/engine/formulas/draftService'
import { useDraftStore } from '@/stores/draft'
import { interpolatePassiveDescription, interpolateSpellTooltip } from '@/utils/abilityKitHelpers'
import { sanitizeTooltipHtml } from '@/utils/tooltipFormatter'

const props = defineProps<{
  stats: ReturnType<typeof calculateStats>
}>()

const draftStore = useDraftStore()
const { activeCustomizerSlot } = storeToRefs(draftStore)
const { setSpellRank } = draftStore

const activeCustomizerStats = computed(() => props.stats)
const activeLevel = computed(() => activeCustomizerSlot.value?.level ?? 1)
const activeChampion = computed(() => activeCustomizerSlot.value?.champion || null)

const selectedSpellIndex = ref<number | 'passive'>('passive')

watch(
  () => activeCustomizerSlot.value?.champion?.id,
  () => {
    selectedSpellIndex.value = 'passive'
  },
)


const getSpellRank = (spellIdx: number): number => {
  if (!activeCustomizerSlot.value) { return 1 }
  if (!activeCustomizerSlot.value.spellRanks) {
    activeCustomizerSlot.value.spellRanks = { q: 1, w: 1, e: 1, r: 1 }
  }
  const ranks = activeCustomizerSlot.value.spellRanks
  const keys: ('q' | 'w' | 'e' | 'r')[] = ['q', 'w', 'e', 'r']
  const key = keys[spellIdx] || 'q'
  return ranks[key] ?? 1
}

const getSpellHaste = (spellIdx: number): number => {
  if (!activeCustomizerStats.value) { return 0 }
  const baseHaste = activeCustomizerStats.value.abilityHaste.total || 0
  const basicHaste = activeCustomizerStats.value.abilityHaste.basicAbilityHaste || 0
  if (spellIdx === 3) {
    const hasUltimateHunter = [
      activeCustomizerSlot.value?.primaryRune1,
      activeCustomizerSlot.value?.primaryRune2,
      activeCustomizerSlot.value?.primaryRune3,
      activeCustomizerSlot.value?.secondaryRune1,
      activeCustomizerSlot.value?.secondaryRune2,
    ].some((r) => r?.key === 'UltimateHunter')
    return baseHaste + (hasUltimateHunter ? 31 : 0)
  }
  return baseHaste + basicHaste
}

</script>
