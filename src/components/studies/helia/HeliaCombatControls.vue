<template>
  <!-- Rail Header: Helia Identity + Champion Picker -->
  <div
    class="p-4 bg-linear-to-br from-emerald-500/[0.09] via-transparent to-cyan-500/[0.05] flex flex-col gap-3"
  >
    <div class="flex items-center justify-between gap-2.5">
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="h-10 w-10 rounded-xl ring-1 ring-emerald-400/50 overflow-hidden shrink-0 bg-slate-950 shadow-md"
        >
          <img
            v-if="heliaIconUrl"
            :src="heliaIconUrl"
            alt="Echoes of Helia"
            width="40"
            height="40"
            class="h-full w-full object-cover"
          />
        </div>
        <div class="min-w-0">
          <h1 class="text-xl font-bold text-white tracking-tight leading-tight text-balance">
            Heal Calculator
          </h1>
          <p class="text-xs text-emerald-300/90 leading-normal">
            Enchanter healing, Soul Siphon &amp; item synergies
          </p>
        </div>
      </div>
      <span
        class="px-2.5 py-1 rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/35 text-xs font-mono font-semibold text-emerald-300 shrink-0 tabular-nums"
      >
        Cap {{ analysis.maxSoulCharges }}
      </span>
    </div>

        <!-- Champion Selector -->
        <div class="flex items-center gap-2.5">
          <div
            class="h-10 w-10 rounded-xl ring-1 ring-white/15 overflow-hidden shrink-0 bg-slate-950"
          >
            <img
              v-if="selectedChampion"
              :src="getChampionIconUrl(selectedChampion)"
              :alt="selectedChampion.name"
              width="40"
              height="40"
              class="h-full w-full object-cover"
            />
          </div>
          <div class="grow min-w-0">
            <label
              for="helia-champ-select"
              class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1"
            >
              Active Support
            </label>
            <select
              id="helia-champ-select"
              v-model="selectedChampionId"
              data-testid="helia-champ-select"
              class="w-full bg-slate-950/90 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm font-medium text-white hover:border-white/20 focus:border-emerald-400 transition-colors"
            >
              <option v-for="c in sortedChampions" :key="c.id" :value="c.id">
                {{ c.name }}
              </option>
            </select>
          </div>
        </div>
      </div>

      <!-- Combat Parameters: Level, Pre-Mit Damage + Saturation Bar, Resistance -->
      <div class="p-4 flex flex-col gap-3.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-300">
            Combat Parameters
          </span>
          <span class="text-xs font-mono text-slate-400 tabular-nums">
            {{ analysis.effectiveProcCooldownSec.toFixed(2) }}s proc CD
          </span>
        </div>

        <!-- Level -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-200 font-medium">Champion Level</span>
            <span class="font-mono font-semibold text-emerald-300 tabular-nums">
              Lv {{ form.level }}
              <span class="text-xs text-slate-400 font-normal">
                ({{ analysis.damageCapThreshold.toFixed(0) }} dmg for full heal)
              </span>
            </span>
          </div>
          <input
            v-model.number="form.level"
            type="range"
            min="1"
            max="20"
            step="1"
            data-testid="helia-level-input"
            class="accent-emerald-400 w-full cursor-pointer"
          />
        </label>

        <!-- Pre-Mitigation Damage + Visual Saturation Meter -->
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm">
            <label for="helia-predmg-number" class="text-slate-200 font-medium">
              Damage Before Resists
            </label>
            <div class="flex items-center gap-1.5">
              <input
                id="helia-predmg-number"
                v-model.number="form.preMitigationDamage"
                type="number"
                min="0"
                max="5000"
                step="25"
                data-testid="helia-predmg-input"
                class="w-20 bg-slate-950/90 border border-white/10 rounded-md px-2 py-0.5 text-right text-sm font-mono font-semibold text-white tabular-nums focus:border-cyan-400"
              />
              <span class="text-xs font-mono text-slate-400">dmg</span>
            </div>
          </div>
          <input
            v-model.number="form.preMitigationDamage"
            type="range"
            min="0"
            max="1600"
            step="10"
            aria-label="Damage before resists slider"
            class="accent-cyan-400 w-full cursor-pointer"
          />
          <!-- Charge Saturation Meter -->
          <div class="flex items-center gap-2 mt-0.5">
            <div class="grow h-1.5 rounded-full bg-slate-900 overflow-hidden ring-1 ring-white/5">
              <div
                class="h-full rounded-full transition-all duration-150"
                :class="
                  analysis.overcapWasteCharges > 0
                    ? 'bg-linear-to-r from-amber-400 to-rose-400'
                    : 'bg-linear-to-r from-emerald-500 to-cyan-400'
                "
                :style="{ width: `${Math.min(100, analysis.capUtilizationPct)}%` }"
              />
            </div>
            <span
              class="text-xs font-mono tabular-nums shrink-0"
              :class="analysis.overcapWasteCharges > 0 ? 'text-rose-300' : 'text-slate-400'"
            >
              {{
                analysis.overcapWasteCharges > 0
                  ? `+${analysis.overcapWasteCharges.toFixed(0)} wasted`
                  : `${Math.round(analysis.capUtilizationPct)}% full`
              }}
            </span>
          </div>
        </div>

        <!-- Target Resistance Presets -->
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-200 font-medium">Enemy Target</span>
            <span class="font-mono text-xs text-orange-300 tabular-nums">
              {{ form.targetResistance }} Resists
            </span>
          </div>
          <fieldset
            aria-label="Enemy target resistance preset"
            data-testid="helia-resist-input"
            class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0"
          >
            <button
              v-for="preset in targetPresets"
              :key="preset.label"
              type="button"
              :aria-pressed="form.targetResistance === preset.resistance"
              @click="form.targetResistance = preset.resistance"
              :class="
                form.targetResistance === preset.resistance
                  ? 'bg-orange-500/20 border-orange-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
              "
              class="rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-xs sm:text-sm leading-tight">{{ preset.label }}</span>
              <span class="block text-xs font-mono text-slate-400 tabular-nums">
                {{ preset.resistance }}
              </span>
            </button>
          </fieldset>
        </div>

        <!-- Spell Hit Rate (Applied before Soul Charges cap) -->
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-200 font-medium">Spell Hit Rate</span>
            <span class="font-mono font-semibold text-cyan-300 tabular-nums">
              {{ form.spellHitRatePct }}%
              <span class="text-xs text-slate-400 font-normal">
                ({{ analysis.effectivePreMitigationDamage.toFixed(0) }} eff. dmg)
              </span>
            </span>
          </div>
          <input
            v-model.number="form.spellHitRatePct"
            type="range"
            min="20"
            max="100"
            step="5"
            data-testid="helia-hitrate-input"
            class="accent-cyan-400 w-full cursor-pointer"
          />
        </label>

        <!-- Fight Positioning Presets -->
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm flex-wrap">
            <span class="text-slate-200 font-medium">Fight Positioning</span>
            <span class="font-mono text-xs text-emerald-300 tabular-nums">
              {{ form.spellHitRatePct }}% × {{ activePositioningUptimePct }}% =
              {{ Math.round(analysis.combatReliabilityPct) }}% net
            </span>
          </div>
          <fieldset
            aria-label="Teamfight positioning scenario"
            data-testid="helia-positioning-input"
            class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0"
          >
            <button
              v-for="preset in positioningPresets"
              :key="preset.id"
              type="button"
              :aria-pressed="form.positioning === preset.id"
              @click="form.positioning = preset.id"
              :class="
                form.positioning === preset.id
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
              "
              class="rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-xs leading-tight">{{ preset.label }}</span>
              <span class="block text-[11px] font-mono text-slate-400 tabular-nums">
                {{ getPositioningPresetPct(preset.id) }}%
              </span>
            </button>
          </fieldset>
        </div>

        <!-- Fight Size (Multi-target AoE scaling) -->
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-200 font-medium">Fight Size (AoE)</span>
            <span class="font-mono text-xs text-sky-300 tabular-nums">
              {{ activeFightSizeConfig.avgAoeTargets.toFixed(2) }}× AoE targets
            </span>
          </div>
          <fieldset
            aria-label="Fight size for AoE spells"
            data-testid="helia-fightsize-input"
            class="grid grid-cols-3 gap-1.5 border-0 p-0 m-0"
          >
            <button
              v-for="preset in fightSizePresets"
              :key="preset.id"
              type="button"
              :aria-pressed="form.fightSize === preset.id"
              @click="form.fightSize = preset.id"
              :class="
                form.fightSize === preset.id
                  ? 'bg-sky-500/20 border-sky-400/60 text-white font-semibold'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
              "
              class="rounded-lg border px-2 py-1.5 text-center cursor-pointer transition-all"
            >
              <span class="block text-xs leading-tight">{{ preset.label }}</span>
              <span class="block text-[11px] font-mono text-slate-400 tabular-nums">
                {{ preset.avgAoeTargets }}×
              </span>
            </button>
          </fieldset>
        </div>
      </div>

</template>

<script setup lang="ts">
import { getChampionIconUrl } from '@/data/championService'
import type {
  HELIA_FIGHT_SIZE_CONFIGS,
  HELIA_POSITIONING_CONFIGS,
  HeliaPositioningMode,
} from '@/engine/studies/helia/constants'
import type { computeHeliaAnalysis, HeliaInput } from '@/engine/studies/helia/coreMath'
import type { Champion } from '@/types/champions'

type HeliaAnalysisResult = ReturnType<typeof computeHeliaAnalysis>
type HeliaFightSizeConfig = (typeof HELIA_FIGHT_SIZE_CONFIGS)[keyof typeof HELIA_FIGHT_SIZE_CONFIGS]
type HeliaPositioningConfig =
  (typeof HELIA_POSITIONING_CONFIGS)[keyof typeof HELIA_POSITIONING_CONFIGS]

const selectedChampionId = defineModel<string>('selectedChampionId', { required: true })

defineProps<{
  form: HeliaInput
  analysis: HeliaAnalysisResult
  heliaIconUrl: string
  sortedChampions: Champion[]
  selectedChampion: Champion | null
  targetPresets: readonly { label: string; resistance: number }[]
  positioningPresets: readonly HeliaPositioningConfig[]
  fightSizePresets: readonly HeliaFightSizeConfig[]
  activePositioningUptimePct: number
  getPositioningPresetPct: (mode: HeliaPositioningMode) => number
  activeFightSizeConfig: HeliaFightSizeConfig
}>()
</script>
