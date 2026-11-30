<template>
    <aside
      data-testid="armor-pen-inputs-panel"
      aria-label="Armor Pen Study controls"
      class="study-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    >
      <!-- Rail Header -->
      <div
        class="p-4 bg-linear-to-br from-amber-500/[0.11] via-transparent to-sky-500/[0.06] flex flex-col gap-3"
      >
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <div
              class="h-10 w-10 rounded-xl ring-1 ring-amber-400/50 overflow-hidden shrink-0 bg-slate-950 shadow-md"
            >
              <img
                v-if="itemIcons.ldr"
                :src="itemIcons.ldr"
                alt="Lord Dominik's Regards"
                width="40"
                height="40"
                class="h-full w-full object-cover"
              />
            </div>
            <div class="min-w-0">
              <h1 class="text-xl font-bold text-white tracking-tight leading-tight text-balance">
                Armor Pen Study
              </h1>
              <p class="text-xs text-amber-300/90 leading-normal">
                LDR · Collector · Mortal Reminder
              </p>
            </div>
          </div>
          <span
            class="px-2.5 py-1 rounded-full bg-amber-500/15 ring-1 ring-amber-400/35 text-xs font-mono font-semibold text-amber-300 shrink-0 tabular-nums"
          >
            +{{ analysis.giantSlayerAmpPct.toFixed(0) }}% GS
          </span>
        </div>
      </div>

      <!-- Build & Target Parameters -->
      <div class="p-4 flex flex-col gap-4">
        <!-- Your Current AD -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">Your Current AD</span>
            <span class="font-mono font-semibold text-amber-300 tabular-nums">
              {{ form.currentAd }} AD
              <span class="text-xs text-slate-400 font-normal">
                (→ {{ form.currentAd + 35 }} / {{ form.currentAd + 50 }})
              </span>
            </span>
          </div>
          <input
            v-model.number="form.currentAd"
            type="range"
            min="100"
            max="450"
            step="10"
            data-testid="armor-pen-ad-input"
            class="accent-amber-400 w-full cursor-pointer"
          />
        </label>

        <!-- Existing Crit Chance -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-100 font-medium">Existing Crit Chance</span>
            <span class="font-mono text-xs text-amber-300 tabular-nums">
              {{ Math.min(100, form.existingCritPct + 25) }}% after item
            </span>
          </div>
          <fieldset aria-label="Existing crit chance" class="grid grid-cols-4 gap-1.5 border-0 p-0 m-0">
            <button
              v-for="crit in [0, 25, 50, 75]"
              :key="crit"
              type="button"
              :aria-pressed="form.existingCritPct === crit"
              @click="form.existingCritPct = crit"
              :class="
                form.existingCritPct === crit
                  ? 'bg-amber-500/20 border-amber-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-10 rounded-lg border px-2 py-2 text-center cursor-pointer transition-all"
            >
              <span class="block text-sm font-mono leading-snug">{{ crit }}%</span>
            </button>
          </fieldset>
        </div>

        <!-- Enemy Armor Slider + Presets -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <label for="armor-pen-armor-slider" class="text-slate-100 font-medium">
              Enemy Armor
            </label>
            <span class="font-mono font-semibold text-orange-300 tabular-nums">
              {{ form.targetArmor }} Armor
              <span class="text-xs text-slate-400 font-normal">
                (LDR → {{ analysis.ldrEffectiveArmor.toFixed(0) }})
              </span>
            </span>
          </div>
          <input
            id="armor-pen-armor-slider"
            v-model.number="form.targetArmor"
            type="range"
            :min="ARMOR_PEN_MIN_ARMOR"
            :max="ARMOR_PEN_MAX_ARMOR"
            step="5"
            data-testid="armor-pen-armor-input"
            class="accent-orange-400 w-full cursor-pointer"
          />
          <fieldset aria-label="Enemy armor preset" class="grid grid-cols-2 gap-1.5 border-0 p-0 m-0">
            <button
              v-for="col in ARMOR_MATRIX_COLUMNS"
              :key="col.armor"
              type="button"
              :aria-pressed="form.targetArmor === col.armor"
              @click="form.targetArmor = col.armor"
              :class="
                form.targetArmor === col.armor
                  ? 'bg-orange-500/20 border-orange-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-10 rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer transition-all"
            >
              <span class="text-xs leading-snug">{{ col.label }}</span>
              <span class="text-xs font-mono text-slate-400 tabular-nums">{{ col.armor }}</span>
            </button>
          </fieldset>
        </div>

        <!-- Enemy Bonus HP (Drives LDR Giant Slayer) -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">Enemy Bonus HP</span>
            <span class="font-mono font-semibold text-sky-300 tabular-nums">
              +{{ form.targetBonusHp }} HP
              <span class="text-xs text-slate-400 font-normal">
                (LDR +{{ analysis.giantSlayerAmpPct.toFixed(1) }}%)
              </span>
            </span>
          </div>
          <input
            v-model.number="form.targetBonusHp"
            type="range"
            min="0"
            max="1500"
            step="100"
            data-testid="armor-pen-bonushp-input"
            class="accent-sky-400 w-full cursor-pointer"
          />
        </label>
      </div>

      <!-- Key Rule & Build Toggles -->
      <div class="p-4 flex flex-col gap-2.5">
        <label
          :class="
            form.equalizeGold
              ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
          title="Collector and Mortal Reminder cost 3000g vs LDR 3300g (+8.57 AD equivalent at Long Sword gold efficiency)."
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              Equalize 300g Cost (+8.6 AD)
            </span>
            <span class="block text-xs font-mono text-emerald-300/90 leading-normal">
              3000g vs LDR 3300g (Long Sword eq.)
            </span>
          </div>
          <input
            v-model="form.equalizeGold"
            type="checkbox"
            data-testid="armor-pen-gold-toggle"
            class="h-4 w-4 accent-emerald-400 shrink-0"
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
              215% Crit Damage (vs 175%)
            </span>
          </div>
          <input
            v-model="form.hasInfinityEdge"
            type="checkbox"
            data-testid="armor-pen-ie-toggle"
            class="h-4 w-4 accent-amber-400 shrink-0"
          />
        </label>

        <label
          :class="
            form.allyHasGrievousWounds
              ? 'bg-rose-500/20 border-rose-400/70 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
          title="Grievous Wounds (40%) does NOT stack across teammates!"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              Ally already applies Anti-Heal
            </span>
            <span class="block text-xs font-mono text-rose-300/90 leading-normal">
              Grievous Wounds does not stack
            </span>
          </div>
          <input
            v-model="form.allyHasGrievousWounds"
            type="checkbox"
            data-testid="armor-pen-ally-gw"
            class="h-4 w-4 accent-rose-500 shrink-0"
          />
        </label>

        <label
          :class="
            form.includeCollectorExecute
              ? 'bg-amber-500/15 border-amber-400/50 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              Include Collector 5% Execute
            </span>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              Adds ~5% target Max HP execute value
            </span>
          </div>
          <input
            v-model="form.includeCollectorExecute"
            type="checkbox"
            data-testid="armor-pen-execute-toggle"
            class="h-4 w-4 accent-amber-400 shrink-0"
          />
        </label>
      </div>
    </aside>
</template>

<script setup lang="ts">
import {
  ARMOR_MATRIX_COLUMNS,
  ARMOR_PEN_MAX_ARMOR,
  ARMOR_PEN_MIN_ARMOR,
  type ArmorPenAnalysisResult,
  type ArmorPenInput,
} from '@/engine/studies/armorPenMath'

defineProps<{
  form: ArmorPenInput
  analysis: ArmorPenAnalysisResult
  itemIcons: { ldr: string; collector: string; mortal: string }
}>()
</script>
