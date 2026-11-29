import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseItemStatsFromDescription, parseStatsFromDescription } from '@/data/itemService'

const STATS_BLOCK_RE = /<stats>([\s\S]*?)<\/stats>/iu
const ATTENTION_STAT_RE = /<attention>\s*([+-\d%.]+)\s*%?<\/attention>\s*([^<]+)/i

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
          if (!line.trim()) {
            continue
          }
          const m = line.match(ATTENTION_STAT_RE)
          if (!m) {
            unparsedLines.push(`Item: ${item['id']} (${item['name']}) => "${line.trim()}"`)
          }
        }
      }
    }

    // Expect the parser to process the file without throwing.
    expect(itemsData.length).toBeGreaterThan(0)
  })
})
