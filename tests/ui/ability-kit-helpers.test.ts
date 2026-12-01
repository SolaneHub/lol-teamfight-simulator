import { describe, expect, it } from 'vitest'
import { calculateStats } from '@/engine/formulas/draftService'
import type { DraftSlot } from '@/types/draft'
import { interpolatePassiveDescription, interpolateSpellTooltip } from '@/utils/abilityKitHelpers'
import { loadChampionsData, loadItemsData } from '../helpers/ddragonFixture'

const champions = loadChampionsData()
const items = loadItemsData()

function buildStatsFor(championId: string, level = 11, itemIds: string[] = []) {
  const champion = champions[championId]
  if (!champion) {
    throw new Error(`Champion ${championId} not found in DDragon fixture`)
  }
  const equippedItems = itemIds.map((id) => {
    const item = items[id]
    if (!item) {
      throw new Error(`Item ${id} not found in DDragon fixture`)
    }
    return item
  })
  const slot: DraftSlot = {
    id: 1,
    side: 'blue',
    role: 'Mid',
    champion,
    level,
    items: equippedItems,
    primaryPath: null,
    primaryKeystone: null,
    primaryRune1: null,
    primaryRune2: null,
    primaryRune3: null,
    secondaryPath: null,
    secondaryRune1: null,
    secondaryRune2: null,
  }
  return {
    champion,
    stats: calculateStats(slot),
  }
}

describe('abilityKitHelpers integration & XSS safety', () => {
  it('resolves {{ ... }} placeholders without NaN or undefined across real champion spells', () => {
    const { champion, stats } = buildStatsFor('Lux', 11, ['3089']) // Rabadon's Deathcap (AP)
    for (const spell of champion.spells) {
      const html = interpolateSpellTooltip(spell, stats, 3)
      expect(html.length).toBeGreaterThan(0)
      expect(html).not.toMatch(/\{\{[^}]+\}\}/)
      expect(html).not.toContain('NaN')
      expect(html).not.toContain('undefined')
    }
  })

  it('reflects AP, AD, HP, and Heal & Shield Power scaling in spell tooltips', () => {
    // AP scaling (Lux E)
    const luxAp = buildStatsFor('Lux', 11, ['3089']) // Rabadon's Deathcap (AP)
    const luxEAp = interpolateSpellTooltip(luxAp.champion.spells[2], luxAp.stats, 5)
    expect(luxAp.stats?.ap.total).toBeGreaterThan(0)
    expect(luxEAp.length).toBeGreaterThan(0)
    expect(luxEAp).not.toContain('NaN')
    expect(luxEAp).not.toContain('undefined')

    // AD scaling (Zed Q)
    const zedAd = buildStatsFor('Zed', 11, ['3142']) // Youmuu's Ghostblade (AD)
    const zedQAd = interpolateSpellTooltip(zedAd.champion.spells[0], zedAd.stats, 5)
    expect(zedAd.stats?.ad.bonus).toBeGreaterThan(0)
    expect(zedQAd.length).toBeGreaterThan(0)
    expect(zedQAd).not.toContain('NaN')
    expect(zedQAd).not.toContain('undefined')

    // HP & Heal/Shield scaling (Soraka W, TahmKench Q)
    const soraka = buildStatsFor('Soraka', 11, ['3504']) // Ardent Censer (AP + HSP)
    const sorakaW = interpolateSpellTooltip(soraka.champion.spells[1], soraka.stats, 5)
    expect(soraka.stats?.healShieldPower.total).toBeGreaterThan(0)
    expect(sorakaW).not.toContain('NaN')
    expect(sorakaW).not.toContain('undefined')

    const tahm = buildStatsFor('TahmKench', 11, ['3083']) // Warmog's Armor (HP)
    const tahmQ = interpolateSpellTooltip(tahm.champion.spells[0], tahm.stats, 5)
    expect(tahm.stats?.hp.bonus).toBeGreaterThan(0)
    expect(tahmQ).not.toContain('NaN')
    expect(tahmQ).not.toContain('undefined')
  })

  it('applies distinct semantic styling for shield/heal vs damage tags', () => {
    const { champion, stats } = buildStatsFor('Lux', 11, ['3089'])
    // Lux W (Prismatic Barrier) is a shield, Lux E (Lucent Singularity) is magic damage
    const shieldHtml = interpolateSpellTooltip(champion.spells[1], stats, 3)
    const damageHtml = interpolateSpellTooltip(champion.spells[2], stats, 3)

    expect(shieldHtml).toContain('text-slate-100')
    expect(damageHtml).toContain('text-cyan-400')
  })

  it('interpolates passive descriptions with real stats without NaN or undefined', () => {
    for (const champId of ['Lux', 'Jhin', 'Darius', 'Orianna']) {
      const { champion, stats } = buildStatsFor(champId, 11)
      const passiveHtml = interpolatePassiveDescription(
        champion.passive,
        11,
        stats,
        champion.id,
        'Mid',
      )
      expect(passiveHtml.length).toBeGreaterThan(0)
      expect(passiveHtml).not.toContain('NaN')
      expect(passiveHtml).not.toContain('undefined')
    }
  })

  it('neutralizes XSS payloads (<script>, onerror=, javascript:) in both spell and passive outputs', () => {
    const { stats } = buildStatsFor('Lux', 11)
    const xssPayload =
      '<script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a>'

    const spellHtml = interpolateSpellTooltip(
      {
        id: 'TestSpell',
        name: 'Test',
        description: xssPayload,
        tooltip: xssPayload,
      },
      stats,
      1,
    )
    expect(spellHtml).not.toContain('<script')
    expect(spellHtml).not.toContain('<img')
    expect(spellHtml).not.toContain('<a ')
    expect(spellHtml).not.toMatch(/<[^>]+onerror=/i)
    expect(spellHtml).not.toMatch(/<[^>]+href="javascript:/i)

    const passiveHtml = interpolatePassiveDescription(
      {
        name: 'TestPassive',
        description: xssPayload,
      },
      11,
      stats,
      'Lux',
      'Mid',
    )
    expect(passiveHtml).not.toContain('<script')
    expect(passiveHtml).not.toContain('<img')
    expect(passiveHtml).not.toContain('<a ')
    expect(passiveHtml).not.toMatch(/<[^>]+onerror=/i)
    expect(passiveHtml).not.toMatch(/<[^>]+href="javascript:/i)
  })
})
