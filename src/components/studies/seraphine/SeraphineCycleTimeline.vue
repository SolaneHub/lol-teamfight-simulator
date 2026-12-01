<template>
  <section
    data-testid="seraphine-cycle-panel"
    class="rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
  >
    <!-- Header + Duration Selector -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="text-sm font-semibold text-white">
          Simulated Combat Cycle (Abilities + Auto-Attack Weaving)
        </h3>
        <p class="text-xs text-slate-400">
          Real-time rotation with cooldowns, Echo stacks (0→1→2), Passive Notes, AS + 18.7% windup, Helia &amp; Diadem
        </p>
      </div>
      <fieldset class="flex items-center gap-1 border-0 p-0 m-0" aria-label="Fight duration">
        <button
          v-for="sec in durations"
          :key="sec"
          type="button"
          :data-testid="`sera-cycle-dur-${sec}`"
          :aria-pressed="durationSec === sec"
          :class="
            durationSec === sec
              ? 'bg-pink-500/20 text-pink-200 border-pink-400/60'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold cursor-pointer transition-colors"
          @click="$emit('update:durationSec', sec)"
        >
          {{ sec }}s
        </button>
      </fieldset>
    </div>

    <!-- 4 Simulated Totals KPIs -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div class="rounded-xl bg-slate-950/60 border border-white/[0.06] px-3 py-2.5">
        <div class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
          Cycle Damage ({{ cycle.durationSec }}s)
        </div>
        <div data-testid="sera-cycle-dmg" class="text-lg font-mono font-extrabold text-pink-300 tabular-nums">
          {{ Math.round(cycle.totalPostMitDamage).toLocaleString() }}
        </div>
        <div class="text-xs font-mono text-slate-400 tabular-nums">
          {{ cycle.dps.toFixed(1) }} DPS · {{ Math.round(cycle.totalPreMitDamage).toLocaleString() }} pre-mit
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/60 border border-white/[0.06] px-3 py-2.5">
        <div class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
          Team Shield + Heal
        </div>
        <div data-testid="sera-cycle-sustain" class="text-lg font-mono font-extrabold text-emerald-300 tabular-nums">
          {{ Math.round(cycle.totalTeamSustain).toLocaleString() }}
        </div>
        <div class="text-xs font-mono text-slate-400 tabular-nums">
          🛡️ {{ Math.round(cycle.totalTeamShield).toLocaleString() }} · 💚 {{ Math.round(cycle.totalTeamHeal).toLocaleString() }}
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/60 border border-white/[0.06] px-3 py-2.5">
        <div class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
          Simulated Sustain/s
        </div>
        <div data-testid="sera-cycle-sustain-rate" class="text-lg font-mono font-extrabold text-cyan-300 tabular-nums">
          {{ cycle.sustainPerSec.toFixed(1) }} /s
        </div>
        <div class="text-xs font-mono text-slate-400 tabular-nums">
          {{ cycle.healPerSec.toFixed(1) }} HP/s · {{ cycle.shieldPerSec.toFixed(1) }} Sh/s
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/60 border border-white/[0.06] px-3 py-2.5">
        <div class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
          Actions Executed
        </div>
        <div class="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
          {{ cycle.counts.q }}Q · {{ cycle.counts.w }}W · {{ cycle.counts.e }}E · {{ cycle.counts.aa }} AA
        </div>
        <div class="text-xs font-mono text-slate-400 tabular-nums">
          {{ cycle.counts.echoes }} Echo · {{ cycle.counts.notesFired }} Notes
          <span v-if="cycle.totalHeliaOvercap > 0" class="text-amber-300">
            · {{ Math.round(cycle.totalHeliaOvercap) }} Helia waste
          </span>
        </div>
      </div>
    </div>

    <!-- Action Sequence Strip -->
    <div class="flex flex-col gap-1.5">
      <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Action Sequence ({{ visibleEvents.length }} events)
      </span>
      <div class="flex flex-wrap gap-1.5 max-h-[190px] overflow-y-auto pr-1">
        <div
          v-for="(ev, idx) in visibleEvents"
          :key="idx"
          :class="eventPillClass(ev)"
          class="px-2 py-1 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 tabular-nums"
        >
          <span class="text-slate-400">{{ ev.timeSec.toFixed(1) }}s</span>
          <span v-if="procBadgeIcon(ev)" aria-hidden="true">{{ procBadgeIcon(ev) }}</span>
          <span class="font-bold">{{ ev.label }}</span>
          <span v-if="ev.postMitDamage > 0" class="text-pink-300">
            {{ Math.round(ev.postMitDamage) }}
          </span>
          <span v-if="ev.teamShield > 0" class="text-sky-300">
            +{{ Math.round(ev.teamShield) }}🛡️
          </span>
          <span v-if="ev.teamHeal > 0" class="text-emerald-300">
            +{{ Math.round(ev.teamHeal) }}💚
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type {
  SeraphineCycleEvent,
  SeraphineCycleSummary,
} from '@/engine/studies/seraphineCycleSim'

const props = defineProps<{
  cycle: SeraphineCycleSummary
  durationSec: number
}>()

defineEmits<{
  'update:durationSec': [sec: number]
}>()

const durations = [5, 10, 15, 20, 30] as const

const visibleEvents = computed(() => props.cycle.events)

const procBadgeIcon = (ev: SeraphineCycleEvent): string => {
  switch (ev.procKey) {
    case 'aery':
      return '🐾'
    case 'aery_shield':
      return '🛡️'
    case 'comet':
      return '☄️'
    case 'dft':
      return '🔥'
    case 'blackfire':
      return '🔥'
    case 'liandry':
      return '🌋'
    case 'ludens':
      return '⚡'
    case 'malignance':
      return '☠️'
    case 'zazzak':
      return '🔮'
    case 'mandate':
      return '⚔️'
    case 'bloodsong':
      return '🩸'
    case 'runes':
      return '✨'
    default:
      return ''
  }
}

const eventPillClass = (ev: SeraphineCycleEvent): string => {
  if (ev.action === 'W') {
    return ev.isEcho
      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
      : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
  }
  if (ev.action === 'Q') {
    return ev.isEcho
      ? 'bg-pink-500/20 border-pink-400/60 text-pink-100'
      : 'bg-pink-500/10 border-pink-400/35 text-pink-200'
  }
  if (ev.action === 'E') {
    return 'bg-violet-500/15 border-violet-400/40 text-violet-200'
  }
  if (ev.action === 'R') {
    return 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-100'
  }
  if (ev.action === 'DIADEM') {
    return 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
  }
  if (ev.action === 'PROC') {
    switch (ev.procKey) {
      case 'aery':
        return 'bg-sky-500/20 border-sky-400/65 text-sky-100'
      case 'aery_shield':
        return 'bg-teal-500/20 border-teal-400/65 text-teal-100'
      case 'comet':
        return 'bg-blue-500/20 border-blue-400/65 text-blue-100'
      case 'dft':
        return 'bg-red-500/20 border-orange-400/65 text-orange-100'
      case 'blackfire':
        return 'bg-purple-500/20 border-purple-400/65 text-purple-100'
      case 'liandry':
        return 'bg-orange-500/20 border-orange-400/65 text-orange-100'
      case 'ludens':
        return 'bg-indigo-500/20 border-indigo-400/65 text-indigo-100'
      case 'malignance':
        return 'bg-rose-500/20 border-rose-400/65 text-rose-100'
      case 'zazzak':
        return 'bg-fuchsia-500/20 border-fuchsia-400/55 text-fuchsia-100'
      case 'mandate':
        return 'bg-yellow-500/20 border-yellow-400/55 text-yellow-100'
      case 'bloodsong':
        return 'bg-red-500/20 border-red-400/60 text-red-100'
      default:
        return 'bg-amber-500/15 border-amber-400/45 text-amber-200'
    }
  }
  return 'bg-slate-900/80 border-white/[0.08] text-slate-300'
}
</script>
