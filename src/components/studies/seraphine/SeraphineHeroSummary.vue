<template>
  <section
    data-testid="seraphine-hero-panel"
    class="study-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
  >
    <!-- Top Banner -->
    <div
      class="p-4 sm:p-5 bg-linear-to-r from-pink-500/[0.09] via-fuchsia-500/[0.04] to-emerald-500/[0.07] flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.06]"
    >
      <div class="flex items-start sm:items-center gap-3.5 min-w-0">
        <img
          v-if="seraphineIconUrl"
          :src="seraphineIconUrl"
          alt="Seraphine"
          width="56"
          height="56"
          fetchpriority="high"
          class="h-14 w-14 rounded-2xl ring-2 ring-pink-400/35 object-cover bg-slate-950 shadow-lg shrink-0"
        />
        <div class="min-w-0 flex flex-col gap-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span
              :class="
                form.echoEnabled
                  ? 'bg-pink-500/20 text-pink-200 ring-pink-400/50'
                  : 'bg-slate-800/80 text-slate-300 ring-white/15'
              "
              class="px-2.5 py-0.5 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider"
            >
              {{ form.echoEnabled ? form.echoChoice : 'No Echo' }}
            </span>
            <h2 class="type-heading font-semibold text-white tracking-tight">
              Combined Combat Value ({{ cycle.durationSec }}s): {{ Math.round(cycle.totalPostMitDamage + cycle.totalTeamSustain).toLocaleString() }}
            </h2>
          </div>
          <p class="text-sm text-slate-300/90 leading-relaxed">
            W CD <strong class="text-white">{{ analysis.healing.wCooldownSec.toFixed(1) }}s</strong> ·
            {{ cycle.counts.notesFired }} Notes fired ·
            Windup {{ (analysis.stats.windupSec * 1000).toFixed(0) }}ms @ {{ analysis.stats.attackSpeed }} AS
          </p>
        </div>
      </div>
    </div>

    <!-- 4-Column KPI Strip (100% synced with Simulated Combat Cycle) -->
    <div class="study-kpi-grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] bg-slate-950/40">
      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Total Damage ({{ cycle.durationSec }}s)
        </span>
        <span
          data-testid="sera-combo-damage"
          class="study-kpi-value font-mono font-extrabold text-pink-300 tabular-nums"
        >
          {{ Math.round(cycle.totalPostMitDamage).toLocaleString() }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums">
          {{ Math.round(cycle.totalPreMitDamage).toLocaleString() }} pre-mit
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Sustained DPS ({{ cycle.durationSec }}s)
        </span>
        <span
          data-testid="sera-sustained-dps"
          class="study-kpi-value font-mono font-extrabold text-fuchsia-300 tabular-nums"
        >
          {{ cycle.dps.toFixed(1) }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums">
          {{ (cycle.totalPreMitDamage / cycle.durationSec).toFixed(1) }} pre-mit/s
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Team Shield + Heal ({{ cycle.durationSec }}s)
        </span>
        <span
          data-testid="sera-team-sustain"
          class="study-kpi-value font-mono font-extrabold text-emerald-300 tabular-nums"
        >
          {{ Math.round(cycle.totalTeamSustain).toLocaleString() }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums">
          🛡️ {{ Math.round(cycle.totalTeamShield).toLocaleString() }} · 💚 {{ Math.round(cycle.totalTeamHeal).toLocaleString() }}
        </span>
      </div>

      <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Sustained Sustain/s ({{ cycle.durationSec }}s)
        </span>
        <span
          data-testid="sera-sustained-hps"
          class="study-kpi-value font-mono font-extrabold text-cyan-300 tabular-nums"
        >
          {{ cycle.sustainPerSec.toFixed(1) }}
        </span>
        <span class="text-xs font-mono text-slate-400 tabular-nums">
          {{ cycle.healPerSec.toFixed(1) }} HP/s · {{ cycle.shieldPerSec.toFixed(1) }} Sh/s
        </span>
      </div>
    </div>

    <!-- Per-Ability Cumulative Breakdown Strip (100% synced with Cycle Totals) -->
    <div class="p-3.5 sm:p-4 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-slate-950/25">
      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">Q High Note ({{ cycle.counts.q }}×)</div>
        <div class="text-sm font-mono font-bold text-pink-200 tabular-nums">
          {{ Math.round(cycle.breakdown.qDamage).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          {{ cycle.durationSec }}s total
        </div>
      </div>

      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">E Beat Drop ({{ cycle.counts.e }}×)</div>
        <div class="text-sm font-mono font-bold text-violet-200 tabular-nums">
          {{ Math.round(cycle.breakdown.eDamage).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          {{ cycle.durationSec }}s total
        </div>
      </div>

      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">R Encore ({{ cycle.counts.r }}×)</div>
        <div class="text-sm font-mono font-bold text-fuchsia-200 tabular-nums">
          {{ Math.round(cycle.breakdown.rDamage).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          {{ form.includeUltimate && analysis.stats.ranks.r > 0 ? `Rank ${analysis.stats.ranks.r}` : 'Excluded' }}
        </div>
      </div>

      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">AA / Notes / Procs</div>
        <div class="text-sm font-mono font-bold text-amber-200 tabular-nums">
          {{ Math.round(cycle.breakdown.aaNotesAndProcsDamage).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          {{ cycle.counts.aa }} AA · {{ cycle.counts.notesFired }} Notes
        </div>
      </div>

      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">Team Shield ({{ cycle.counts.w }}W)</div>
        <div class="text-sm font-mono font-bold text-sky-200 tabular-nums">
          {{ Math.round(cycle.totalTeamShield).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          {{ Math.round(analysis.healing.wShieldPerAlly) }} / ally / cast
        </div>
      </div>

      <div class="rounded-xl bg-slate-900/60 border border-white/[0.06] px-3 py-2">
        <div class="text-[11px] text-slate-400 font-medium">Team Heal ({{ cycle.durationSec }}s)</div>
        <div class="text-sm font-mono font-bold text-emerald-200 tabular-nums">
          {{ Math.round(cycle.totalTeamHeal).toLocaleString() }}
        </div>
        <div class="text-[10px] font-mono text-slate-400">
          W/Diadem {{ Math.round(cycle.totalTeamHeal - cycle.totalHeliaHeal) }} · Helia {{ Math.round(cycle.totalHeliaHeal) }}
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { SeraphineAnalysisResult } from '@/engine/studies/seraphine/analysis'
import type { SeraphineInput } from '@/engine/studies/seraphine/constants'
import type { SeraphineCycleSummary } from '@/engine/studies/seraphine/cycleSim'

defineProps<{
  form: SeraphineInput
  analysis: SeraphineAnalysisResult
  cycle: SeraphineCycleSummary
  seraphineIconUrl: string
}>()
</script>
