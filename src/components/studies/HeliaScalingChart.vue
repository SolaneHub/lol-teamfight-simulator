<template>
  <section
    class="helia-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight">
          Enchanters &amp; Supports — Healing per Second (Lv 1–20)
        </h2>
        <p class="text-sm text-slate-400 mt-0.5">
          Average HP/s from Level 1 to 20. Hover or click any support below to inspect.
        </p>
      </div>
    </div>

    <!-- MULTI-CHAMPION SVG PLOT -->
    <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
      <svg
        role="img"
        :aria-label="`Multi-champion Echoes of Helia linear HPS curve across levels 1 to 20, highlighting ${activeSeries?.championName ?? selectedChampionId}`"
        data-testid="helia-curve-svg"
        viewBox="0 0 460 210"
        class="w-full aspect-[460/210] min-h-[200px] max-h-[370px]"
      >
        <title>Echoes of Helia multi-champion HPS scaling curve</title>

        <!-- Subtle horizontal & vertical reference grid -->
        <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
          <line x1="42" y1="57" x2="446" y2="57" />
          <line x1="42" y1="100" x2="446" y2="100" />
          <line x1="42" y1="143" x2="446" y2="143" />
          <line
            v-for="tick in chartLevelGridTicks"
            :key="tick.level"
            :x1="tick.x"
            y1="14"
            :x2="tick.x"
            y2="186"
          />
        </g>

        <!-- Axes -->
        <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
        <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

        <!-- Background champion curves -->
        <polyline
          v-for="s in multiCurves.series"
          :key="s.championId"
          :points="s.linearPolyline"
          fill="none"
          :stroke="s.color"
          :stroke-width="s.championId === activeChartChampionId ? 3.2 : 1.25"
          :stroke-opacity="
            s.championId === activeChartChampionId ? 1 : hoveredChampionId ? 0.18 : 0.36
          "
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <!-- Active champion marker + floating callout -->
        <g v-if="activeSeries">
          <line
            :x1="activeChartPoint.x"
            y1="14"
            :x2="activeChartPoint.x"
            y2="186"
            :stroke="activeSeries.color"
            stroke-opacity="0.28"
            stroke-width="1"
            stroke-dasharray="3 3"
          />
          <circle
            :cx="activeChartPoint.x"
            :cy="activeChartPoint.y"
            r="5"
            :fill="activeSeries.color"
            stroke="#0b0f19"
            stroke-width="2"
          />
          <rect
            :x="Math.min(340, Math.max(46, activeChartPoint.x - 52))"
            :y="Math.max(16, activeChartPoint.y - 28)"
            width="104"
            height="20"
            rx="5"
            fill="#0b0f19"
            fill-opacity="0.92"
            :stroke="activeSeries.color"
            stroke-opacity="0.7"
            stroke-width="1"
          />
          <text
            :x="Math.min(392, Math.max(98, activeChartPoint.x))"
            :y="Math.max(29, activeChartPoint.y - 15)"
            text-anchor="middle"
            fill="#f8fafc"
            font-size="9"
            font-weight="600"
            font-family="ui-monospace, monospace"
          >
            {{ activeSeries.championName }}: {{ activeSeries.currentHps.toFixed(1) }}
          </text>
        </g>

        <!-- Y-axis ticks -->
        <text
          v-for="tick in linearYTicks"
          :key="tick.label"
          x="36"
          :y="tick.y + 3"
          text-anchor="end"
          fill="#94a3b8"
          font-size="9"
          font-family="ui-monospace, monospace"
        >
          {{ tick.label }}
        </text>
        <text
          x="10"
          y="100"
          text-anchor="middle"
          fill="#94a3b8"
          font-size="8.5"
          font-family="ui-monospace, monospace"
          transform="rotate(-90 10 100)"
        >
          HP/s
        </text>

        <!-- X-axis ticks (aligned with mapLinX(lvl) = 42 + ((lvl - 1) / 19) * 404) -->
        <text
          v-for="tick in chartLevelGridTicks"
          :key="tick.level"
          :x="tick.x"
          y="200"
          text-anchor="middle"
          fill="#94a3b8"
          font-size="9"
          font-family="ui-monospace, monospace"
        >
          Lv {{ tick.level }}
        </text>
      </svg>
    </div>

    <!-- INTERACTIVE BALANCED CHAMPION LEGEND (Photo + Name + HPS) -->
    <div class="balanced-wrap gap-1.5">
      <button
        v-for="s in multiCurves.series"
        :key="s.championId"
        type="button"
        :aria-pressed="s.championId === selectedChampionId"
        @mouseenter="emit('hoverChampion', s.championId)"
        @mouseleave="emit('hoverChampion', null)"
        @click="emit('selectChampion', s.championId)"
        :class="
          s.championId === selectedChampionId
            ? 'bg-slate-800/95 border-cyan-400/70 text-white'
            : 'bg-slate-950/70 border-white/[0.08] text-slate-300 hover:border-white/25'
        "
        class="px-2.5 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      >
        <img
          v-if="championsById.get(s.championId)"
          :src="getChampionIconUrl(championsById.get(s.championId) as NonNullable<ReturnType<typeof championsById.get>>)"
          alt=""
          width="16"
          height="16"
          loading="lazy"
          class="h-4 w-4 rounded object-cover shrink-0"
          :style="{ outline: `1.5px solid ${s.color}` }"
        />
        <span class="font-medium">{{ s.championName }}</span>
        <span class="font-mono text-xs text-slate-400 tabular-nums">
          {{ s.currentHps.toFixed(1) }}
        </span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getChampionIconUrl } from '@/data/championService'
import type {
  HeliaChampionCurveSeries,
  HeliaMultiCurveResult,
} from '@/engine/studies/helia/championFit'
import type { Champion } from '@/types/champions'

const props = defineProps<{
  multiCurves: HeliaMultiCurveResult
  selectedChampionId: string
  hoveredChampionId: string | null
  activeChartChampionId: string
  activeSeries: HeliaChampionCurveSeries | null | undefined
  activeChartPoint: { x: number; y: number }
  chartLevelGridTicks: Array<{ level: number; x: number }>
  championsById: Map<string, Champion>
}>()

const linearYTicks = computed(() => {
  const maxHps = Math.max(10, props.multiCurves.linearMaxY)
  return [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
    y: 186 - frac * 172,
    label: Math.round(frac * maxHps).toString(),
  }))
})

const emit = defineEmits<{
  selectChampion: [championId: string]
  hoverChampion: [championId: string | null]
}>()
</script>
