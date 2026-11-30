import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(__dirname, '..', '..')

function readJson<T = unknown>(relativePath: string): T {
  const fullPath = path.join(ROOT_DIR, relativePath)
  const raw = fs.readFileSync(fullPath, 'utf8')
  return JSON.parse(raw) as T
}

const PATCH_VERSION_RE = /^\d+\.\d+\.\d+$/u
const LATEST_PATCH = readJson<{ patch: string }>('public/ddragon/latest.json').patch

describe('Data Pipeline Contracts', () => {
  it('validates public/ddragon/latest.json', () => {
    const latest = readJson<{ patch: string; syncedAt: string }>('public/ddragon/latest.json')
    expect(latest.patch).toMatch(PATCH_VERSION_RE)
    expect(Number.isNaN(Date.parse(latest.syncedAt))).toBe(false)
  })

  it(`validates public/ddragon/${LATEST_PATCH}/championFull.json`, () => {
    const champFull = readJson<{
      type: string
      version: string
      data: Record<
        string,
        {
          id: string
          key: string
          name: string
          stats: unknown
          spells: unknown[]
          passive: unknown
        }
      >
    }>(`public/ddragon/${LATEST_PATCH}/championFull.json`)

    expect(champFull.type).toBe('champion')
    expect(champFull.version).toBe(LATEST_PATCH)
    const champions = Object.values(champFull.data)
    expect(champions.length).toBeGreaterThan(150)

    for (const champ of champions) {
      expect(typeof champ.id).toBe('string')
      expect(champ.id.length).toBeGreaterThan(0)
      expect(typeof champ.key).toBe('string')
      expect(typeof champ.name).toBe('string')
      expect(champ.stats).toBeTruthy()
      expect(Array.isArray(champ.spells)).toBe(true)
      expect(champ.spells.length).toBe(4)
      expect(champ.passive).toBeTruthy()
    }
  })

  it(`validates public/ddragon/${LATEST_PATCH}/item.json`, () => {
    const itemJson = readJson<{
      type: string
      version: string
      data: Record<string, { name: string; gold: { total: number }; stats: unknown }>
    }>(`public/ddragon/${LATEST_PATCH}/item.json`)

    expect(itemJson.type).toBe('item')
    expect(itemJson.version).toBe(LATEST_PATCH)
    const items = Object.values(itemJson.data)
    expect(items.length).toBeGreaterThan(100)

    for (const item of items) {
      expect(typeof item.name).toBe('string')
      expect(typeof item.gold?.total).toBe('number')
      expect(Number.isNaN(item.gold.total)).toBe(false)
      expect(item.stats).toBeTruthy()
    }
  })

  it(`validates public/ddragon/${LATEST_PATCH}/runesReforged.json`, () => {
    const runes = readJson<
      Array<{
        id: number
        key: string
        name: string
        slots: Array<{ runes: Array<{ id: number; key: string; name: string }> }>
      }>
    >(`public/ddragon/${LATEST_PATCH}/runesReforged.json`)

    expect(Array.isArray(runes)).toBe(true)
    expect(runes.length).toBe(5)

    for (const tree of runes) {
      expect(typeof tree.id).toBe('number')
      expect(typeof tree.key).toBe('string')
      expect(typeof tree.name).toBe('string')
      expect(Array.isArray(tree.slots)).toBe(true)
      expect(tree.slots.length).toBeGreaterThan(0)
      expect(Array.isArray(tree.slots[0]!.runes)).toBe(true)
      expect(tree.slots[0]!.runes.length).toBeGreaterThan(0)
    }
  })

  it('validates public/data/spellFormulas.json', () => {
    const formulas = readJson<
      Record<string, Record<string, Record<string, { base?: unknown[]; scalings?: unknown[] }>>>
    >('public/data/spellFormulas.json')

    const champKeys = Object.keys(formulas)
    expect(champKeys.length).toBeGreaterThan(150)

    for (const champKey of champKeys) {
      const entry = formulas[champKey]
      expect(entry).toBeTruthy()
      expect(typeof entry).toBe('object')
    }
  })

  it('validates public/data/championHudMap.json', () => {
    const hudMap = readJson<Record<string, { passive: string; spells: string[] }>>(
      'public/data/championHudMap.json',
    )

    const keys = Object.keys(hudMap)
    expect(keys.length).toBeGreaterThan(150)

    for (const key of keys) {
      const entry = hudMap[key]!
      expect(typeof entry.passive).toBe('string')
      expect(Array.isArray(entry.spells)).toBe(true)
      expect(entry.spells.length).toBe(4)
    }
  })
})

describe('Pipeline Script Smoke Tests (Offline / Temp Dir)', () => {
  it('runs scripts/diff-patch.cjs against temporary fixture files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'diff-patch-smoke-'))
    try {
      const oldFile = path.join(tmpDir, 'old.json')
      const newFile = path.join(tmpDir, 'new.json')
      const outFile = path.join(tmpDir, 'report.md')

      fs.writeFileSync(
        oldFile,
        JSON.stringify({
          Aatrox: {
            Q: {
              QDamage: { base: [10, 20, 30, 40, 50], scalings: [{ ratio: 0.6, stat: 'totalAd' }] },
            },
          },
        }),
      )

      fs.writeFileSync(
        newFile,
        JSON.stringify({
          Aatrox: {
            Q: {
              QDamage: { base: [15, 25, 35, 45, 55], scalings: [{ ratio: 0.6, stat: 'totalAd' }] },
            },
          },
        }),
      )

      const scriptPath = path.join(ROOT_DIR, 'scripts', 'diff-patch.cjs')
      const result = spawnSync(
        process.execPath,
        [
          scriptPath,
          '--old',
          oldFile,
          '--new',
          newFile,
          '--output',
          outFile,
          '--from-patch',
          LATEST_PATCH,
          '--to-patch',
          LATEST_PATCH,
        ],
        { cwd: ROOT_DIR, encoding: 'utf8', timeout: 15_000 },
      )

      expect(result.status).toBe(0)
      expect(fs.existsSync(outFile)).toBe(true)
      const report = fs.readFileSync(outFile, 'utf8')
      expect(report).toContain('Aatrox')
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('runs scripts/generate-spell-formulas.cjs in an isolated temporary workspace', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-formulas-smoke-'))
    try {
      const tmpScripts = path.join(tmpDir, 'scripts')
      const tmpDdragonPatch = path.join(tmpDir, 'public', 'ddragon', LATEST_PATCH)
      const tmpCdragonChamp = path.join(tmpDir, 'public', 'cdragon', 'champions', 'aatrox')

      fs.mkdirSync(tmpScripts, { recursive: true })
      fs.mkdirSync(tmpDdragonPatch, { recursive: true })
      fs.mkdirSync(tmpCdragonChamp, { recursive: true })

      fs.copyFileSync(
        path.join(ROOT_DIR, 'scripts', 'generate-spell-formulas.cjs'),
        path.join(tmpScripts, 'generate-spell-formulas.cjs'),
      )

      fs.writeFileSync(
        path.join(tmpDir, 'public', 'ddragon', 'latest.json'),
        JSON.stringify({ patch: LATEST_PATCH, syncedAt: '2026-11-27T00:00:00.000Z' }),
      )

      fs.writeFileSync(
        path.join(tmpDdragonPatch, 'championFull.json'),
        JSON.stringify({
          type: 'champion',
          version: LATEST_PATCH,
          data: {
            Aatrox: {
              id: 'Aatrox',
              key: '266',
              name: 'Aatrox',
              passive: { name: 'Deathbringer Stance', description: 'Deals bonus damage.' },
              spells: [
                {
                  id: 'AatroxQ',
                  name: 'The Darkin Blade',
                  tooltip: 'Deals {{ qdamage }} damage.',
                  effect: [null, [10, 20, 30, 40, 50]],
                  vars: [],
                },
                {
                  id: 'AatroxW',
                  name: 'Infernal Chains',
                  tooltip: 'Deals {{ wdamage }} damage.',
                  effect: [null, [30, 40, 50, 60, 70]],
                  vars: [],
                },
                { id: 'AatroxE', name: 'Umbral Dash', tooltip: 'Dashes.', effect: [], vars: [] },
                { id: 'AatroxR', name: 'World Ender', tooltip: 'Empowers.', effect: [], vars: [] },
              ],
            },
          },
        }),
      )

      fs.writeFileSync(path.join(tmpCdragonChamp, 'aatrox.bin.json'), JSON.stringify({}))

      const result = spawnSync(
        process.execPath,
        [path.join(tmpScripts, 'generate-spell-formulas.cjs'), '--patch', LATEST_PATCH],
        { cwd: tmpDir, encoding: 'utf8', timeout: 15_000 },
      )

      expect(result.status).toBe(0)
      const outputFile = path.join(tmpDir, 'public', 'data', 'spellFormulas.json')
      expect(fs.existsSync(outputFile)).toBe(true)
      const generated = JSON.parse(fs.readFileSync(outputFile, 'utf8'))
      expect(typeof generated).toBe('object')
      expect(generated).not.toBeNull()
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })
})
