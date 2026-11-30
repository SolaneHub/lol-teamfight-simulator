<template>
  <section
    data-testid="helia-tier-list"
    class="study-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-3"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight">
          Enchanters &amp; Supports Tier List (Z – G)
        </h2>
        <p class="text-sm text-slate-400">
          Live ranking at Lv {{ level }} · {{ totalAbilityHaste }} Haste ·
          {{ targetResistance }} Resists · {{ spellHitRatePct }}% Hit ·
          {{ activePositioningLabel }}
        </p>
      </div>
      <span class="text-xs font-mono text-slate-400 tabular-nums">
        {{ supportsCount }} supports
      </span>
    </div>

    <div class="helia-tiers-grid">
      <div
        v-for="group in tierGroups"
        :key="group.tier"
        :data-testid="`helia-tier-row-${group.tier}`"
        class="flex items-stretch rounded-xl bg-slate-950/65 border border-white/[0.07] overflow-hidden min-h-[52px]"
      >
        <div
          :class="tierBadgeClass(group.tier)"
          class="w-10 shrink-0 flex items-center justify-center font-mono font-black text-sm border-r border-white/[0.06]"
        >
          {{ group.tier }}
        </div>

        <div class="grow p-2 balanced-wrap items-center gap-1.5">
          <span v-if="group.entries.length === 0" class="text-xs font-mono text-slate-400 px-1">
            —
          </span>
          <button
            v-for="entry in group.entries"
            :key="entry.championId"
            type="button"
            :aria-pressed="entry.championId === selectedChampionId"
            :title="`${entry.championName} — Score ${entry.score}/100 (${entry.effectiveHps.toFixed(1)} HPS)`"
            @click="emit('selectChampion', entry.championId)"
            :class="
              entry.championId === selectedChampionId
                ? 'bg-cyan-500/20 border-cyan-400/70 text-white font-semibold'
                : 'bg-[#111827] border-white/[0.08] text-slate-200 hover:border-white/25'
            "
            class="px-2 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <img
              v-if="championsById.get(entry.championId)"
              :src="getChampionIconUrl(championsById.get(entry.championId) as NonNullable<ReturnType<typeof championsById.get>>)"
              alt=""
              width="16"
              height="16"
              loading="lazy"
              class="h-4 w-4 rounded object-cover shrink-0"
            />
            <span>{{ entry.championName }}</span>
            <span class="text-xs font-mono text-slate-400 tabular-nums">
              {{ entry.score }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getChampionIconUrl } from '@/data/championService'
import type { HeliaTier } from '@/engine/studies/helia/constants'
import type { HeliaTierGroup } from '@/engine/studies/helia/sweeps'
import type { Champion } from '@/types/champions'

defineProps<{
  level: number
  totalAbilityHaste: number
  targetResistance: number
  spellHitRatePct: number
  activePositioningLabel: string
  supportsCount: number
  tierGroups: HeliaTierGroup[]
  selectedChampionId: string
  championsById: Map<string, Champion>
}>()

const emit = defineEmits<{
  selectChampion: [championId: string]
}>()

function tierBadgeClass(tier: HeliaTier): string {
  switch (tier) {
    case 'Z':
      return 'bg-fuchsia-500/20 text-fuchsia-300'
    case 'S':
      return 'bg-cyan-500/20 text-cyan-300'
    case 'A':
      return 'bg-emerald-500/20 text-emerald-300'
    case 'B':
      return 'bg-lime-500/15 text-lime-300'
    case 'C':
      return 'bg-amber-500/15 text-amber-300'
    case 'D':
      return 'bg-orange-500/15 text-orange-300'
    case 'E':
      return 'bg-rose-500/15 text-rose-300'
    case 'F':
      return 'bg-red-500/15 text-red-300'
    default:
      return 'bg-slate-800/80 text-slate-400'
  }
}
</script>
