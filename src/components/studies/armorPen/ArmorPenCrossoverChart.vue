<template>
    <section
      class="study-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            Crossover Curve — LDR vs Collector vs Mortal Reminder (40–300 Armor)
          </h2>
          <p class="text-sm text-slate-400 leading-normal mt-0.5">
            Pure combat damage across Enemy Armor at {{ form.currentAd }} AD and +{{
              form.targetBonusHp
            }}
            Bonus HP ({{
              form.equalizeGold ? '300g equalized: +8.6 AD on Collector & Mortal' : 'raw item stats'
            }}).
          </p>
        </div>
        <div class="flex items-center gap-4 text-sm font-mono">
          <span class="inline-flex items-center gap-1.5 text-sky-300">
            <span class="h-2.5 w-2.5 rounded-full bg-sky-400" /> LDR
          </span>
          <span class="inline-flex items-center gap-1.5 text-amber-300">
            <span class="h-2.5 w-2.5 rounded-full bg-amber-400" /> Collector
          </span>
          <span class="inline-flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Mortal
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          aria-label="Lord Dominik's Regards vs The Collector vs Mortal Reminder across 40 to 300 Armor"
          data-testid="armor-pen-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[340px]"
        >
          <title>LDR vs Collector vs Mortal Reminder</title>

          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartArmorGridTicks"
              :key="tick.armor"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <line
            :x1="curves.ldrPt.x"
            y1="14"
            :x2="curves.ldrPt.x"
            y2="186"
            stroke="#94a3b8"
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          <polyline
            :points="curves.mortalPolyline"
            fill="none"
            stroke="#34d399"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.collectorPolyline"
            fill="none"
            stroke="#fbbf24"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.ldrPolyline"
            fill="none"
            stroke="#38bdf8"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <circle
            :cx="curves.mortalPt.x"
            :cy="curves.mortalPt.y"
            r="4"
            fill="#34d399"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.collectorPt.x"
            :cy="curves.collectorPt.y"
            r="4"
            fill="#fbbf24"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.ldrPt.x"
            :cy="curves.ldrPt.y"
            r="4.8"
            fill="#ffffff"
            stroke="#38bdf8"
            stroke-width="2.4"
          />

          <text
            x="36"
            y="18"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            {{ curves.maxY }}
          </text>
          <text
            x="36"
            y="102"
            text-anchor="end"
            fill="#64748b"
            font-size="7.5"
            font-family="monospace"
          >
            {{ Math.round(curves.maxY / 2) }}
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
            v-for="tick in chartArmorTicks"
            :key="tick.armor"
            :x="tick.x"
            y="199"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            font-size="7.5"
            font-family="monospace"
          >
            {{ tick.armor }} Ar
          </text>
        </svg>
      </div>
    </section>
</template>

<script setup lang="ts">
import type {
  ArmorPenInput,
  computeArmorPenAnalysis,
  computeArmorPenComparisonCurves,
} from '@/engine/studies/armorPenMath'

defineProps<{
  form: ArmorPenInput
  analysis: ReturnType<typeof computeArmorPenAnalysis>
  curves: ReturnType<typeof computeArmorPenComparisonCurves>
  chartArmorTicks: { armor: number; x: number; anchor: string; edge: boolean }[]
  chartArmorGridTicks: { armor: number; x: number; anchor: string; edge: boolean }[]
}>()
</script>
