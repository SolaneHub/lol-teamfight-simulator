<template>
    <section
      data-testid="bloodletter-decision-matrix"
      class="helia-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
          Break-Even Decision Matrix (Team AP Count × Enemy MR)
        </h2>
        <p class="text-sm text-slate-400 leading-normal mt-0.5">
          Click any cell to inspect that scenario. Shows the winning item and its % lead over 2nd
          place.
        </p>
      </div>

      <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
              <th class="py-3 px-3.5 font-semibold text-balance">Team AP Comp</th>
              <th
                v-for="col in PEN_MATRIX_MR_COLUMNS"
                :key="col.mr"
                class="py-3 px-2.5 text-center font-semibold text-balance"
              >
                {{ col.label }} ({{ col.mr }} MR)
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.05]">
            <tr v-for="row in decisionMatrix" :key="row.alliedApSources">
              <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
                {{ row.label }}
              </td>
              <td v-for="cell in row.cells" :key="cell.targetMr" class="p-1.5 text-center">
                <button
                  type="button"
                  @click="selectMatrixScenario(cell.alliedApSources, cell.targetMr)"
                  :class="[
                    matrixCellClass(cell.winner),
                    form.alliedApSources === cell.alliedApSources && form.targetMr === cell.targetMr
                      ? 'ring-2 ring-white/80'
                      : 'opacity-90 hover:opacity-100',
                  ]"
                  class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
                >
                  <span class="block text-sm font-bold leading-snug">
                    {{ shortItemLabel(cell.winner) }}
                  </span>
                  <span class="block text-xs opacity-90 tabular-nums leading-normal">
                    +{{ cell.marginPct.toFixed(1) }}%
                  </span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Concise Rule-of-Thumb Summary -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
        <div class="rounded-xl border border-rose-400/25 bg-rose-500/[0.06] p-3.5">
          <span class="block font-bold text-rose-300 mb-1">Bloodletter's Curse (Max 1)</span>
          <p class="text-slate-200/90 text-pretty">
            Build on <strong>1 Frontline/Aura or DoT Support</strong> when your team has
            <strong>2+ AP</strong> (and nobody else has it), or on AP bruisers needing +400 HP.
          </p>
        </div>
        <div class="rounded-xl border border-purple-400/25 bg-purple-500/[0.06] p-3.5">
          <span class="block font-bold text-purple-300 mb-1">Void Staff (Pure Burst)</span>
          <p class="text-slate-200/90 text-pretty">
            Best for <strong>Solo AP burst</strong>, high-MR tanks, or as the
            <strong>2nd/3rd AP carry</strong> stacking 40% pen on top of an ally's Bloodletter.
          </p>
        </div>
        <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
          <span class="block font-bold text-emerald-300 mb-1">Cryptbloom (Haste + Utility)</span>
          <p class="text-slate-200/90 text-pretty">
            Best on <strong>backline mages in extended teamfights</strong> when +20 AH and the AoE
            Heal Nova outweigh ~3–5% raw burst loss vs Void Staff.
          </p>
        </div>
      </div>
    </section>
</template>

<script setup lang="ts">
import type { BloodletterInput, BloodletterRecommendedItem } from '@/engine/studies/bloodletter/analysis'
import {
  PEN_MATRIX_MR_COLUMNS,
  type PenDecisionMatrixRow,
} from '@/engine/studies/bloodletter/sweeps'

defineProps<{
  decisionMatrix: PenDecisionMatrixRow[]
  form: BloodletterInput
  selectMatrixScenario: (alliedAp: number, mr: number) => void
  shortItemLabel: (item: BloodletterRecommendedItem) => string
  matrixCellClass: (item: BloodletterRecommendedItem) => string
}>()
</script>
