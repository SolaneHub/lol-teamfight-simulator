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

function createLocalDDragonFetchMock() {
  return vi.fn((input: RequestInfo | URL) => {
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
    const fetchMock = createLocalDDragonFetchMock()
    vi.stubGlobal('fetch', fetchMock)

    const dd = useDDragonStore()
    await dd.loadData()

    expect(dd.error).toBeNull()
    expect(dd.isLoading).toBe(false)
    expect(dd.latestPatchVersion).toBe(LATEST_PATCH)
    expect(getActivePatch()).toBe(LATEST_PATCH)
    expect(dd.allChampions.length).toBeGreaterThan(100)
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes('/data/spellFormulas')),
    ).toBe(false)
    expect(dd.allItems.length).toBeGreaterThan(50)
    expect(Array.isArray(dd.allRunes)).toBe(true)
  })

  it('falls back to online Riot versions.json when local latest.json is unavailable', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/ddragon/latest.json')) {
        return Promise.resolve(htmlResponse(404))
      }
      if (url === 'https://ddragon.leagueoflegends.com/api/versions.json') {
        return Promise.resolve(jsonResponse([`${LATEST_PATCH}_PBE`, LATEST_PATCH]))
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
    expect(getActivePatch()).toBe(LATEST_PATCH)
    expect(dd.allChampions.length).toBeGreaterThan(100)
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes('/data/spellFormulas')),
    ).toBe(false)
  })

  it('handles offline fallback gracefully and succeeds on retry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')))

    const dd = useDDragonStore()
    await dd.loadData()

    expect(dd.isLoading).toBe(false)
    expect(dd.allChampions).toEqual([])
    expect(dd.allItems).toEqual([])
    expect(dd.allRunes).toEqual([])
    expect(dd.error).toBeTruthy()

    vi.stubGlobal('fetch', createLocalDDragonFetchMock())
    await dd.loadData()

    expect(dd.error).toBeNull()
    expect(dd.isLoading).toBe(false)
    expect(dd.latestPatchVersion).toBe(LATEST_PATCH)
    expect(getActivePatch()).toBe(LATEST_PATCH)
    expect(dd.allChampions.length).toBeGreaterThan(100)
    expect(dd.allItems.length).toBeGreaterThan(50)
  })
})
