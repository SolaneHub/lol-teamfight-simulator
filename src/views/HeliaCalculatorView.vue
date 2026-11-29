<template>
  <div
    data-testid="helia-view"
    class="helia-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
  >
    <!-- =================================================================== -->
    <!-- LEFT STICKY CONTROL RAIL — BUILD, COMBAT STATE & SYNERGY DECK       -->
    <!-- =================================================================== -->
    <aside
      data-testid="helia-inputs-panel"
      aria-label="Echoes of Helia simulation controls"
      class="helia-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    >
      <!-- Rail Header: Helia Identity + Champion Picker -->
      <div
        class="p-4 bg-linear-to-br from-emerald-500/[0.09] via-transparent to-cyan-500/[0.05] flex flex-col gap-3"
      >
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <div
              class="h-9 w-9 rounded-xl ring-1 ring-emerald-400/50 overflow-hidden shrink-0 bg-slate-950 shadow-md"
            >
              <img
                v-if="heliaIconUrl"
                :src="heliaIconUrl"
                alt="Echoes of Helia"
                width="36"
                height="36"
                class="h-full w-full object-cover"
              />
            </div>
            <div class="min-w-0">
              <h1 class="type-heading font-bold text-white tracking-tight">Echoes of Helia Lab</h1>
              <p class="text-xs text-emerald-300/85">Stores 30% of damage before resists</p>
            </div>
          </div>
          <span
            class="px-2.5 py-0.5 rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/30 text-xs font-mono font-semibold text-emerald-300 shrink-0 tabular-nums"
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

      <!-- Keystone & Support Quest Item -->
      <div class="p-4 flex flex-col gap-3">
        <!-- Keystone Toggle -->
        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-300">
            Keystone Rune
          </span>
          <div class="grid grid-cols-2 gap-2">
            <label
              :class="
                synergies.summonAery
                  ? 'bg-cyan-500/15 border-cyan-400/60 text-white shadow-[inset_0_0_0_1px_rgba(34,211,238,0.2)]'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
              "
              class="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 cursor-pointer transition-all"
              title="Enables ally-buff triggers, -10% proc CD & 10-50 (+5% AP) pre-mit damage"
            >
              <div class="min-w-0">
                <span class="block text-sm font-semibold leading-snug">Summon Aery</span>
                <span class="block text-xs font-mono text-cyan-300/85 leading-snug">
                  Ally buff proc
                </span>
              </div>
              <input
                :checked="synergies.summonAery"
                type="checkbox"
                data-testid="helia-synergy-aery"
                class="accent-cyan-400 shrink-0"
                @change="toggleKeystone('aery', ($event.target as HTMLInputElement).checked)"
              />
            </label>
            <label
              :class="
                synergies.arcaneComet
                  ? 'bg-indigo-500/15 border-indigo-400/60 text-white shadow-[inset_0_0_0_1px_rgba(129,140,248,0.2)]'
                  : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
              "
              class="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 cursor-pointer transition-all"
              title="15-100 (+5% AP) adaptive pre-mit damage, up to +100% at 750 range (20-8s CD)"
            >
              <div class="min-w-0">
                <span class="block text-sm font-semibold leading-snug">Arcane Comet</span>
                <span class="block text-xs font-mono text-indigo-300/85 leading-snug">
                  +Pre-mit poke
                </span>
              </div>
              <input
                :checked="synergies.arcaneComet"
                type="checkbox"
                data-testid="helia-synergy-comet"
                class="accent-indigo-400 shrink-0"
                @change="toggleKeystone('comet', ($event.target as HTMLInputElement).checked)"
              />
            </label>
          </div>
        </div>

        <!-- Support Quest Item -->
        <div class="flex flex-col gap-1.5">
          <label
            for="helia-support-item-select"
            class="text-xs font-bold uppercase tracking-wider text-slate-300"
          >
            Support Quest Item <span class="text-cyan-400/85 font-mono">(+75% BMR)</span>
          </label>
          <div class="flex items-center gap-2">
            <div
              class="h-8 w-8 rounded-lg ring-1 ring-white/15 overflow-hidden shrink-0 bg-slate-950"
            >
              <img
                v-if="supportQuestIconUrl"
                :src="supportQuestIconUrl"
                alt=""
                width="32"
                height="32"
                class="h-full w-full object-cover"
              />
            </div>
            <select
              id="helia-support-item-select"
              v-model="synergies.supportQuestItem"
              data-testid="helia-support-item-select"
              class="grow min-w-0 bg-slate-950/90 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm font-medium text-white hover:border-white/20 focus:border-cyan-400 transition-colors"
            >
              <option value="dream_maker">Dream Maker · Bubbles</option>
              <option value="zazzak">Zaz'Zak's Realmspike · +Pre-Mit DPS</option>
              <option value="bloodsong">Bloodsong · Spellblade +8%</option>
              <option value="solstice_sleigh">Solstice Sleigh · Ally Heal/MS</option>
              <option value="celestial_opposition">Celestial Opposition · +5% Uptime</option>
              <option value="none">None</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Enchanter Build & Anti-Heal (Container-Responsive Icon Tile Grid) -->
      <div class="p-4 flex flex-col gap-2">
        <span class="text-xs font-bold uppercase tracking-wider text-slate-300">
          Build Synergies &amp; Anti-Heal
        </span>
        <div class="helia-items-grid">
          <!-- Moonstone -->
          <label
            :class="
              synergies.moonstoneRenewer
                ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+30% heal bounce, +25 AP, +20 AH, +125% BMR"
          >
            <img
              v-if="itemIcons.moonstone"
              :src="itemIcons.moonstone"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Moonstone</span>
              <span class="block text-xs font-mono text-emerald-300/85 leading-snug">
                +30% Bounce
              </span>
            </div>
            <input
              v-model="synergies.moonstoneRenewer"
              type="checkbox"
              data-testid="helia-synergy-moonstone"
              class="accent-emerald-400 shrink-0"
            />
          </label>

          <!-- Diadem -->
          <label
            :class="
              synergies.diademOfSongs
                ? 'bg-amber-500/15 border-amber-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="Consonance 1s heal (0.8% max mana), +8% base HSP + Harmony (0.5% bonus mana = +5% from 1000 Mana), +100% BMR"
          >
            <img
              v-if="itemIcons.diadem"
              :src="itemIcons.diadem"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Diadem</span>
              <span class="block text-xs font-mono text-amber-300/85 leading-snug">
                1s Cadence
              </span>
            </div>
            <input
              v-model="synergies.diademOfSongs"
              type="checkbox"
              data-testid="helia-synergy-diadem"
              class="accent-amber-400 shrink-0"
            />
          </label>

          <!-- Staff of Water -->
          <label
            :class="
              synergies.staffOfFlowingWater
                ? 'bg-sky-500/15 border-sky-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+10% HSP, +75 AP & +25 AH (w/ Rapids), +125% BMR"
          >
            <img
              v-if="itemIcons.staff"
              :src="itemIcons.staff"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Staff of Water</span>
              <span class="block text-xs font-mono text-sky-300/85 leading-snug">
                +25 AH · +10% HSP
              </span>
            </div>
            <input
              v-model="synergies.staffOfFlowingWater"
              type="checkbox"
              data-testid="helia-synergy-staff"
              class="accent-sky-400 shrink-0"
            />
          </label>

          <!-- Dawncore -->
          <label
            :class="
              synergies.dawncore
                ? 'bg-purple-500/15 border-purple-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+16% HSP + First Light (+2% HSP & +15 AP per 100% BMR)"
          >
            <img
              v-if="itemIcons.dawncore"
              :src="itemIcons.dawncore"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Dawncore</span>
              <span class="block text-xs font-mono text-purple-300/85 leading-snug">
                First Light
              </span>
            </div>
            <input
              v-model="synergies.dawncore"
              type="checkbox"
              data-testid="helia-synergy-dawncore"
              class="accent-purple-400 shrink-0"
            />
          </label>

          <!-- Ardent Censer -->
          <label
            :class="
              synergies.ardentCenser
                ? 'bg-pink-500/15 border-pink-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+10% HSP, +45 AP, +25% AS, +20 magic on-hit, +125% BMR"
          >
            <img
              v-if="itemIcons.ardent"
              :src="itemIcons.ardent"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Ardent</span>
              <span class="block text-xs font-mono text-pink-300/85 leading-snug">
                +10% HSP · AS
              </span>
            </div>
            <input
              v-model="synergies.ardentCenser"
              type="checkbox"
              data-testid="helia-synergy-ardent"
              class="accent-pink-400 shrink-0"
            />
          </label>

          <!-- Enemy Grievous Wounds -->
          <label
            :class="
              hasGrievousWounds
                ? 'bg-rose-500/20 border-rose-400/70 text-white'
                : 'bg-rose-950/20 border-rose-900/50 text-rose-200/90 hover:border-rose-500/50'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="Enemy Grievous Wounds (-40% healing received)"
          >
            <img
              v-if="itemIcons.grievous"
              :src="itemIcons.grievous"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-rose-400/30 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Grievous</span>
              <span class="block text-xs font-mono text-rose-300/90 leading-snug">-40% Heal</span>
            </div>
            <input
              v-model="hasGrievousWounds"
              type="checkbox"
              data-testid="helia-gw-checkbox"
              class="accent-rose-500 shrink-0"
            />
          </label>
        </div>
      </div>

      <!-- Derived Build Totals Strip (Read-Only) -->
      <div class="px-4 py-3 bg-slate-950/60 helia-totals-grid font-mono">
        <div data-testid="helia-total-ap" class="min-w-0">
          <span class="block text-xs text-slate-400 font-sans">AP</span>
          <span class="text-sm font-bold text-purple-300 tabular-nums">
            {{ Math.round(buildStats.bonusAp) }}
          </span>
        </div>
        <div data-testid="helia-total-ah" class="min-w-0">
          <span class="block text-xs text-slate-400 font-sans">Haste</span>
          <span class="text-sm font-bold text-cyan-300 tabular-nums">
            {{ totalAbilityHaste }} AH
          </span>
        </div>
        <div data-testid="helia-total-bmr" class="min-w-0">
          <span class="block text-xs text-slate-400 font-sans">Mana</span>
          <span class="text-sm font-bold text-sky-300 tabular-nums">
            {{ buildStats.totalBmrPct }}%
          </span>
        </div>
        <div class="min-w-0">
          <span class="block text-xs text-slate-400 font-sans">Heal/Sh</span>
          <span class="text-sm font-bold text-emerald-300 tabular-nums">
            +{{ buildStats.bonusHsp }}%
          </span>
        </div>
      </div>
    </aside>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 1: CHAMPION SPOTLIGHT & 4-KPI TELEMETRY STRIP     -->
    <!-- =================================================================== -->
    <section
      data-testid="helia-verdict-panel"
      class="helia-area-hero rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden"
    >
      <!-- Top Row: Champion Spotlight + Verdict + Insights (fixed min-height prevents CLS during async load) -->
      <div
        class="p-4 sm:p-5 min-h-[168px] sm:min-h-[104px] bg-linear-to-r from-emerald-500/[0.07] via-transparent to-cyan-500/[0.04] flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.06]"
      >
        <div
          v-if="fitEvaluation && selectedChampion"
          class="flex items-start sm:items-center gap-3.5 min-w-0"
        >
          <div class="relative shrink-0">
            <img
              :src="getChampionIconUrl(selectedChampion)"
              :alt="selectedChampion.name"
              width="56"
              height="56"
              fetchpriority="high"
              class="h-14 w-14 rounded-2xl ring-2 ring-white/15 object-cover bg-slate-950 shadow-lg"
            />
            <span
              class="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-slate-950 ring-1 ring-white/15 text-xs font-mono font-bold text-white tabular-nums"
            >
              {{ fitEvaluation.score }}
            </span>
          </div>

          <div class="min-w-0 flex flex-col gap-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span
                data-testid="helia-verdict-badge"
                :class="
                  fitEvaluation.verdict === 'BUILD'
                    ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/50'
                    : fitEvaluation.verdict === 'SITUATIONAL'
                      ? 'bg-amber-500/20 text-amber-300 ring-amber-400/50'
                      : 'bg-rose-500/20 text-rose-300 ring-rose-400/50'
                "
                class="px-2.5 py-0.5 rounded-full ring-1 text-xs font-mono font-extrabold tracking-wider shrink-0"
              >
                {{ fitEvaluation.verdict }}
              </span>
              <h2 class="type-heading font-semibold text-white tracking-tight">
                {{ fitEvaluation.headline }}
              </h2>
              <span
                data-testid="helia-elasticity-badge"
                :class="
                  analysis.damageElasticity > 0
                    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35'
                    : 'bg-amber-500/15 text-amber-300 ring-amber-400/35'
                "
                class="px-2 py-0.5 rounded-full ring-1 text-xs font-mono font-semibold shrink-0 tabular-nums"
                :title="
                  analysis.damageElasticity > 0
                    ? 'More damage still adds healing charges'
                    : 'Charges are full — extra damage is wasted until you heal or shield an ally'
                "
              >
                {{ analysis.damageElasticity > 0 ? 'Still Charging' : 'Capped' }} ({{
                  analysis.damageElasticity.toFixed(2)
                }})
              </span>
            </div>
            <p class="text-sm text-slate-300/90 leading-relaxed">
              {{ fitEvaluation.reasons.join(' · ') }}
            </p>
          </div>
        </div>
        <div v-else class="flex items-center gap-3.5 w-full animate-pulse" aria-hidden="true">
          <div class="h-14 w-14 rounded-2xl bg-slate-800/70 shrink-0"></div>
          <div class="flex flex-col gap-2 grow max-w-md">
            <div class="h-4 w-48 rounded bg-slate-800/70"></div>
            <div class="h-3 w-full rounded bg-slate-800/50"></div>
          </div>
        </div>
      </div>

      <!-- Bottom Row: 4-Column Telemetry Strip (Container-Responsive, Zero Nested Boxes) -->
      <div
        class="helia-kpi-grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] bg-slate-950/40"
      >
        <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Effective Heal
          </span>
          <span
            data-testid="helia-effective-heal"
            class="helia-kpi-value font-mono font-extrabold text-emerald-300 tabular-nums"
          >
            {{ effectiveTotalHeal.toFixed(1) }}
          </span>
          <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
            {{ (selectedSeries?.currentHps ?? analysis.sustainedHps).toFixed(1) }} HP/s average
          </span>
        </div>

        <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Damage for Full Heal
          </span>
          <span
            data-testid="helia-full-charge-dmg"
            class="helia-kpi-value font-mono font-extrabold text-amber-300 tabular-nums"
          >
            {{ analysis.damageCapThreshold.toFixed(1) }}
          </span>
          <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
            Only {{ analysis.postMitDamageAtCap.toFixed(0) }} after resists
          </span>
        </div>

        <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Wasted Charges
          </span>
          <span
            data-testid="helia-overcap-waste"
            :class="analysis.overcapWasteCharges > 0 ? 'text-rose-400' : 'text-slate-200'"
            class="helia-kpi-value font-mono font-extrabold tabular-nums"
          >
            {{ analysis.overcapWasteCharges.toFixed(1) }}
          </span>
          <span class="text-xs font-mono text-slate-400 tabular-nums leading-snug">
            {{ Math.round(analysis.capUtilizationPct) }}% ·
            {{ analysis.storedSoulCharges.toFixed(0) }}/{{ analysis.maxSoulCharges }}
          </span>
        </div>

        <div class="px-3.5 sm:px-4 py-3 flex flex-col gap-0.5 min-w-0">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Charge Efficiency
          </span>
          <span class="helia-kpi-value font-mono font-extrabold text-cyan-300 tabular-nums">
            {{ analysis.logEfficiencyPct.toFixed(1) }}%
          </span>
          <span class="text-xs text-slate-400 leading-snug">Ignores enemy Armor &amp; MR</span>
        </div>
      </div>
    </section>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 2: INTERACTIVE MULTI-CHAMPION HPS SCALING CURVE   -->
    <!-- =================================================================== -->
    <section
      class="helia-area-chart rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight">
            Enchanters &amp; Supports — Healing per Second (Lv 1–20)
          </h2>
          <p class="text-sm text-slate-400 mt-0.5">
            Average HP/s from Level 1 to 20. Hover or click any support below to inspect.
          </p>
        </div>
      </div>

      <!-- MULTI-CHAMPION SVG PLOT -->
      <div class="rounded-xl bg-slate-950/80 border border-white/[0.06] p-2">
        <svg
          role="img"
          :aria-label="`Multi-champion Echoes of Helia linear HPS curve across levels 1 to 20, highlighting ${activeSeries?.championName ?? selectedChampionId}`"
          data-testid="helia-curve-svg"
          viewBox="0 0 460 210"
          class="w-full aspect-[460/210] min-h-[200px] max-h-[370px]"
        >
          <title>Echoes of Helia multi-champion HPS scaling curve</title>

          <!-- Subtle horizontal & vertical reference grid -->
          <g stroke="#1e293b" stroke-width="0.8" stroke-dasharray="2 3">
            <line x1="42" y1="57" x2="446" y2="57" />
            <line x1="42" y1="100" x2="446" y2="100" />
            <line x1="42" y1="143" x2="446" y2="143" />
            <line
              v-for="tick in chartLevelGridTicks"
              :key="tick.level"
              :x1="tick.x"
              y1="14"
              :x2="tick.x"
              y2="186"
            />
          </g>

          <!-- Axes -->
          <line x1="42" y1="14" x2="42" y2="186" stroke="#334155" stroke-width="1" />
          <line x1="42" y1="186" x2="446" y2="186" stroke="#334155" stroke-width="1" />

          <!-- Background champion curves -->
          <polyline
            v-for="s in multiCurves.series"
            :key="s.championId"
            :points="s.linearPolyline"
            fill="none"
            :stroke="s.color"
            :stroke-width="s.championId === activeChartChampionId ? 3.2 : 1.25"
            :stroke-opacity="
              s.championId === activeChartChampionId ? 1 : hoveredChampionId ? 0.18 : 0.36
            "
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <!-- Active champion marker + floating callout -->
          <g v-if="activeSeries">
            <line
              :x1="activeChartPoint.x"
              y1="14"
              :x2="activeChartPoint.x"
              y2="186"
              :stroke="activeSeries.color"
              stroke-opacity="0.28"
              stroke-width="1"
              stroke-dasharray="2 2"
            />
            <circle
              :cx="activeChartPoint.x"
              :cy="activeChartPoint.y"
              r="9"
              :fill="activeSeries.color"
              fill-opacity="0.18"
            />
            <circle
              :cx="activeChartPoint.x"
              :cy="activeChartPoint.y"
              r="4.8"
              fill="#ffffff"
              :stroke="activeSeries.color"
              stroke-width="2.4"
            />
            <g :transform="`translate(${calloutPos.x}, ${calloutPos.y})`">
              <rect
                x="0"
                y="0"
                width="108"
                height="20"
                rx="5"
                fill="#0b1120"
                fill-opacity="0.94"
                :stroke="activeSeries.color"
                stroke-width="1"
              />
              <text
                x="54"
                y="13"
                text-anchor="middle"
                fill="#f8fafc"
                font-size="8.5"
                font-family="monospace"
                font-weight="700"
              >
                {{ activeSeries.championName }} · {{ activeSeries.currentHps.toFixed(0) }} HPS
              </text>
            </g>
          </g>

          <!-- Y-axis ticks -->
          <text
            x="36"
            y="19"
            text-anchor="end"
            fill="#94a3b8"
            font-size="8.5"
            font-family="monospace"
          >
            {{ multiCurves.linearMaxY }}
          </text>
          <text
            x="36"
            y="103"
            text-anchor="end"
            fill="#64748b"
            font-size="8"
            font-family="monospace"
          >
            {{ Math.round(multiCurves.linearMaxY / 2) }}
          </text>
          <text
            x="36"
            y="188"
            text-anchor="end"
            fill="#94a3b8"
            font-size="8.5"
            font-family="monospace"
          >
            0
          </text>

          <!-- X-axis ticks (aligned with mapLinX(lvl) = 42 + ((lvl - 1) / 19) * 404) -->
          <text
            v-for="tick in chartLevelTicks"
            :key="tick.level"
            :x="tick.x"
            y="200"
            :text-anchor="tick.anchor"
            :fill="tick.edge ? '#94a3b8' : '#64748b'"
            :font-size="tick.edge ? '8.5' : '8'"
            font-family="monospace"
          >
            Lv {{ tick.level }}
          </text>
        </svg>
      </div>

      <!-- INTERACTIVE BALANCED CHAMPION LEGEND (Photo + Name + HPS) -->
      <div data-testid="helia-curve-legend" class="balanced-wrap gap-1.5">
        <button
          v-for="s in sortedCurveSeries"
          :key="s.championId"
          type="button"
          :aria-pressed="s.championId === selectedChampionId"
          :title="`${s.championName} — ${s.currentHps.toFixed(1)} HPS`"
          :style="
            s.championId === selectedChampionId || s.championId === hoveredChampionId
              ? { borderColor: s.color }
              : undefined
          "
          @mouseenter="hoveredChampionId = s.championId"
          @mouseleave="hoveredChampionId = null"
          @focus="hoveredChampionId = s.championId"
          @blur="hoveredChampionId = null"
          @click="selectedChampionId = s.championId"
          :class="
            s.championId === selectedChampionId
              ? 'bg-slate-800/95 text-white font-semibold shadow-sm'
              : 'bg-slate-950/65 border-white/[0.08] text-slate-300 hover:bg-slate-900'
          "
          class="px-2 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <img
            v-if="championsById.get(s.championId)"
            :src="getChampionIconUrl(championsById.get(s.championId) as NonNullable<ReturnType<typeof championsById.get>>)"
            alt=""
            width="16"
            height="16"
            loading="lazy"
            class="h-4 w-4 rounded object-cover shrink-0"
          />
          <span class="truncate">{{ s.championName }}</span>
          <span class="text-xs font-mono text-slate-400 tabular-nums">
            {{ s.currentHps.toFixed(0) }}
          </span>
        </button>
      </div>
    </section>

    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 3: SYMMETRICAL 3x3 TIER MATRIX (Z - G)            -->
    <!-- =================================================================== -->
    <section
      data-testid="helia-tier-list"
      class="helia-area-tiers rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] p-4 sm:p-5 flex flex-col gap-3"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="type-heading font-semibold text-white tracking-tight">
            Enchanters &amp; Supports Tier List (Z – G)
          </h2>
          <p class="text-sm text-slate-400">
            Live ranking at Lv {{ form.level }} · {{ totalAbilityHaste }} Haste ·
            {{ form.targetResistance }} Resists · {{ form.spellHitRatePct }}% Hit ·
            {{ activePositioningLabel }}
          </p>
        </div>
        <span class="text-xs font-mono text-slate-400 tabular-nums">
          {{ sortedChampions.length }} supports
        </span>
      </div>

      <div class="helia-tiers-grid">
        <div
          v-for="group in tierGroups"
          :key="group.tier"
          :data-testid="`helia-tier-row-${group.tier}`"
          class="flex items-stretch rounded-xl bg-slate-950/65 border border-white/[0.07] overflow-hidden min-h-[52px]"
        >
          <div
            :class="tierBadgeClass(group.tier)"
            class="w-10 shrink-0 flex items-center justify-center font-mono font-black text-sm border-r border-white/[0.06]"
          >
            {{ group.tier }}
          </div>

          <div class="grow p-2 balanced-wrap items-center gap-1.5">
            <span v-if="group.entries.length === 0" class="text-xs font-mono text-slate-400 px-1">
              —
            </span>
            <button
              v-for="entry in group.entries"
              :key="entry.championId"
              type="button"
              :aria-pressed="entry.championId === selectedChampionId"
              :title="`${entry.championName} — Score ${entry.score}/100 (${entry.effectiveHps.toFixed(1)} HPS)`"
              @click="selectedChampionId = entry.championId"
              :class="
                entry.championId === selectedChampionId
                  ? 'bg-cyan-500/20 border-cyan-400/70 text-white font-semibold'
                  : 'bg-[#111827] border-white/[0.08] text-slate-200 hover:border-white/25'
              "
              class="px-2 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <img
                v-if="championsById.get(entry.championId)"
                :src="getChampionIconUrl(championsById.get(entry.championId) as NonNullable<ReturnType<typeof championsById.get>>)"
                alt=""
                width="16"
                height="16"
                loading="lazy"
                class="h-4 w-4 rounded object-cover shrink-0"
              />
              <span>{{ entry.championName }}</span>
              <span class="text-xs font-mono text-slate-400 tabular-nums">
                {{ entry.score }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { getChampionIconUrl } from '@/data/championService'
import { getItemIconUrl } from '@/data/itemService'
import {
  applyHeliaSynergies,
  computeHeliaAnalysis,
  computeHeliaBuildStats,
  computeHeliaMultiChampionCurves,
  computeHeliaTierList,
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
  filterHeliaSupportChampions,
  HELIA_FIGHT_SIZE_CONFIGS,
  HELIA_MAX_LEVEL,
  HELIA_POSITIONING_CONFIGS,
  type HeliaFightSizeMode,
  type HeliaInput,
  type HeliaPositioningMode,
  type HeliaSynergies,
  type HeliaTier,
  resolvePositioningUptimeMult,
} from '@/engine/studies/heliaMath'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const selectedChampionId = ref<string>('Nami')
const hoveredChampionId = ref<string | null>(null)

const targetPresets = [
  { label: 'Squishy', resistance: 50 },
  { label: 'Bruiser', resistance: 100 },
  { label: 'Tank', resistance: 220 },
] as const

const positioningPresets = [
  HELIA_POSITIONING_CONFIGS.free_poke,
  HELIA_POSITIONING_CONFIGS.front_to_back,
  HELIA_POSITIONING_CONFIGS.heavy_dive,
] as const

const fightSizePresets = [
  HELIA_FIGHT_SIZE_CONFIGS.lane,
  HELIA_FIGHT_SIZE_CONFIGS.skirmish,
  HELIA_FIGHT_SIZE_CONFIGS.teamfight,
] as const

const mapChartLevelX = (lvl: number) =>
  Math.round((42 + ((lvl - 1) / (HELIA_MAX_LEVEL - 1)) * 404) * 100) / 100

const chartLevelTicks = [1, 6, 11, 16, 20].map((level) => ({
  level,
  x: mapChartLevelX(level),
  anchor: level === 1 ? 'start' : level === 20 ? 'end' : 'middle',
  edge: level === 1 || level === 20,
}))

const chartLevelGridTicks = chartLevelTicks.filter((t) => !t.edge)

const synergies = reactive<HeliaSynergies>({
  supportQuestItem: 'dream_maker',
  summonAery: false,
  arcaneComet: false,
  moonstoneRenewer: false,
  diademOfSongs: false,
  staffOfFlowingWater: false,
  dawncore: false,
  ardentCenser: false,
})

const toggleKeystone = (keystone: 'aery' | 'comet', checked: boolean) => {
  if (keystone === 'aery') {
    synergies.summonAery = checked
    if (checked) { synergies.arcaneComet = false }
  } else {
    synergies.arcaneComet = checked
    if (checked) { synergies.summonAery = false }
  }
}

const form = reactive<HeliaInput>({
  level: 11,
  preMitigationDamage: 480,
  targetResistance: 100,
  healShieldPowerPct: 0,
  grievousWoundsPct: 0,
  preMitigationDps: 185,
  baseProcCooldownSec: 10.0,
  abilityHaste: 20, // Echoes of Helia (6620) base 20 AH
  spellHitRatePct: 80,
  positioning: 'front_to_back' as HeliaPositioningMode,
  fightSize: 'skirmish' as HeliaFightSizeMode,
})

const activePositioningLabel = computed(
  () => HELIA_POSITIONING_CONFIGS[form.positioning ?? 'free_poke'].label,
)
const getPositioningPresetPct = (mode: HeliaPositioningMode) =>
  Math.round(resolvePositioningUptimeMult(mode, championProfile.value?.attackRange) * 100)
const activePositioningUptimePct = computed(() =>
  getPositioningPresetPct(form.positioning ?? 'free_poke'),
)
const activeFightSizeConfig = computed(
  () => HELIA_FIGHT_SIZE_CONFIGS[form.fightSize ?? 'lane'],
)

const buildStats = computed(() => computeHeliaBuildStats(synergies))
const totalAbilityHaste = computed(() => form.abilityHaste + buildStats.value.bonusAh)
const hasGrievousWounds = computed({
  get: () => form.grievousWoundsPct >= 40,
  set: (checked: boolean) => {
    form.grievousWoundsPct = checked ? 40 : 0
  },
})

const sortedChampions = computed(() => filterHeliaSupportChampions(ddragon.allChampions))

const championsById = computed(() => new Map(sortedChampions.value.map((c) => [c.id, c])))

const selectedChampion = computed(() => championsById.value.get(selectedChampionId.value) ?? null)

const championProfile = computed(() =>
  selectedChampion.value
    ? extractHeliaChampionProfile(
        selectedChampion.value,
        form.level,
        form.abilityHaste,
        synergies,
        form.fightSize,
      )
    : null,
)

const effectiveInput = computed(() =>
  applyHeliaSynergies(
    {
      ...form,
      ...(championProfile.value?.attackRange === undefined
        ? {}
        : { attackRange: championProfile.value.attackRange }),
    },
    synergies,
    false,
  ),
)
const analysis = computed(() => computeHeliaAnalysis(effectiveInput.value))
const effectiveTotalHeal = computed(
  () => analysis.value.effectiveHeal * (synergies.moonstoneRenewer ? 1.3 : 1.0),
)

const fitEvaluation = computed(() =>
  championProfile.value
    ? evaluateHeliaChampionFit(
        championProfile.value,
        analysis.value,
        synergies,
        form.grievousWoundsPct,
      )
    : null,
)

const multiCurves = computed(() =>
  computeHeliaMultiChampionCurves(ddragon.allChampions, selectedChampionId.value, form, synergies),
)

const sortedCurveSeries = computed(() =>
  multiCurves.value.series.toSorted((a, b) => b.currentHps - a.currentHps),
)

const selectedSeries = computed(
  () => multiCurves.value.series.find((s) => s.championId === selectedChampionId.value) ?? null,
)

const activeChartChampionId = computed(() => hoveredChampionId.value ?? selectedChampionId.value)

const activeSeries = computed(
  () => multiCurves.value.series.find((s) => s.championId === activeChartChampionId.value) ?? null,
)

const activeChartPoint = computed(() => {
  if (!activeSeries.value) { return { x: 42, y: 186 } }
  return activeSeries.value.currentLinPt
})

const calloutPos = computed(() => {
  const pt = activeChartPoint.value
  const x = Math.min(334, Math.max(48, pt.x - 54))
  const y = pt.y > 46 ? pt.y - 28 : pt.y + 12
  return { x, y }
})

const tierGroups = computed(() => computeHeliaTierList(ddragon.allChampions, form, synergies))

const tierBadgeClass = (tier: HeliaTier): string => {
  switch (tier) {
    case 'Z':
      return 'bg-linear-to-b from-amber-400/30 to-rose-500/30 text-amber-200'
    case 'S':
      return 'bg-amber-500/20 text-amber-300'
    case 'A':
      return 'bg-emerald-500/20 text-emerald-300'
    case 'B':
      return 'bg-cyan-500/20 text-cyan-300'
    case 'C':
      return 'bg-sky-500/20 text-sky-300'
    case 'D':
      return 'bg-indigo-500/20 text-indigo-300'
    case 'E':
      return 'bg-purple-500/20 text-purple-300'
    case 'F':
      return 'bg-slate-700/40 text-slate-300'
    case 'G':
      return 'bg-rose-950/60 text-rose-400'
    default:
      return 'bg-slate-700/40 text-slate-300'
  }
}

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const heliaIconUrl = computed(() => findItemIcon('6620', 'echoes of helia'))

const itemIcons = computed(() => ({
  moonstone: findItemIcon('6617', 'moonstone renewer'),
  diadem: findItemIcon('2530', 'diadem'),
  staff: findItemIcon('6616', 'staff of flowing water'),
  dawncore: findItemIcon('6621', 'dawncore'),
  ardent: findItemIcon('3504', 'ardent censer'),
  grievous: findItemIcon('3165', 'morellonomicon'),
}))

const supportQuestIconUrl = computed(() => {
  switch (synergies.supportQuestItem) {
    case 'dream_maker':
      return findItemIcon('3870', 'dream maker')
    case 'zazzak':
      return findItemIcon('3871', 'realmspike')
    case 'bloodsong':
      return findItemIcon('3877', 'bloodsong')
    case 'solstice_sleigh':
      return findItemIcon('3876', 'solstice sleigh')
    case 'celestial_opposition':
      return findItemIcon('3869', 'celestial opposition')
    default:
      return ''
  }
})

watch(
  [selectedChampion, () => form.level, () => form.abilityHaste, () => form.fightSize, synergies],
  ([champ], [prevChamp]) => {
    if (!champ) { return }
    if (!prevChamp) { return }
    const profile = extractHeliaChampionProfile(
      champ,
      form.level,
      form.abilityHaste,
      synergies,
      form.fightSize,
    )
    form.baseProcCooldownSec = profile.baseProcCooldownSec
    form.preMitigationDps = profile.estimatedPreMitDps
    form.preMitigationDamage = profile.estimatedCyclePreDamage
  },
)
</script>
