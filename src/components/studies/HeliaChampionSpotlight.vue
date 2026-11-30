<template>
  <section
    data-testid="helia-verdict-panel"
    class="helia-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
  >
    <!-- Top Row: Champion Spotlight + Verdict + Insights (fixed min-height prevents CLS during async load) -->
    <div
      class="p-4 sm:p-5 min-h-[168px] sm:min-h-[104px] bg-linear-to-r from-emerald-500/[0.07] via-transparent to-cyan-500/[0.04] flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.06]"
    >
      <div
        v-if="fitEvaluation && selectedChampion"
        class="flex items-start sm:items-center gap-3.5 min-w-0"
      >
        <div class="relative shrink-0">
          <img
            :src="getChampionIconUrl(selectedChampion)"
            :alt="selectedChampion.name"
            width="56"
            height="56"
            fetchpriority="high"
            class="h-14 w-14 rounded-2xl ring-2 ring-white/15 object-cover bg-slate-950 shadow-lg"
          />
          <span
            class="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-slate-950 ring-1 ring-white/15 text-xs font-mono font-bold text-white tabular-nums"
          >
            {{ fitEvaluation.score }}
          </span>
        </div>

        <div class="min-w-0 flex flex-col gap-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span
              data-testid="helia-verdict-badge"
              :class="
                fitEvaluation.verdict === 'BUILD'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/50'
                  : fitEvaluation.verdict === 'SITUATIONAL'
                    ? 'bg-amber-500/20 text-amber-300 ring-amber-400/50'
                    : 'bg-rose-500/20 text-rose-300 ring-rose-400/50'
              "
              class="px-2.5 py-0.5 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider shrink-0"
            >
              {{ fitEvaluation.verdict }}
            </span>
            <h2 class="type-heading font-semibold text-white tracking-tight">
              {{ fitEvaluation.headline }}
            </h2>
            <span
              data-testid="helia-elasticity-badge"
              :class="
                analysis.damageElasticity > 0
                  ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35'
                  : 'bg-amber-500/15 text-amber-300 ring-amber-400/35'
              "
              class="px-2 py-0.5 rounded-full ring-1 text-xs font-mono font-semibold shrink-0 tabular-nums"
              :title="
                analysis.damageElasticity > 0
                  ? 'More damage still adds healing charges'
                  : 'Charges are full — extra damage is wasted until you heal or shield an ally'
              "
            >
              {{ analysis.damageElasticity > 0 ? 'Still Charging' : 'Capped' }} ({{
                analysis.damageElasticity.toFixed(2)
              }})
            </span>
          </div>
          <p class="text-sm text-slate-300/90 leading-relaxed">
            {{ fitEvaluation.reasons.join(' · ') }}
          </p>
        </div>
      </div>
      <div v-else class="flex items-center gap-3.5 w-full animate-pulse" aria-hidden="true">
        <div class="h-14 w-14 rounded-2xl bg-slate-800/70 shrink-0"></div>
        <div class="flex flex-col gap-2 grow max-w-md">
          <div class="h-4 w-48 rounded bg-slate-800/70"></div>
          <div class="h-3 w-full rounded bg-slate-800/50"></div>
        </div>
      </div>
    </div>

    <!-- Bottom Row: 4-Column Telemetry Strip (Container-Responsive, Zero Nested Boxes) -->
    <div
      class="helia-kpi-grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] bg-slate-950/40"
    >
      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Effective Heal
        </span>
        <span
          data-testid="helia-effective-heal"
          class="helia-kpi-value font-mono font-extrabold text-emerald-300 tabular-nums"
        >
          {{ effectiveTotalHeal.toFixed(1) }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
          {{ (selectedSeries?.currentHps ?? analysis.sustainedHps).toFixed(1) }} HP/s average
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Damage for Full Heal
        </span>
        <span
          data-testid="helia-full-charge-dmg"
          class="helia-kpi-value font-mono font-extrabold text-amber-300 tabular-nums"
        >
          {{ analysis.damageCapThreshold.toFixed(1) }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
          Only {{ analysis.postMitDamageAtCap.toFixed(0) }} after resists
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Wasted Charges
        </span>
        <span
          data-testid="helia-overcap-waste"
          :class="analysis.overcapWasteCharges > 0 ? 'text-rose-400' : 'text-slate-200'"
          class="helia-kpi-value font-mono font-extrabold tabular-nums"
        >
          {{ analysis.overcapWasteCharges.toFixed(1) }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
          {{ Math.round(analysis.capUtilizationPct) }}% ·
          {{ analysis.storedSoulCharges.toFixed(0) }}/{{ analysis.maxSoulCharges }}
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Charge Efficiency
        </span>
        <span class="helia-kpi-value font-mono font-extrabold text-cyan-300 tabular-nums">
          {{ analysis.logEfficiencyPct.toFixed(1) }}%
        </span>
        <span class="text-xs text-slate-400 leading-snug">Ignores enemy Armor &amp; MR</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getChampionIconUrl } from '@/data/championService'
import type {
  HeliaChampionCurveSeries,
  HeliaFitEvaluation,
} from '@/engine/studies/helia/championFit'
import type { HeliaAnalysisResult } from '@/engine/studies/helia/coreMath'
import type { Champion } from '@/types/champions'

defineProps<{
  fitEvaluation: HeliaFitEvaluation | null
  selectedChampion: Champion | null
  analysis: HeliaAnalysisResult
  effectiveTotalHeal: number
  selectedSeries: HeliaChampionCurveSeries | null | undefined
}>()
</script>
