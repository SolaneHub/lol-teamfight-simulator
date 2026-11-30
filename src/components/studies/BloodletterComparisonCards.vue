<template>
    <section
      data-testid="bloodletter-verdict-panel"
      class="helia-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
    >
      <div
        class="p-4 sm:p-5 bg-linear-to-r from-rose-500/[0.09] via-transparent to-purple-500/[0.05] flex flex-col gap-3 border-b border-white/[0.06]"
      >
        <div class="flex items-center gap-2.5 flex-wrap">
          <span
            data-testid="bloodletter-winner-badge"
            :class="itemBadgeClass(analysis.recommendedItem)"
            class="px-3 py-1 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider shrink-0"
          >
            BEST CHOICE: {{ itemLabel(analysis.recommendedItem) }}
          </span>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            {{ activeRoleConfig.label }} · {{ form.currentAp }} AP ·
            {{ form.alliedApSources === 0 ? 'Solo AP' : `+${form.alliedApSources} Allied AP` }} ·
            {{ form.targetMr }} MR
          </h2>
        </div>

        <!-- Max 1 Bloodletter Rule Callout -->
        <div
          :class="
            form.allyHasBloodletter
              ? 'bg-rose-500/15 border-rose-400/45 text-rose-100'
              : 'bg-slate-950/65 border-white/[0.08] text-slate-200'
          "
          class="rounded-xl border px-3.5 py-2.5 text-sm leading-normal flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span class="font-mono text-xs font-bold uppercase tracking-wider text-rose-300 shrink-0">
            Max 1 per Team:
          </span>
          <span v-if="form.allyHasBloodletter" class="text-pretty">
            An ally already applies the 30% MR shred cap —
            <strong>do NOT buy a 2nd Bloodletter</strong>. Build <strong>Void Staff</strong> (58%
            combined MR ignored) or <strong>Cryptbloom</strong> (51% combined + Heal Nova).
          </span>
          <span v-else class="text-pretty">
            Only <strong>1 AP</strong> (Frontline/Aura or DoT Support) should build Bloodletter's
            Curse when your team has <strong>2+ AP</strong>; all other AP carries should build
            <strong>Void Staff</strong> or <strong>Cryptbloom</strong> to stack % Pen on top of the
            30% shred.
          </span>
        </div>
      </div>

      <!-- 3-Item Side-by-Side Comparison Cards -->
      <div
        class="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] bg-slate-950/45"
      >
        <!-- Bloodletter's Curse -->
        <div
          :class="analysis.recommendedItem === 'BLOODLETTER' ? 'bg-rose-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.bloodletter"
                  :src="itemIcons.bloodletter"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-rose-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-rose-300 truncate leading-snug">
                  Bloodletter's Curse
                </span>
              </div>
              <span
                v-if="analysis.recommendedItem === 'BLOODLETTER'"
                class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              2900g · 65 AP · 400 HP · 15 AH
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">
                {{ form.includeUtilityValue ? 'Total Fight Value' : 'Total Team Dmg' }}
              </span>
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.bloodletterTotalValue) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Dmg: {{ Math.round(analysis.bloodletterTeamDmg) }}</span>
              <span class="text-rose-300">
                +{{ Math.round(analysis.allyBloodletterBonusDmg) }} ally
                <template v-if="form.includeUtilityValue">
                  · +{{ Math.round(analysis.bloodletterUtilityValue) }} HP
                </template>
              </span>
            </div>
          </div>
        </div>

        <!-- Void Staff -->
        <div
          :class="analysis.recommendedItem === 'VOID_STAFF' ? 'bg-purple-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.voidStaff"
                  :src="itemIcons.voidStaff"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-purple-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-purple-300 truncate leading-snug">
                  Void Staff
                </span>
              </div>
              <span
                v-if="analysis.recommendedItem === 'VOID_STAFF'"
                class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              3000g · 95 AP · 40% Pen · 0 AH
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">
                {{ form.includeUtilityValue ? 'Total Fight Value' : 'Total Team Dmg' }}
              </span>
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.voidStaffTotalValue) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Personal: {{ Math.round(analysis.voidStaffPersonalDmg) }}</span>
              <span>Pure Burst Pen</span>
            </div>
          </div>
        </div>

        <!-- Cryptbloom -->
        <div
          :class="analysis.recommendedItem === 'CRYPTBLOOM' ? 'bg-emerald-500/[0.07]' : ''"
          class="p-4 sm:p-5 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <img
                  v-if="itemIcons.cryptbloom"
                  :src="itemIcons.cryptbloom"
                  alt=""
                  width="32"
                  height="32"
                  class="h-8 w-8 rounded-lg ring-1 ring-emerald-400/40 object-cover shrink-0"
                />
                <span class="text-base font-bold text-emerald-300 truncate leading-snug">
                  Cryptbloom
                </span>
              </div>
              <span
                v-if="analysis.recommendedItem === 'CRYPTBLOOM'"
                class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold shrink-0"
              >
                BEST
              </span>
            </div>
            <span class="block text-xs font-mono text-slate-400 leading-normal">
              3000g · 75 AP · 30% Pen · 20 AH
            </span>
          </div>
          <div class="mt-auto flex flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-slate-300">
                {{ form.includeUtilityValue ? 'Total Fight Value' : 'Total Team Dmg' }}
              </span>
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
                {{ Math.round(analysis.cryptbloomTotalValue) }}
              </span>
            </div>
            <div class="text-xs font-mono text-slate-400 flex justify-between gap-2 flex-wrap">
              <span>Dmg: {{ Math.round(analysis.cryptbloomTeamDmg) }}</span>
              <span class="text-emerald-300">
                {{
                  form.includeUtilityValue
                    ? `+${Math.round(analysis.cryptbloomUtilityValue)} Nova`
                    : '+Heal Nova'
                }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

</template>

<script setup lang="ts">
import type {
  BloodletterAnalysisResult,
  BloodletterInput,
  BloodletterRecommendedItem,
} from '@/engine/studies/bloodletter/analysis'
import type { BloodletterRoleConfig } from '@/engine/studies/bloodletter/constants'

defineProps<{
  analysis: BloodletterAnalysisResult
  activeRoleConfig: BloodletterRoleConfig
  form: BloodletterInput
  itemIcons: {
    bloodletter: string
    voidStaff: string
    cryptbloom: string
  }
  itemLabel: (item: BloodletterRecommendedItem) => string
  shortItemLabel: (item: BloodletterRecommendedItem) => string
  itemBadgeClass: (item: BloodletterRecommendedItem) => string
}>()
</script>
