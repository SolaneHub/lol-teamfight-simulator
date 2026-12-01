<template>
  <section
    data-testid="seraphine-w-aura-table"
    class="rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-3"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="text-sm font-semibold text-white">
          W Surround Sound — Scaling by Allies in Aura (Solo Sera → Sera + 4)
        </h3>
        <p class="text-xs text-slate-400">
          Per-ally and team-total values (at {{ avgAllyMissingHp }} avg missing HP) — click a card to select
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 text-xs font-mono">
        <span class="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200 tabular-nums">
          🛡️ {{ Math.round(healing.wShieldPerAlly) }} / ally
        </span>
        <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 tabular-nums">
          💚 {{ healing.wEffectiveMissingHpHealPct.toFixed(1) }}% Missing HP ({{ Math.round(healing.wHealPer1000MissingHp) }} / 1000)
        </span>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
      <button
        v-for="row in rows"
        :key="row.allies"
        type="button"
        :data-testid="`sera-w-aura-${row.allies}`"
        :aria-pressed="selectedAllies === row.allies"
        :class="
          selectedAllies === row.allies
            ? 'bg-emerald-500/12 border-emerald-400/60 ring-1 ring-emerald-400/35'
            : 'bg-slate-900/70 border-white/[0.08] hover:border-emerald-400/40'
        "
        class="text-left rounded-xl border p-3 flex flex-col gap-2 transition-colors cursor-pointer"
        @click="$emit('select-allies', row.allies)"
      >
        <div class="flex items-center justify-between gap-1">
          <span class="text-xs font-bold text-white">{{ row.label }}</span>
          <span
            v-if="selectedAllies === row.allies"
            class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-mono font-bold"
          >
            ACTIVE
          </span>
        </div>

        <div class="flex flex-col gap-1.5 text-xs font-mono">
          <div class="rounded-lg bg-slate-950/70 px-2.5 py-1.5 flex items-center justify-between">
            <span class="text-[10px] text-slate-400 uppercase">🛡️ Shield</span>
            <span class="font-bold text-sky-300 tabular-nums">
              {{ Math.round(row.teamShieldTotal).toLocaleString() }}
            </span>
          </div>
          <div class="rounded-lg bg-slate-950/70 px-2.5 py-1.5 flex items-center justify-between">
            <span class="text-[10px] text-slate-400 uppercase">💚 W / Diadem</span>
            <span class="font-bold text-emerald-300 tabular-nums">
              {{ Math.round(row.teamHealTotal).toLocaleString() }}
            </span>
          </div>
          <div class="rounded-lg bg-slate-950/70 px-2.5 py-1.5 flex items-center justify-between">
            <span class="text-[10px] text-slate-400 uppercase">✨ Helia</span>
            <span class="font-bold text-cyan-300 tabular-nums">
              {{ Math.round(row.heliaAndRuneSustain).toLocaleString() }}
            </span>
          </div>
        </div>

        <div class="pt-1.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono">
          <span class="text-slate-400">{{ Math.round(row.shieldPerAlly) }}/{{ Math.round(row.healPerAlly) }} ea</span>
          <span class="font-bold text-white tabular-nums">
            {{ Math.round(row.totalTeamSustain).toLocaleString() }}
          </span>
        </div>
        <div class="text-[10px] font-mono text-cyan-300/90 text-right tabular-nums">
          {{ row.sustainPerSec.toFixed(1) }} Sustain/s
        </div>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { SeraphineHealingBreakdown, SeraphineWAuraRow } from '@/engine/studies/seraphine/analysis'

defineProps<{
  rows: SeraphineWAuraRow[]
  selectedAllies: number
  avgAllyMissingHp: number
  healing: SeraphineHealingBreakdown
}>()

defineEmits<{
  'select-allies': [allies: number]
}>()
</script>
