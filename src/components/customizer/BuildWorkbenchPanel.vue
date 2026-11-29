<template>
        <!-- Workbench Control Board -->
        <div v-if="activeCustomizerSlot" class="p-3.5 sm:p-6 flex flex-col gap-5 sm:gap-6">
          <!-- Level Selector & Keystone -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Level Slider -->
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <label
                  for="champion-level-slider"
                  class="type-subheading text-slate-200 uppercase tracking-wider font-bold"
                  >Champion Level</label
                >
                <span
                  class="text-sm text-cyan-400 font-mono font-bold bg-cyan-950/40 px-2.5 py-0.5 rounded border border-cyan-900/30"
                >
                  Lvl {{ activeCustomizerSlot.level }}
                </span>
              </div>
              <input
                id="champion-level-slider"
                name="champion-level"
                type="range"
                min="1"
                :max="activeCustomizerSlot.role === 'Top' ? 20 : 18"
                v-model.number="activeCustomizerSlot.level"
                class="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
              <div class="relative w-full h-5 text-xs text-slate-400 font-mono mt-1">
                <span
                  v-for="val in [1, 6, 11, 16, activeCustomizerSlot.role === 'Top' ? 20 : 18]"
                  :key="val"
                  class="absolute top-0"
                  :style="
                    val === 1
                      ? { left: '0%' }
                      : val === (activeCustomizerSlot.role === 'Top' ? 20 : 18)
                        ? { right: '0%' }
                        : {
                            left: `${((val - 1) / ((activeCustomizerSlot.role === 'Top' ? 20 : 18) - 1)) * 100}%`,
                            transform: 'translateX(-50%)',
                          }
                  "
                >
                  {{ val }}
                </span>
              </div>
            </div>

            <!-- Rune Configuration Panel -->
            <div class="flex flex-col gap-2">
              <h2 class="type-subheading text-slate-200 uppercase tracking-wider font-bold">
                Rune Page Setup
              </h2>
              <div
                class="flex items-center justify-between gap-3 p-3.5 bg-slate-950 border border-slate-900 rounded-xl hover:border-slate-800 transition-all select-none"
              >
                <!-- If not configured -->
                <button
                  v-if="!activeCustomizerSlot.primaryPath"
                  type="button"
                  @click="openRuneBuilder()"
                  class="flex items-center gap-3 py-1 grow text-left cursor-pointer"
                >
                  <div
                    aria-hidden="true"
                    class="h-9 w-9 rounded-full bg-slate-900 border border-dashed border-slate-700 flex items-center justify-center text-slate-300 text-lg shrink-0 font-bold"
                  >
                    +
                  </div>
                  <div class="grow">
                    <span class="text-sm font-semibold text-slate-200 block leading-tight"
                      >Configure Rune Page</span
                    >
                    <span class="text-xs text-slate-400 block mt-0.5"
                      >Select Primary and Secondary paths &amp; runes</span
                    >
                  </div>
                </button>

                <!-- If configured -->
                <template v-else>
                  <button
                    type="button"
                    @click="openRuneBuilder()"
                    @mouseenter="
                      showRuneTooltip(activeCustomizerSlot.primaryKeystone, 'Primary Keystone')
                    "
                    @mouseleave="hideRuneTooltip"
                    class="flex items-center gap-4 min-w-0 grow text-left cursor-pointer group/keystone"
                  >
                    <!-- Primary Keystone Icon -->
                    <div
                      class="h-10 w-10 rounded-full bg-slate-900 border border-slate-800 group-hover/keystone:border-amber-400 p-1 flex items-center justify-center shrink-0 transition-all"
                    >
                      <img
                        v-if="activeCustomizerSlot.primaryKeystone"
                        :src="getRuneIconUrl(activeCustomizerSlot.primaryKeystone.icon)"
                        alt=""
                        width="32"
                        height="32"
                        class="h-full w-full object-contain select-none pointer-events-none"
                      />
                      <img
                        v-else
                        :src="getRuneIconUrl(activeCustomizerSlot.primaryPath.icon)"
                        alt=""
                        width="32"
                        height="32"
                        class="h-full w-full object-contain select-none pointer-events-none brightness-50"
                      />
                    </div>
                    <div class="min-w-0 flex flex-col justify-center">
                      <span class="text-sm font-semibold text-white block truncate">
                        {{ activeCustomizerSlot.primaryKeystone?.name || 'Keystone Not Selected' }}
                      </span>
                      <span class="text-xs text-slate-400 block truncate leading-snug mt-0.5">
                        {{ activeCustomizerSlot.primaryPath.name }} +
                        {{ activeCustomizerSlot.secondaryPath?.name || '?' }}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    @click="removeRunePage()"
                    class="text-xs sm:text-sm text-rose-400 hover:text-rose-300 px-2 py-1 font-semibold cursor-pointer shrink-0"
                  >
                    Reset
                  </button>
                </template>
              </div>

              <!-- Stackable Runes Configuration Bar -->
              <div
                v-if="equippedStackableRunes.length > 0"
                class="flex flex-col gap-2 p-3 bg-slate-950/80 border border-amber-500/30 rounded-xl mt-2"
              >
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    class="text-xs uppercase font-bold text-amber-400 tracking-wider flex items-center gap-1.5"
                  >
                    <span aria-hidden="true">🔮</span> Rune Stacks Configuration
                  </span>
                  <span class="text-xs text-slate-400 font-mono">
                    {{ equippedStackableRunes.length }} Active Stackable
                    {{ equippedStackableRunes.length === 1 ? 'Rune' : 'Runes' }}
                  </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div
                    v-for="runeInfo in equippedStackableRunes"
                    :key="runeInfo.key"
                    class="flex items-center justify-between p-2 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 transition-all gap-2"
                  >
                    <div class="flex items-center gap-2 min-w-0">
                      <img
                        :src="`${base}${runeInfo.icon}`"
                        :alt="runeInfo.name"
                        width="28"
                        height="28"
                        class="w-7 h-7 rounded-full object-contain shrink-0 border border-amber-500/30 p-0.5 bg-slate-950"
                      />
                      <div class="flex flex-col min-w-0">
                        <span class="text-xs font-bold text-white truncate">{{
                          runeInfo.name
                        }}</span>
                        <span class="text-xs font-mono text-emerald-400 truncate">
                          {{
                            runeInfo.description(
                              getCurrentRuneStacks(runeInfo.key),
                              isCurrentSlotMelee,
                            )
                          }}
                        </span>
                      </div>
                    </div>

                    <div class="flex items-center gap-1 shrink-0">
                      <input
                        :id="`rune-stack-${runeInfo.key}`"
                        :name="`rune-stack-${runeInfo.key}`"
                        type="number"
                        :aria-label="`${runeInfo.name} stacks`"
                        :min="runeInfo.min"
                        :max="runeInfo.max"
                        :value="getCurrentRuneStacks(runeInfo.key)"
                        @input="onRuneStackInput(runeInfo.key, $event)"
                        class="w-14 min-h-7 text-center font-mono font-bold text-sm bg-slate-950 text-amber-300 border border-amber-500/40 rounded px-1 focus:border-amber-400"
                      />
                      <span v-if="runeInfo.unit" class="text-xs font-mono text-slate-400">{{
                        runeInfo.unit
                      }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Items Workbench Grid -->
          <div class="flex flex-col gap-2">
            <h2 class="type-subheading text-slate-200 uppercase tracking-wider font-bold">
              Item Inventory ({{ activeCustomizerSlot.items.length }} Slots)
            </h2>
            <div
              :class="[
                'grid gap-2.5 sm:gap-3',
                activeCustomizerSlot.items.length === 7
                  ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-7'
                  : 'grid-cols-3 sm:grid-cols-6',
              ]"
            >
              <div
                v-for="(item, idx) in activeCustomizerSlot.items"
                :key="idx"
                :class="[
                  'relative aspect-square rounded-xl bg-slate-950 flex flex-col items-center justify-center group overflow-hidden select-none border transition-all duration-200',
                  item
                    ? isMasterwork(idx)
                      ? 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                      : 'border-slate-900'
                    : 'border-dashed border-slate-800 hover:border-cyan-500',
                ]"
              >
                <!-- If item slot is occupied -->
                <template v-if="item">
                  <button
                    type="button"
                    :aria-label="`Change ${item.name} in Slot ${idx + 1}`"
                    class="w-full h-full flex items-center justify-center relative cursor-pointer p-0"
                    @click="openItemPicker(idx)"
                    @mouseenter="showItemTooltip(item)"
                    @mouseleave="hideItemTooltip"
                  >
                    <img
                      :src="getItemIconUrl(item)"
                      :alt="item.name"
                      width="64"
                      height="64"
                      class="w-full h-full object-cover shrink-0"
                    />
                  </button>

                  <!-- Stacks Input Badge on tile (Ornn style, top-left, editable number only, Arcane Purple theme) -->
                  <div
                    v-if="isStackableItem(item)"
                    class="absolute top-1 left-1 h-7 min-w-7 px-1 rounded-md font-bold font-mono text-base backdrop-blur-md transition-all z-10 flex items-center justify-center border bg-slate-950/90 text-purple-200 border-purple-400 shadow-[0_2px_8px_rgba(0,0,0,0.8),0_0_10px_rgba(168,85,247,0.4)]"
                    :title="`${getStackLabelForItem(item)}: ${getItemStacks(idx, item)} / ${getMaxStacksForItem(item)}${getStackEffectDescription(item, getItemStacks(idx, item)) ? ' (' + getStackEffectDescription(item, getItemStacks(idx, item)) + ')' : ''}`"
                  >
                    <input
                      :id="`item-stack-${idx}`"
                      :name="`item-stack-${idx}`"
                      type="number"
                      :aria-label="`${item.name} ${getStackLabelForItem(item)}`"
                      :min="0"
                      :max="getMaxStacksForItem(item)"
                      :value="getItemStacks(idx, item)"
                      @input="handleItemStackInput(idx, $event)"
                      @blur="handleItemStackBlur(idx, $event)"
                      @focus="($event.target as HTMLInputElement)?.select()"
                      @keydown.stop
                      class="min-w-[1.75rem] max-w-[3.25rem] px-0.5 bg-transparent text-center font-bold font-mono text-purple-200 text-sm sm:text-base p-0 cursor-text [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  <!-- Ornn Masterwork Badge & Toggle Button -->
                  <button
                    v-if="item.gold.total >= 2200 && !item.name.includes('Ornn')"
                    type="button"
                    :aria-pressed="isMasterwork(idx)"
                    @click="toggleMasterwork(idx)"
                    :title="
                      isMasterwork(idx)
                        ? 'Ornn Masterwork Upgrade Active (Click to remove)'
                        : 'Click to add Ornn Masterwork Upgrade'
                    "
                    :class="[
                      'touch-visible absolute bottom-1 left-1 h-7 px-1.5 sm:px-2 rounded-md font-bold font-mono text-xs sm:text-sm backdrop-blur-md transition-all z-10 flex items-center gap-1 cursor-pointer border',
                      isMasterwork(idx)
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.4)] opacity-100 hover:bg-amber-500/30 hover:border-amber-300'
                        : 'bg-slate-950/80 text-slate-300 border-slate-800 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-amber-400/60 hover:text-amber-300 hover:bg-slate-900/90',
                    ]"
                  >
                    <span aria-hidden="true">🔨</span>
                    <span>Ornn</span>
                  </button>

                  <!-- Delete floating button -->
                  <button
                    type="button"
                    :aria-label="`Remove ${item.name} from Slot ${idx + 1}`"
                    @click="handleRemoveItem(idx)"
                    title="Remove item"
                    class="touch-visible absolute top-1 right-1 h-7 w-7 bg-slate-950/90 border border-rose-900/60 text-rose-400 hover:text-white hover:bg-rose-600 hover:border-rose-500 rounded-full flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 focus-visible:opacity-100 z-10 cursor-pointer shadow-md"
                  >
                    <svg
                      aria-hidden="true"
                      class="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2.5"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </template>

                <!-- If slot is empty -->
                <button
                  v-else
                  type="button"
                  :aria-label="`Select item for Slot ${idx + 1}`"
                  @click="openItemPicker(idx)"
                  class="w-full h-full flex flex-col items-center justify-center cursor-pointer"
                >
                  <span aria-hidden="true" class="text-lg font-bold text-white pointer-events-none"
                    >+</span
                  >
                  <span
                    class="text-xs font-mono tracking-wider text-slate-300 mt-1 pointer-events-none"
                    >Slot {{ idx + 1 }}</span
                  >
                </button>
              </div>
            </div>
          </div>
          <slot />
        </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { getItemIconUrl } from '@/data/itemService'
import { getRuneIconUrl } from '@/data/runeService'
import { getEquippedStackableRunes, getRuneStackValue } from '@/engine/formulas/runeStackService'
import { useDraftStore } from '@/stores/draft'
import type { Item, Rune, RuneKeystone } from '@/types'

const emit = defineEmits<{
  openRuneBuilder: []
  openItemPicker: [slotIdx: number]
  showRuneTooltip: [rune: Rune | RuneKeystone | string | null, category: string]
  hideRuneTooltip: []
  showItemTooltip: [item: Item | null]
  hideItemTooltip: []
}>()

const draftStore = useDraftStore()
const { activeCustomizerSlot } = storeToRefs(draftStore)
const {
  removeRunePage,
  setRuneStack,
  removeItemFromSlot,
  toggleMasterwork,
  setItemStack,
} = draftStore

const openRuneBuilder = () => emit('openRuneBuilder')
const openItemPicker = (slotIdx: number) => emit('openItemPicker', slotIdx)
const showRuneTooltip = (rune: Rune | RuneKeystone | string | null, category: string) =>
  emit('showRuneTooltip', rune, category)
const hideRuneTooltip = () => emit('hideRuneTooltip')
const showItemTooltip = (item: Item | null) => emit('showItemTooltip', item)
const hideItemTooltip = () => emit('hideItemTooltip')

const base = import.meta.env.BASE_URL

const isCurrentSlotMelee = computed(() => {
  const range = activeCustomizerSlot.value?.champion?.stats?.attackrange || 125
  return range <= 225
})

const equippedStackableRunes = computed(() => {
  if (!activeCustomizerSlot.value) return []
  return getEquippedStackableRunes(activeCustomizerSlot.value)
})

const getCurrentRuneStacks = (runeKey: string): number => {
  if (!activeCustomizerSlot.value) return 0
  return getRuneStackValue(activeCustomizerSlot.value, runeKey)
}

const onRuneStackInput = (runeKey: string, evt: Event) => {
  const target = evt.target as HTMLInputElement
  const val = parseInt(target.value, 10)
  setRuneStack(runeKey, Number.isNaN(val) ? 0 : val)
}

const _shardInfoMap: Record<string, { name: string; icon: string; category: string; desc: string }> =
  {
    adaptive: {
      name: 'Adaptive Force Shard',
      icon: 'v1/perk-images/StatMods/StatModsAdaptiveForceIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +9 Adaptive Force (5.4 AD or 9 AP based on your champion).',
    },
    as: {
      name: 'Attack Speed Shard',
      icon: 'v1/perk-images/StatMods/StatModsAttackSpeedIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10% Attack Speed.',
    },
    haste: {
      name: 'Ability Haste Shard',
      icon: 'v1/perk-images/StatMods/StatModsCDRScalingIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +8 Ability Haste.',
    },
    ms: {
      name: 'Movement Speed Shard',
      icon: 'v1/perk-images/StatMods/StatModsMovementSpeedIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +2% Movement Speed.',
    },
    scaling_hp: {
      name: 'Scaling Health Shard',
      icon: 'v1/perk-images/StatMods/StatModsHealthScalingIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10 - 180 Health (based on champion level).',
    },
    flat_hp: {
      name: 'Flat Health Shard',
      icon: 'v1/perk-images/StatMods/StatModsHealthScalingIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +65 Health.',
    },
    tenacity: {
      name: 'Tenacity Shard',
      icon: 'v1/perk-images/StatMods/StatModsTenacityIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10% Tenacity and Slow Resist.',
    },
  }


const isMasterwork = (idx: number): boolean => {
  if (!activeCustomizerSlot.value?.masterworkItems) return false
  return !!activeCustomizerSlot.value.masterworkItems[idx]
}

const isStackableItem = (item: Item | null): boolean => {
  if (!item) return false
  const name = item.name.toLowerCase()
  const itemId = String(item.id || '')
  return (
    name.includes('dark seal') ||
    name.includes('sigillo oscuro') ||
    itemId === '1082' ||
    itemId === '221082' ||
    name.includes('mejai') ||
    itemId === '3041' ||
    itemId === '223041' ||
    name.includes('rod of ages') ||
    name.includes('bastone delle ere') ||
    itemId === '6657' ||
    itemId === '226657' ||
    name.includes('heartsteel') ||
    name.includes("cuore d'acciaio") ||
    itemId === '3084' ||
    itemId === '223084' ||
    name.includes('hubris') ||
    name.includes('superbia') ||
    itemId === '6697' ||
    itemId === '226697' ||
    name.includes('shojin') ||
    itemId === '3161' ||
    itemId === '223161' ||
    name.includes('tear of the goddess') ||
    name.includes('lacrima della dea') ||
    itemId === '3070' ||
    itemId === '223070' ||
    name.includes("winter's approach") ||
    name.includes("approccio dell'inverno") ||
    itemId === '3119' ||
    itemId === '223119'
  )
}

const getMaxStacksForItem = (item: Item | null): number => {
  if (!item) return 0
  const name = item.name.toLowerCase()
  const itemId = String(item.id || '')
  if (
    name.includes('heartsteel') ||
    name.includes("cuore d'acciaio") ||
    itemId === '3084' ||
    itemId === '223084'
  ) {
    return 2000
  }
  if (
    name.includes('tear of the goddess') ||
    name.includes('lacrima della dea') ||
    name.includes("winter's approach") ||
    name.includes("approccio dell'inverno") ||
    itemId === '3070' ||
    itemId === '223070' ||
    itemId === '3119' ||
    itemId === '223119'
  ) {
    return 360
  }
  if (
    name.includes('hubris') ||
    name.includes('superbia') ||
    itemId === '6697' ||
    itemId === '226697'
  ) {
    return 50
  }
  if (name.includes('mejai') || itemId === '3041' || itemId === '223041') {
    return 25
  }
  if (
    name.includes('dark seal') ||
    name.includes('sigillo oscuro') ||
    itemId === '1082' ||
    itemId === '221082' ||
    name.includes('rod of ages') ||
    name.includes('bastone delle ere') ||
    itemId === '6657' ||
    itemId === '226657'
  ) {
    return 10
  }
  if (name.includes('shojin') || itemId === '3161' || itemId === '223161') {
    return 4
  }
  return 0
}

const getDefaultStacksForItem = (item: Item | null): number => {
  if (!item) return 0
  const name = item.name.toLowerCase()
  const itemId = String(item.id || '')
  if (
    name.includes('heartsteel') ||
    name.includes("cuore d'acciaio") ||
    itemId === '3084' ||
    itemId === '223084'
  ) {
    return 300
  }
  if (
    name.includes('hubris') ||
    name.includes('superbia') ||
    itemId === '6697' ||
    itemId === '226697'
  ) {
    return 5
  }
  return getMaxStacksForItem(item)
}

const getStackLabelForItem = (item: Item | null): string => {
  if (!item) return 'Stacks'
  const name = item.name.toLowerCase()
  const itemId = String(item.id || '')
  if (
    name.includes('rod of ages') ||
    name.includes('bastone delle ere') ||
    itemId === '6657' ||
    itemId === '226657'
  ) {
    return 'Timeless (Max 10)'
  }
  if (name.includes('mejai') || itemId === '3041' || itemId === '223041') {
    return 'Glory (Max 25)'
  }
  if (
    name.includes('dark seal') ||
    name.includes('sigillo oscuro') ||
    itemId === '1082' ||
    itemId === '221082'
  ) {
    return 'Glory (Max 10)'
  }
  if (
    name.includes('heartsteel') ||
    name.includes("cuore d'acciaio") ||
    itemId === '3084' ||
    itemId === '223084'
  ) {
    return 'Colossus (HP)'
  }
  if (
    name.includes('hubris') ||
    name.includes('superbia') ||
    itemId === '6697' ||
    itemId === '226697'
  ) {
    return 'Eminence (AD)'
  }
  if (name.includes('shojin') || itemId === '3161' || itemId === '223161') {
    return 'Dragonforce (Max 4)'
  }
  if (
    name.includes('tear of the goddess') ||
    name.includes('lacrima della dea') ||
    name.includes("winter's approach") ||
    name.includes("approccio dell'inverno") ||
    itemId === '3070' ||
    itemId === '3119'
  ) {
    return 'Mana Charge (Max 360)'
  }
  return 'Stacks'
}

const getStackEffectDescription = (item: Item | null, stacks: number): string => {
  if (!item) return ''
  const name = item.name.toLowerCase()
  const itemId = String(item.id || '')
  if (
    name.includes('rod of ages') ||
    name.includes('bastone delle ere') ||
    itemId === '6657' ||
    itemId === '226657'
  ) {
    return `+${stacks * 10} HP, +${stacks * 30} MP, +${stacks * 3} AP`
  }
  if (name.includes('mejai') || itemId === '3041' || itemId === '223041') {
    const msBonus = stacks >= 10 ? ' (+10% Move Speed)' : ''
    return `+${stacks * 5} AP${msBonus}`
  }
  if (
    name.includes('dark seal') ||
    name.includes('sigillo oscuro') ||
    itemId === '1082' ||
    itemId === '221082'
  ) {
    return `+${stacks * 4} AP`
  }
  if (
    name.includes('heartsteel') ||
    name.includes("cuore d'acciaio") ||
    itemId === '3084' ||
    itemId === '223084'
  ) {
    return `+${stacks} Bonus Health`
  }
  if (
    name.includes('hubris') ||
    name.includes('superbia') ||
    itemId === '6697' ||
    itemId === '226697'
  ) {
    return `+${15 + stacks * 2} Bonus AD`
  }
  if (name.includes('shojin') || itemId === '3161' || itemId === '223161') {
    return `+${stacks * 3}% Ability Damage`
  }
  if (
    name.includes('tear of the goddess') ||
    name.includes('lacrima della dea') ||
    name.includes("winter's approach") ||
    name.includes("approccio dell'inverno") ||
    itemId === '3070' ||
    itemId === '3119'
  ) {
    return `+${stacks} Bonus Mana`
  }
  return ''
}

const getItemStacks = (idx: number, item: Item): number => {
  if (!activeCustomizerSlot.value) return 0
  const current = activeCustomizerSlot.value.itemStacks?.[idx]
  if (current !== undefined) return current
  return getDefaultStacksForItem(item)
}

const handleItemStackInput = (idx: number, event: Event) => {
  const target = event.target as HTMLInputElement
  const item = activeCustomizerSlot.value?.items[idx]
  if (!item) return
  const max = getMaxStacksForItem(item)
  if (target.value === '') {
    setItemStack(idx, 0)
    return
  }
  let val = parseInt(target.value, 10)
  if (Number.isNaN(val)) val = 0
  if (val > max) {
    val = max
    target.value = String(max)
  } else if (val < 0) {
    val = 0
    target.value = '0'
  }
  setItemStack(idx, val)
}

const handleItemStackBlur = (idx: number, event: Event) => {
  const target = event.target as HTMLInputElement
  const item = activeCustomizerSlot.value?.items[idx]
  if (!item) return
  const current = getItemStacks(idx, item)
  target.value = String(current)
}


const handleRemoveItem = (idx: number) => {
  removeItemFromSlot(idx)
  hideItemTooltip()
}

</script>
