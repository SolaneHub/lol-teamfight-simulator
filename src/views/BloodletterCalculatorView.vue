<template>
  <div
    data-testid="bloodletter-view"
    class="helia-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
  >
    <!-- =================================================================== -->
    <!-- LEFT STICKY CONTROL RAIL — UNIVERSAL MAGIC PEN STUDY CONTROLS       -->
    <!-- =================================================================== -->
    <aside
      data-testid="bloodletter-inputs-panel"
      aria-label="Magic Pen Study controls"
      class="helia-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 1: HEAD-TO-HEAD 3-ITEM VERDICT & COMPARISON       -->
    <!-- =================================================================== -->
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 2: 3-ITEM CROSSOVER CURVE                         -->
    <!-- =================================================================== -->
    <section
      class="helia-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            Crossover Curve — Bloodletter vs Void Staff vs Cryptbloom (30–260 MR)
          </h2>
          <p class="text-sm text-slate-400 leading-normal mt-0.5">
            {{ form.includeUtilityValue ? 'Total teamfight value' : 'Pure team magic damage' }} at
            {{ form.currentAp }} AP ({{ activeRoleConfig.label }}, {{ form.fightDurationSec }}s
            fight).
          </p>
        </div>
        <div class="flex items-center gap-4 text-sm font-mono">
          <span class="inline-flex items-center gap-1.5 text-rose-300">
            <span class="h-2.5 w-2.5 rounded-full bg-rose-400" /> Bloodletter
          </span>
          <span class="inline-flex items-center gap-1.5 text-purple-300">
            <span class="h-2.5 w-2.5 rounded-full bg-purple-400" /> Void Staff
          </span>
          <span class="inline-flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Cryptbloom
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          aria-label="Bloodletter's Curse vs Void Staff vs Cryptbloom curve across 30 to 260 MR"
          data-testid="bloodletter-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[340px]"
        >
          <title>Bloodletter's Curse vs Void Staff vs Cryptbloom</title>

          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartMrGridTicks"
              :key="tick.mr"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <line
            :x1="penCurves.bloodletterPt.x"
            y1="14"
            :x2="penCurves.bloodletterPt.x"
            y2="186"
            stroke="#94a3b8"
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          <polyline
            :points="penCurves.cryptbloomPolyline"
            fill="none"
            stroke="#34d399"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="penCurves.voidStaffPolyline"
            fill="none"
            stroke="#c084fc"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="penCurves.bloodletterPolyline"
            fill="none"
            stroke="#fb7185"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <circle
            :cx="penCurves.cryptbloomPt.x"
            :cy="penCurves.cryptbloomPt.y"
            r="4"
            fill="#34d399"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="penCurves.voidStaffPt.x"
            :cy="penCurves.voidStaffPt.y"
            r="4"
            fill="#c084fc"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="penCurves.bloodletterPt.x"
            :cy="penCurves.bloodletterPt.y"
            r="4.8"
            fill="#ffffff"
            stroke="#fb7185"
            stroke-width="2.4"
          />

          <!-- Uniform SVG axis ticks (render ~12px at desktop width) -->
          <text
            x="36"
            y="18"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            {{ penCurves.maxY }}
          </text>
          <text
            x="36"
            y="102"
            text-anchor="end"
            fill="#64748b"
            font-size="7.5"
            font-family="monospace"
          >
            {{ Math.round(penCurves.maxY / 2) }}
          </text>
          <text
            x="36"
            y="188"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            0
          </text>

          <text
            v-for="tick in chartMrTicks"
            :key="tick.mr"
            :x="tick.x"
            y="199"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            font-size="7.5"
            font-family="monospace"
          >
            {{ tick.mr }} MR
          </text>
        </svg>
      </div>
    </section>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 3: 4x4 BREAK-EVEN DECISION MATRIX + RULES         -->
    <!-- =================================================================== -->
    <section
      data-testid="bloodletter-decision-matrix"
      class="helia-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
          Break-Even Decision Matrix (Team AP Count × Enemy MR)
        </h2>
        <p class="text-sm text-slate-400 leading-normal mt-0.5">
          Click any cell to inspect that scenario. Shows the winning item and its % lead over 2nd
          place.
        </p>
      </div>

      <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
              <th class="py-3 px-3.5 font-semibold text-balance">Team AP Comp</th>
              <th
                v-for="col in PEN_MATRIX_MR_COLUMNS"
                :key="col.mr"
                class="py-3 px-2.5 text-center font-semibold text-balance"
              >
                {{ col.label }} ({{ col.mr }} MR)
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.05]">
            <tr v-for="row in decisionMatrix" :key="row.alliedApSources">
              <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
                {{ row.label }}
              </td>
              <td v-for="cell in row.cells" :key="cell.targetMr" class="p-1.5 text-center">
                <button
                  type="button"
                  @click="selectMatrixScenario(cell.alliedApSources, cell.targetMr)"
                  :class="[
                    matrixCellClass(cell.winner),
                    form.alliedApSources === cell.alliedApSources && form.targetMr === cell.targetMr
                      ? 'ring-2 ring-white/80'
                      : 'opacity-90 hover:opacity-100',
                  ]"
                  class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
                >
                  <span class="block text-sm font-bold leading-snug">
                    {{ shortItemLabel(cell.winner) }}
                  </span>
                  <span class="block text-xs opacity-90 tabular-nums leading-normal">
                    +{{ cell.marginPct.toFixed(1) }}%
                  </span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Concise Rule-of-Thumb Summary -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
        <div class="rounded-xl border border-rose-400/25 bg-rose-500/[0.06] p-3.5">
          <span class="block font-bold text-rose-300 mb-1">Bloodletter's Curse (Max 1)</span>
          <p class="text-slate-200/90 text-pretty">
            Build on <strong>1 Frontline/Aura or DoT Support</strong> when your team has
            <strong>2+ AP</strong> (and nobody else has it), or on AP bruisers needing +400 HP.
          </p>
        </div>
        <div class="rounded-xl border border-purple-400/25 bg-purple-500/[0.06] p-3.5">
          <span class="block font-bold text-purple-300 mb-1">Void Staff (Pure Burst)</span>
          <p class="text-slate-200/90 text-pretty">
            Best for <strong>Solo AP burst</strong>, high-MR tanks, or as the
            <strong>2nd/3rd AP carry</strong> stacking 40% pen on top of an ally's Bloodletter.
          </p>
        </div>
        <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
          <span class="block font-bold text-emerald-300 mb-1">Cryptbloom (Haste + Utility)</span>
          <p class="text-slate-200/90 text-pretty">
            Best on <strong>backline mages in extended teamfights</strong> when +20 AH and the AoE
            Heal Nova outweigh ~3–5% raw burst loss vs Void Staff.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  BLOODLETTER_MAX_MR,
  BLOODLETTER_MIN_MR,
  BLOODLETTER_ROLE_CONFIGS,
  type BloodletterInput,
  type BloodletterRecommendedItem,
  computeBloodletterAnalysis,
  computePenComparisonCurves,
  computePenDecisionMatrix,
  mapBloodletterMrToChartX,
  PEN_MATRIX_MR_COLUMNS,
} from '@/engine/studies/bloodletterMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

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

const chartMrTicks = [30, 80, 130, 180, 260].map((mr) => ({
  mr,
  x: mapBloodletterMrToChartX(mr),
  anchor: mr === 30 ? 'start' : mr === 260 ? 'end' : 'middle',
  edge: mr === 30 || mr === 260,
}))
const chartMrGridTicks = chartMrTicks.filter((t) => !t.edge)

const form = reactive<BloodletterInput>({
  targetMr: 100,
  currentAp: 250,
  baseMagicDamage: 1000,
  vileDecayStacks: 4,
  alliedApSources: 1,
  fightDurationSec: 6,
  spellHitRatePct: 80,
  baseAbilityHaste: 30,
  flatMagicPen: 12,
  alliesHavePctPen: false,
  allyHasBloodletter: false,
  championRole: 'frontline_aura',
  includeUtilityValue: true,
})

const activeRoleConfig = computed(
  () => BLOODLETTER_ROLE_CONFIGS[form.championRole ?? 'frontline_aura'],
)

const analysis = computed(() => computeBloodletterAnalysis(form))
const penCurves = computed(() => computePenComparisonCurves(form))
const decisionMatrix = computed(() => computePenDecisionMatrix(form))

const selectMatrixScenario = (alliedAp: number, mr: number) => {
  form.alliedApSources = alliedAp
  form.targetMr = mr
}

const itemLabel = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return "Bloodletter's Curse" }
  if (item === 'CRYPTBLOOM') { return 'Cryptbloom' }
  return 'Void Staff'
}

const shortItemLabel = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'Bloodletter' }
  if (item === 'CRYPTBLOOM') { return 'Cryptbloom' }
  return 'Void Staff'
}

const itemBadgeClass = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'bg-rose-500/20 text-rose-200 ring-rose-400/50' }
  if (item === 'CRYPTBLOOM') { return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50' }
  return 'bg-purple-500/20 text-purple-200 ring-purple-400/50'
}

const matrixCellClass = (item: BloodletterRecommendedItem): string => {
  if (item === 'BLOODLETTER') { return 'bg-rose-500/15 border-rose-400/45 text-rose-200' }
  if (item === 'CRYPTBLOOM') { return 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200' }
  return 'bg-purple-500/15 border-purple-400/45 text-purple-200'
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed(() => ({
  bloodletter: findItemIcon('8010', 'bloodletter'),
  voidStaff: findItemIcon('3135', 'void staff'),
  cryptbloom: findItemIcon('3137', 'cryptbloom'),
}))
</script>
