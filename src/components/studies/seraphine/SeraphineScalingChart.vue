<template>
  <section
    data-testid="seraphine-scaling-chart"
    class="study-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-3"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="text-sm font-semibold text-white">
          Damage vs Team Sustain Scaling (Lv 1–18)
        </h3>
        <p class="text-xs text-slate-400">
          Compare offensive output and W team shield+heal across levels with your current build
        </p>
      </div>
      <fieldset class="flex items-center gap-1.5 border-0 p-0 m-0" aria-label="Chart metric mode">
        <button
          type="button"
          :aria-pressed="mode === 'combo'"
          :class="
            mode === 'combo'
              ? 'bg-pink-500/20 text-pink-200 border-pink-400/50'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold cursor-pointer"
          @click="mode = 'combo'"
        >
          Burst vs W Cast
        </button>
        <button
          type="button"
          :aria-pressed="mode === 'rate'"
          :class="
            mode === 'rate'
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold cursor-pointer"
          @click="mode = 'rate'"
        >
          DPS vs Sustain/s
        </button>
      </fieldset>
    </div>

    <div class="flex items-center gap-4 text-xs font-mono">
      <span class="flex items-center gap-1.5 text-pink-300">
        <span class="inline-block h-2.5 w-2.5 rounded-full bg-pink-400"></span>
        {{ mode === 'combo' ? 'Combo Damage (Post-Mit)' : 'Sustained DPS (Post-Mit)' }}
      </span>
      <span class="flex items-center gap-1.5 text-emerald-300">
        <span class="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400"></span>
        {{ mode === 'combo' ? 'Team W Shield + Heal + Helia' : 'Sustained Shield + Heal / s' }}
      </span>
    </div>

    <svg
      viewBox="0 0 460 205"
      class="w-full h-auto max-h-[260px] overflow-visible"
      role="img"
      aria-label="Seraphine damage versus sustain scaling chart from level 1 to 18"
    >
      <!-- Horizontal Grid -->
      <g stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3">
        <line x1="44" y1="14" x2="446" y2="14" />
        <line x1="44" y1="55.5" x2="446" y2="55.5" />
        <line x1="44" y1="97" x2="446" y2="97" />
        <line x1="44" y1="138.5" x2="446" y2="138.5" />
        <line x1="44" y1="180" x2="446" y2="180" />
      </g>

      <!-- Y-Axis Labels -->
      <g fill="#94a3b8" font-size="10" font-family="ui-monospace, monospace" text-anchor="end">
        <text x="38" y="18">{{ activeMaxY }}</text>
        <text x="38" y="100">{{ Math.round(activeMaxY / 2) }}</text>
        <text x="38" y="183">0</text>
      </g>

      <!-- X-Axis Labels -->
      <g fill="#94a3b8" font-size="10" font-family="ui-monospace, monospace" text-anchor="middle">
        <text x="44" y="197">Lv 1</text>
        <text x="162" y="197">Lv 6</text>
        <text x="280" y="197">Lv 11</text>
        <text x="399" y="197">Lv 16</text>
        <text x="446" y="197">18</text>
      </g>

      <!-- Alternative Blackfire Torch Curves (1..5 Burning Champions) -->
      <g v-if="curves.blackfireRows.length > 0">
        <polyline
          v-for="bf in curves.blackfireRows"
          :key="`bf-dmg-${bf.targets}`"
          :points="mode === 'combo' ? bf.damagePolyline : bf.dpsPolyline"
          fill="none"
          stroke="#fb923c"
          :stroke-width="bf.targets === blackfireTargets ? 2 : 1.25"
          :stroke-opacity="bf.targets === blackfireTargets ? 0.9 : 0.25 + bf.targets * 0.1"
          stroke-dasharray="4 3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <polyline
          v-for="bf in curves.blackfireRows"
          :key="`bf-sus-${bf.targets}`"
          :points="mode === 'combo' ? bf.sustainPolyline : bf.hpsPolyline"
          fill="none"
          stroke="#38bdf8"
          :stroke-width="bf.targets === blackfireTargets ? 2 : 1.25"
          :stroke-opacity="bf.targets === blackfireTargets ? 0.85 : 0.2 + bf.targets * 0.09"
          stroke-dasharray="4 3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>

      <!-- Curves -->
      <polyline
        :points="mode === 'combo' ? curves.damagePolyline : curves.dpsPolyline"
        fill="none"
        stroke="#f472b6"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <polyline
        :points="mode === 'combo' ? curves.sustainPolyline : curves.hpsPolyline"
        fill="none"
        stroke="#34d399"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Current Level Guide & Points -->
      <line
        :x1="activeDamagePt.x"
        y1="14"
        :x2="activeDamagePt.x"
        y2="180"
        stroke="rgba(255,255,255,0.22)"
        stroke-dasharray="4 3"
      />
      <circle
        :cx="activeDamagePt.x"
        :cy="activeDamagePt.y"
        r="5"
        fill="#f472b6"
        stroke="#0f172a"
        stroke-width="2"
      />
      <circle
        :cx="activeSustainPt.x"
        :cy="activeSustainPt.y"
        r="5"
        fill="#34d399"
        stroke="#0f172a"
        stroke-width="2"
      />
    </svg>

    <!-- Blackfire Torch 1 -> 5 Burning Targets Alternative Breakdown -->
    <div
      v-if="curves.blackfireRows.length > 0"
      data-testid="seraphine-blackfire-matrix"
      class="pt-3 border-t border-white/[0.06] flex flex-col gap-2"
    >
      <div class="flex flex-wrap items-center justify-between gap-1 text-xs">
        <span class="font-semibold text-orange-200">
          🔥 Blackfire Torch — Baleful Blaze (1 → 5 burning enemies, +% AP stacks additively with Rabadon's)
        </span>
        <span class="text-[11px] font-mono text-slate-400">
          Click a card to simulate with N burning targets
        </span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button
          v-for="row in curves.blackfireRows"
          :key="row.targets"
          type="button"
          :data-testid="`sera-bf-targets-${row.targets}`"
          :aria-pressed="blackfireTargets === row.targets"
          :class="
            blackfireTargets === row.targets
              ? 'bg-orange-500/15 border-orange-400/60 ring-1 ring-orange-400/30'
              : 'bg-slate-900/70 border-white/[0.08] hover:border-orange-400/40'
          "
          class="text-left rounded-xl border p-2.5 flex flex-col gap-1 font-mono transition-colors cursor-pointer"
          @click="$emit('select-blackfire-targets', row.targets)"
        >
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-bold text-white">{{ row.targets }} {{ row.targets === 1 ? 'Target' : 'Targets' }}</span>
            <span class="text-orange-300 font-semibold">+{{ row.apBonusPct }}% AP</span>
          </div>
          <div class="text-[10px] text-slate-400 tabular-nums">
            {{ Math.round(row.totalAp) }} total AP
          </div>
          <div class="flex items-center justify-between text-[11px] pt-1 border-t border-white/[0.06]">
            <span class="text-pink-300 font-bold tabular-nums">{{ Math.round(row.totalDamage).toLocaleString() }}</span>
            <span v-if="row.deltaDamage > 0" class="text-[10px] text-orange-300 tabular-nums">
              +{{ Math.round(row.deltaDamage) }}
            </span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-sky-300 font-bold tabular-nums">🛡️ {{ Math.round(row.totalTeamShield).toLocaleString() }}</span>
            <span v-if="row.deltaShield > 0" class="text-[10px] text-sky-200 tabular-nums">
              +{{ Math.round(row.deltaShield) }}
            </span>
          </div>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SeraphineCycleCurveResult } from '@/engine/studies/seraphineCycleSim'

const props = defineProps<{
  curves: SeraphineCycleCurveResult
  blackfireTargets: number
}>()

defineEmits<{
  'select-blackfire-targets': [targets: number]
}>()

const mode = ref<'combo' | 'rate'>('combo')

const activeMaxY = computed(() =>
  mode.value === 'combo' ? props.curves.comboMaxY : props.curves.rateMaxY,
)
const activeDamagePt = computed(() =>
  mode.value === 'combo' ? props.curves.currentDamagePt : props.curves.currentDpsPt,
)
const activeSustainPt = computed(() =>
  mode.value === 'combo' ? props.curves.currentSustainPt : props.curves.currentHpsPt,
)
</script>
