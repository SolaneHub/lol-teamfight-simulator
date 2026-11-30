<template>
    <aside
      data-testid="bloodletter-inputs-panel"
      aria-label="Magic Pen Study controls"
      class="study-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    >
      <!-- Rail Header -->
      <div
        class="p-4 bg-linear-to-br from-rose-500/[0.11] via-transparent to-purple-500/[0.06] flex flex-col gap-3.5"
      >
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <div
              class="h-10 w-10 rounded-xl ring-1 ring-rose-400/50 overflow-hidden shrink-0 bg-slate-950 shadow-md"
            >
              <img
                v-if="itemIcons.bloodletter"
                :src="itemIcons.bloodletter"
                alt="Bloodletter's Curse"
                width="40"
                height="40"
                class="h-full w-full object-cover"
              />
            </div>
            <div class="min-w-0">
              <h1 class="text-xl font-bold text-white tracking-tight leading-tight text-balance">
                Magic Pen Study
              </h1>
              <p class="text-xs text-rose-300/90 leading-normal">
                Bloodletter · Void Staff · Cryptbloom
              </p>
            </div>
          </div>
          <span
            class="px-2.5 py-1 rounded-full bg-rose-500/15 ring-1 ring-rose-400/35 text-xs font-mono font-semibold text-rose-300 shrink-0 tabular-nums"
          >
            -{{ analysis.shredPct.toFixed(0) }}% MR
          </span>
        </div>

        <!-- Champion Archetype Picker -->
        <div class="flex flex-col gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-300">
            Your Playstyle / Archetype
          </span>
          <fieldset
            aria-label="AP champion archetype"
            data-testid="bloodletter-role-input"
            class="flex flex-col gap-2 border-0 p-0 m-0"
          >
            <button
              v-for="role in rolePresets"
              :key="role.id"
              type="button"
              :aria-pressed="form.championRole === role.id"
              @click="form.championRole = role.id"
              :class="
                form.championRole === role.id
                  ? 'bg-rose-500/20 border-rose-400/60 text-white'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-11 rounded-xl border px-3 py-2 text-left cursor-pointer transition-all"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-semibold leading-snug">{{ role.label }}</span>
                <span class="text-xs font-mono text-rose-300 tabular-nums shrink-0">
                  {{ Math.round(role.allyShredCoverage * 100) }}% shred
                </span>
              </div>
              <span class="block text-xs text-slate-400 leading-normal mt-0.5">
                {{ role.examples }}
              </span>
            </button>
          </fieldset>
        </div>
      </div>

      <!-- Core Study Parameters -->
      <div class="p-4 flex flex-col gap-4">
        <!-- Your Current AP Slider -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-100 font-medium">Your Current AP</span>
            <span class="font-mono font-semibold text-purple-300 tabular-nums">
              {{ form.currentAp }} AP
              <span class="text-xs text-slate-400 font-normal">
                (→ {{ (form.currentAp ?? 250) + 65 }} / {{ (form.currentAp ?? 250) + 95 }})
              </span>
            </span>
          </div>
          <input
            v-model.number="form.currentAp"
            type="range"
            min="100"
            max="700"
            step="25"
            data-testid="bloodletter-ap-input"
            class="accent-purple-400 w-full cursor-pointer"
          />
        </label>

        <!-- Allied AP Teammates -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-100 font-medium">Allied AP Teammates</span>
            <span class="font-mono text-xs text-purple-300 tabular-nums">
              {{ form.alliedApSources + 1 }} AP total
            </span>
          </div>
          <fieldset
            aria-label="Number of allied AP teammates"
            data-testid="bloodletter-allies-input"
            class="grid grid-cols-4 gap-1.5 border-0 p-0 m-0"
          >
            <button
              v-for="count in [0, 1, 2, 3]"
              :key="count"
              type="button"
              :aria-pressed="form.alliedApSources === count"
              @click="form.alliedApSources = count"
              :class="
                form.alliedApSources === count
                  ? 'bg-purple-500/20 border-purple-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-10 rounded-lg border px-2 py-2 text-center cursor-pointer transition-all"
            >
              <span class="block text-sm font-mono leading-snug">
                {{ count === 0 ? 'Solo' : `+${count} AP` }}
              </span>
            </button>
          </fieldset>
        </div>

        <!-- Fight Duration -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-100 font-medium">Fight Pattern</span>
            <span class="font-mono text-xs text-emerald-300 tabular-nums">
              {{ form.fightDurationSec }}s · {{ analysis.timeToFullStacksSec.toFixed(1) }}s ramp
            </span>
          </div>
          <fieldset
            aria-label="Fight duration pattern"
            data-testid="bloodletter-duration-input"
            class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0"
          >
            <button
              v-for="preset in fightPresets"
              :key="preset.label"
              type="button"
              :aria-pressed="form.fightDurationSec === preset.sec"
              @click="form.fightDurationSec = preset.sec"
              :class="
                form.fightDurationSec === preset.sec
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-11 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-sm leading-snug">{{ preset.label }}</span>
              <span class="block text-xs font-mono text-slate-400 tabular-nums">
                {{ preset.sec }}s
              </span>
            </button>
          </fieldset>
        </div>

        <!-- Enemy MR Slider + Presets -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <label for="bloodletter-mr-slider" class="text-slate-100 font-medium">
              Enemy Magic Resist
            </label>
            <span class="font-mono font-semibold text-orange-300 tabular-nums">
              {{ form.targetMr }} MR
              <span class="text-xs text-slate-400 font-normal">
                (→ {{ analysis.effectiveMrAfterShred.toFixed(0) }})
              </span>
            </span>
          </div>
          <input
            id="bloodletter-mr-slider"
            v-model.number="form.targetMr"
            type="range"
            :min="BLOODLETTER_MIN_MR"
            :max="BLOODLETTER_MAX_MR"
            step="5"
            data-testid="bloodletter-mr-input"
            class="accent-rose-400 w-full cursor-pointer"
          />
          <fieldset aria-label="Enemy magic resist preset" class="grid grid-cols-2 gap-1.5 border-0 p-0 m-0">
            <button
              v-for="col in PEN_MATRIX_MR_COLUMNS"
              :key="col.mr"
              type="button"
              :aria-pressed="form.targetMr === col.mr"
              @click="form.targetMr = col.mr"
              :class="
                form.targetMr === col.mr
                  ? 'bg-orange-500/20 border-orange-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-10 rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer transition-all"
            >
              <span class="text-xs leading-snug">{{ col.label }}</span>
              <span class="text-xs font-mono text-slate-400 tabular-nums">{{ col.mr }} MR</span>
            </button>
          </fieldset>
        </div>

        <!-- Flat Magic Pen Presets -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-100 font-medium">Your Flat Magic Pen</span>
            <span class="font-mono text-xs text-sky-300 tabular-nums">
              {{ form.flatMagicPen }} Flat Pen
            </span>
          </div>
          <fieldset aria-label="Flat magic pen preset" class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0">
            <button
              v-for="preset in flatPenPresets"
              :key="preset.label"
              type="button"
              :aria-pressed="form.flatMagicPen === preset.pen"
              @click="form.flatMagicPen = preset.pen"
              :class="
                form.flatMagicPen === preset.pen
                  ? 'bg-sky-500/20 border-sky-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
              "
              class="min-h-11 rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-xs leading-snug">{{ preset.label }}</span>
              <span class="block text-xs font-mono text-slate-400 tabular-nums">
                {{ preset.pen }}
              </span>
            </button>
          </fieldset>
        </div>

        <!-- Spell Hit Rate -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm">
            <span class="text-slate-100 font-medium">Spell Hit Rate</span>
            <span class="font-mono font-semibold text-cyan-300 tabular-nums">
              {{ form.spellHitRatePct }}%
              <span class="text-xs text-slate-400 font-normal">
                ({{ analysis.avgStacksOverFight.toFixed(1) }}/4 avg)
              </span>
            </span>
          </div>
          <input
            v-model.number="form.spellHitRatePct"
            type="range"
            min="20"
            max="100"
            step="5"
            data-testid="bloodletter-hitrate-input"
            class="accent-cyan-400 w-full cursor-pointer"
          />
        </label>
      </div>

      <!-- Key Rule & Utility Toggles -->
      <div class="p-4 flex flex-col gap-2.5">
        <label
          :class="
            form.allyHasBloodletter
              ? 'bg-rose-500/20 border-rose-400/70 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
          title="Vile Decay caps at 30% MR shred team-wide — NEVER build a 2nd Bloodletter!"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              Ally already has Bloodletter
            </span>
            <span class="block text-xs font-mono text-rose-300/90 leading-normal">
              Max 1 per team (does not stack)
            </span>
          </div>
          <input
            v-model="form.allyHasBloodletter"
            type="checkbox"
            data-testid="bloodletter-ally-has-bl"
            class="h-4 w-4 accent-rose-500 shrink-0"
          />
        </label>

        <label
          :class="
            form.alliesHavePctPen
              ? 'bg-purple-500/15 border-purple-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">
              Allies already have Void Staff
            </span>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              40% ally % pen (multiplicative)
            </span>
          </div>
          <input
            v-model="form.alliesHavePctPen"
            type="checkbox"
            data-testid="bloodletter-allies-pen"
            class="h-4 w-4 accent-purple-400 shrink-0"
          />
        </label>

        <label
          :class="
            form.includeUtilityValue
              ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
              : 'bg-slate-950/60 border-white/[0.08] text-slate-200 hover:border-white/20'
          "
          class="min-h-12 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-all"
        >
          <div class="min-w-0">
            <span class="block text-sm font-semibold leading-snug">Include Utility Value</span>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              Heal Nova + role-weighted 400 HP
            </span>
          </div>
          <input
            v-model="form.includeUtilityValue"
            type="checkbox"
            data-testid="bloodletter-utility-toggle"
            class="h-4 w-4 accent-emerald-400 shrink-0"
          />
        </label>
      </div>
    </aside>
</template>

<script setup lang="ts">
import type {
  BloodletterAnalysisResult,
  BloodletterInput,
} from '@/engine/studies/bloodletter/analysis'
import {
  BLOODLETTER_MAX_MR,
  BLOODLETTER_MIN_MR,
  BLOODLETTER_ROLE_CONFIGS,
  type BloodletterRoleConfig,
} from '@/engine/studies/bloodletter/constants'
import { PEN_MATRIX_MR_COLUMNS } from '@/engine/studies/bloodletter/sweeps'

defineProps<{
  form: BloodletterInput
  analysis: BloodletterAnalysisResult
  activeRoleConfig: BloodletterRoleConfig
  itemIcons: {
    bloodletter: string
    voidStaff: string
    cryptbloom: string
  }
}>()

const rolePresets = [
  BLOODLETTER_ROLE_CONFIGS.frontline_aura,
  BLOODLETTER_ROLE_CONFIGS.backline_dot,
  BLOODLETTER_ROLE_CONFIGS.backline_burst,
] as const

const fightPresets = [
  { label: 'Burst', sec: 3 },
  { label: 'Skirmish', sec: 6 },
  { label: 'Extended', sec: 10 },
] as const

const flatPenPresets = [
  { label: 'None', pen: 0 },
  { label: 'Sorc Shoes', pen: 12 },
  { label: 'Sorc + Shadow', pen: 27 },
] as const
</script>
