/**
 * Registry of champions with verified combat mechanics, custom spell formulas,
 * dynamic HP/execute scaling, or dedicated test suites.
 */
export const IMPLEMENTED_CHAMPION_IDS: ReadonlySet<string> = new Set([
  'Seraphine',
  'Aatrox',
  'JarvanIV',
  'Darius',
  'Garen',
  'Veigar',
  'Jinx',
  'Akali',
  'Riven',
  'Brand',
  'Teemo',
  'Cassiopeia',
  'Twitch',
  'Malzahar',
  'Ahri',
  'Malphite',
  'Zed',
  'Thresh',
  'Vayne',
  'KogMaw',
  'Syndra',
  'Fiora',
  'Khazix',
  'Kaisa',
])

/**
 * Check if a champion has custom combat logic, verified spell formulas or test coverage.
 */
export function isChampionImplemented(champId?: string | null): boolean {
  if (!champId) {
    return false
  }
  return IMPLEMENTED_CHAMPION_IDS.has(champId)
}
