<template>
  <div data-testid="seraphine-boots-slot" class="p-4 flex flex-col gap-2.5">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="h-10 w-10 rounded-xl border border-amber-400/35 bg-slate-950/90 flex items-center justify-center overflow-hidden shrink-0"
        >
          <img
            v-if="activeBootIcon"
            :src="activeBootIcon"
            :alt="activeBoot.name"
            width="40"
            height="40"
            class="h-10 w-10 object-cover"
          />
          <span v-else class="text-base" aria-hidden="true">👢</span>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Boots Slot
            </h2>
            <span
              v-if="activeBoot.tier > 0"
              :class="tierBadgeClass(activeBoot.tier)"
              class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold"
            >
              T{{ activeBoot.tier }}
            </span>
          </div>
          <p class="text-xs font-semibold text-white truncate">
            {{ activeBoot.name }}
            <span v-if="activeBoot.gold > 0" class="font-mono text-amber-300 font-normal">
              ({{ activeBoot.gold }}g)
            </span>
          </p>
          <p class="text-[11px] font-mono text-slate-400 truncate">{{ activeBoot.tag }}</p>
        </div>
      </div>

      <button
        type="button"
        data-testid="sera-boots-toggle"
        :aria-expanded="expanded"
        class="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/[0.1] text-xs font-mono text-amber-200 hover:border-amber-400/50 cursor-pointer shrink-0"
        @click="expanded = !expanded"
      >
        {{ expanded ? 'Hide' : 'Change' }}
      </button>
    </div>

    <div v-if="expanded" class="flex flex-col gap-2.5 pt-1">
      <!-- Tier Filter Tabs -->
      <fieldset class="grid grid-cols-3 gap-1 border-0 p-0 m-0" aria-label="Boots tier">
        <button
          v-for="tab in tierTabs"
          :key="tab.tier"
          type="button"
          :data-testid="`sera-boots-tier-${tab.tier}`"
          :aria-pressed="selectedTier === tab.tier"
          :class="
            selectedTier === tab.tier
              ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
              : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
          "
          class="px-1.5 py-1 rounded-lg border text-[11px] font-mono font-semibold transition-colors cursor-pointer"
          @click="onSelectTier(tab.tier)"
        >
          {{ tab.label }}
        </button>
      </fieldset>

      <!-- Boot Options Grid for Selected Tier -->
      <div v-if="selectedTier > 0" class="helia-items-grid">
        <button
          v-for="boot in bootsForSelectedTier"
          :key="boot.id"
          type="button"
          :data-testid="`sera-boot-${boot.id}`"
          :aria-pressed="modelValue === boot.id"
          :class="
            modelValue === boot.id
              ? 'bg-amber-500/15 border-amber-400/60 text-white'
              : 'bg-slate-900/60 border-white/[0.07] text-slate-400 hover:text-slate-200'
          "
          class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer"
          @click="$emit('update:modelValue', boot.id)"
        >
          <img
            v-if="bootIcons[boot.id]"
            :src="bootIcons[boot.id]"
            :alt="boot.name"
            width="26"
            height="26"
            class="h-6.5 w-6.5 rounded-md object-cover shrink-0 bg-slate-950"
          />
          <div class="min-w-0 leading-tight">
            <div class="text-xs font-semibold truncate">{{ boot.name }}</div>
            <div class="text-[11px] font-mono text-slate-400 truncate">{{ boot.tag }}</div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  getSeraphineBootOption,
  SERAPHINE_BOOT_OPTIONS,
  type SeraphineBootTier,
} from '@/engine/studies/seraphineMath'

const props = defineProps<{
  modelValue: string
  bootIcons: Record<string, string>
}>()

const emit = defineEmits<{
  'update:modelValue': [bootId: string]
}>()

const activeBoot = computed(() => getSeraphineBootOption(props.modelValue))
const activeBootIcon = computed(() => props.bootIcons[activeBoot.value.id] ?? '')

const expanded = ref(false)
const selectedTier = ref<SeraphineBootTier>(activeBoot.value.tier || 2)

const tierTabs: Array<{ tier: SeraphineBootTier; label: string }> = [
  { tier: 0, label: 'None' },
  { tier: 2, label: 'Tier 2' },
  { tier: 3, label: 'Tier 3' },
]

const bootsForSelectedTier = computed(() =>
  SERAPHINE_BOOT_OPTIONS.filter((b) => b.tier === selectedTier.value),
)

const onSelectTier = (tier: SeraphineBootTier) => {
  selectedTier.value = tier
  if (tier === 0) {
    emit('update:modelValue', 'none')
  }
}

const tierBadgeClass = (tier: SeraphineBootTier): string => {
  if (tier === 3) {
    return 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
  }
  if (tier === 2) {
    return 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
  }
  return 'bg-slate-700/60 text-slate-200'
}
</script>
