import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  mapItem,
  parseItemStatsFromDescription,
  parseStatsFromDescription,
} from '@/data/itemService'
import { loadItemsData } from '../helpers/ddragonFixture'

const STATS_BLOCK_RE = /<stats>([\s\S]*?)<\/stats>/iu
const ATTENTION_STAT_RE = /<attention>\s*([+-\d%.]+)\s*%?<\/attention>\s*([^<]+)/i

/**
 * Structural patch-safe filter for non-`<attention>` lines in CDragon `items.json`.
 * Wooglet's Witchcap (Arena item 228002) wraps its Ornn-upgraded stats in `<ornnBonus>` tags.
 */
const ARENA_ORNN_BONUS_LINE_RE = /^<ornnBonus>[\s\d.+-]+<\/ornnBonus>\s+\S+/i

function isAllowedNonAttentionLine(itemId: unknown, trimmedLine: string): boolean {
  return itemId === 228002 && ARENA_ORNN_BONUS_LINE_RE.test(trimmedLine)
}

describe('Item Stat Extraction', () => {
  it('should parse stats correctly and detect any unparsed lines inside <stats> tags', () => {
    const itemsPath = path.resolve(__dirname, '../../public/cdragon/items/items.json')
    const itemsData = JSON.parse(fs.readFileSync(itemsPath, 'utf8'))

    const unparsedLines: string[] = []

    for (const item of itemsData as Record<string, unknown>[]) {
      if (!item['inStore'] && (item['id'] as number) > 10_000) {
        continue
      }
      const desc = (item['description'] as string) || ''
      if (!desc.includes('<stats>')) {
        continue
      }

      parseItemStatsFromDescription(desc)
      parseStatsFromDescription(desc)

      const statsMatch = desc.match(STATS_BLOCK_RE)
      if (statsMatch?.[1]) {
        const lines = statsMatch[1].split('<br>')
        for (const line of lines) {
          const trimmedLine = line.trim()
          if (!trimmedLine) {
            continue
          }
          const m = line.match(ATTENTION_STAT_RE)
          if (!m) {
            if (!isAllowedNonAttentionLine(item['id'], trimmedLine)) {
              unparsedLines.push(`Item: ${item['id']} (${item['name']}) => "${trimmedLine}"`)
            }
          }
        }
      }
    }

    expect(itemsData.length).toBeGreaterThan(0)
    expect(unparsedLines).toEqual([])
  })

  it('maps Void Staff (3135) from real DDragon data with 40% Magic Penetration', () => {
    const items = loadItemsData()
    const rawVoidStaff = items['3135']
    expect(rawVoidStaff).toBeDefined()

    const mapped = mapItem('3135', rawVoidStaff as unknown as Record<string, unknown>)
    expect(mapped.id).toBe('3135')
    expect(mapped.name).toBe('Void Staff')
    expect(mapped.stats.rPercentMagicPenetrationMod).toBeCloseTo(0.4, 5)
    expect(parseStatsFromDescription(mapped.description).magicPenPercent).toBe(40)
  })
})
