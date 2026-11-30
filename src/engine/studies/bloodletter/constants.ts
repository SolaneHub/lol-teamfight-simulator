import type { Champion } from '@/types/champions'

/**
 * Bloodletter's Curse (Item 8010 — Patch 16.23.1 DDragon):
 * Stats: 65 Ability Power, 400 Health, 15 Ability Haste (2900g).
 * UNIQUE Passive — Vile Decay:
 * Dealing magic damage with abilities or passives to champions reduces their Magic Resist
 * by 7.5% for 6 seconds, stacking up to 4 times (30% total MR shred, team-wide).
 *
 * Compared against:
 * - Void Staff (3135): 95 AP, 40% personal Magic Penetration (3000g)
 * - Cryptbloom (3137): 75 AP, 30% personal Magic Penetration, 20 AH (3000g)
 */
export const BLOODLETTER_SHRED_PER_STACK = 0.075
export const BLOODLETTER_MAX_STACKS = 4
export const BLOODLETTER_MAX_SHRED = BLOODLETTER_SHRED_PER_STACK * BLOODLETTER_MAX_STACKS // 0.30
export const BLOODLETTER_AP = 65
export const BLOODLETTER_HP = 400
export const BLOODLETTER_AH = 15

export const VOID_STAFF_AP = 95
export const VOID_STAFF_PEN = 0.4

export const CRYPTBLOOM_AP = 75
export const CRYPTBLOOM_PEN = 0.3
export const CRYPTBLOOM_AH = 20

export const BLOODLETTER_MIN_MR = 30
export const BLOODLETTER_MAX_MR = 260

export interface BloodletterSynergies {
  liandrysTorment: boolean
  blackfireTorch: boolean
  abyssalMask: boolean
  shadowflame: boolean
  sorcerersShoes: boolean
}

export const DEFAULT_BLOODLETTER_SYNERGIES: BloodletterSynergies = {
  liandrysTorment: false,
  blackfireTorch: false,
  abyssalMask: false,
  shadowflame: false,
  sorcerersShoes: true,
}

export interface BloodletterBuildStats {
  bonusAp: number
  bonusHp: number
  bonusAh: number
  flatMagicPen: number
  abyssalAmpMult: number
  burnTickRateBonus: number
}

export function computeBloodletterBuildStats(
  synergies: BloodletterSynergies = DEFAULT_BLOODLETTER_SYNERGIES,
): BloodletterBuildStats {
  let bonusAp = BLOODLETTER_AP
  let bonusHp = BLOODLETTER_HP
  let bonusAh = BLOODLETTER_AH
  let flatMagicPen = 0
  let burnTickRateBonus = 0

  if (synergies.liandrysTorment) {
    bonusAp += 60
    bonusHp += 300
    burnTickRateBonus += 0.45 // Burn sustains Vile Decay duration & ticks
  }
  if (synergies.blackfireTorch) {
    bonusAp += 80
    bonusAh += 20
    burnTickRateBonus += 0.45
  }
  if (synergies.abyssalMask) {
    bonusHp += 350
    bonusAh += 15
  }
  if (synergies.shadowflame) {
    bonusAp += 110
    flatMagicPen += 15
  }
  if (synergies.sorcerersShoes) {
    flatMagicPen += 12
  }

  return {
    bonusAp,
    bonusHp,
    bonusAh,
    flatMagicPen,
    abyssalAmpMult: synergies.abyssalMask ? 1.12 : 1.0,
    burnTickRateBonus,
  }
}

export type BloodletterRole = 'frontline_aura' | 'backline_dot' | 'backline_burst'

export interface BloodletterRoleConfig {
  id: BloodletterRole
  label: string
  examples: string
  defaultStackRatePerSec: number
  allyShredCoverage: number // Fraction of allied magic dmg landing after your shred
  hpUtilityWeight: number // How valuable +400 HP is for this archetype
}

export const BLOODLETTER_ROLE_CONFIGS: Record<BloodletterRole, BloodletterRoleConfig> = {
  frontline_aura: {
    id: 'frontline_aura',
    label: 'Frontline / Aura',
    examples: 'Amumu, Swain, Rumble, Lillia',
    defaultStackRatePerSec: 3.5,
    allyShredCoverage: 1.0,
    hpUtilityWeight: 1.0,
  },
  backline_dot: {
    id: 'backline_dot',
    label: 'Backline DoT',
    examples: 'Brand, Zyra, Malzahar, Mel',
    defaultStackRatePerSec: 3.2,
    allyShredCoverage: 0.85,
    hpUtilityWeight: 0.6,
  },
  backline_burst: {
    id: 'backline_burst',
    label: 'Backline Burst',
    examples: 'Lux, Syndra, Ahri, Annie',
    defaultStackRatePerSec: 1.5,
    allyShredCoverage: 0.6,
    hpUtilityWeight: 0.4,
  },
}

export interface BloodletterChampionProfile {
  championId: string
  championName: string
  role: BloodletterRole
  stackRatePerSec: number // How fast Vile Decay stacks apply (ticks/sec)
  apBruiserFit: number // 0.3..1.0 value of +400 HP & +15 AH
  aoeShredReliability: number // 0.3..1.0 ability to shred multiple targets safely
  baseRotationMagicDmg: number
  kitNote: string
}

interface CuratedBloodletterSpec {
  role: BloodletterRole
  stackRatePerSec: number
  apBruiserFit: number
  aoeShredReliability: number
  baseRotationMagicDmg: number
  kitNote: string
}

const FRONTLINE_AURA_IDS = new Set([
  'Amumu',
  'Swain',
  'Singed',
  'Mordekaiser',
  'Lillia',
  'Rumble',
  'Gwen',
  'Diana',
  'Sylas',
  'Fiddlesticks',
  'Vladimir',
])

const BACKLINE_BURST_IDS = new Set(['Annie', 'Lux', 'Syndra', 'Ahri'])

function inferCuratedRole(championId: string): BloodletterRole {
  if (FRONTLINE_AURA_IDS.has(championId)) {
    return 'frontline_aura'
  }
  if (BACKLINE_BURST_IDS.has(championId)) {
    return 'backline_burst'
  }
  return 'backline_dot'
}

const CURATED_BLOODLETTER_CHAMPIONS: Record<string, Omit<CuratedBloodletterSpec, 'role'>> = {
  Brand: {
    stackRatePerSec: 3.8,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.96,
    baseRotationMagicDmg: 1050,
    kitNote: 'Blaze passive + AoE spells stack 30% MR shred on entire enemy team almost instantly.',
  },
  Lillia: {
    stackRatePerSec: 3.5,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 950,
    kitNote: 'Dream-Laden Bough burn + Q skirmishing make Lillia a premier AP bruiser shredder.',
  },
  Mordekaiser: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.98,
    aoeShredReliability: 0.85,
    baseRotationMagicDmg: 980,
    kitNote:
      'Darkness Rise passive aura ticks rapidly while +400 HP & 15 AH synergize with W shield.',
  },
  Rumble: {
    stackRatePerSec: 4.2,
    apBruiserFit: 0.94,
    aoeShredReliability: 0.96,
    baseRotationMagicDmg: 1120,
    kitNote: 'Flamespitter (Q) hits 12 ticks in 3s — instant 4 stacks across frontline & backline.',
  },
  Swain: {
    stackRatePerSec: 3.3,
    apBruiserFit: 0.98,
    aoeShredReliability: 0.95,
    baseRotationMagicDmg: 920,
    kitNote: 'Demonic Ascension aura shreds every nearby enemy while scaling with +400 HP.',
  },
  Cassiopeia: {
    stackRatePerSec: 3.6,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 1150,
    kitNote: 'Poison DoTs + 0.75s Twin Fang (E) hit 4 stacks in ~1s with massive sustained DPS.',
  },
  Zyra: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.82,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 940,
    kitNote: 'Plant attacks rapidly apply Vile Decay from safe range across choke points.',
  },
  Malzahar: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.84,
    aoeShredReliability: 0.84,
    baseRotationMagicDmg: 980,
    kitNote: 'Malefic Visions (E) + Voidlings easily sustain 4 stacks on frontline targets.',
  },
  Singed: {
    stackRatePerSec: 3.6,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.95,
    baseRotationMagicDmg: 820,
    kitNote: 'Poison Trail blankets the entire teamfight in 30% MR shred while loving the 400 HP.',
  },
  Morgana: {
    stackRatePerSec: 3.1,
    apBruiserFit: 0.85,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 860,
    kitNote: 'Tormented Shadow (W) ticks every 0.5s, quickly shredding MR for allied AP carries.',
  },
  Amumu: {
    stackRatePerSec: 3.3,
    apBruiserFit: 0.96,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 760,
    kitNote:
      'Despair (W) aura + Cursed Touch true-damage amp double-dip with Bloodletter MR shred.',
  },
  Gwen: {
    stackRatePerSec: 3.0,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 1100,
    kitNote:
      'Snip Snip (Q) multi-hits stack Vile Decay fast, though Riftmaker/Void compete in solo carry.',
  },
  AurelionSol: {
    stackRatePerSec: 3.8,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 1080,
    kitNote: 'Breath of Light (Q) channels rapid magic ticks, hitting 4 stacks in under 1 second.',
  },
  Karthus: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.78,
    aoeShredReliability: 0.92,
    baseRotationMagicDmg: 1120,
    kitNote:
      'Defile (E) + Lay Waste (Q) shred MR rapidly, though glass-cannon builds often prefer Void Staff.',
  },
  Fiddlesticks: {
    stackRatePerSec: 3.5,
    apBruiserFit: 0.88,
    aoeShredReliability: 0.94,
    baseRotationMagicDmg: 1020,
    kitNote:
      'Crowstorm (R) + Bountiful Harvest (W) apply instant AoE shred across clustered teams.',
  },
  Mel: {
    stackRatePerSec: 3.4,
    apBruiserFit: 0.76,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 960,
    kitNote: 'Radiant Barrage (Q) volley + Solar Snare DoT rapidly apply 4 stacks from long range.',
  },
  Kayle: {
    stackRatePerSec: 2.6,
    apBruiserFit: 0.72,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 1040,
    kitNote:
      'Lv 11+ Exalted waves stack Vile Decay in AoE, though Void Staff maximizes personal hypercarry DPS.',
  },
  Azir: {
    stackRatePerSec: 2.8,
    apBruiserFit: 0.78,
    aoeShredReliability: 0.88,
    baseRotationMagicDmg: 1020,
    kitNote: 'Sand Soldier AAs shred AoE targets cleanly in front-to-back teamfights.',
  },
  Diana: {
    stackRatePerSec: 2.4,
    apBruiserFit: 0.92,
    aoeShredReliability: 0.84,
    baseRotationMagicDmg: 940,
    kitNote:
      'Bruiser Diana loves the 400 HP + 15 AH, stacking with Q/W orbs/Passive in extended skirmishes.',
  },
  Teemo: {
    stackRatePerSec: 2.9,
    apBruiserFit: 0.74,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 880,
    kitNote:
      'Toxic Shot & Noxious Trap shrooms reliably keep Vile Decay stacked on enemy frontline.',
  },
  Heimerdinger: {
    stackRatePerSec: 3.2,
    apBruiserFit: 0.8,
    aoeShredReliability: 0.86,
    baseRotationMagicDmg: 960,
    kitNote: 'Turret attacks + W rockets continuously maintain 4 stacks inside objective zones.',
  },
  Annie: {
    stackRatePerSec: 2.3,
    apBruiserFit: 0.82,
    aoeShredReliability: 0.8,
    baseRotationMagicDmg: 920,
    kitNote:
      'Tibbers burn aura + Q/W combo stack Vile Decay well in skirmishes; burst builds prefer Void Staff.',
  },
  Vladimir: {
    stackRatePerSec: 2.0,
    apBruiserFit: 0.95,
    aoeShredReliability: 0.82,
    baseRotationMagicDmg: 980,
    kitNote:
      'Crimson Pact converts +400 HP into extra AP, though slower spell cadence delays 4-stack ramp.',
  },
  Sylas: {
    stackRatePerSec: 2.2,
    apBruiserFit: 0.94,
    aoeShredReliability: 0.76,
    baseRotationMagicDmg: 960,
    kitNote:
      'Petricite Burst + W/E brawling fits the HP/AH profile, best when paired with another AP carry.',
  },
  Lux: {
    stackRatePerSec: 1.45,
    apBruiserFit: 0.42,
    aoeShredReliability: 0.62,
    baseRotationMagicDmg: 1080,
    kitNote:
      'Backline burst mage — dumps Q/E/R before reaching 4 stacks; Void Staff or Cryptbloom strongly outperform.',
  },
  Syndra: {
    stackRatePerSec: 1.6,
    apBruiserFit: 0.45,
    aoeShredReliability: 0.65,
    baseRotationMagicDmg: 1120,
    kitNote:
      'Backline burst carry — wants Void Staff for one-shot burst or Cryptbloom for +20 AH & utility.',
  },
  Ahri: {
    stackRatePerSec: 1.85,
    apBruiserFit: 0.55,
    aoeShredReliability: 0.68,
    baseRotationMagicDmg: 960,
    kitNote:
      'Skirmishing backline mage — Cryptbloom (+20 AH + Heal Nova) or Void Staff usually beat Bloodletter.',
  },
}

export const BLOODLETTER_CURATED_CHAMPION_IDS = Object.keys(
  CURATED_BLOODLETTER_CHAMPIONS,
) as readonly string[]

const BLOODLETTER_COLORS: Record<string, string> = {
  Brand: '#f97316',
  Lillia: '#f472b6',
  Mordekaiser: '#14b8a6',
  Rumble: '#ef4444',
  Swain: '#dc2626',
  Cassiopeia: '#22c55e',
  Zyra: '#ec4899',
  Malzahar: '#a855f7',
  Singed: '#84cc16',
  Morgana: '#8b5cf6',
  Amumu: '#10b981',
  Gwen: '#38bdf8',
  AurelionSol: '#60a5fa',
  Karthus: '#06b6d4',
  Fiddlesticks: '#d97706',
  Mel: '#eab308',
  Kayle: '#facc15',
  Azir: '#fbbf24',
  Diana: '#818cf8',
  Teemo: '#4ade80',
  Heimerdinger: '#fb923c',
  Annie: '#fb7185',
  Vladimir: '#e11d48',
  Sylas: '#6366f1',
}

export function getBloodletterChampionColor(championId: string): string {
  return BLOODLETTER_COLORS[championId] ?? '#f43f5e'
}

export function filterBloodletterChampions(allChampions: Champion[]): Champion[] {
  const set = new Set<string>(BLOODLETTER_CURATED_CHAMPION_IDS)
  return allChampions.filter((c) => set.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
}

export function extractBloodletterChampionProfile(champion: Champion): BloodletterChampionProfile {
  const curated = CURATED_BLOODLETTER_CHAMPIONS[champion.id]
  if (curated) {
    return {
      championId: champion.id,
      championName: champion.name,
      role: inferCuratedRole(champion.id),
      ...curated,
    }
  }
  return {
    championId: champion.id,
    championName: champion.name,
    role: 'backline_burst',
    stackRatePerSec: 1.7,
    apBruiserFit: 0.55,
    aoeShredReliability: 0.62,
    baseRotationMagicDmg: 850,
    kitNote:
      'Standard magic damage profile; slower Vile Decay ramp than frontline aura or DoT specialists.',
  }
}
