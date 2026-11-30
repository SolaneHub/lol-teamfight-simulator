<template>
  <div
    role="status"
    aria-label="Active patch version"
    class="inline-flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 text-xs sm:text-sm font-semibold text-cyan-300 whitespace-nowrap"
  >
    <span aria-hidden="true" class="inline-block size-2 rounded-full bg-emerald-400" />
    <span>Patch</span>
    <span class="font-mono text-white">{{ displayPatch }}</span>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useDDragonStore } from '@/stores/ddragon'

const ddragonStore = useDDragonStore()
const { latestPatchVersion, isLoading } = storeToRefs(ddragonStore)

const displayPatch = computed(() => {
  if (isLoading.value && !latestPatchVersion.value) {
    return '...'
  }
  return latestPatchVersion.value || 'latest'
})
</script>
