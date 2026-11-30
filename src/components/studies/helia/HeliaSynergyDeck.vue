<template>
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
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { computeHeliaBuildStats, HeliaSynergies } from '@/engine/studies/helia/constants'
import type { HeliaInput } from '@/engine/studies/helia/coreMath'

const props = defineProps<{
  form: HeliaInput
  synergies: HeliaSynergies
  itemIcons: {
    moonstone: string
    diadem: string
    staff: string
    dawncore: string
    ardent: string
    grievous: string
  }
  supportQuestIconUrl: string
  toggleKeystone: (keystone: 'aery' | 'comet', checked: boolean) => void
  buildStats: ReturnType<typeof computeHeliaBuildStats>
  totalAbilityHaste: number
}>()

const hasGrievousWounds = computed({
  get: () => props.form.grievousWoundsPct > 0,
  set: (v: boolean) => {
    props.form.grievousWoundsPct = v ? 40 : 0
  },
})
</script>
