<template>
    <aside
      data-testid="adc-first-item-inputs-panel"
      aria-label="ADC 1st Item Study controls"
      class="study-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    >
      <!-- Rail Header -->
      <div
        class="p-4 bg-linear-to-br from-violet-500/[0.12] via-transparent to-emerald-500/[0.06] flex flex-col gap-3"
      >
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <div
              class="h-10 w-10 rounded-xl ring-1 ring-violet-400/50 overflow-hidden shrink-0 bg-slate-950 shadow-md"
            >
              <img
                v-if="itemIcons.yunTal"
                :src="itemIcons.yunTal"
                alt="Yun Tal Wildarrows"
                width="40"
                height="40"
                class="h-full w-full object-cover"
              />
            </div>
            <div class="min-w-0">
              <h1 class="text-xl font-bold text-white tracking-tight leading-tight text-balance">
                Kraken &amp; BotRK Study
              </h1>
              <p class="text-xs text-violet-300/90 leading-normal">
                {{
                  form.mode === 'two_item_core'
                    ? 'Yun Tal+IE · Kraken+BotRK · BotRK+IE'
                    : 'Yun Tal · Kraken · BotRK'
                }}
              </p>
            </div>
          </div>
          <span
            class="px-2.5 py-1 rounded-full bg-violet-500/15 ring-1 ring-violet-400/35 text-xs font-mono font-semibold text-violet-300 shrink-0 tabular-nums"
          >
            Lv {{ form.championLevel }}
          </span>
        </div>

        <!-- Comparison Mode: 1st Item vs Kraken+BotRK Dual Core -->
        <fieldset aria-label="Comparison mode" class="grid grid-cols-2 gap-1.5 border-0 p-0 m-0">
          <button
            type="button"
            :aria-pressed="form.mode === 'single_item'"
            @click="switchMode('single_item')"
            :class="
              form.mode === 'single_item'
                ? 'bg-violet-500/25 border-violet-400/70 text-white font-semibold'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
            "
            class="min-h-10 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
          >
            <span class="block text-xs leading-snug">1st Item Solo</span>
            <span class="block text-xs font-mono text-slate-400 leading-tight">YT vs Kr vs BotRK</span>
          </button>
          <button
            type="button"
            :aria-pressed="form.mode === 'two_item_core'"
            @click="switchMode('two_item_core')"
            :class="
              form.mode === 'two_item_core'
                ? 'bg-sky-500/25 border-sky-400/70 text-white font-semibold'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
            "
            class="min-h-10 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
          >
            <span class="block text-xs leading-snug">Kraken + BotRK?</span>
            <span class="block text-xs font-mono text-slate-400 leading-tight">2-Item Core Test</span>
          </button>
        </fieldset>

        <!-- Quick Game-Stage Presets -->
        <fieldset aria-label="Build stage preset" class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0">
          <button
            v-for="stage in buildStagePresets"
            :key="stage.id"
            type="button"
            :aria-pressed="activeStageId === stage.id"
            @click="applyStagePreset(stage)"
            :class="
              activeStageId === stage.id
                ? 'bg-violet-500/20 border-violet-400/60 text-white font-semibold'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
            "
            class="min-h-10 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
          >
            <span class="block text-xs leading-snug">{{ stage.label }}</span>
            <span class="block text-xs font-mono text-slate-400 leading-tight">{{ stage.sub }}</span>
          </button>
        </fieldset>
      </div>

      <!-- Target & Armor Pen Parameters -->
      <div class="p-4 flex flex-col gap-4">
        <!-- Enemy Max HP -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">Enemy Max HP</span>
            <span class="font-mono font-semibold text-emerald-300 tabular-nums">
              {{ form.targetMaxHp }} HP
            </span>
          </div>
          <input
            v-model.number="form.targetMaxHp"
            type="range"
            :min="ADC_STUDY_MIN_HP"
            :max="ADC_STUDY_MAX_HP"
            step="100"
            data-testid="adc-first-item-hp-input"
            class="accent-emerald-400 w-full cursor-pointer"
          />
        </label>

        <!-- Enemy Armor -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">Enemy Armor</span>
            <span class="font-mono font-semibold text-orange-300 tabular-nums">
              {{ form.targetArmor }} Ar
              <span class="text-xs text-slate-400 font-normal">
                ({{ Math.round((1 - analysis.physicalDamageMultiplier) * 100) }}% reduced)
              </span>
            </span>
          </div>
          <input
            v-model.number="form.targetArmor"
            type="range"
            min="40"
            max="300"
            step="10"
            data-testid="adc-first-item-armor-input"
            class="accent-orange-400 w-full cursor-pointer"
          />
        </label>

        <!-- % Armor Pen (Mortal / LDR Pairing) -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-100 font-medium">Paired % Armor Pen</span>
            <span class="font-mono text-xs text-amber-300 tabular-nums">
              Eff. Armor: {{ analysis.effectiveArmor.toFixed(0) }}
            </span>
          </div>
          <fieldset aria-label="Paired armor penetration" class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0">
            <button
              v-for="pen in ARMOR_PEN_OPTIONS"
              :key="pen.pct"
              type="button"
              :aria-pressed="form.armorPenPct === pen.pct"
              @click="form.armorPenPct = pen.pct"
              :class="
                form.armorPenPct === pen.pct
                  ? 'bg-amber-500/20 border-amber-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-10 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-xs font-mono leading-snug">{{ pen.label }}</span>
            </button>
          </fieldset>
        </div>

        <!-- Base AD Before This Item -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">AD Before Item</span>
            <span class="font-mono font-semibold text-violet-300 tabular-nums">
              {{ form.baseAd }} AD
            </span>
          </div>
          <input
            v-model.number="form.baseAd"
            type="range"
            min="70"
            max="300"
            step="10"
            data-testid="adc-first-item-ad-input"
            class="accent-violet-400 w-full cursor-pointer"
          />
        </label>
      </div>

      <!-- Key Synergy Toggles -->
      <div class="p-4 flex flex-col gap-2.5">
        <label
          :class="
            form.yunTalStacked
              ? 'bg-violet-500/15 border-violet-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">Yun Tal Stacked (25% Crit)</span>
            <span class="block text-xs font-mono text-violet-300/90 leading-normal">
              Uncheck to test fresh 0% Crit purchase
            </span>
          </div>
          <input
            v-model="form.yunTalStacked"
            type="checkbox"
            data-testid="adc-first-item-yuntal-stacked"
            class="h-4 w-4 accent-violet-400 shrink-0"
          />
        </label>

        <label
          :class="
            form.hasInfinityEdge
              ? 'bg-amber-500/15 border-amber-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">Infinity Edge</span>
            <span class="block text-xs font-mono text-amber-300/90 leading-normal">
              215% Crit Damage (amplifies Yun Tal)
            </span>
          </div>
          <input
            v-model="form.hasInfinityEdge"
            type="checkbox"
            data-testid="adc-first-item-ie-toggle"
            class="h-4 w-4 accent-amber-400 shrink-0"
          />
        </label>

        <label
          :class="
            form.isRanged
              ? 'bg-sky-500/15 border-sky-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              {{ form.isRanged ? 'Ranged ADC' : 'Melee Carry' }}
            </span>
            <span class="block text-xs font-mono text-sky-300/90 leading-normal">
              {{ form.isRanged ? 'BotRK 5% Cur HP · Kraken 80%' : 'BotRK 8% Cur HP · Kraken 100%' }}
            </span>
          </div>
          <input
            v-model="form.isRanged"
            type="checkbox"
            data-testid="adc-first-item-ranged-toggle"
            class="h-4 w-4 accent-sky-400 shrink-0"
          />
        </label>
      </div>
    </aside>
</template>

<script setup lang="ts">
import {
  ADC_STUDY_MAX_HP,
  ADC_STUDY_MIN_HP,
  type AdcFirstItemInput,
  type AdcStudyMode,
  type computeAdcFirstItemAnalysis,
} from '@/engine/studies/adcFirstItemMath'

defineProps<{
  form: AdcFirstItemInput
  analysis: ReturnType<typeof computeAdcFirstItemAnalysis>
  itemIcons: { yunTal: string; kraken: string; botrk: string }
  switchMode: (mode: AdcStudyMode) => void
  buildStagePresets: readonly StagePreset[]
  activeStageId: 'first' | 'two_ie' | 'three_pen'
  applyStagePreset: (stage: StagePreset) => void
}>()

const ARMOR_PEN_OPTIONS = [
  { pct: 0, label: '0%' },
  { pct: 10, label: '10%' },
  { pct: 20, label: '20%' },
  { pct: 30, label: '30%' },
  { pct: 40, label: '40%' },
] as const

interface StagePreset {
  readonly id: 'first' | 'two_ie' | 'three_pen'
  readonly label: string
  readonly sub: string
  readonly level: number
  readonly baseAd: number
  readonly existingBonusAsPct: number
  readonly existingCritPct: number
  readonly hasInfinityEdge: boolean
  readonly armorPenPct: number
  readonly yunTalStacked: boolean
}
</script>
