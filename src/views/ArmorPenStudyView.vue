<template>
  <div
    data-testid="armor-pen-view"
    class="helia-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
  >
    <!-- =================================================================== -->
    <!-- LEFT STICKY CONTROL RAIL — ARMOR PEN STUDY CONTROLS                 -->
    <!-- =================================================================== -->
    <aside
      data-testid="armor-pen-inputs-panel"
      aria-label="Armor Pen Study controls"
      class="helia-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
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
          <div role="group" aria-label="Existing crit chance" class="grid grid-cols-4 gap-1.5">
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
          </div>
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
          <div role="group" aria-label="Enemy armor preset" class="grid grid-cols-2 gap-1.5">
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
          </div>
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 1: HEAD-TO-HEAD 3-ITEM VERDICT & COMPARISON       -->
    <!-- =================================================================== -->
    <section
      data-testid="armor-pen-verdict-panel"
      class="helia-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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
              <span class="helia-kpi-value font-mono font-extrabold text-white tabular-nums">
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

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 2: 3-ITEM CROSSOVER CURVE                         -->
    <!-- =================================================================== -->
    <section
      class="helia-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
            Crossover Curve — LDR vs Collector vs Mortal Reminder (40–300 Armor)
          </h2>
          <p class="text-sm text-slate-400 leading-normal mt-0.5">
            Pure combat damage across Enemy Armor at {{ form.currentAd }} AD and +{{
              form.targetBonusHp
            }}
            Bonus HP ({{
              form.equalizeGold ? '300g equalized: +8.6 AD on Collector & Mortal' : 'raw item stats'
            }}).
          </p>
        </div>
        <div class="flex items-center gap-4 text-sm font-mono">
          <span class="inline-flex items-center gap-1.5 text-sky-300">
            <span class="h-2.5 w-2.5 rounded-full bg-sky-400" /> LDR
          </span>
          <span class="inline-flex items-center gap-1.5 text-amber-300">
            <span class="h-2.5 w-2.5 rounded-full bg-amber-400" /> Collector
          </span>
          <span class="inline-flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Mortal
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          aria-label="Lord Dominik's Regards vs The Collector vs Mortal Reminder across 40 to 300 Armor"
          data-testid="armor-pen-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[340px]"
        >
          <title>LDR vs Collector vs Mortal Reminder</title>

          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartArmorGridTicks"
              :key="tick.armor"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <line
            :x1="curves.ldrPt.x"
            y1="14"
            :x2="curves.ldrPt.x"
            y2="186"
            stroke="#94a3b8"
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          <polyline
            :points="curves.mortalPolyline"
            fill="none"
            stroke="#34d399"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.collectorPolyline"
            fill="none"
            stroke="#fbbf24"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            :points="curves.ldrPolyline"
            fill="none"
            stroke="#38bdf8"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <circle
            :cx="curves.mortalPt.x"
            :cy="curves.mortalPt.y"
            r="4"
            fill="#34d399"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.collectorPt.x"
            :cy="curves.collectorPt.y"
            r="4"
            fill="#fbbf24"
            stroke="#0f172a"
            stroke-width="1.5"
          />
          <circle
            :cx="curves.ldrPt.x"
            :cy="curves.ldrPt.y"
            r="4.8"
            fill="#ffffff"
            stroke="#38bdf8"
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
            v-for="tick in chartArmorTicks"
            :key="tick.armor"
            :x="tick.x"
            y="199"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            font-size="7.5"
            font-family="monospace"
          >
            {{ tick.armor }} Ar
          </text>
        </svg>
      </div>
    </section>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 3: 4x4 BREAK-EVEN DECISION MATRIX + RULES         -->
    <!-- =================================================================== -->
    <section
      data-testid="armor-pen-decision-matrix"
      class="helia-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div>
        <h2 class="type-heading font-semibold text-white tracking-tight text-balance">
          Break-Even Decision Matrix (Enemy Bonus HP × Enemy Armor)
        </h2>
        <p class="text-sm text-slate-400 leading-normal mt-0.5">
          Click any cell to jump to that target profile. Highlights <strong>Mortal Reminder</strong>
          whenever its break-even healing is trivially low (≤ 350 HP — 1 lifesteal/enchanter proc)
          and no ally has anti-heal.
        </p>
      </div>

      <div class="overflow-x-auto rounded-xl border border-white/[0.07] bg-slate-950/65">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="border-b border-white/[0.07] text-slate-300 font-mono text-xs">
              <th class="py-3 px-3.5 font-semibold text-balance">Enemy Bonus HP</th>
              <th
                v-for="col in ARMOR_MATRIX_COLUMNS"
                :key="col.armor"
                class="py-3 px-2.5 text-center font-semibold text-balance"
              >
                {{ col.label }} ({{ col.armor }} Ar)
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.05]">
            <tr v-for="row in decisionMatrix" :key="row.targetBonusHp">
              <td class="py-2.5 px-3.5 font-semibold text-slate-100 whitespace-nowrap">
                {{ row.label }}
              </td>
              <td v-for="cell in row.cells" :key="cell.targetArmor" class="p-1.5 text-center">
                <button
                  type="button"
                  @click="selectMatrixScenario(cell.targetBonusHp, cell.targetArmor)"
                  :class="[
                    matrixCellClass(cell.recommendedItem),
                    form.targetBonusHp === cell.targetBonusHp &&
                    form.targetArmor === cell.targetArmor
                      ? 'ring-2 ring-white/80'
                      : 'opacity-90 hover:opacity-100',
                  ]"
                  class="min-h-12 w-full rounded-lg border px-2.5 py-2 cursor-pointer transition-all font-mono"
                >
                  <span class="block text-sm font-bold leading-snug">
                    {{ shortItemLabel(cell.recommendedItem) }}
                  </span>
                  <span class="block text-xs opacity-90 tabular-nums leading-normal">
                    <template v-if="cell.mortalBreakEvenHealHp === null">Ally GW</template>
                    <template v-else-if="cell.mortalBreakEvenHealHp === 0">MR ≥ 0 HP</template>
                    <template v-else>MR ≥ {{ cell.mortalBreakEvenHealHp }} HP</template>
                  </span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Concise Rule-of-Thumb Summary -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm leading-normal">
        <div class="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3.5">
          <span class="block font-bold text-amber-300 mb-1">The Collector (Squishies / Snowball)</span>
          <p class="text-slate-200/90 text-pretty">
            Best vs <strong>low Armor (&lt;90–100)</strong> and <strong>0 Bonus HP</strong>: +15
            extra AD, 10 Lethality, and the 5% execute crush squishies early.
          </p>
        </div>
        <div class="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
          <span class="block font-bold text-sky-300 mb-1">Lord Dominik's (Tanks / High HP)</span>
          <p class="text-slate-200/90 text-pretty">
            Best vs <strong>Armor + Bonus HP stackers</strong> when anti-heal is unnecessary or
            already covered by a teammate (35% Pen + up to +15% Giant Slayer).
          </p>
        </div>
        <div class="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
          <span class="block font-bold text-emerald-300 mb-1">Mortal Reminder (300g Cheaper + GW)</span>
          <p class="text-slate-200/90 text-pretty">
            Costs <strong>300g less than LDR</strong> (+8.6 AD equiv.), so against low/mid Bonus HP
            targets it only needs a tiny amount of enemy healing (even 1 lifesteal/enchanter proc)
            to overtake LDR.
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
  ARMOR_MATRIX_BONUS_HP_ROWS,
  ARMOR_MATRIX_COLUMNS,
  ARMOR_PEN_MAX_ARMOR,
  ARMOR_PEN_MIN_ARMOR,
  type ArmorPenInput,
  type ArmorPenRecommendedItem,
  computeArmorPenAnalysis,
  computeArmorPenComparisonCurves,
  computeArmorPenDecisionMatrix,
  mapArmorToChartX,
} from '@/engine/studies/armorPenMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const chartArmorTicks = [40, 100, 165, 235, 300].map((armor) => ({
  armor,
  x: mapArmorToChartX(armor),
  anchor: armor === 40 ? 'start' : armor === 300 ? 'end' : 'middle',
  edge: armor === 40 || armor === 300,
}))
const chartArmorGridTicks = chartArmorTicks.filter((t) => !t.edge)

// Reference ARMOR_MATRIX_BONUS_HP_ROWS so the matrix row count stays coupled to the engine
const matrixRowCount = ARMOR_MATRIX_BONUS_HP_ROWS.length

const form = reactive<ArmorPenInput>({
  currentAd: 220,
  existingCritPct: 50,
  hasInfinityEdge: true,
  targetArmor: 120,
  targetBonusHp: 500,
  attackCount: 6,
  equalizeGold: true,
  allyHasGrievousWounds: false,
  includeCollectorExecute: true,
})

const analysis = computed(() => computeArmorPenAnalysis(form))
const curves = computed(() => computeArmorPenComparisonCurves(form))
const decisionMatrix = computed(() => {
  void matrixRowCount
  return computeArmorPenDecisionMatrix(form)
})

const selectMatrixScenario = (bonusHp: number, armor: number) => {
  form.targetBonusHp = bonusHp
  form.targetArmor = armor
}

const itemLabel = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') return "Lord Dominik's Regards"
  if (item === 'COLLECTOR') return 'The Collector'
  return 'Mortal Reminder'
}

const shortItemLabel = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') return 'LDR'
  if (item === 'COLLECTOR') return 'Collector'
  return 'Mortal'
}

const itemBadgeClass = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') return 'bg-sky-500/20 text-sky-200 ring-sky-400/50'
  if (item === 'COLLECTOR') return 'bg-amber-500/20 text-amber-200 ring-amber-400/50'
  return 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/50'
}

const matrixCellClass = (item: ArmorPenRecommendedItem): string => {
  if (item === 'LDR') return 'bg-sky-500/15 border-sky-400/45 text-sky-200'
  if (item === 'COLLECTOR') return 'bg-amber-500/15 border-amber-400/45 text-amber-200'
  return 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) return getItemIconUrl(byId)
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed(() => ({
  ldr: findItemIcon('3036', 'dominik'),
  collector: findItemIcon('6676', 'collector'),
  mortal: findItemIcon('3033', 'mortal reminder'),
}))
</script>
