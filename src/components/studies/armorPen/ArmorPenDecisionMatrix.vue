<template>
  <section
    data-testid="armor-pen-decision-matrix"
    class="study-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
  >
    <div>
      <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
        Break-Even Decision Matrix (Enemy Bonus HP × Enemy Armor)
      </h2>
      <p class="text-sm text-slate-400 leading-normal mt-0.5">
        Click any cell to jump to that target profile. Highlights <strong>Mortal Reminder</strong>
        whenever its break-even healing is trivially low (≤ 350 HP — 1 lifesteal/enchanter proc)
        and no ally has anti-heal.
      </p>
    </div>

    <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
      <table class="w-full text-left border-collapse text-sm">
        <thead>
          <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
            <th class="py-3 px-3.5 font-semibold text-balance">Enemy Bonus HP</th>
            <th
              v-for="col in ARMOR_MATRIX_COLUMNS"
              :key="col.armor"
              class="py-3 px-2.5 text-center font-semibold text-balance"
            >
              {{ col.label }} ({{ col.armor }} Ar)
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/[0.05]">
          <tr v-for="row in decisionMatrix" :key="row.targetBonusHp">
            <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
              {{ row.label }}
            </td>
            <td v-for="cell in row.cells" :key="cell.targetArmor" class="p-1.5 text-center">
              <button
                type="button"
                @click="selectMatrixScenario(cell.targetBonusHp, cell.targetArmor)"
                :class="[
                  matrixCellClass(cell.recommendedItem),
                  form.targetBonusHp === cell.targetBonusHp &&
                  form.targetArmor === cell.targetArmor
                    ? 'ring-2 ring-white/80'
                    : 'opacity-90 hover:opacity-100',
                ]"
                class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
              >
                <span class="block text-sm font-bold leading-snug">
                  {{ shortItemLabel(cell.recommendedItem) }}
                </span>
                <span class="block text-xs opacity-90 tabular-nums leading-normal">
                  <template v-if="cell.mortalBreakEvenHealHp === null">Ally GW</template>
                  <template v-else-if="cell.mortalBreakEvenHealHp === 0">MR ≥ 0 HP</template>
                  <template v-else>MR ≥ {{ cell.mortalBreakEvenHealHp }} HP</template>
                </span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Concise Rule-of-Thumb Summary -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
      <div class="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3.5">
        <span class="block font-bold text-amber-300 mb-1">The Collector (Squishies / Snowball)</span>
        <p class="text-slate-200/90 text-pretty">
          Best vs <strong>low Armor (&lt;90–100)</strong> and <strong>0 Bonus HP</strong>: +15
          extra AD, 10 Lethality, and the 5% execute crush squishies early.
        </p>
      </div>
      <div class="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
        <span class="block font-bold text-sky-300 mb-1">Lord Dominik's (Tanks / High HP)</span>
        <p class="text-slate-200/90 text-pretty">
          Best vs <strong>Armor + Bonus HP stackers</strong> when anti-heal is unnecessary or
          already covered by a teammate (35% Pen + up to +15% Giant Slayer).
        </p>
      </div>
      <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
        <span class="block font-bold text-emerald-300 mb-1">Mortal Reminder (300g Cheaper + GW)</span>
        <p class="text-slate-200/90 text-pretty">
          Costs <strong>300g less than LDR</strong> (+8.6 AD equiv.), so against low/mid Bonus HP
          targets it only needs a tiny amount of enemy healing (even 1 lifesteal/enchanter proc)
          to overtake LDR.
        </p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  ARMOR_MATRIX_COLUMNS,
  type ArmorPenInput,
  type ArmorPenMatrixRow,
  type ArmorPenRecommendedItem,
} from '@/engine/studies/armorPenMath'

defineProps<{
  form: ArmorPenInput
  decisionMatrix: ArmorPenMatrixRow[]
  selectMatrixScenario: (bonusHp: number, armor: number) => void
  shortItemLabel: (item: ArmorPenRecommendedItem) => string
  matrixCellClass: (item: ArmorPenRecommendedItem) => string
}>()
</script>
