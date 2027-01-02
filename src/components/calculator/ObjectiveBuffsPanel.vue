<template>
  <details
    data-testid="objective-buffs-panel"
    class="objective-buffs-panel bg-[#131926] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
  >
    <summary
      class="objective-buffs-summary flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 cursor-pointer select-none text-slate-200 hover:bg-slate-800/35 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-400 transition-colors"
    >
      <span class="flex items-center gap-2 min-w-0 shrink-0">
        <span aria-hidden="true" class="text-base leading-none">🐉</span>
        <span class="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-400">
          Objective Buffs
        </span>
      </span>

      <span
        data-testid="objective-buffs-summary"
        class="text-xs font-mono text-right truncate min-w-0"
        :class="hasAnyBuff ? 'text-slate-200 font-semibold' : 'text-slate-400'"
      >
        {{ summaryText }}
      </span>
    </summary>

    <div class="border-t border-slate-800 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
      <fieldset
        v-for="team in teams"
        :key="team.side"
        :data-testid="`buff-section-${team.side}`"
        class="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 sm:p-4 min-w-0"
      >
        <legend
          class="flex items-center gap-2 px-1.5 text-xs font-extrabold uppercase tracking-wider"
          :class="team.side === 'blue' ? 'text-cyan-400' : 'text-rose-400'"
        >
          <span
            aria-hidden="true"
            class="h-2.5 w-2.5 rounded-full shrink-0"
            :class="team.side === 'blue' ? 'bg-cyan-400' : 'bg-rose-400'"
          ></span>
          {{ team.label }}
        </legend>

        <!-- Epic & Jungle Buff Toggles -->
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="buff in toggleBuffs"
            :key="buff.key"
            type="button"
            :aria-pressed="team.buffs[buff.key]"
            :data-testid="`buff-${team.side}-${buff.key}`"
            :title="buff.title"
            @click="toggleBooleanBuff(team.buffs, buff.key)"
            class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
            :class="
              team.buffs[buff.key]
                ? team.side === 'blue'
                  ? 'bg-cyan-950/85 text-cyan-200 border-cyan-500 ring-1 ring-cyan-500/40'
                  : 'bg-rose-950/85 text-rose-200 border-rose-500 ring-1 ring-rose-500/40'
                : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
            "
          >
            <span class="flex items-center gap-1.5 min-w-0">
              <span aria-hidden="true" class="text-sm leading-none">{{ buff.icon }}</span>
              <span class="truncate">{{ buff.label }}</span>
            </span>
            <span
              class="text-[11px] font-mono font-extrabold uppercase shrink-0"
              :class="
                team.buffs[buff.key]
                  ? team.side === 'blue'
                    ? 'text-cyan-300'
                    : 'text-rose-300'
                  : 'text-slate-500'
              "
            >
              {{ team.buffs[buff.key] ? 'ON' : 'OFF' }}
            </span>
          </button>
        </div>

        <!-- Elemental Drake Stacks (0..4) -->
        <div class="grid grid-cols-2 gap-1.5">
          <div
            v-for="drake in elementalDrakes"
            :key="drake.key"
            class="flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition-colors"
            :class="
              team.buffs[drake.key] > 0
                ? team.side === 'blue'
                  ? 'bg-cyan-950/35 border-cyan-800/70'
                  : 'bg-rose-950/35 border-rose-800/70'
                : 'bg-slate-900/60 border-slate-800/80'
            "
          >
            <span class="flex items-center gap-1 text-xs font-semibold text-slate-200 min-w-0">
              <span aria-hidden="true" class="text-xs leading-none shrink-0">{{ drake.icon }}</span>
              <span class="truncate">{{ drake.label }}</span>
            </span>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                :aria-label="`Decrease ${team.label} ${drake.label} Drake stacks`"
                :data-testid="`buff-${team.side}-${drake.key}-dec`"
                :disabled="team.buffs[drake.key] <= 0"
                @click="stepDrake(team.buffs, drake.key, -1)"
                class="w-6 h-6 flex items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-200 text-xs font-bold leading-none hover:bg-slate-800 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
              >
                −
              </button>
              <span
                :data-testid="`buff-${team.side}-${drake.key}-count`"
                aria-live="polite"
                class="w-4 text-center text-xs font-mono font-bold tabular-nums"
                :class="team.buffs[drake.key] > 0 ? 'text-white' : 'text-slate-400'"
              >
                {{ team.buffs[drake.key] }}
              </span>
              <button
                type="button"
                :aria-label="`Increase ${team.label} ${drake.label} Drake stacks`"
                :data-testid="`buff-${team.side}-${drake.key}-inc`"
                :disabled="team.buffs[drake.key] >= 4"
                @click="stepDrake(team.buffs, drake.key, 1)"
                class="w-6 h-6 flex items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-200 text-xs font-bold leading-none hover:bg-slate-800 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <!-- Dragon Soul Select & Reset -->
        <div class="flex flex-col sm:flex-row sm:items-end gap-2 pt-1 border-t border-slate-800/80">
          <div class="flex-1 min-w-0 flex flex-col gap-1">
            <label
              :for="team.soulSelectId"
              class="text-xs font-bold uppercase tracking-wide text-slate-400"
            >
              Dragon Soul
            </label>
            <select
              :id="team.soulSelectId"
              v-model="team.buffs.soul"
              :data-testid="`buff-${team.side}-soul`"
              class="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400 cursor-pointer"
            >
              <option v-for="opt in soulOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <button
            type="button"
            :data-testid="`buff-${team.side}-reset`"
            :disabled="!hasSideBuff(team.buffs)"
            @click="resetSideBuffs(team.buffs)"
            class="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
          >
            Reset Buffs
          </button>
        </div>
      </fieldset>
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { SideBuffs } from '@/engine/formulas/monsterService'

type ToggleBuffKey = 'red' | 'blue' | 'baron' | 'elder'
type DrakeKey = 'infernal' | 'mountain' | 'ocean' | 'cloud' | 'hextech' | 'chemtech'

const blueBuffs = defineModel<SideBuffs>('blueBuffs', { required: true })
const redBuffs = defineModel<SideBuffs>('redBuffs', { required: true })

const blueSoulId = useId()
const redSoulId = useId()

const toggleBuffs: readonly { key: ToggleBuffKey; label: string; icon: string; title: string }[] = [
  { key: 'red', label: 'Red', icon: '🔴', title: 'Crest of Cinders (True damage burn & slow)' },
  { key: 'blue', label: 'Blue', icon: '🔵', title: 'Crest of Insight (+10 Ability Haste)' },
  { key: 'baron', label: 'Baron', icon: '🟣', title: 'Hand of Baron (+40 AD, +80 AP)' },
  { key: 'elder', label: 'Elder', icon: '🔥', title: 'Aspect of the Dragon (Burn & execute)' },
]

const elementalDrakes: readonly { key: DrakeKey; label: string; icon: string }[] = [
  { key: 'infernal', label: 'Infernal', icon: '🔥' },
  { key: 'mountain', label: 'Mountain', icon: '⛰️' },
  { key: 'ocean', label: 'Ocean', icon: '🌊' },
  { key: 'cloud', label: 'Cloud', icon: '💨' },
  { key: 'hextech', label: 'Hextech', icon: '⚡' },
  { key: 'chemtech', label: 'Chemtech', icon: '☣️' },
]

const soulOptions: readonly { value: string; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'infernal', label: 'Infernal Soul' },
  { value: 'mountain', label: 'Mountain Soul' },
  { value: 'ocean', label: 'Ocean Soul' },
  { value: 'cloud', label: 'Cloud Soul' },
  { value: 'hextech', label: 'Hextech Soul' },
  { value: 'chemtech', label: 'Chemtech Soul' },
]

const teams = computed(() => [
  { side: 'blue' as const, label: 'Blue Team', buffs: blueBuffs.value, soulSelectId: blueSoulId },
  { side: 'red' as const, label: 'Red Team', buffs: redBuffs.value, soulSelectId: redSoulId },
])

const toggleBooleanBuff = (buffs: SideBuffs, key: ToggleBuffKey) => {
  buffs[key] = !buffs[key]
}

const stepDrake = (buffs: SideBuffs, key: DrakeKey, delta: number) => {
  const next = Math.max(0, Math.min(4, buffs[key] + delta))
  buffs[key] = next
}

const resetSideBuffs = (buffs: SideBuffs) => {
  buffs.red = false
  buffs.blue = false
  buffs.baron = false
  buffs.elder = false
  buffs.infernal = 0
  buffs.mountain = 0
  buffs.ocean = 0
  buffs.cloud = 0
  buffs.hextech = 0
  buffs.chemtech = 0
  buffs.soul = 'none'
}

const hasSideBuff = (buffs: SideBuffs): boolean => {
  if (buffs.red || buffs.blue || buffs.baron || buffs.elder) {
    return true
  }
  if (buffs.soul && buffs.soul !== 'none') {
    return true
  }
  return elementalDrakes.some((d) => buffs[d.key] > 0)
}

const formatSideSummary = (buffs: SideBuffs): string => {
  const parts: string[] = []
  for (const b of toggleBuffs) {
    if (buffs[b.key]) {
      parts.push(b.label)
    }
  }
  for (const d of elementalDrakes) {
    const count = buffs[d.key]
    if (count > 0) {
      parts.push(`${count}× ${d.label}`)
    }
  }
  if (buffs.soul && buffs.soul !== 'none') {
    const soulOpt = soulOptions.find((o) => o.value === buffs.soul)
    parts.push(soulOpt ? soulOpt.label : `${buffs.soul} Soul`)
  }
  return parts.join(', ')
}

const hasAnyBuff = computed(() => hasSideBuff(blueBuffs.value) || hasSideBuff(redBuffs.value))

const summaryText = computed(() => {
  const blueSummary = formatSideSummary(blueBuffs.value)
  const redSummary = formatSideSummary(redBuffs.value)
  const segments: string[] = []
  if (blueSummary) {
    segments.push(`Blue: ${blueSummary}`)
  }
  if (redSummary) {
    segments.push(`Red: ${redSummary}`)
  }
  return segments.length > 0 ? segments.join(' · ') : 'No active buffs'
})
</script>

<style scoped>
.objective-buffs-summary {
  list-style: none;
}

.objective-buffs-summary::-webkit-details-marker {
  display: none;
}

.objective-buffs-summary::before {
  content: '';
  inline-size: 0.9em;
  block-size: 0.9em;
  flex-shrink: 0;
  background-color: currentColor;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E")
    no-repeat center / contain;
  rotate: -90deg;
}

.objective-buffs-panel[open] > .objective-buffs-summary::before {
  rotate: 0deg;
}

@media (prefers-reduced-motion: no-preference) {
  .objective-buffs-summary::before {
    transition: rotate 0.2s ease;
  }
}
</style>
