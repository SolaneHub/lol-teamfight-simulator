<template>
  <aside
    data-testid="seraphine-inputs-panel"
    aria-label="Seraphine simulation controls"
    class="study-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    style="accent-color: #f472b6"
  >
    <!-- Header -->
    <div class="p-4 flex items-center gap-3 bg-linear-to-r from-pink-500/15 via-fuchsia-500/5 to-transparent">
      <img
        v-if="seraphineIconUrl"
        :src="seraphineIconUrl"
        alt="Seraphine"
        width="44"
        height="44"
        class="h-11 w-11 rounded-xl ring-2 ring-pink-400/40 object-cover bg-slate-950 shrink-0"
      />
      <div class="min-w-0">
        <h1 class="text-base font-bold text-white tracking-tight leading-tight">
          Seraphine Lab
        </h1>
        <p class="text-xs text-slate-400">
          Damage, Shield &amp; Heal · Stage Presence
        </p>
      </div>
    </div>

    <!-- Core Kit Controls -->
    <div class="p-4 flex flex-col gap-3.5">
      <!-- Manual Ability Ranks (Q / W / E / R) — Sum determines Champion Level -->
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-200 font-medium">Ability Ranks</span>
          <span
            data-testid="sera-derived-level"
            class="font-mono font-bold text-pink-300 tabular-nums"
          >
            Lv {{ analysis.stats.level }} (Q+W+E+R)
          </span>
        </div>
        <div class="grid grid-cols-4 gap-1.5">
          <div
            v-for="slot in rankSlots"
            :key="slot.key"
            class="rounded-lg bg-slate-900/70 border border-white/[0.08] p-1.5 flex flex-col items-center gap-1"
          >
            <span class="text-[10px] font-mono font-bold uppercase" :class="slot.labelClass">
              {{ slot.label }}
            </span>
            <div class="flex items-center gap-1">
              <button
                type="button"
                :data-testid="`sera-rank-${slot.key}-dec`"
                :aria-label="`Decrease ${slot.label} rank`"
                :disabled="form.spellRanks[slot.key] <= 0"
                class="h-5 w-5 rounded bg-slate-800 text-slate-200 text-xs font-mono font-bold disabled:opacity-30 hover:bg-slate-700 cursor-pointer"
                @click="adjustRank(slot.key, -1, slot.max)"
              >
                -
              </button>
              <span
                :data-testid="`sera-rank-${slot.key}-val`"
                class="w-4 text-center text-xs font-mono font-bold text-white tabular-nums"
              >
                {{ form.spellRanks[slot.key] }}
              </span>
              <button
                type="button"
                :data-testid="`sera-rank-${slot.key}-inc`"
                :aria-label="`Increase ${slot.label} rank`"
                :disabled="form.spellRanks[slot.key] >= slot.max"
                class="h-5 w-5 rounded bg-slate-800 text-slate-200 text-xs font-mono font-bold disabled:opacity-30 hover:bg-slate-700 cursor-pointer"
                @click="adjustRank(slot.key, 1, slot.max)"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Echo Passive Double Cast Toggle + Spell Choice -->
      <fieldset class="flex flex-col gap-1.5 border-0 p-0 m-0">
        <div class="flex items-center justify-between gap-2 mb-1">
          <legend class="text-xs text-slate-200 font-medium p-0">First Spell Double Cast</legend>
          <button
            type="button"
            data-testid="sera-echo-toggle"
            :aria-pressed="form.echoEnabled"
            :class="
              form.echoEnabled
                ? 'bg-pink-500/20 text-pink-200 border-pink-400/60'
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold transition-colors cursor-pointer"
            @click="form.echoEnabled = !form.echoEnabled"
          >
            {{ form.echoEnabled ? 'Echo ON' : 'Echo OFF' }}
          </button>
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in echoOptions"
            :key="opt.id"
            type="button"
            :data-testid="`sera-echo-${opt.id}`"
            :disabled="!form.echoEnabled"
            :aria-pressed="form.echoEnabled && form.echoChoice === opt.id"
            :class="
              form.echoEnabled && form.echoChoice === opt.id
                ? opt.activeClass
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="px-2 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            @click="form.echoChoice = opt.id"
          >
            {{ opt.label }}
          </button>
        </div>
      </fieldset>

      <!-- Checkboxes: Include R & Already Shielded -->
      <div class="grid grid-cols-2 gap-2 pt-0.5">
        <label
          for="sera-include-r"
          class="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/60 border border-white/[0.07] rounded-lg px-2.5 py-2 cursor-pointer"
        >
          <input
            id="sera-include-r"
            v-model="form.includeUltimate"
            data-testid="sera-include-r"
            type="checkbox"
            class="cursor-pointer"
          />
          <span>Include R (Encore)</span>
        </label>
        <label
          for="sera-already-shielded"
          class="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/60 border border-white/[0.07] rounded-lg px-2.5 py-2 cursor-pointer"
          title="Triggers W heal even without Echo WW (e.g. Aery/ally shield)"
        >
          <input
            id="sera-already-shielded"
            v-model="form.alreadyShielded"
            data-testid="sera-already-shielded"
            type="checkbox"
            class="cursor-pointer"
          />
          <span>Pre-Shielded W</span>
        </label>
      </div>
    </div>

    <!-- Combat Scenario Sliders -->
    <div class="p-4 flex flex-col gap-3">
      <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Enemy &amp; Teamfight Scenario
      </h2>

      <!-- Enemy MR -->
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs">
          <label for="sera-mr" class="text-slate-300">Target Magic Resist</label>
          <span class="font-mono font-bold text-slate-100 tabular-nums">{{ form.targetMr }} MR</span>
        </div>
        <input id="sera-mr" v-model.number="form.targetMr" type="range" min="25" max="240" step="5" class="w-full cursor-pointer" />
      </div>

      <!-- Enemy Missing HP% (for Q Execute, caps at 75%) -->
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs">
          <label for="sera-enemy-missing" class="text-slate-300">Target Missing HP (Q cap 75%)</label>
          <span class="font-mono font-bold text-pink-300 tabular-nums">{{ form.targetMissingHpPct }}%</span>
        </div>
        <input id="sera-enemy-missing" v-model.number="form.targetMissingHpPct" type="range" min="0" max="75" step="5" class="w-full cursor-pointer" />
      </div>

      <!-- Other Allies in W Aura (0..4, Seraphine is always included) -->
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs">
          <label for="sera-allies" class="text-slate-300">Allies in W Aura (+ Sera)</label>
          <span class="font-mono font-bold text-emerald-300 tabular-nums">
            {{ form.alliesInAura - 1 }} / 4
          </span>
        </div>
        <input
          id="sera-allies"
          :value="form.alliesInAura - 1"
          data-testid="sera-allies-input"
          type="range"
          min="0"
          max="4"
          step="1"
          class="w-full cursor-pointer"
          @input="form.alliesInAura = Number(($event.target as HTMLInputElement).value) + 1"
        />
      </div>

      <!-- Avg Missing HP / Ally (for W Heal) -->
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs">
          <label for="sera-ally-missing" class="text-slate-300">Avg Missing HP / Ally</label>
          <span class="font-mono font-bold text-emerald-300 tabular-nums">{{ form.avgAllyMissingHp }} HP</span>
        </div>
        <input id="sera-ally-missing" v-model.number="form.avgAllyMissingHp" type="range" min="0" max="3000" step="100" class="w-full cursor-pointer" />
      </div>

      <!-- Revitalize < 40% HP Toggle -->
      <label
        for="sera-allies-low"
        class="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/60 border border-white/[0.07] rounded-lg px-2.5 py-2 cursor-pointer"
        title="Activates Revitalize extra +10% Heal & Shield Power when allies are below 40% HP"
      >
        <input
          id="sera-allies-low"
          v-model="form.alliesLowHp"
          data-testid="sera-allies-low"
          type="checkbox"
          class="cursor-pointer"
        />
        <span>Allies &lt; 40% HP (Revitalize +10%)</span>
      </label>
    </div>

    <!-- Dedicated Boots Slot (Tier 1 / Tier 2 / Tier 3) -->
    <SeraphineBootsSlot
      :model-value="form.bootId ?? 'none'"
      :boot-icons="bootIcons"
      @update:model-value="form.bootId = $event"
    />

    <!-- Full Custom Rune Page Picker -->
    <SeraphineRunePicker
      v-if="form.runes"
      :runes="form.runes"
      :trees="runeTrees"
      :bonuses="analysis.stats.runeBonuses"
    />

    <!-- Custom Build Item Deck (Support & AP Mage Tabs) -->
    <div class="p-4 flex flex-col gap-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Build Items
          </h2>
          <span
            v-if="activeItemCount > 0"
            class="px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-200 text-[10px] font-mono font-bold tabular-nums"
          >
            {{ activeItemCount }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="activeItemCount > 0"
            type="button"
            data-testid="sera-items-clear"
            class="text-[11px] font-mono text-slate-400 hover:text-rose-300 cursor-pointer"
            @click="clearItems"
          >
            Clear
          </button>
          <span class="text-xs font-mono text-amber-300 tabular-nums">
            {{ analysis.stats.totalGold.toLocaleString() }}g
          </span>
        </div>
      </div>

      <!-- Category Tabs: Enchanter | AP Mage | Quest -->
      <fieldset class="grid grid-cols-3 gap-1 border-0 p-0 m-0" aria-label="Item category">
        <button
          type="button"
          data-testid="sera-items-tab-enchanter"
          :aria-pressed="itemTab === 'enchanter'"
          :class="
            itemTab === 'enchanter'
              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-1.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors"
          @click="itemTab = 'enchanter'"
        >
          Enchanter ({{ enchanterItemToggles.length }})
        </button>
        <button
          type="button"
          data-testid="sera-items-tab-ap"
          :aria-pressed="itemTab === 'ap'"
          :class="
            itemTab === 'ap'
              ? 'bg-pink-500/20 text-pink-200 border-pink-400/60'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-1.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors"
          @click="itemTab = 'ap'"
        >
          AP Mage ({{ apItemToggles.length }})
        </button>
        <button
          type="button"
          data-testid="sera-items-tab-quest"
          :aria-pressed="itemTab === 'quest'"
          :class="
            itemTab === 'quest'
              ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-1.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors"
          @click="itemTab = 'quest'"
        >
          Quest ({{ questItemToggles.length }})
        </button>
      </fieldset>

      <div class="helia-items-grid">
        <button
          v-for="item in visibleItemToggles"
          :key="item.key"
          type="button"
          :data-testid="`sera-item-${item.key}`"
          :aria-pressed="form.items[item.key]"
          :class="
            form.items[item.key]
              ? itemTab === 'enchanter'
                ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                : itemTab === 'quest'
                  ? 'bg-amber-500/15 border-amber-400/50 text-white'
                  : 'bg-pink-500/15 border-pink-400/50 text-white'
              : 'bg-slate-900/60 border-white/[0.07] text-slate-400 hover:text-slate-200'
          "
          class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer"
          @click="toggleItem(item.key)"
        >
          <img
            v-if="itemIcons[item.key]"
            :src="itemIcons[item.key]"
            :alt="item.label"
            width="24"
            height="24"
            class="h-6 w-6 rounded-md object-cover shrink-0 bg-slate-950"
          />
          <div class="min-w-0 leading-tight">
            <div class="text-xs font-semibold truncate">{{ item.label }}</div>
            <div class="text-[11px] text-slate-400 truncate">{{ item.tag }}</div>
          </div>
        </button>
      </div>

      <!-- Computed Stat Strip -->
      <div class="helia-totals-grid pt-1">
        <div class="rounded-lg bg-slate-950/70 border border-white/[0.06] px-2 py-1.5 text-center">
          <div class="text-[10px] uppercase text-slate-400">AP</div>
          <div class="text-xs font-mono font-bold text-pink-300 tabular-nums">{{ Math.round(analysis.stats.totalAp) }}</div>
        </div>
        <div class="rounded-lg bg-slate-950/70 border border-white/[0.06] px-2 py-1.5 text-center">
          <div class="text-[10px] uppercase text-slate-400">Haste</div>
          <div class="text-xs font-mono font-bold text-cyan-300 tabular-nums">{{ analysis.stats.totalAh }}</div>
        </div>
        <div class="rounded-lg bg-slate-950/70 border border-white/[0.06] px-2 py-1.5 text-center">
          <div class="text-[10px] uppercase text-slate-400">HSP</div>
          <div class="text-xs font-mono font-bold text-emerald-300 tabular-nums">{{ analysis.stats.totalHspPct }}%</div>
        </div>
        <div class="rounded-lg bg-slate-950/70 border border-white/[0.06] px-2 py-1.5 text-center">
          <div class="text-[10px] uppercase text-slate-400">AS</div>
          <div class="text-xs font-mono font-bold text-amber-300 tabular-nums">{{ analysis.stats.attackSpeed }}</div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SeraphineBootsSlot from '@/components/studies/seraphine/SeraphineBootsSlot.vue'
import SeraphineRunePicker from '@/components/studies/seraphine/SeraphineRunePicker.vue'
import type { SeraphineAnalysisResult } from '@/engine/studies/seraphine/analysis'
import { createEmptySeraphineItems, type SeraphineBuildItems, type SeraphineEchoChoice, type SeraphineInput, type SeraphineSpellRanks } from '@/engine/studies/seraphine/constants'
import type { RuneKeystone } from '@/types/runes'

const props = defineProps<{
  form: SeraphineInput
  analysis: SeraphineAnalysisResult
  seraphineIconUrl: string
  itemIcons: Record<keyof SeraphineBuildItems, string>
  bootIcons: Record<string, string>
  runeTrees: RuneKeystone[]
}>()

const rankSlots: Array<{
  key: keyof SeraphineSpellRanks
  label: string
  max: number
  labelClass: string
}> = [
  { key: 'q', label: 'Q', max: 5, labelClass: 'text-pink-300' },
  { key: 'w', label: 'W', max: 5, labelClass: 'text-emerald-300' },
  { key: 'e', label: 'E', max: 5, labelClass: 'text-violet-300' },
  { key: 'r', label: 'R', max: 3, labelClass: 'text-fuchsia-300' },
]

const adjustRank = (key: keyof SeraphineSpellRanks, delta: number, max: number) => {
  const next = Math.max(0, Math.min(max, props.form.spellRanks[key] + delta))
  props.form.spellRanks[key] = next
}

const echoOptions: Array<{ id: SeraphineEchoChoice; label: string; activeClass: string }> = [
  { id: 'QQ', label: 'Echo QQ', activeClass: 'bg-pink-500/20 text-pink-200 border-pink-400/60' },
  { id: 'WW', label: 'Echo WW', activeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60' },
  { id: 'EE', label: 'Echo EE', activeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/60' },
]

const itemTab = ref<'enchanter' | 'ap' | 'quest'>('enchanter')

const enchanterItemToggles: Array<{ key: keyof SeraphineBuildItems; label: string; tag: string }> =
  [
    { key: 'echoesOfHelia', label: 'Helia', tag: 'Soul Siphon' },
    { key: 'moonstoneRenewer', label: 'Moonstone', tag: '+30/35% Bounce' },
    { key: 'diademOfSongs', label: 'Diadem', tag: 'Harmony + 1s' },
    { key: 'staffOfFlowingWater', label: 'Staff', tag: '+75 AP / 25 AH' },
    { key: 'dawncore', label: 'Dawncore', tag: 'First Light' },
    { key: 'ardentCenser', label: 'Ardent', tag: '+25% AS / 20 OH' },
    { key: 'redemption', label: 'Redemption', tag: '+10% HSP / 15 AH' },
    { key: 'mikaelsBlessing', label: "Mikael's", tag: '+12% HSP / 15 AH' },
    { key: 'imperialMandate', label: 'Mandate', tag: '20 CC AH · +7% Vuln' },
    { key: 'shurelyasBattlesong', label: "Shurelya's", tag: '50 AP / 15 AH' },
  ]

const questItemKeys: ReadonlyArray<keyof SeraphineBuildItems> = [
  'dreamMaker',
  'zazzaksRealmspike',
  'celestialOpposition',
  'solsticeSleigh',
  'bloodsong',
]

const questItemToggles: Array<{ key: keyof SeraphineBuildItems; label: string; tag: string }> = [
  { key: 'dreamMaker', label: 'Dream Maker', tag: 'Bubbles +75% BMR' },
  { key: 'zazzaksRealmspike', label: "Zaz'Zak's", tag: 'Void Explosion' },
  { key: 'celestialOpposition', label: 'Celestial Opp.', tag: 'Dmg Red. +75% BMR' },
  { key: 'solsticeSleigh', label: 'Solstice Sleigh', tag: '7% Max HP Heal' },
  { key: 'bloodsong', label: 'Bloodsong', tag: 'Spellblade +8% Amp' },
]

const apItemToggles: Array<{ key: keyof SeraphineBuildItems; label: string; tag: string }> = [
  { key: 'seraphsEmbrace', label: "Seraph's", tag: '1000 Mana + Awe' },
  { key: 'blackfireTorch', label: 'Blackfire', tag: 'Burn +4% AP' },
  { key: 'liandrysTorment', label: "Liandry's", tag: '6% Max HP Burn' },
  { key: 'ludensEcho', label: "Luden's", tag: '100 AP + Echo' },
  { key: 'malignance', label: 'Malignance', tag: '90 AP + R Shred' },
  { key: 'rabadonsDeathcap', label: "Rabadon's", tag: '130 AP +30%' },
  { key: 'voidStaff', label: 'Void Staff', tag: '95 AP / 40% Pen' },
  { key: 'cryptbloom', label: 'Cryptbloom', tag: '75 AP / 30% Pen' },
  { key: 'bloodlettersCurse', label: "Bloodletter's", tag: '-30% MR Shred' },
  { key: 'cosmicDrive', label: 'Cosmic Drive', tag: '70 AP / 25 AH' },
  { key: 'horizonFocus', label: 'Horizon', tag: '75 AP / 25 AH' },
  { key: 'shadowflame', label: 'Shadowflame', tag: '110 AP / 15 Pen' },
  { key: 'rylaisCrystalScepter', label: "Rylai's", tag: '65 AP / 400 HP' },
  { key: 'zhonyasHourglass', label: "Zhonya's", tag: '105 AP / 50 Arm' },
  { key: 'bansheesVeil', label: "Banshee's", tag: '105 AP / 40 MR' },
  { key: 'lichBane', label: 'Lich Bane', tag: '100 AP / Spellblade' },
]

const visibleItemToggles = computed(() => {
  if (itemTab.value === 'enchanter') {
    return enchanterItemToggles
  }
  if (itemTab.value === 'quest') {
    return questItemToggles
  }
  return apItemToggles
})

const toggleItem = (key: keyof SeraphineBuildItems) => {
  const next = !props.form.items[key]
  if (next && questItemKeys.includes(key)) {
    for (const qk of questItemKeys) {
      props.form.items[qk] = false
    }
  }
  props.form.items[key] = next
}

const activeItemCount = computed(() => Object.values(props.form.items).filter(Boolean).length)

const clearItems = () => {
  Object.assign(props.form.items, createEmptySeraphineItems())
}
</script>
