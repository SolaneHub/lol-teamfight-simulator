<template>
    <section
      data-testid="armor-pen-verdict-panel"
      class="study-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
    >
      <div
        class="p-4 sm:p-5 bg-linear-to-r from-amber-500/[0.09] via-transparent to-sky-500/[0.05] flex flex-col gap-3 border-b border-white/[0.06]"
      >
        <div class="flex items-center gap-2.5 flex-wrap">
          <span
            data-testid="armor-pen-winner-badge"
            :class="itemBadgeClass(analysis.recommendedItem)"
            class="px-3 py-1 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider shrink-0"
          >
            BEST VALUE: {{ itemLabel(analysis.recommendedItem) }}
          </span>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            {{ form.currentAd }} AD · {{ form.targetArmor }} Armor · +{{ form.targetBonusHp }} Bonus
            HP
          </h2>
        </div>

        <!-- Mortal Reminder Break-Even Callout -->
        <div
          data-testid="armor-pen-breakeven-callout"
          :class="
            form.allyHasGrievousWounds
              ? 'bg-rose-500/15 border-rose-400/45 text-rose-100'
              : analysis.recommendedItem === 'MORTAL_REMINDER'
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                : 'bg-slate-950/65 border-white/[0.08] text-slate-200'
          "
          class="rounded-xl border px-3.5 py-2.5 text-sm leading-normal flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span
            class="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300 shrink-0"
          >
            Mortal Reminder Break-Even:
          </span>
          <span v-if="form.allyHasGrievousWounds" class="text-pretty">
            An ally already applies 40% Grievous Wounds —
            <strong>Mortal Reminder adds 0% extra Anti-Heal</strong>. Build
            <strong>Lord Dominik's Regards</strong> (35% Pen + Giant Slayer) or
            <strong>The Collector</strong> (squishies).
          </span>
          <span v-else-if="analysis.mortalBreakEvenHealHp === 0" class="text-pretty">
            With the <strong>300g cost advantage (+8.6 AD)</strong>, Mortal Reminder
            <strong>already beats LDR &amp; Collector on pure damage</strong> — its 40% Grievous
            Wounds is completely free!
          </span>
          <span v-else-if="analysis.recommendedItem === 'MORTAL_REMINDER'" class="text-pretty">
            Thanks to <strong>300g saved (+8.6 AD)</strong>, Mortal Reminder only trails
            {{ shortItemLabel(analysis.pureDamageWinner) }} by
            <strong>{{ Math.round(analysis.mortalDamageDeficit) }} dmg</strong> — it wins as soon
            as the target heals
            <strong class="text-emerald-300">≥ {{ analysis.mortalBreakEvenHealHp }} HP</strong>
            ({{ analysis.mortalBreakEvenLabel }}), making it the practical winner here.
          </span>
          <span v-else class="text-pretty">
            Mortal Reminder trails {{ shortItemLabel(analysis.pureDamageWinner) }} by
            <strong>{{ Math.round(analysis.mortalDamageDeficit) }} dmg</strong>
            ({{ form.equalizeGold ? 'with +8.6 AD for 300g saved' : 'raw stats only' }}). Switch to
            Mortal only if the target heals
            <strong class="text-emerald-300">≥ {{ analysis.mortalBreakEvenHealHp }} HP</strong>
            ({{ analysis.mortalBreakEvenLabel }}).
          </span>
        </div>
      </div>

      <!-- 3-Item Side-by-Side Comparison Cards -->
      <div
        class="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] bg-slate-950/45"
      >
        <!-- Lord Dominik's Regards -->
        <div
          :class="analysis.recommendedItem === 'LDR' ? 'bg-sky-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.ldr"
                  :src="itemIcons.ldr"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-sky-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-sky-300 truncate leading-snug">
                  Lord Dominik's
                </span>
              </div>
              <span
                v-if="analysis.recommendedItem === 'LDR'"
                class="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              3300g · 35 AD · 35% Pen · +{{ analysis.giantSlayerAmpPct.toFixed(0) }}% GS
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Pure Damage</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.ldrDamage) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Eff. Armor: {{ analysis.ldrEffectiveArmor.toFixed(0) }}</span>
              <span class="text-sky-300">3300g (+300g cost)</span>
            </div>
          </div>
        </div>

        <!-- The Collector -->
        <div
          :class="analysis.recommendedItem === 'COLLECTOR' ? 'bg-amber-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.collector"
                  :src="itemIcons.collector"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-amber-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-amber-300 truncate leading-snug">
                  The Collector
                </span>
              </div>
              <span
                v-if="analysis.recommendedItem === 'COLLECTOR'"
                class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              3000g · 50 AD · 10 Lethality · 5% Exec
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Pure Damage</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.collectorDamage) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Eff. Armor: {{ analysis.collectorEffectiveArmor.toFixed(0) }}</span>
              <span class="text-amber-300">
                +{{ Math.round(analysis.collectorExecuteBonusDmg) }} exec
                <template v-if="analysis.goldBonusAdApplied > 0">
                  · +{{ analysis.goldBonusAdApplied.toFixed(1) }} AD
                </template>
              </span>
            </div>
          </div>
        </div>

        <!-- Mortal Reminder -->
        <div
          :class="analysis.recommendedItem === 'MORTAL_REMINDER' ? 'bg-emerald-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.mortal"
                  :src="itemIcons.mortal"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-emerald-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-emerald-300 truncate leading-snug">
                  Mortal Reminder
                </span>
              </div>
              <span
                data-testid="armor-pen-mortal-breakeven-badge"
                class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold shrink-0 tabular-nums"
              >
                <template v-if="analysis.mortalBreakEvenHealHp === null">ALLY GW</template>
                <template v-else-if="analysis.mortalBreakEvenHealHp === 0">BEST · FREE GW</template>
                <template v-else-if="analysis.recommendedItem === 'MORTAL_REMINDER'">
                  BEST · ≥ {{ analysis.mortalBreakEvenHealHp }} HP
                </template>
                <template v-else>≥ {{ analysis.mortalBreakEvenHealHp }} HP</template>
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              3000g · 35 AD · 30% Pen · 40% Wounds
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">Pure Damage</span>
              <span class="study-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.mortalDamage) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Eff. Armor: {{ analysis.mortalEffectiveArmor.toFixed(0) }}</span>
              <span class="text-emerald-300">
                {{ analysis.mortalBreakEvenLabel }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
</template>

<script setup lang="ts">
import type {
  ArmorPenInput,
  ArmorPenRecommendedItem,
  computeArmorPenAnalysis,
} from '@/engine/studies/armorPenMath'

defineProps<{
  form: ArmorPenInput
  analysis: ReturnType<typeof computeArmorPenAnalysis>
  itemIcons: { ldr: string; collector: string; mortal: string }
  itemLabel: (item: ArmorPenRecommendedItem) => string
  shortItemLabel: (item: ArmorPenRecommendedItem) => string
  itemBadgeClass: (item: ArmorPenRecommendedItem) => string
}>()
</script>
