<template>
  <dialog
    ref="dialogRef"
    closedby="any"
    aria-labelledby="item-selector-title"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    class="m-auto p-0 bg-[#0f1422] border border-slate-800 rounded-2xl w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-4xl max-h-[85dvh] overflow-hidden open:flex flex-col shadow-2xl text-slate-200"
  >
    <!-- Header -->
    <div class="p-4 border-b border-slate-900 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <h1 id="item-selector-title" class="type-heading font-bold text-white">
          Select Item for Slot {{ slotIdx + 1 }}
        </h1>
        <p class="text-sm text-slate-400">
          Customizing: {{ activeCustomizerSlot?.champion?.name }}
        </p>
      </div>
      <button
        type="button"
        aria-label="Close item selector"
        @click="requestClose"
        class="min-h-10 min-w-10 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 text-2xl leading-none cursor-pointer transition-colors shrink-0"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>

    <!-- Search bar -->
    <div class="p-3 sm:p-4 bg-slate-950/40 border-b border-slate-900 shrink-0">
      <input
        id="item-search-input"
        name="item-search"
        type="search"
        autofocus
        aria-label="Search items by name"
        v-model="itemSearchQuery"
        placeholder="Search items by name..."
        class="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-slate-200 placeholder-slate-400 focus:border-cyan-500"
      />
    </div>

    <!-- Filters chips (Horizontal Classes) -->
    <div
      class="px-3 sm:px-4 py-2 border-b border-slate-900 bg-slate-950/20 flex gap-2 overflow-x-auto custom-scrollbar select-none shrink-0"
    >
      <button
        v-for="filter in classFilters"
        :key="filter.value"
        type="button"
        :aria-pressed="selectedClassFilter === filter.value"
        @click="selectedClassFilter = filter.value"
        :class="[
          'px-3 py-1.5 text-sm rounded-lg border font-semibold shrink-0 cursor-pointer transition-all duration-200',
          selectedClassFilter === filter.value
            ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300'
            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700',
        ]"
      >
        {{ filter.label }}
      </button>
    </div>

    <!-- Main Layout (Sidebar Stats on md+, Horizontal chip row on mobile + Grid Items) -->
    <div class="grow flex flex-col md:flex-row overflow-hidden min-h-0">
      <!-- Stat Filters -->
      <div
        class="w-full md:w-48 border-b md:border-b-0 md:border-r border-slate-900 bg-slate-950/45 flex flex-row md:flex-col items-center md:items-stretch overflow-x-auto md:overflow-x-hidden md:overflow-y-auto p-2.5 md:p-3 gap-1.5 custom-scrollbar shrink-0 select-none"
      >
        <span
          class="text-xs text-slate-400 uppercase tracking-wider font-bold md:mb-1.5 px-1.5 shrink-0"
          >Stats</span
        >
        <button
          v-for="stat in statFilters"
          :key="stat.value"
          type="button"
          :aria-pressed="selectedStatFilter === stat.value"
          @click="selectedStatFilter = stat.value"
          :class="[
            'shrink-0 whitespace-nowrap md:whitespace-normal md:w-full text-left px-2.5 md:px-3 py-1.5 md:py-2 text-xs sm:text-sm rounded-xl border transition-all duration-200 cursor-pointer font-semibold leading-tight',
            selectedStatFilter === stat.value
              ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow shadow-cyan-500/10'
              : 'bg-slate-900/40 border-slate-900/60 text-slate-300 hover:text-white hover:border-slate-800',
          ]"
        >
          {{ stat.label }}
        </button>
      </div>

      <!-- Items Lists Grouped by Tier -->
      <div
        class="grow overflow-y-auto p-3 sm:p-4 flex flex-col gap-5 sm:gap-6 min-h-0 custom-scrollbar"
      >
        <!-- Loading State -->
        <div
          v-if="isLoading && allItems.length === 0"
          data-testid="item-selector-loading"
          class="grow flex flex-col items-center justify-center gap-3 min-h-[16rem] py-12 px-4 text-slate-300"
        >
          <progress aria-label="Loading items" class="w-36 h-1.5 accent-cyan-400"></progress>
          <p class="text-sm font-medium">Loading items...</p>
        </div>

        <!-- Error State -->
        <div
          v-else-if="error && allItems.length === 0"
          role="alert"
          data-testid="item-selector-error"
          class="grow flex flex-col items-center justify-center gap-4 min-h-[16rem] py-12 px-6 text-center rounded-xl border border-rose-800/60 bg-rose-950/20 text-rose-200"
        >
          <p class="text-sm sm:text-base font-medium">{{ error }}</p>
          <button
            type="button"
            @click="ddragonStore.loadData()"
            class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>

        <!-- Empty State -->
        <div
          v-else-if="!isLoading && !error && filteredPickerItems.length === 0"
          data-testid="item-selector-empty"
          class="grow flex flex-col items-center justify-center gap-2 min-h-[16rem] py-12 px-6 text-center rounded-xl border border-dashed border-slate-800 bg-slate-900/10 text-slate-400"
        >
          <p class="text-sm sm:text-base font-medium text-slate-300">
            {{
              allItems.length === 0
                ? 'No items available.'
                : 'No items found matching your current search or filters.'
            }}
          </p>
          <p v-if="allItems.length > 0" class="text-xs text-slate-500">
            Try clearing your search query or switching class/stat filters.
          </p>
        </div>

        <template v-else>
          <div
            v-for="tierName in ['unique', 'starter', 'boots', 'basic', 'epic', 'legendary'] as const"
            :key="tierName"
            v-show="filteredPickerItemsGrouped[tierName].length > 0"
            class="flex flex-col gap-3"
          >
            <!-- Tier Title -->
            <h2
              class="text-sm font-bold text-slate-200 capitalize tracking-wide border-b border-slate-800 pb-1.5"
            >
              {{ tierName }} Items ({{ filteredPickerItemsGrouped[tierName].length }})
            </h2>
            <!-- Grid -->
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
              <button
                v-for="item in filteredPickerItemsGrouped[tierName]"
                :key="item.id"
                type="button"
                @click="onSelectItem(item)"
                class="group bg-slate-900 border border-slate-800 hover:border-cyan-500 rounded-xl p-2 flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 text-center min-w-0"
              >
                <img
                  :src="getItemIconUrl(item)"
                  alt=""
                  width="40"
                  height="40"
                  loading="lazy"
                  class="h-10 w-10 object-contain rounded mb-1 select-none pointer-events-none"
                />
                <span
                  class="text-xs sm:text-sm font-semibold text-slate-200 text-center truncate w-full leading-tight"
                  >{{ item.name }}</span
                >
                <span class="text-xs sm:text-sm font-mono text-amber-400 mt-0.5 font-bold"
                  >{{ item.gold.total }} G</span
                >
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getItemClass, getItemIconUrl, getItemTier } from '@/data/itemService'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'
import type { Item } from '@/types/items'

const props = defineProps<{
  isOpen: boolean
  slotIdx: number
}>()

const emit = defineEmits<(e: 'close') => void>()

const draftStore = useDraftStore()
const ddragonStore = useDDragonStore()

const { activeCustomizerSlot } = storeToRefs(draftStore)
const { selectItemForSlot } = draftStore
const { allItems, isLoading, error } = storeToRefs(ddragonStore)

const dialogRef = ref<HTMLDialogElement | null>(null)
const supportsClosedBy =
  typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype
let pressedOutside = false

const isOutsideDialog = (e: PointerEvent, dialog: HTMLDialogElement) => {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

const onPointerDown = (e: PointerEvent) => {
  if (supportsClosedBy || !dialogRef.value) { return }
  pressedOutside = isOutsideDialog(e, dialogRef.value)
}

const onPointerUp = (e: PointerEvent) => {
  if (supportsClosedBy || !dialogRef.value) { return }
  if (pressedOutside && isOutsideDialog(e, dialogRef.value)) {
    dialogRef.value.close()
  }
  pressedOutside = false
}

const syncDialogState = (open: boolean) => {
  const dialog = dialogRef.value
  if (!dialog) { return }
  if (open && !dialog.open) {
    dialog.showModal()
  } else if (!open && dialog.open) {
    dialog.close()
  }
}

const requestClose = () => {
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  } else {
    emit('close')
  }
}

const onNativeClose = () => {
  if (dialogRef.value) {
    dialogRef.value.returnValue = ''
  }
  emit('close')
}

onMounted(() => {
  syncDialogState(props.isOpen)
})

onBeforeUnmount(() => {
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
})

const itemSearchQuery = ref('')
const selectedClassFilter = ref('All')
const selectedStatFilter = ref('All')

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      itemSearchQuery.value = ''
      selectedClassFilter.value = 'All'
      selectedStatFilter.value = 'All'
    }
    syncDialogState(open)
  },
)

const classFilters = [
  { label: 'All Classes', value: 'All' },
  { label: 'Fighter', value: 'Fighter' },
  { label: 'Marksman', value: 'Marksman' },
  { label: 'Assassin', value: 'Assassin' },
  { label: 'Mage', value: 'Mage' },
  { label: 'Tank', value: 'Tank' },
  { label: 'Support', value: 'Support' },
]

const statFilters = [
  { label: 'All Stats', value: 'All' },
  { label: 'Attack Damage', value: 'Damage' },
  { label: 'Ability Power', value: 'SpellDamage' },
  { label: 'Magic Penetration', value: 'MagicPenetration' },
  { label: 'Armor Penetration', value: 'ArmorPenetration' },
  { label: 'Health', value: 'Health' },
  { label: 'Armor', value: 'Armor' },
  { label: 'Magic Resist', value: 'SpellBlock' },
  { label: 'Attack Speed', value: 'AttackSpeed' },
  { label: 'Critical Strike', value: 'CriticalStrike' },
  { label: 'Ability Haste', value: 'AbilityHaste' },
  { label: 'Life Steal', value: 'LifeSteal' },
]

const isWorldAtlasOrUpgrade = (item: Item): boolean => {
  const name = item.name.toLowerCase()
  return (
    name === 'world atlas' ||
    name.includes('runic compass') ||
    name.includes('bounty of worlds') ||
    name.includes('celestial opposition') ||
    name.includes('dream maker') ||
    name.includes('realmspike') ||
    name.includes('solstice sleigh') ||
    name.includes('bloodsong')
  )
}

const purchasableItems = computed(() => {
  const seenNames = new Set<string>()
  return allItems.value.filter((item) => {
    if (item.id.length !== 4) { return false }
    if (item.name.startsWith("Guardian's ")) { return false }

    const nameLower = item.name.toLowerCase()
    if (
      nameLower.includes('scorchclaw') ||
      nameLower.includes('gustwalker') ||
      nameLower.includes('mosstomper') ||
      nameLower.includes('emberknife') ||
      nameLower.includes('hailblade') ||
      nameLower.includes('obsidian edge') ||
      nameLower.includes('jungle') ||
      nameLower.includes('potion') ||
      nameLower.includes('control ward') ||
      nameLower.includes('elixir') ||
      nameLower.includes('augment level')
    ) {
      return false
    }

    const cats = item.tags || []
    if (
      cats.includes('Jungle') &&
      !cats.includes('Consumable') &&
      !cats.includes('Lane') &&
      !cats.includes('Vision')
    ) {
      return false
    }

    if (activeCustomizerSlot.value && activeCustomizerSlot.value.role !== 'Support' && isWorldAtlasOrUpgrade(item)) {
        return false
      }

    const isTearUpgrade = ['3040', '3042', '3121'].includes(item.id)
    const isPurchasable = item.gold.purchasable || isTearUpgrade
    if (!isPurchasable || item.gold.total <= 0) { return false }
    const isOnSr = item.iconPath ? true : item.maps?.['11'] === true || isTearUpgrade
    if (!isOnSr) { return false }
    if (item.requiredAlly === 'Ornn') { return false }
    if (item.requiredChampion && activeCustomizerSlot.value && item.requiredChampion !== activeCustomizerSlot.value.champion?.name) {
        return false
      }
    const isInStore = item.inStore !== false || isTearUpgrade
    if (!isInStore) { return false }
    if (seenNames.has(item.name)) { return false }
    seenNames.add(item.name)
    return true
  })
})

const filteredPickerItems = computed(() => {
  if (!activeCustomizerSlot.value) { return [] }

  let list = [...purchasableItems.value]

  // 1. Filter by Class
  if (selectedClassFilter.value !== 'All') {
    list = list.filter((item) => {
      const classes = getItemClass(item)
      return classes.includes(selectedClassFilter.value)
    })
  }

  // 2. Filter by Stat
  if (selectedStatFilter.value !== 'All') {
    list = list.filter((item) => {
      const tags = item.tags
      const desc = item.description.toLowerCase()

      switch (selectedStatFilter.value) {
        case 'Damage':
          return item.stats.FlatPhysicalDamageMod || tags.includes('Damage')
        case 'SpellDamage':
          return item.stats.FlatMagicDamageMod || tags.includes('SpellDamage')
        case 'MagicPenetration':
          return (
            (item.stats.rPercentMagicPenetrationMod ?? 0) > 0 ||
            (item.stats.rFlatMagicPenetrationMod ?? 0) > 0 ||
            tags.includes('MagicPenetration') ||
            desc.includes('magic penetration')
          )
        case 'ArmorPenetration':
          return (
            (item.stats.rPercentArmorPenetrationMod ?? 0) > 0 ||
            (item.stats.rFlatArmorPenetrationMod ?? 0) > 0 ||
            tags.includes('ArmorPenetration') ||
            desc.includes('armor penetration') ||
            desc.includes('lethality')
          )
        case 'Health':
          return item.stats.FlatHPPoolMod || tags.includes('Health')
        case 'Armor':
          return item.stats.FlatArmorMod || tags.includes('Armor')
        case 'SpellBlock':
          return item.stats.FlatSpellBlockMod || tags.includes('SpellBlock')
        case 'AttackSpeed':
          return item.stats.PercentAttackSpeedMod || tags.includes('AttackSpeed')
        case 'CriticalStrike':
          return tags.includes('CriticalStrike')
        case 'AbilityHaste':
          return desc.includes('ability haste')
        case 'LifeSteal':
          return desc.includes('life steal') || desc.includes('omnivamp')
        default:
          return true
      }
    })
  }

  // 3. Search query
  if (!itemSearchQuery.value.trim()) { return list }
  const q = itemSearchQuery.value.toLowerCase().trim()
  return list.filter((item) => {
    const matchesName = item.name.toLowerCase().includes(q)
    const matchesColloq = item.colloq.toLowerCase().includes(q)
    const matchesTags = item.tags.some((tag) => tag.toLowerCase().includes(q))
    const matchesDesc = item.description.toLowerCase().includes(q)
    const matchesItalianVoid =
      (q.includes('vuoto') || q.includes('bastone')) && item.name.toLowerCase().includes('void')
    return matchesName || matchesColloq || matchesTags || matchesDesc || matchesItalianVoid
  })
})

const filteredPickerItemsGrouped = computed(() => {
  const groups = {
    unique: [] as Item[],
    starter: [] as Item[],
    boots: [] as Item[],
    basic: [] as Item[],
    epic: [] as Item[],
    legendary: [] as Item[],
  }

  for (const item of filteredPickerItems.value) {
    const tier = getItemTier(item)
    groups[tier].push(item)
  }

  // Sort each section from cheapest to most expensive
  for (const tier of Object.keys(groups) as (keyof typeof groups)[]) {
    groups[tier].sort((a, b) => {
      if (a.gold.total !== b.gold.total) {
        return a.gold.total - b.gold.total
      }
      return a.name.localeCompare(b.name)
    })
  }

  return groups
})

const onSelectItem = (item: Item) => {
  selectItemForSlot(props.slotIdx, item)
  requestClose()
}
</script>
