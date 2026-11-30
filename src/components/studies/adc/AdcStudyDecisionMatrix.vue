<template>
  <section
    data-testid="adc-first-item-decision-matrix"
    class="study-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
  >
    <div>
      <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
        Frontline Decision Matrix (Enemy Max HP × Enemy Armor)
      </h2>
      <p class="text-sm text-slate-400 leading-normal mt-0.5">
        Click any cell to jump to that target profile. Switch between 1st Item, 2 Items + IE, and
        3 Items + Pen in the left rail to see how Yun Tal overtakes Kraken &amp; BotRK!
      </p>
    </div>

    <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
      <table class="w-full text-left border-collapse text-sm">
        <thead>
          <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
            <th class="py-3 px-3.5 font-semibold text-balance">Enemy Max HP</th>
            <th
              v-for="col in ADC_MATRIX_ARMOR_COLUMNS"
              :key="col.armor"
              class="py-3 px-2.5 text-center font-semibold text-balance"
            >
              {{ col.label }} ({{ col.armor }} Ar)
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/[0.05]">
          <tr v-for="row in decisionMatrix" :key="row.targetMaxHp">
            <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
              {{ row.label }}
            </td>
            <td v-for="cell in row.cells" :key="cell.targetArmor" class="p-1.5 text-center">
              <button
                type="button"
                @click="selectMatrixScenario(cell.targetMaxHp, cell.targetArmor)"
                :class="[
                  matrixCellClass(cell.winner),
                  form.targetMaxHp === cell.targetMaxHp && form.targetArmor === cell.targetArmor
                    ? 'ring-2 ring-white/80'
                    : 'opacity-90 hover:opacity-100',
                ]"
                class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
              >
                <span class="block text-sm font-bold leading-snug">
                  {{ shortItemLabel(cell.winner) }}
                </span>
                <span class="block text-xs opacity-90 tabular-nums leading-normal">
                  +{{ cell.leadPct.toFixed(1) }}% DPS
                </span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Concise Rule-of-Thumb Summary -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
      <div class="rounded-xl border border-violet-400/25 bg-violet-500/[0.06] p-3.5">
        <span class="block font-bold text-violet-300 mb-1">Yun Tal (Crit Scaling King)</span>
        <p class="text-slate-200/90 text-pretty">
          Best 1st item for <strong>Crit ADCs</strong> (Jinx, Caitlyn, Sivir, Xayah, Aphelios):
          once stacked to 25% Crit + Flurry AS, it scales way harder with <strong>IE</strong> and
          <strong>Mortal/LDR</strong> than Kraken or BotRK.
        </p>
      </div>
      <div class="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
        <span class="block font-bold text-sky-300 mb-1">Kraken Slayer (Early Tempo, NOT Anti-Tank)</span>
        <p class="text-slate-200/90 text-pretty">
          Best <strong>1-item skirmish spike</strong> on On-Hit / AS carries (Kai'Sa, Vayne,
          Ashe, Akshan). Never buy it late "for tanks" — its 3rd-hit proc is flat physical damage.
        </p>
      </div>
      <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
        <span class="block font-bold text-emerald-300 mb-1">BotRK (HP-Stacker Shred + Sustain)</span>
        <p class="text-slate-200/90 text-pretty">
          Crushes <strong>high-HP targets</strong> (Mundo, Sion, Cho'Gath, Heartsteel) on On-Hit
          ADCs, plus 10% Lifesteal &amp; Slow for kiting. Always pair with
          <strong>% Armor Pen</strong> vs Armor stackers!
        </p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  ADC_MATRIX_ARMOR_COLUMNS,
  type AdcFirstItemId,
  type AdcFirstItemInput,
  type AdcFirstItemMatrixRow,
} from '@/engine/studies/adcFirstItemMath'

defineProps<{
  form: AdcFirstItemInput
  decisionMatrix: AdcFirstItemMatrixRow[]
  selectMatrixScenario: (maxHp: number, armor: number) => void
  shortItemLabel: (item: AdcFirstItemId) => string
  matrixCellClass: (item: AdcFirstItemId) => string
}>()
</script>
