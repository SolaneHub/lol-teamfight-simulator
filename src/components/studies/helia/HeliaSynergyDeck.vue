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

      <!-- Enchanter Build Items (Container-Responsive Icon Tile Grid) -->
      <div class="p-4 flex flex-col gap-2.5">
        <span class="text-xs font-bold uppercase tracking-wider text-slate-300">
          Build Items &amp; Synergies
        </span>
        <div class="helia-items-grid">
          <!-- Echoes of Helia -->
          <label
            :class="
              synergies.echoesOfHelia !== false
                ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="Soul Siphon (30% pre-mit damage stored as heal), +35 AP, +20 AH, +200 HP, +125% BMR"
          >
            <img
              v-if="itemIcons.helia"
              :src="itemIcons.helia"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Echoes of Helia</span>
              <span class="block text-xs font-mono text-emerald-300/85 leading-snug">
                Soul Siphon
              </span>
            </div>
            <input
              v-model="synergies.echoesOfHelia"
              type="checkbox"
              data-testid="helia-synergy-helia"
              class="accent-emerald-400 shrink-0"
            />
          </label>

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

          <!-- Redemption -->
          <label
            :class="
              synergies.redemption
                ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+30 AP, +15 AH, +10% HSP, +100% BMR"
          >
            <img
              v-if="itemIcons.redemption"
              :src="itemIcons.redemption"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Redemption</span>
              <span class="block text-xs font-mono text-emerald-300/85 leading-snug">
                +10% HSP · +15 AH
              </span>
            </div>
            <input
              v-model="synergies.redemption"
              type="checkbox"
              data-testid="helia-synergy-redemption"
              class="accent-emerald-400 shrink-0"
            />
          </label>

          <!-- Mikael's Blessing -->
          <label
            :class="
              synergies.mikaelsBlessing
                ? 'bg-cyan-500/15 border-cyan-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+250 HP, +15 AH, +12% HSP, +100% BMR"
          >
            <img
              v-if="itemIcons.mikaels"
              :src="itemIcons.mikaels"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Mikael's</span>
              <span class="block text-xs font-mono text-cyan-300/85 leading-snug">
                +12% HSP · +15 AH
              </span>
            </div>
            <input
              v-model="synergies.mikaelsBlessing"
              type="checkbox"
              data-testid="helia-synergy-mikaels"
              class="accent-cyan-400 shrink-0"
            />
          </label>

          <!-- Imperial Mandate -->
          <label
            :class="
              synergies.imperialMandate
                ? 'bg-yellow-500/15 border-yellow-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+60 AP, +15 AH, +150% BMR, +20 CC AH, +7% Vulnerable on CC"
          >
            <img
              v-if="itemIcons.mandate"
              :src="itemIcons.mandate"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Mandate</span>
              <span class="block text-xs font-mono text-yellow-300/85 leading-snug">
                +7% Vuln · 150% BMR
              </span>
            </div>
            <input
              v-model="synergies.imperialMandate"
              type="checkbox"
              data-testid="helia-synergy-mandate"
              class="accent-yellow-400 shrink-0"
            />
          </label>

          <!-- Shurelya's Battlesong -->
          <label
            :class="
              synergies.shurelyasBattlesong
                ? 'bg-amber-500/15 border-amber-400/60 text-white'
                : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
            "
            class="flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all"
            title="+50 AP, +15 AH, +4% MS, +125% BMR"
          >
            <img
              v-if="itemIcons.shurelyas"
              :src="itemIcons.shurelyas"
              alt=""
              width="28"
              height="28"
              class="h-7 w-7 rounded-md ring-1 ring-white/10 object-cover shrink-0"
            />
            <div class="grow min-w-0">
              <span class="block text-sm font-semibold leading-snug">Shurelya's</span>
              <span class="block text-xs font-mono text-amber-300/85 leading-snug">
                +50 AP · +15 AH
              </span>
            </div>
            <input
              v-model="synergies.shurelyasBattlesong"
              type="checkbox"
              data-testid="helia-synergy-shurelyas"
              class="accent-amber-400 shrink-0"
            />
          </label>
        </div>

        <!-- Enemy Grievous Wounds Toggle Switch -->
        <label
          :class="
            hasGrievousWounds
              ? 'bg-rose-500/20 border-rose-400/70 text-white'
              : 'bg-rose-950/20 border-rose-900/50 text-rose-200/90 hover:border-rose-500/50'
          "
          class="flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition-all"
          title="Enemy Grievous Wounds (-40% healing received)"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <img
              v-if="itemIcons.grievous"
              :src="itemIcons.grievous"
              alt=""
              width="24"
              height="24"
              class="h-6 w-6 rounded-md ring-1 ring-rose-400/30 object-cover shrink-0"
            />
            <div class="min-w-0">
              <span class="block text-sm font-semibold leading-tight">Enemy Grievous Wounds</span>
              <span class="block text-xs font-mono text-rose-300/90 leading-tight">
                {{ hasGrievousWounds ? 'Active · -40% Healing' : 'Off · 0% Anti-Heal' }}
              </span>
            </div>
          </div>
          <span class="relative inline-flex items-center shrink-0">
            <input
              v-model="hasGrievousWounds"
              type="checkbox"
              role="switch"
              :aria-checked="hasGrievousWounds"
              data-testid="helia-gw-checkbox"
              class="sr-only peer"
            />
            <span
              :class="hasGrievousWounds ? 'bg-rose-500' : 'bg-slate-700'"
              class="w-10 h-5.5 rounded-full transition-colors flex items-center p-0.5 ring-1 ring-white/10"
            >
              <span
                :class="hasGrievousWounds ? 'translate-x-4.5' : 'translate-x-0'"
                class="h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform"
              />
            </span>
          </span>
        </label>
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
    helia: string
    moonstone: string
    diadem: string
    staff: string
    dawncore: string
    ardent: string
    redemption: string
    mikaels: string
    mandate: string
    shurelyas: string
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
