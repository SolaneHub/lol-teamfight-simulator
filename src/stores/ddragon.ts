import { defineStore } from 'pinia'
import { ref } from 'vue'
import { championService, setActivePatch } from '@/data/championService'
import { itemService } from '@/data/itemService'
import { runeService } from '@/data/runeService'
import type { Champion } from '@/types/champions'
import type { Item } from '@/types/items'
import type { RuneKeystone } from '@/types/runes'

const PATCH_VERSION_RE = /^\d+\.\d+\.\d+$/u

export const useDDragonStore = defineStore('ddragon', () => {
  const allChampions = ref<Champion[]>([])
  const allItems = ref<Item[]>([])
  const allRunes = ref<RuneKeystone[]>([])
  const latestPatchVersion = ref<string>('')
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const fetchLatestPatch = async (): Promise<string> => {
    // Offline-first: read local frozen patch from public/ddragon/latest.json
    try {
      const localRes = await fetch(`${import.meta.env.BASE_URL}ddragon/latest.json`)
      const contentType = localRes.headers.get('content-type') || ''
      if (localRes.ok && !contentType.includes('text/html')) {
        const localJson = (await localRes.json()) as { patch?: string }
        if (localJson.patch && PATCH_VERSION_RE.test(localJson.patch)) {
          latestPatchVersion.value = localJson.patch
          return localJson.patch
        }
      }
    } catch {
      // Fall through to remote Riot API
    }

    try {
      const res = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`)
      }
      const versions: string[] = await res.json()

      // Filter out PBE/special builds (only standard X.Y.Z version strings)
      const latestRemote = versions.find((v) => PATCH_VERSION_RE.test(v))
      if (latestRemote) {
        latestPatchVersion.value = latestRemote
        return latestRemote
      }
    } catch {
      // Fall through to final 'latest' fallback
    }

    return 'latest'
  }

  const loadData = async () => {
    isLoading.value = true
    error.value = null
    try {
      const cdnPatch = latestPatchVersion.value || (await fetchLatestPatch())
      setActivePatch(cdnPatch)

      const [champs, items, runes] = await Promise.all([
        championService.getChampions(cdnPatch),
        itemService.getItems(cdnPatch),
        runeService.getRunes(cdnPatch),
      ])
      allChampions.value = champs
      allItems.value = items
      allRunes.value = runes
    } catch (err: unknown) {
      error.value = (err as Error).message || 'Failed to load DDragon assets'
    } finally {
      isLoading.value = false
    }
  }

  return {
    allChampions,
    allItems,
    allRunes,
    latestPatchVersion,
    isLoading,
    error,
    fetchLatestPatch,
    loadData,
  }
})
