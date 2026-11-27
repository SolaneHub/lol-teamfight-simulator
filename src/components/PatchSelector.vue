<template>
  <div
    role="group"
    aria-label="Patch version"
    class="flex bg-slate-900 p-1 rounded-lg border border-slate-800"
  >
    <button
      type="button"
      :aria-pressed="isLive"
      @click="selectPatch(true)"
      :disabled="isPatchLoading || isLoading"
      :class="
        isLive
          ? 'bg-cyan-400 text-slate-950 font-bold shadow-sm'
          : 'text-slate-300 hover:text-white'
      "
      class="px-2.5 sm:px-4 py-1.5 rounded-md text-sm sm:text-base font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
    >
      <span aria-hidden="true">🟢</span> Live
    </button>
    <button
      type="button"
      :aria-pressed="!isLive"
      @click="selectPatch(false)"
      :disabled="isPatchLoading || isLoading || !precedingPatch"
      :class="
        !isLive
          ? 'bg-cyan-400 text-slate-950 font-bold shadow-sm'
          : 'text-slate-300 hover:text-white'
      "
      class="px-2.5 sm:px-4 py-1.5 rounded-md text-sm sm:text-base font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
    >
      <span aria-hidden="true">🌐</span> Proplay
      <span v-if="precedingPatch" class="hidden sm:inline text-xs sm:text-sm font-mono opacity-85">
        ({{ precedingPatch }})
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDDragonStore } from '@/stores/ddragon'

const ddragonStore = useDDragonStore()
const { currentPatch, availablePatches, isLoading, isPatchLoading } = storeToRefs(ddragonStore)

const fullPrecedingPatch = computed(() => {
  if (availablePatches.value.length <= 1) return ''
  return availablePatches.value[1] || ''
})

const isLive = computed(() => currentPatch.value === 'latest')
const precedingPatch = computed(() => {
  if (!fullPrecedingPatch.value) return ''
  return fullPrecedingPatch.value.split('.').slice(0, 2).join('.')
})

const selectPatch = (live: boolean) => {
  if (live) {
    ddragonStore.setPatch('latest')
  } else if (fullPrecedingPatch.value) {
    ddragonStore.setPatch(fullPrecedingPatch.value)
  }
}
</script>
