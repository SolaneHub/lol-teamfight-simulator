import fs from 'node:fs'
import path from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCalculatorStore } from '@/stores/calculator'
import { useDraftStore } from '@/stores/draft'
import { readStorage, readVersionedStorage, writeStorage } from '@/stores/persistence'

const ROOT_DIR = path.resolve(__dirname, '..', '..')

describe('Contract & Fuzzing Harness', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('handles corrupted or legacy localStorage payloads without throwing', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      },
    })

    const fuzzPayloads = [
      '',
      'null',
      'undefined',
      '{broken json',
      '{"blueTeam": [null, {"id": 123}]}',
      '[]',
      '\x00\x01\x02',
      '12345',
    ]

    for (const payload of fuzzPayloads) {
      store.set('fuzz_key', payload)
      expect(() => readStorage('fuzz_key')).not.toThrow()
    }

    expect(() => writeStorage('fuzz_key', 'latest')).not.toThrow()
    expect(readStorage('fuzz_key')).toBe('latest')
  })

  it('readVersionedStorage and Pinia stores safely fall back on corrupted or mismatched schemaVersion payloads', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      },
    })

    const versionedFuzzPayloads = [
      '{broken json',
      'null',
      '[]',
      '{"schemaVersion": "1", "data": {}}',
      '{"schemaVersion": 0, "data": {"slots": "bad"}}',
      '{"schemaVersion": 999, "data": {"slots": null}}',
      '{"schemaVersion": 1}',
      '{"schemaVersion": 1, "data": null}',
      '{"schemaVersion": 1, "data": {"slots": "not-an-array", "activeSlotId": "bad"}}',
      '{"schemaVersion": 1, "data": {"actionSequence": 12345, "attackerSlotId": "nan"}}',
    ]

    for (const payload of versionedFuzzPayloads) {
      store.set('versioned_fuzz', payload)
      expect(() => readVersionedStorage('versioned_fuzz', 1)).not.toThrow()
      expect(() => readVersionedStorage('versioned_fuzz', 1, (_raw, _v) => null)).not.toThrow()

      // Hydrate real Pinia stores with corrupted localStorage
      store.set('lol_teamfight_sim_draft', payload)
      store.set('lol_teamfight_sim_calculator', payload)
      setActivePinia(createPinia())
      expect(() => useDraftStore()).not.toThrow()
      expect(() => useCalculatorStore()).not.toThrow()
    }
  })

  it('validates all spellFormulas.json numeric arrays contain zero NaN values', () => {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'public/data/spellFormulas.json'), 'utf8')
    const formulas = JSON.parse(raw) as Record<
      string,
      Record<string, Record<string, { base?: unknown[]; scalings?: Array<{ ratio?: unknown }> }>>
    >

    for (const [champ, slots] of Object.entries(formulas)) {
      expect(typeof champ).toBe('string')
      for (const slotData of Object.values(slots)) {
        if (!slotData || typeof slotData !== 'object') continue
        for (const effect of Object.values(slotData)) {
          if (!effect || typeof effect !== 'object') continue
          if (Array.isArray(effect.base)) {
            for (const val of effect.base) {
              if (typeof val === 'number') {
                expect(Number.isNaN(val)).toBe(false)
              }
            }
          }
          if (Array.isArray(effect.scalings)) {
            for (const scaling of effect.scalings) {
              if (typeof scaling?.ratio === 'number') {
                expect(Number.isNaN(scaling.ratio)).toBe(false)
              }
            }
          }
        }
      }
    }
  })
})
