<template>
    <section
      class="study-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            Crossover Curve — Bloodletter vs Void Staff vs Cryptbloom (30–260 MR)
          </h2>
          <p class="text-sm text-slate-400 leading-normal mt-0.5">
            {{ form.includeUtilityValue ? 'Total teamfight value' : 'Pure team magic damage' }} at
            {{ form.currentAp }} AP ({{ activeRoleConfig.label }}, {{ form.fightDurationSec }}s
            fight).
          </p>
        </div>
        <div class="flex items-center gap-4 text-sm font-mono">
          <span class="inline-flex items-center gap-1.5 text-rose-300">
            <span class="h-2.5 w-2.5 rounded-full bg-rose-400" /> Bloodletter
          </span>
          <span class="inline-flex items-center gap-1.5 text-purple-300">
            <span class="h-2.5 w-2.5 rounded-full bg-purple-400" /> Void Staff
          </span>
          <span class="inline-flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Cryptbloom
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          aria-label="Bloodletter's Curse vs Void Staff vs Cryptbloom curve across 30 to 260 MR"
          data-testid="bloodletter-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[340px]"
        >
          <title>Bloodletter's Curse vs Void Staff vs Cryptbloom</title>

          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartMrGridTicks"
              :key="tick.mr"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <line
            :x1="penCurves.bloodletterPt.x"
            y1="14"
            :x2="penCurves.bloodletterPt.x"
            y2="186"
            stroke="#94a3b8"
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          <polyline
            :points="penCurves.cryptbloomPolyline"
            fill="none"
            stroke="#34d399"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="penCurves.voidStaffPolyline"
            fill="none"
            stroke="#c084fc"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="penCurves.bloodletterPolyline"
            fill="none"
            stroke="#fb7185"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <circle
            :cx="penCurves.cryptbloomPt.x"
            :cy="penCurves.cryptbloomPt.y"
            r="4"
            fill="#34d399"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="penCurves.voidStaffPt.x"
            :cy="penCurves.voidStaffPt.y"
            r="4"
            fill="#c084fc"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="penCurves.bloodletterPt.x"
            :cy="penCurves.bloodletterPt.y"
            r="4.8"
            fill="#ffffff"
            stroke="#fb7185"
            stroke-width="2.4"
          />

          <!-- Uniform SVG axis ticks (render ~12px at desktop width) -->
          <text
            x="36"
            y="18"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            {{ penCurves.maxY }}
          </text>
          <text
            x="36"
            y="102"
            text-anchor="end"
            fill="#64748b"
            font-size="7.5"
            font-family="monospace"
          >
            {{ Math.round(penCurves.maxY / 2) }}
          </text>
          <text
            x="36"
            y="188"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            0
          </text>

          <text
            v-for="tick in chartMrTicks"
            :key="tick.mr"
            :x="tick.x"
            y="199"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            font-size="7.5"
            font-family="monospace"
          >
            {{ tick.mr }} MR
          </text>
        </svg>
      </div>
    </section>

</template>

<script setup lang="ts">
import type {
  BloodletterAnalysisResult,
  BloodletterInput,
  BloodletterRecommendedItem,
} from '@/engine/studies/bloodletter/analysis'
import type { BloodletterRoleConfig } from '@/engine/studies/bloodletter/constants'
import {
  mapBloodletterMrToChartX,
  type PenComparisonCurves,
} from '@/engine/studies/bloodletter/sweeps'

defineProps<{
  penCurves: PenComparisonCurves
  analysis: BloodletterAnalysisResult
  activeRoleConfig: BloodletterRoleConfig
  form: BloodletterInput
  shortItemLabel: (item: BloodletterRecommendedItem) => string
  itemBadgeClass: (item: BloodletterRecommendedItem) => string
}>()

const chartMrTicks = [30, 80, 130, 180, 260].map((mr) => ({
  mr,
  x: mapBloodletterMrToChartX(mr),
  anchor: mr === 30 ? 'start' : mr === 260 ? 'end' : 'middle',
  edge: mr === 30 || mr === 260,
}))
const chartMrGridTicks = chartMrTicks.filter((t) => !t.edge)
</script>
