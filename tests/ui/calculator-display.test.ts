import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  IMPLEMENTED_CHAMPION_IDS,
  isChampionImplemented,
} from '@/engine/formulas/championStatusService'
import { useDDragonStore } from '@/stores/ddragon'
import { getBadgeDisplay, getDoTIconUrl } from '@/utils/calculatorDisplay'
import { getLatestPatch } from '../helpers/ddragonFixture'

const NEW_CHAMPION_IDS = ['Vayne', 'KogMaw', 'Syndra', 'Fiora', 'Khazix', 'Kaisa'] as const

describe('championStatusService & calculatorDisplay integration', () => {
  const latestPatch = getLatestPatch()

  beforeEach(() => {
    setActivePinia(createPinia())
    const ddragon = useDDragonStore()
    ddragon.latestPatchVersion = latestPatch
  })

  it('registers all 6 newly implemented champions in IMPLEMENTED_CHAMPION_IDS (24 total)', () => {
    expect(IMPLEMENTED_CHAMPION_IDS.size).toBe(24)
    for (const id of NEW_CHAMPION_IDS) {
      expect(isChampionImplemented(id)).toBe(true)
    }
  })

  it('maps every new champion combat badge to a valid DDragon URL using the active patch', () => {
    const cases: Array<{ badge: string; expectedIcon: string; expectedLabel: string }> = [
      {
        badge: '🏹 Tumble',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/VayneTumble.png`,
        expectedLabel: 'Tumble',
      },
      {
        badge: '⚡ Silver Bolts',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/VayneSilveredBolts.png`,
        expectedLabel: 'Silver Bolts',
      },
      {
        badge: '🌙 Final Hour (+35 AD, 8s)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/VayneInquisition.png`,
        expectedLabel: 'Final Hour (+35 AD, 8s)',
      },
      {
        badge: '🧪 Caustic Shred (-25%)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/KogMawQ.png`,
        expectedLabel: 'Caustic Shred (-25%)',
      },
      {
        badge: '☣️ Bio-Arcane (6% Max HP, 8s)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/KogMawBioArcaneBarrage.png`,
        expectedLabel: 'Bio-Arcane (6% Max HP, 8s)',
      },
      {
        badge: '🟣 Plasma Rupture',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/passive/Kaisa_Passive.png`,
        expectedLabel: 'Plasma Rupture',
      },
      {
        badge: '🛡️ Killer Instinct (+250 Shield, 2s)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/KaisaR.png`,
        expectedLabel: 'Killer Instinct (+250 Shield, 2s)',
      },
      {
        badge: '⚔️ Vital',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/passive/Fiora_P.png`,
        expectedLabel: 'Vital',
      },
      {
        badge: '🌹 Grand Challenge (3 left)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/FioraR.png`,
        expectedLabel: 'Grand Challenge (3 left)',
      },
      {
        badge: '🪲 Unseen Threat',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/passive/Khazix_P.png`,
        expectedLabel: 'Unseen Threat',
      },
      {
        badge: '🟣 Isolated Q',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/KhazixQ.png`,
        expectedLabel: 'Isolated Q',
      },
      {
        badge: '🔮 Unleashed Power (5x)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/SyndraR.png`,
        expectedLabel: 'Unleashed Power (5x)',
      },
      {
        badge: '🪨 Thunderclap',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/Obduracy.png`,
        expectedLabel: 'Thunderclap',
      },
      {
        badge: '🏮 Dark Passage',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/ThreshW.png`,
        expectedLabel: 'Dark Passage',
      },
      {
        badge: '⛓️ Flay Passive',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/ThreshE.png`,
        expectedLabel: 'Flay Passive',
      },
      {
        badge: '⚔️ Broken Wings (Q1)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/RivenTriCleave.png`,
        expectedLabel: 'Broken Wings (Q1)',
      },
      {
        badge: '🗡️ Blade of the Exile',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/RivenFengShuiEngine.png`,
        expectedLabel: 'Blade of the Exile',
      },
      {
        badge: "🌀 Assassin's Mark",
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/passive/Akali_P.png`,
        expectedLabel: "Assassin's Mark",
      },
      {
        badge: '🥷 Shuriken Flip E2',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/AkaliE.png`,
        expectedLabel: 'Shuriken Flip E2',
      },
      {
        badge: '👤 Living Shadow',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/ZedW.png`,
        expectedLabel: 'Living Shadow',
      },
      {
        badge: '🥷 Shadow Q',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/ZedQ.png`,
        expectedLabel: 'Shadow Q',
      },
      {
        badge: '🥷 Shadow E',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/ZedE.png`,
        expectedLabel: 'Shadow E',
      },
      {
        badge: '🔥 Conflagration Spread',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/BrandE.png`,
        expectedLabel: 'Conflagration Spread',
      },
      {
        badge: '☄️ Pyroclasm Bounce',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/BrandR.png`,
        expectedLabel: 'Pyroclasm Bounce',
      },
      {
        badge: '👾 Void Swarm (2x)',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/MalzaharW.png`,
        expectedLabel: 'Void Swarm (2x)',
      },
      {
        badge: '🟣 Null Zone',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/MalzaharR.png`,
        expectedLabel: 'Null Zone',
      },
      {
        badge: '🍄 Noxious Trap',
        expectedIcon: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/TeemoR.png`,
        expectedLabel: 'Noxious Trap',
      },
    ]

    for (const c of cases) {
      const display = getBadgeDisplay(c.badge)
      expect(display.iconUrl).toBe(c.expectedIcon)
      expect(display.label).toBe(c.expectedLabel)
    }
  })

  it('maps teemo_shroom and malzahar_null_zone DoT types to DDragon URLs using the active patch', () => {
    expect(getDoTIconUrl({ type: 'teemo_shroom', name: 'Noxious Trap' })).toBe(
      `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/TeemoR.png`,
    )
    expect(getDoTIconUrl({ type: 'malzahar_null_zone', name: 'Null Zone' })).toBe(
      `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/img/spell/MalzaharR.png`,
    )
  })
})
