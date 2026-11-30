import fs from 'node:fs'
import path from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getActivePatch, resetActivePatch } from '@/data/championService'
import { useDDragonStore } from '@/stores/ddragon'

const PUBLIC_DIR = path.resolve(__dirname, '../../public')
const LATEST_PATCH = (
  JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'ddragon/latest.json'), 'utf8')) as {
    patch: string
  }
).patch

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function htmlResponse(status = 200): Response {
  return new Response('<!doctype html><html></html>', {
    status,
    headers: { 'content-type': 'text/html' },
  })
}

function readPublicJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, relPath), 'utf8'))
}

function createMemoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    storage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        data.set(k, String(v))
      },
      removeItem: (k: string) => data.delete(k),
      clear: () => data.clear(),
      key: (i: number) => [...data.keys()][i] ?? null,
      get length() {
        return data.size
      },
    },
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  resetActivePatch()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ddragonStore.loadData() integration', () => {
  it('loads local-first patch from public/ddragon/latest.json and real DDragon assets', async () => {
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)

    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/ddragon/latest.json')) {
        return Promise.resolve(jsonResponse(readPublicJson('ddragon/latest.json')))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/championFull.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/championFull.json`)),
        )
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/item.json`)) {
        return Promise.resolve(jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/item.json`)))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/runesReforged.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/runesReforged.json`)),
        )
      }
      return Promise.resolve(htmlResponse(404))
    })
    vi.stubGlobal('fetch', fetchMock)

    const dd = useDDragonStore()
    await dd.loadData()

    expect(dd.error).toBeNull()
    expect(dd.isLoading).toBe(false)
    expect(dd.latestPatchVersion).toBe(LATEST_PATCH)
    expect(dd.availablePatches).toEqual(['latest'])
    expect(dd.currentPatch).toBe('latest')
    expect(getActivePatch()).toBe(LATEST_PATCH)
    expect(dd.allChampions.length).toBeGreaterThan(100)
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes('/data/spellFormulas')),
    ).toBe(false)
    expect(dd.allItems.length).toBeGreaterThan(50)
    expect(Array.isArray(dd.allRunes)).toBe(true)
    expect(mem.data.get('selectedPatch')).toBe('latest')
  })

  it('falls back to online Riot versions.json when local latest.json is unavailable', async () => {
    const previousPatch = '16.22.1'
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/ddragon/latest.json')) {
        return Promise.resolve(htmlResponse(404))
      }
      if (url === 'https://ddragon.leagueoflegends.com/api/versions.json') {
        return Promise.resolve(jsonResponse(['16.23.1_PBE', LATEST_PATCH, previousPatch]))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/championFull.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/championFull.json`)),
        )
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/item.json`)) {
        return Promise.resolve(jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/item.json`)))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/runesReforged.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/runesReforged.json`)),
        )
      }
      return Promise.resolve(htmlResponse(404))
    })
    vi.stubGlobal('fetch', fetchMock)

    const dd = useDDragonStore()
    await dd.loadData()

    expect(dd.error).toBeNull()
    expect(dd.latestPatchVersion).toBe(LATEST_PATCH)
    expect(dd.availablePatches).toEqual(['latest', previousPatch])
    expect(dd.allChampions.length).toBeGreaterThan(100)
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes('/data/spellFormulas')),
    ).toBe(false)
  })

  it('handles offline fallback gracefully when both local and remote fetches fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')))

    const dd = useDDragonStore()
    await dd.loadData()

    expect(dd.availablePatches).toEqual(['latest'])
    expect(dd.isLoading).toBe(false)
    expect(dd.allChampions).toEqual([])
    expect(dd.allItems).toEqual([])
    expect(dd.allRunes).toEqual([])
    expect(dd.error).toBeTruthy()
  })

  it('setPatch persists selectedPatch and skips redundant reload when already loaded', async () => {
    const mem = createMemoryStorage()
    vi.stubGlobal('localStorage', mem.storage)

    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/ddragon/latest.json')) {
        return Promise.resolve(jsonResponse(readPublicJson('ddragon/latest.json')))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/championFull.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/championFull.json`)),
        )
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/item.json`)) {
        return Promise.resolve(jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/item.json`)))
      }
      if (url.includes(`/ddragon/${LATEST_PATCH}/runesReforged.json`)) {
        return Promise.resolve(
          jsonResponse(readPublicJson(`ddragon/${LATEST_PATCH}/runesReforged.json`)),
        )
      }
      return Promise.resolve(htmlResponse(404))
    })
    vi.stubGlobal('fetch', fetchMock)

    const dd = useDDragonStore()
    await dd.loadData()
    const callsAfterFirstLoad = fetchMock.mock.calls.length

    await dd.setPatch('latest')
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstLoad)
    expect(dd.isPatchLoading).toBe(false)
  })
})
