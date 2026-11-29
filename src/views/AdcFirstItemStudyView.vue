<template>
  <div
    data-testid="adc-first-item-view"
    class="helia-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
  >
    <!-- =================================================================== -->
    <!-- LEFT STICKY CONTROL RAIL — ADC 1ST ITEM / ANTI-FRONTLINE CONTROLS   -->
    <!-- =================================================================== -->
    <aside
      data-testid="adc-first-item-inputs-panel"
      aria-label="ADC 1st Item Study controls"
      class="helia-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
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
            v-for="stage in BUILD_STAGE_PRESETS"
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 1: HEAD-TO-HEAD 3-ITEM VERDICT & COMPARISON       -->
    <!-- =================================================================== -->
    <section
      data-testid="adc-first-item-verdict-panel"
      class="helia-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 2: 3-ITEM DPS CROSSOVER CURVE (1600-5000 HP)      -->
    <!-- =================================================================== -->
    <section
      class="helia-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            DPS Scaling Across Enemy Max HP (1600–5000 HP)
          </h2>
          <p class="text-sm text-slate-400 leading-normal mt-0.5">
            Hit-by-hit DPS at {{ form.targetArmor }} Armor ({{
              form.armorPenPct > 0 ? `${form.armorPenPct}% Armor Pen` : '0% Armor Pen'
            }}). Notice how BotRK rises steeply with Enemy Max HP while Yun Tal &amp; Kraken stay
            nearly flat.
          </p>
        </div>
        <div class="flex items-center gap-4 text-sm font-mono">
          <span class="inline-flex items-center gap-1.5 text-violet-300">
            <span class="h-2.5 w-2.5 rounded-full bg-violet-400" />
            {{ form.mode === 'two_item_core' ? 'Yun Tal + IE' : 'Yun Tal' }}
          </span>
          <span class="inline-flex items-center gap-1.5 text-sky-300">
            <span class="h-2.5 w-2.5 rounded-full bg-sky-400" />
            {{ form.mode === 'two_item_core' ? 'Kraken + BotRK' : 'Kraken' }}
          </span>
          <span class="inline-flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            {{ form.mode === 'two_item_core' ? 'BotRK + IE' : 'BotRK' }}
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          aria-label="Yun Tal vs Kraken Slayer vs BotRK DPS across 1600 to 5000 Enemy Max HP"
          data-testid="adc-first-item-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[340px]"
        >
          <title>Yun Tal vs Kraken Slayer vs BotRK DPS</title>

          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartHpGridTicks"
              :key="tick.hp"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <line
            :x1="curves.yunTalPt.x"
            y1="14"
            :x2="curves.yunTalPt.x"
            y2="186"
            stroke="#94a3b8"
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          <polyline
            :points="curves.botrkPolyline"
            fill="none"
            stroke="#34d399"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.krakenPolyline"
            fill="none"
            stroke="#38bdf8"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.yunTalPolyline"
            fill="none"
            stroke="#a78bfa"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <circle
            :cx="curves.botrkPt.x"
            :cy="curves.botrkPt.y"
            r="4"
            fill="#34d399"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.krakenPt.x"
            :cy="curves.krakenPt.y"
            r="4"
            fill="#38bdf8"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.yunTalPt.x"
            :cy="curves.yunTalPt.y"
            r="4.8"
            fill="#ffffff"
            stroke="#a78bfa"
            stroke-width="2.4"
          />

          <text
            x="36"
            y="18"
            text-anchor="end"
            fill="#94a3b8"
            font-size="7.5"
            font-family="monospace"
          >
            {{ curves.maxY }}
          </text>
          <text
            x="36"
            y="102"
            text-anchor="end"
            fill="#64748b"
            font-size="7.5"
            font-family="monospace"
          >
            {{ Math.round(curves.maxY / 2) }}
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
            v-for="tick in chartHpTicks"
            :key="tick.hp"
            :x="tick.x"
            y="199"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            font-size="7.5"
            font-family="monospace"
          >
            {{ tick.hp }} HP
          </text>
        </svg>
      </div>
    </section>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 3: 4x4 DECISION MATRIX + BUILD RULES              -->
    <!-- =================================================================== -->
    <section
      data-testid="adc-first-item-decision-matrix"
      class="helia-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
          Frontline Decision Matrix (Enemy Max HP × Enemy Armor)
        </h2>
        <p class="text-sm text-slate-400 leading-normal mt-0.5">
          Click any cell to jump to that target profile. Switch between 1st Item, 2 Items + IE, and
          3 Items + Pen in the left rail to see how Yun Tal overtakes Kraken &amp; BotRK!
        </p>
      </div>

      <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
              <th class="py-3 px-3.5 font-semibold text-balance">Enemy Max HP</th>
              <th
                v-for="col in ADC_MATRIX_ARMOR_COLUMNS"
                :key="col.armor"
                class="py-3 px-2.5 text-center font-semibold text-balance"
              >
                {{ col.label }} ({{ col.armor }} Ar)
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.05]">
            <tr v-for="row in decisionMatrix" :key="row.targetMaxHp">
              <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
                {{ row.label }}
              </td>
              <td v-for="cell in row.cells" :key="cell.targetArmor" class="p-1.5 text-center">
                <button
                  type="button"
                  @click="selectMatrixScenario(cell.targetMaxHp, cell.targetArmor)"
                  :class="[
                    matrixCellClass(cell.winner),
                    form.targetMaxHp === cell.targetMaxHp && form.targetArmor === cell.targetArmor
                      ? 'ring-2 ring-white/80'
                      : 'opacity-90 hover:opacity-100',
                  ]"
                  class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
                >
                  <span class="block text-sm font-bold leading-snug">
                    {{ shortItemLabel(cell.winner) }}
                  </span>
                  <span class="block text-xs opacity-90 tabular-nums leading-normal">
                    +{{ cell.leadPct.toFixed(1) }}% DPS
                  </span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Concise Rule-of-Thumb Summary -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
        <div class="rounded-xl border border-violet-400/25 bg-violet-500/[0.06] p-3.5">
          <span class="block font-bold text-violet-300 mb-1">Yun Tal (Crit Scaling King)</span>
          <p class="text-slate-200/90 text-pretty">
            Best 1st item for <strong>Crit ADCs</strong> (Jinx, Caitlyn, Sivir, Xayah, Aphelios):
            once stacked to 25% Crit + Flurry AS, it scales way harder with <strong>IE</strong> and
            <strong>Mortal/LDR</strong> than Kraken or BotRK.
          </p>
        </div>
        <div class="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
          <span class="block font-bold text-sky-300 mb-1">Kraken Slayer (Early Tempo, NOT Anti-Tank)</span>
          <p class="text-slate-200/90 text-pretty">
            Best <strong>1-item skirmish spike</strong> on On-Hit / AS carries (Kai'Sa, Vayne,
            Ashe, Akshan). Never buy it late "for tanks" — its 3rd-hit proc is flat physical damage.
          </p>
        </div>
        <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
          <span class="block font-bold text-emerald-300 mb-1">BotRK (HP-Stacker Shred + Sustain)</span>
          <p class="text-slate-200/90 text-pretty">
            Crushes <strong>high-HP targets</strong> (Mundo, Sion, Cho'Gath, Heartsteel) on On-Hit
            ADCs, plus 10% Lifesteal &amp; Slow for kiting. Always pair with
            <strong>% Armor Pen</strong> vs Armor stackers!
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  ADC_MATRIX_ARMOR_COLUMNS,
  ADC_STUDY_MAX_HP,
  ADC_STUDY_MIN_HP,
  type AdcFirstItemId,
  type AdcFirstItemInput,
  type AdcStudyMode,
  computeAdcFirstItemAnalysis,
  computeAdcFirstItemCurves,
  computeAdcFirstItemDecisionMatrix,
  mapHpToChartX,
} from '@/engine/studies/adcFirstItemMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const ARMOR_PEN_OPTIONS = [
  { pct: 0, label: '0% Pen' },
  { pct: 30, label: '30% Mortal' },
  { pct: 35, label: '35% LDR' },
] as const

interface StagePreset {
  id: 'first' | 'two_ie' | 'three_pen'
  label: string
  sub: string
  level: number
  baseAd: number
  existingBonusAsPct: number
  existingCritPct: number
  hasInfinityEdge: boolean
  armorPenPct: number
  yunTalStacked: boolean
}

const BUILD_STAGE_PRESETS: readonly StagePreset[] = [
  {
    id: 'first',
    label: '1st Item',
    sub: 'Lv9 · 0% Pen',
    level: 9,
    baseAd: 95,
    existingBonusAsPct: 35,
    existingCritPct: 0,
    hasInfinityEdge: false,
    armorPenPct: 0,
    yunTalStacked: false,
  },
  {
    id: 'two_ie',
    label: '2 Items + IE',
    sub: 'Lv13 · Crit',
    level: 13,
    baseAd: 170,
    existingBonusAsPct: 45,
    existingCritPct: 25,
    hasInfinityEdge: true,
    armorPenPct: 0,
    yunTalStacked: true,
  },
  {
    id: 'three_pen',
    label: '3 Items + Pen',
    sub: 'Lv15 · 30%',
    level: 15,
    baseAd: 220,
    existingBonusAsPct: 55,
    existingCritPct: 50,
    hasInfinityEdge: true,
    armorPenPct: 30,
    yunTalStacked: true,
  },
] as const

const activeStageId = ref<StagePreset['id']>('two_ie')

const form = reactive<AdcFirstItemInput>({
  mode: 'two_item_core',
  championLevel: 13,
  baseAd: 105,
  existingBonusAsPct: 40,
  existingCritPct: 0,
  hasInfinityEdge: false,
  armorPenPct: 0,
  yunTalStacked: true,
  isRanged: true,
  targetMaxHp: 2600,
  targetArmor: 120,
  fightDurationSec: 6,
})

const switchMode = (mode: AdcStudyMode) => {
  form.mode = mode
  if (mode === 'two_item_core') {
    activeStageId.value = 'two_ie'
    form.championLevel = 13
    form.baseAd = 105
    form.existingBonusAsPct = 40
    form.existingCritPct = 0
    form.armorPenPct = 0
    form.yunTalStacked = true
  } else {
    activeStageId.value = 'first'
    form.championLevel = 9
    form.baseAd = 95
    form.existingBonusAsPct = 35
    form.existingCritPct = 0
    form.hasInfinityEdge = false
    form.armorPenPct = 0
    form.yunTalStacked = false
  }
}

const applyStagePreset = (stage: StagePreset) => {
  activeStageId.value = stage.id
  form.championLevel = stage.level
  form.baseAd = form.mode === 'two_item_core' ? (stage.id === 'three_pen' ? 145 : 105) : stage.baseAd
  form.existingBonusAsPct = stage.existingBonusAsPct
  form.existingCritPct = form.mode === 'two_item_core' ? (stage.id === 'three_pen' ? 25 : 0) : stage.existingCritPct
  form.hasInfinityEdge = stage.hasInfinityEdge
  form.armorPenPct = stage.armorPenPct
  form.yunTalStacked = stage.yunTalStacked
}

const chartHpTicks = [1600, 2400, 3300, 4200, 5000].map((hp) => ({
  hp,
  x: mapHpToChartX(hp),
  anchor: hp === 1600 ? 'start' : hp === 5000 ? 'end' : 'middle',
  edge: hp === 1600 || hp === 5000,
}))
const chartHpGridTicks = chartHpTicks.filter((t) => !t.edge)

const analysis = computed(() => computeAdcFirstItemAnalysis(form))
const curves = computed(() => computeAdcFirstItemCurves(form))
const decisionMatrix = computed(() => computeAdcFirstItemDecisionMatrix(form))

const selectMatrixScenario = (maxHp: number, armor: number) => {
  form.targetMaxHp = maxHp
  form.targetArmor = armor
}

const itemLabel = (item: AdcFirstItemId): string => {
  if (form.mode === 'two_item_core') {
    if (item === 'YUN_TAL') { return 'Yun Tal + Infinity Edge' }
    if (item === 'KRAKEN') { return 'Kraken + BotRK' }
    return 'BotRK + Infinity Edge'
  }
  if (item === 'YUN_TAL') { return 'Yun Tal Wildarrows' }
  if (item === 'KRAKEN') { return 'Kraken Slayer' }
  return 'Blade of the Ruined King'
}

const shortItemLabel = (item: AdcFirstItemId): string => {
  if (form.mode === 'two_item_core') {
    if (item === 'YUN_TAL') { return 'YT + IE' }
    if (item === 'KRAKEN') { return 'Kr + BotRK' }
    return 'BotRK + IE'
  }
  if (item === 'YUN_TAL') { return 'Yun Tal' }
  if (item === 'KRAKEN') { return 'Kraken' }
  return 'BotRK'
}

const itemBadgeClass = (item: AdcFirstItemId): string => {
  if (item === 'YUN_TAL') { return 'bg-violet-500/20 text-violet-200 ring-violet-400/50' }
  if (item === 'KRAKEN') { return 'bg-sky-500/20 text-sky-200 ring-sky-400/50' }
  return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50'
}

const matrixCellClass = (item: AdcFirstItemId): string => {
  if (item === 'YUN_TAL') { return 'bg-violet-500/15 border-violet-400/45 text-violet-200' }
  if (item === 'KRAKEN') { return 'bg-sky-500/15 border-sky-400/45 text-sky-200' }
  return 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed(() => ({
  yunTal: findItemIcon('3032', 'yun tal'),
  kraken: findItemIcon('6672', 'kraken slayer'),
  botrk: findItemIcon('3153', 'ruined king'),
}))
</script>
