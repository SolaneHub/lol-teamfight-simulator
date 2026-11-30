<template>
    <section
      data-testid="adc-first-item-verdict-panel"
      class="study-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
    >
      <div
        class="p-4 sm:p-5 bg-linear-to-r from-violet-500/[0.09] via-transparent to-emerald-500/[0.05] flex flex-col gap-3 border-b border-white/[0.06]"
      >
        <div class="flex items-center gap-2.5 flex-wrap">
          <span
            data-testid="adc-first-item-winner-badge"
            :class="itemBadgeClass(analysis.winner)"
            class="px-3 py-1 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider shrink-0"
          >
            BEST DPS: {{ itemLabel(analysis.winner) }} (+{{ analysis.leadPct.toFixed(1) }}%)
          </span>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            {{ form.targetMaxHp }} HP · {{ form.targetArmor }} Armor ·
            {{ form.armorPenPct > 0 ? `${form.armorPenPct}% Pen` : 'No Armor Pen' }} ·
            {{ form.fightDurationSec }}s Fight
          </h2>
        </div>

        <!-- Anti-Frontline Physical Damage Reality Callout -->
        <div
          :class="
            form.targetArmor >= 160 && form.armorPenPct === 0
              ? 'bg-orange-500/15 border-orange-400/45 text-orange-100'
              : 'bg-slate-950/65 border-white/[0.08] text-slate-200'
          "
          class="rounded-xl border px-3.5 py-2.5 text-sm leading-normal flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span
            class="font-mono text-xs font-bold uppercase tracking-wider text-orange-300 shrink-0"
          >
            Frontline Reality:
          </span>
          <span v-if="form.targetArmor >= 160 && form.armorPenPct === 0" class="text-pretty">
            At <strong>{{ form.targetArmor }} Armor</strong> with 0% Armor Pen,
            <strong>{{ Math.round((1 - analysis.physicalDamageMultiplier) * 100) }}%</strong> of
            Kraken &amp; BotRK on-hit damage is mitigated (both deal <strong>physical</strong>
            damage!). Pair with <strong>Mortal Reminder / LDR</strong> to shred Armor stackers.
          </span>
          <span v-else class="text-pretty">
            <strong>BotRK</strong> scales with Enemy Max HP (best vs HP-stackers),
            <strong>Kraken</strong> gives the strongest early 1-item burst/skirmish, and
            <strong>Yun Tal</strong> scales best into <strong>IE + 100% Crit</strong>.
          </span>
        </div>
      </div>

      <!-- 3-Item Side-by-Side Comparison Cards -->
      <div
        class="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] bg-slate-950/45"
      >
        <!-- Yun Tal Wildarrows -->
        <div
          :class="analysis.winner === 'YUN_TAL' ? 'bg-violet-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.yunTal"
                  :src="itemIcons.yunTal"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-violet-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-violet-300 truncate leading-snug">
                  {{ form.mode === 'two_item_core' ? 'Yun Tal + IE' : 'Yun Tal Wildarrows' }}
                </span>
              </div>
              <span
                v-if="analysis.winner === 'YUN_TAL'"
                class="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              {{
                form.mode === 'two_item_core'
                  ? `6500g · 125 AD · 45%+30% AS · ${form.yunTalStacked ? '50%' : '25%'} Crit + IE`
                  : `3000g · 50 AD · 45%+30% AS · ${form.yunTalStacked ? '25%' : '0%'} Crit`
              }}
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Fight DPS</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.yunTal.dps) }}
                <span class="text-xs font-normal text-slate-400">/s</span>
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>{{ Math.round(analysis.yunTal.totalDamage) }} dmg ({{ analysis.yunTal.attacksPerSec.toFixed(2) }} AS)</span>
              <span class="text-violet-300">Crit Scaling</span>
            </div>
          </div>
        </div>

        <!-- Kraken Slayer -->
        <div
          :class="analysis.winner === 'KRAKEN' ? 'bg-sky-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.kraken"
                  :src="itemIcons.kraken"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-sky-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-sky-300 truncate leading-snug">
                  {{ form.mode === 'two_item_core' ? 'Kraken + BotRK' : 'Kraken Slayer' }}
                </span>
              </div>
              <span
                v-if="analysis.winner === 'KRAKEN'"
                class="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              {{
                form.mode === 'two_item_core'
                  ? '6200g · 85 AD · 65% AS · 10% LS · 0% Crit'
                  : '3000g · 45 AD · 40% AS · 4% MS · 3-Hit Phys'
              }}
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Fight DPS</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.kraken.dps) }}
                <span class="text-xs font-normal text-slate-400">/s</span>
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>{{ Math.round(analysis.kraken.totalDamage) }} dmg ({{ analysis.kraken.attacksPerSec.toFixed(2) }} AS)</span>
              <span class="text-sky-300">+{{ Math.round(analysis.kraken.passiveDamage) }} proc</span>
            </div>
          </div>
        </div>

        <!-- Blade of the Ruined King -->
        <div
          :class="analysis.winner === 'BOTRK' ? 'bg-emerald-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.botrk"
                  :src="itemIcons.botrk"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-emerald-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-emerald-300 truncate leading-snug">
                  {{ form.mode === 'two_item_core' ? 'BotRK + IE' : 'Blade of the Ruined King' }}
                </span>
              </div>
              <span
                v-if="analysis.winner === 'BOTRK'"
                class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              {{
                form.mode === 'two_item_core'
                  ? '6700g · 115 AD · 25% AS · 10% LS · 25% Crit + IE'
                  : '3200g · 40 AD · 25% AS · 10% LS · % Cur HP'
              }}
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Fight DPS</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.botrk.dps) }}
                <span class="text-xs font-normal text-slate-400">/s</span>
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>{{ Math.round(analysis.botrk.totalDamage) }} dmg ({{ analysis.botrk.attacksPerSec.toFixed(2) }} AS)</span>
              <span class="text-emerald-300">+{{ Math.round(analysis.botrk.passiveDamage) }} on-hit</span>
            </div>
          </div>
        </div>
      </div>
    </section>
</template>

<script setup lang="ts">
import type {
  AdcFirstItemId,
  AdcFirstItemInput,
  computeAdcFirstItemAnalysis,
} from '@/engine/studies/adcFirstItemMath'

defineProps<{
  form: AdcFirstItemInput
  analysis: ReturnType<typeof computeAdcFirstItemAnalysis>
  itemIcons: { yunTal: string; kraken: string; botrk: string }
  itemLabel: (item: AdcFirstItemId) => string
  itemBadgeClass: (item: AdcFirstItemId) => string
}>()
</script>
