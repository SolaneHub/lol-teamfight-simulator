/**
 * Static curated champion profiles, roster IDs, and chart curve colors
 * for the Echoes of Helia Study Lab.
 */

export interface CuratedHeliaSpec {
  spellIdx: 0 | 1 | 2 | 3 | null
  canTriggerNatively?: boolean
  canTriggerWithAery?: boolean
  overrideRankCds?: [number, number, number, number, number]
  aaUptime?: number
  pokeReliability: number
  kitNote: string
}

export const CURATED_HELIA_CHAMPIONS: Record<string, CuratedHeliaSpec> = {
  Sona: {
    spellIdx: 1,
    overrideRankCds: [10, 9, 8, 7, 6.2],
    pokeReliability: 0.95,
    kitNote: 'Auto-targeted Q + frequent W aura shields make Sona a premier Helia user.',
  },
  Nami: {
    spellIdx: 1,
    pokeReliability: 0.95,
    kitNote:
      'W bounces deal damage and heal in one cast; E procs on allies also grant Soul Charges.',
  },
  Milio: {
    spellIdx: 2,
    overrideRankCds: [9, 8, 7, 6.5, 6],
    pokeReliability: 0.92,
    kitNote: 'Passive burn on shielded/empowered allies generates safe pre-mitigation damage.',
  },
  Karma: {
    spellIdx: 2,
    pokeReliability: 0.9,
    kitNote: 'High Q/RQ poke DPS paired with low-CD E shield produces strong early/mid HPS.',
  },
  Senna: {
    spellIdx: 0,
    overrideRankCds: [11, 10, 9, 8, 7.5],
    aaUptime: 0.85,
    pokeReliability: 0.9,
    kitNote:
      '600+ range AAs rapidly stack Soul Charges and reduce Q cooldown for high-value procs.',
  },
  Ivern: {
    spellIdx: 2,
    pokeReliability: 0.85,
    kitNote: 'Low-CD E shield + Daisy/W on-hit damage cycles Soul Charges reliably.',
  },
  Lulu: {
    spellIdx: 2,
    pokeReliability: 0.8,
    kitNote: 'Reliable E shield cadence, though E is often held defensively rather than poked.',
  },
  Soraka: {
    spellIdx: 1,
    pokeReliability: 0.7,
    kitNote: 'W scales from 6s (Rank 1) down to 2s (Rank 5), rewarding Q poke uptime.',
  },
  Janna: {
    spellIdx: 2,
    pokeReliability: 0.65,
    kitNote:
      'Moderate W poke and longer E cooldown (16s→12s); often prefers Moonstone or Redemption.',
  },
  Seraphine: {
    spellIdx: 1,
    pokeReliability: 0.88,
    kitNote: 'High Q/E poke DPS, but 22s base W cooldown causes heavy Soul Charge overcap.',
  },
  Lux: {
    spellIdx: 1,
    pokeReliability: 0.85,
    kitNote: 'High burst/poke easily overcaps charges before W can discharge them.',
  },
  Yuumi: {
    spellIdx: 2,
    pokeReliability: 0.72,
    kitNote: 'Safe Q poke while attached, but lower pre-mitigation DPS limits charge fill.',
  },
  Renata: {
    spellIdx: 2,
    pokeReliability: 0.72,
    kitNote: 'E shields allies while poking, but moderate cooldowns limit sustained HPS.',
  },
  Taric: {
    spellIdx: 0,
    overrideRankCds: [4.5, 4, 3.5, 3, 3],
    pokeReliability: 0.52,
    kitNote: 'Spammable Q heal in melee skirmishes, but 150 range severely limits poke uptime.',
  },
  Rakan: {
    spellIdx: 2,
    overrideRankCds: [16, 14.5, 13, 12, 11],
    pokeReliability: 0.55,
    kitNote: 'Short 300 range and engage-focused kit make consistent poke cycling difficult.',
  },
  Bard: {
    spellIdx: 1,
    overrideRankCds: [16, 15, 14, 13, 12],
    aaUptime: 0.65,
    pokeReliability: 0.8,
    kitNote: 'Strong meep poke damage, but slow W shrine charge rate limits proc frequency.',
  },
  Orianna: {
    spellIdx: 2,
    pokeReliability: 0.88,
    kitNote: 'High Q/W poke DPS with E shield; viable in support setups but competes with full AP.',
  },
  Kayle: {
    spellIdx: 1,
    aaUptime: 0.7,
    pokeReliability: 0.75,
    kitNote: 'Long W cooldown (15s) causes overcap; scales far better with carry items.',
  },
  Nidalee: {
    spellIdx: 2,
    pokeReliability: 0.75,
    kitNote: 'Long-range spear poke + E heal, but 12s E cooldown limits fight HPS.',
  },
  Morgana: {
    spellIdx: 2,
    pokeReliability: 0.78,
    kitNote: 'Black Shield has a very long cooldown (26s→16s), severely throttling Helia procs.',
  },
  Annie: {
    spellIdx: 2,
    overrideRankCds: [10, 10, 10, 10, 10],
    pokeReliability: 0.85,
    kitNote:
      '625 range + point-and-click Q and E ally shield/reflect reliably charge Helia, though 10s E CD overcaps easily.',
  },
  Fiddlesticks: {
    spellIdx: null,
    canTriggerNatively: false,
    canTriggerWithAery: false,
    pokeReliability: 0.72,
    kitNote:
      'High AoE drain/poke DPS (Q/W/E), but no ally heal, shield, or buff — requires Diadem of Songs to discharge Helia.',
  },
  Mel: {
    spellIdx: 1,
    overrideRankCds: [30, 28.5, 27, 25.5, 24],
    pokeReliability: 0.88,
    kitNote:
      'High Q/E/passive poke DPS with ally-shielding W (Rebuttal), but 30s→24s W CD heavily overcaps without Diadem of Songs.',
  },
  Zilean: {
    spellIdx: 2,
    canTriggerNatively: false,
    canTriggerWithAery: true,
    overrideRankCds: [15, 15, 15, 15, 15],
    pokeReliability: 0.78,
    kitNote:
      'No native heal/shield on E, but Summon Aery turns W-reset Time Warp into frequent procs alongside double-bomb Q poke.',
  },
}

export const HELIA_CURATED_CHAMPION_IDS = [
  'Sona',
  'Nami',
  'Milio',
  'Karma',
  'Senna',
  'Ivern',
  'Lulu',
  'Soraka',
  'Janna',
  'Seraphine',
  'Lux',
  'Yuumi',
  'Renata',
  'Taric',
  'Rakan',
  'Bard',
  'Orianna',
  'Kayle',
  'Nidalee',
  'Morgana',
  'Annie',
  'Fiddlesticks',
  'Mel',
  'Zilean',
] as const

export const CHAMPION_CURVE_COLORS: Record<string, string> = {
  Sona: '#38bdf8',
  Nami: '#2dd4bf',
  Milio: '#fb923c',
  Karma: '#34d399',
  Senna: '#a78bfa',
  Ivern: '#4ade80',
  Lulu: '#e879f9',
  Soraka: '#facc15',
  Janna: '#67e8f9',
  Seraphine: '#f472b6',
  Lux: '#fde047',
  Yuumi: '#c084fc',
  Renata: '#fb7185',
  Taric: '#60a5fa',
  Rakan: '#f97316',
  Bard: '#fbbf24',
  Orianna: '#818cf8',
  Kayle: '#fcd34d',
  Nidalee: '#a3e635',
  Morgana: '#a855f7',
  Annie: '#ef4444',
  Fiddlesticks: '#b45309',
  Mel: '#eab308',
  Zilean: '#06b6d4',
}

export const FALLBACK_CURVE_PALETTE = [
  '#22d3ee',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
  '#60a5fa',
  '#fb923c',
  '#4ade80',
  '#e879f9',
  '#38bdf8',
  '#facc15',
]

export function getHeliaChampionColor(championId: string): string {
  const color = CHAMPION_CURVE_COLORS[championId]
  if (color) {
    return color
  }
  let hash = 0
  for (let i = 0; i < championId.length; i++) {
    hash = (hash * 31 + championId.charCodeAt(i)) >>> 0
  }
  return FALLBACK_CURVE_PALETTE[hash % FALLBACK_CURVE_PALETTE.length] ?? '#facc15'
}
