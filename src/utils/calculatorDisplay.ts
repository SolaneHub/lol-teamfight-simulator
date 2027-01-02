import { useDDragonStore } from '@/stores/ddragon'

export interface CalculatorSlotStats {
  ad: number
  baseAd: number
  ap: number
  as: number
  baseAp: number
  blackfireBonusAp: number
  mana: number
  hp: number
  armor: number
  mr: number
  crit: number
  lethality: number
  armorPen: number
  magicPenFlat: number
  magicPenPercent: number
  abilityHaste: number
  tenacity: number
  adaptiveType: 'AD' | 'AP'
}

interface BadgeRule {
  matches: readonly string[]
  icon: string
  label?: string
  isDdragonPatch?: boolean
}

const BADGE_RULES: readonly BadgeRule[] = [
  { matches: ["Wit's End"], icon: 'cdragon/items/icons/3091_fighter_t3_witsend.png' },
  { matches: ["Serpent's Fang"], icon: 'cdragon/items/icons/6695_assassin_t3_serpentsfang.png' },
  { matches: ['Lifeline'], icon: 'cdragon/items/icons/3048_mage_t3_seraphsembrace.png' },
  { matches: ['Cryptbloom'], icon: 'cdragon/items/icons/3137_cryptbloom.png' },
  { matches: ['Banshee'], icon: 'cdragon/items/icons/3102_mage_t3_bansheesveil.png' },
  { matches: ['Bork'], icon: 'cdragon/items/icons/3153_fighter_t3_bladeoftheruinedking.png' },
  { matches: ['Muramana'], icon: 'cdragon/items/icons/3042_marksman_t3_muramana.png' },
  { matches: ['Ludens'], icon: 'cdragon/items/icons/6655_mage_t4_ludenstempest.png' },
  { matches: ['Nashor'], icon: 'cdragon/items/icons/3115_mage_t3_nashorstooth.png' },
  { matches: ['Guinsoo'], icon: 'cdragon/items/icons/3124_marksman_t3_guinsoosrageblade.png' },
  { matches: ['Gunblade'], icon: 'cdragon/items/icons/3146_hextechgunblade.png' },
  { matches: ['Rocketbelt'], icon: 'cdragon/items/icons/3152_mage_t4_hextechrocketbelt.png' },
  {
    matches: ['Dusk & Dawn', 'Dusk and Dawn'],
    icon: 'cdragon/items/icons/6691_assassin_t4_duskbladeofdraktharr.png',
  },
  { matches: ['Mandate'], icon: 'cdragon/items/icons/4005_enchanter_t4_imperialmandate.png' },
  { matches: ['Ardent'], icon: 'cdragon/items/icons/3504_enchanter_t3_ardentcenser.png' },
  { matches: ['Helia'], icon: 'cdragon/items/icons/6620_echoes_of_helia.png' },
  { matches: ['Horizon'], icon: 'cdragon/items/icons/4628_mage_t3_horizonfocus.png' },
  { matches: ['Actualizer', 'Malignance'], icon: 'cdragon/items/icons/3118_malignance.png' },
  { matches: ['Rylai'], icon: 'cdragon/items/icons/3116_mage_t3_rylajscrystalscepter.png' },
  { matches: ['BC '], icon: 'cdragon/items/icons/3071_fighter_t3_blackcleaver.png' },
  { matches: ['VD '], icon: 'cdragon/items/icons/3068_tank_t4_sunfireaegis.png' },
  { matches: ['Grievous Wounds'], icon: 'cdragon/items/icons/3916_mage_t2_oblivionorb.png' },
  { matches: ['Execute'], icon: 'cdragon/items/icons/6676_marksman_t3_thecollector.png' },
  { matches: ['Heartsteel'], icon: 'cdragon/items/icons/3084_tank_t4_heartsteel.png' },
  { matches: ['Sundered Sky'], icon: 'cdragon/items/icons/6610_sunderedsky.png' },
  { matches: ['Eclipse'], icon: 'cdragon/items/icons/6692_assassin_t4_eclipse.png' },
  { matches: ['Sterak'], icon: 'cdragon/items/icons/3053_steraks_gage.png' },
  {
    matches: ['Maw Shield', 'Maw'],
    icon: 'cdragon/items/icons/3156_fighter_t3_mawofmalmortius.png',
  },
  { matches: ['Shieldbow'], icon: 'cdragon/items/icons/6673_marksman_t4_crimsonshieldbow.png' },
  { matches: ['Shojin'], icon: 'cdragon/items/icons/3161_fighter_t3_spearofshojin.png' },
  { matches: ['Thornmail'], icon: 'cdragon/items/icons/3075_tank_t3_thornmail.png' },
  { matches: ['Titanic'], icon: 'cdragon/items/icons/3748_fighter_t3_titanichydra.png' },
  { matches: ['Statikk'], icon: 'cdragon/items/icons/3087_statikk_shiv.png' },
  {
    matches: ['Rapid Firecannon'],
    icon: 'cdragon/items/icons/3094_marksman_t3_rapidfirehandcannon.png',
  },
  { matches: ['Runaan'], icon: 'cdragon/items/icons/3085_marksman_t3_runaans.png' },
  { matches: ['Yun Tal'], icon: 'cdragon/items/icons/3032_yuntalwildarrows.png' },
  { matches: ['Bloodsong'], icon: 'cdragon/items/icons/3877_bloodsong.png' },
  { matches: ['ZazZak'], icon: 'cdragon/items/icons/3871_zazzaksrealmspike.png' },
  {
    matches: ['Celestial Opposition', 'Celestial Exalted'],
    icon: 'cdragon/items/icons/3869_celestialopposition.png',
  },
  { matches: ['Dream Maker'], icon: 'cdragon/items/icons/3870_dreammaker.png' },
  { matches: ['Solstice Sleigh', 'Solstice'], icon: 'cdragon/items/icons/3876_solticesleigh.png' },
  {
    matches: ['Edge of Night', 'Annul'],
    icon: 'cdragon/items/icons/3814_assassin_t3_edgeofnight.png',
  },
  { matches: ['Hullbreaker', 'Boarding Party'], icon: 'cdragon/items/icons/3181_hullbreaker.png' },
  {
    matches: ['Dead Man', 'Shipwrecker'],
    icon: 'cdragon/items/icons/3742_tank_t3_deadmansplate.png',
  },
  {
    matches: ['Stridebreaker', 'Shockwave'],
    icon: 'cdragon/items/icons/6631_fighter_t4_stridebreaker.png',
  },
  {
    matches: ['Silver Bolts'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/VayneSilveredBolts.png',
    isDdragonPatch: true,
  },
  { matches: ['Stormrazor', 'Bolt'], icon: 'cdragon/items/icons/3095_windblade.png' },
  { matches: ['Recurve Bow', 'Recurve'], icon: 'cdragon/items/icons/1043_base_t2_recurvebow.png' },
  {
    matches: ['Alternator', 'Revved'],
    icon: 'cdragon/items/icons/3145_mage_t2_hextechalternator.png',
  },
  { matches: ['Tiamat', 'Tiamat Cleave'], icon: 'cdragon/items/icons/3077_fighter_t2_tiamat.png' },
  {
    matches: ['Ravenous', 'Crescent'],
    icon: 'cdragon/items/icons/3074_fighter_t3_ravenoushydra.png',
  },
  { matches: ['Profane', 'Heretic'], icon: 'cdragon/items/icons/6698_profanehydra.png' },
  { matches: ['Hexplate', 'Overdrive'], icon: 'cdragon/items/icons/3073_hexaegis.png' },
  { matches: ['Haunting Guise', 'Madness'], icon: 'cdragon/items/icons/3147_hauntingguise.png' },
  {
    matches: ['Redemption', 'Intervention'],
    icon: 'cdragon/items/icons/3107_enchanter_t3_redemption.png',
  },
  { matches: ['Mikael'], icon: 'cdragon/items/icons/3222_enchanter_t3_mikaelsblessing.png' },
  { matches: ['Trailblazer', 'Lead the Way'], icon: 'cdragon/items/icons/3002_trailblazer.png' },
  { matches: ['Rock Solid'], icon: 'cdragon/items/icons/3082_tank_t2_wardensmail.png' },
  {
    matches: ['Force of Nature', 'Steadfast'],
    icon: 'cdragon/items/icons/4401_tank_t3_forceofnature.png',
  },
  { matches: ['Knights Vow'], icon: 'cdragon/items/icons/3109_tank_t3_knightsvow.png' },
  { matches: ['Hexdrinker'], icon: 'cdragon/items/icons/3155_fighter_t2_hexdrinker.png' },
  { matches: ['Essence Reaver'], icon: 'cdragon/items/icons/3508_marksman_t3_essencereaver.png' },
  { matches: ['Axiom Arc', 'Axiom'], icon: 'cdragon/items/icons/6696_axiomarc.png' },
  { matches: ['Phantom Dancer'], icon: 'cdragon/items/icons/3046_marksman_t3_phantomdancer.png' },
  { matches: ['Youmuu'], icon: 'cdragon/items/icons/3142_assassin_t3_youmuusghostblade.png' },
  {
    matches: ['Umbral Glaive', 'Blackout'],
    icon: 'cdragon/items/icons/3179_assassin_t3_umbralglaive.png',
  },
  { matches: ['Voltaic', 'Cyclosword'], icon: 'cdragon/items/icons/6699_voltaiccyclosword.png' },
  { matches: ['Hubris', 'Eminence'], icon: 'cdragon/items/icons/6697_hubris.png' },
  { matches: ['Liandry', 'Torment'], icon: 'cdragon/items/icons/6653_mage_t4_liandrysanguish.png' },
  { matches: ['Blackfire'], icon: 'cdragon/items/icons/2503_blackfiretorch64.png' },
  { matches: ['Endless Hunger'], icon: 'cdragon/items/icons/2517_adfighteromnivamp.png' },
  { matches: ['Bastionbreaker'], icon: 'cdragon/items/icons/2520_adassassingameender.png' },
  { matches: ['Fiendhunter'], icon: 'cdragon/items/icons/2512_adcallin.png' },
  { matches: ['Hexoptics'], icon: 'cdragon/items/icons/2523_adcscope.png' },
  { matches: ['Bandlepipes'], icon: 'cdragon/items/icons/2524_tankasaura.png' },
  { matches: ['Protoplasm'], icon: 'cdragon/items/icons/2525_tanklifeline.png' },
  { matches: ['Zeke'], icon: 'cdragon/items/icons/3050_enchanter_t3_zekesconvergence.png' },
  {
    matches: ['Unending Despair', 'Anguish'],
    icon: 'cdragon/items/icons/2502_unendingdespair.png',
  },
  { matches: ['Guardian Angel'], icon: 'cdragon/items/icons/3026_fighter_t3_guardianangel.png' },
  {
    matches: ['PtA'],
    icon: 'cdragon/runes/images/styles/precision/presstheattack/presstheattack.png',
  },
  {
    matches: ['Electrocute'],
    icon: 'cdragon/runes/images/styles/domination/electrocute/electrocute.png',
  },
  {
    matches: ['Dark Harvest'],
    icon: 'cdragon/runes/images/styles/domination/darkharvest/darkharvest.png',
  },
  {
    matches: ['LT Max'],
    icon: 'cdragon/runes/images/styles/precision/lethaltempo/lethaltempotemp.png',
  },
  { matches: ['CdG'], icon: 'cdragon/runes/images/styles/precision/coupdegrace/coupdegrace.png' },
  { matches: ['Cut Down'], icon: 'cdragon/runes/images/styles/precision/cutdown/cutdown.png' },
  { matches: ['Last Stand'], icon: 'cdragon/runes/images/styles/sorcery/laststand/laststand.png' },
  {
    matches: ['DFT'],
    icon: 'cdragon/runes/images/styles/sorcery/deathfiretouch/deathfire_touch_keystone.png',
  },
  {
    matches: ['Echo'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/passive/Seraphine_Passive.png',
    label: 'Echo',
    isDdragonPatch: true,
  },
  {
    matches: ['Tumble'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/VayneTumble.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Final Hour'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/VayneInquisition.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Caustic Shred'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/KogMawQ.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Bio-Arcane'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/KogMawBioArcaneBarrage.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Plasma Rupture'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/passive/Kaisa_Passive.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Killer Instinct'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/KaisaR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Vital'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/passive/Fiora_P.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Grand Challenge'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/FioraR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Unseen Threat'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/passive/Khazix_P.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Isolated Q'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/KhazixQ.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Unleashed Power'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/SyndraR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Thunderclap'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/Obduracy.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Dark Passage'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/ThreshW.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Flay Passive'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/ThreshE.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Broken Wings'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/RivenTriCleave.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Blade of the Exile'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/RivenFengShuiEngine.png',
    isDdragonPatch: true,
  },
  {
    matches: ["Assassin's Mark"],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/passive/Akali_P.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Shuriken Flip'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/AkaliE.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Living Shadow'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/ZedW.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Shadow Q'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/ZedQ.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Shadow E'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/ZedE.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Conflagration Spread'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/BrandE.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Pyroclasm Bounce'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/BrandR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Void Swarm'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/MalzaharW.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Null Zone'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/MalzaharR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Noxious Trap'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/TeemoR.png',
    isDdragonPatch: true,
  },
  {
    matches: ['Arcane Comet'],
    icon: 'cdragon/runes/images/styles/sorcery/arcanecomet/arcanecomet.png',
  },
  { matches: ['Aery'], icon: 'cdragon/runes/images/styles/sorcery/summonaery/summonaery.png' },
  {
    matches: ['Phase Rush'],
    icon: 'cdragon/runes/images/styles/sorcery/phaserush/stormraiderssurgeruneicon2.png',
  },
  {
    matches: ['Fleet'],
    icon: 'cdragon/runes/images/styles/precision/fleetfootwork/fleetfootwork.png',
  },
  {
    matches: ['Grasp'],
    icon: 'cdragon/runes/images/styles/resolve/graspoftheundying/graspoftheundying.png',
  },
  {
    matches: ['Aftershock'],
    icon: 'cdragon/runes/images/styles/resolve/veteranaftershock/veteranaftershock.png',
  },
  {
    matches: ['Guardian', 'Angel'],
    icon: 'cdragon/runes/images/styles/resolve/guardian/guardian.png',
  },
  {
    matches: ['Glacial'],
    icon: 'cdragon/runes/images/styles/inspiration/glacialaugment/glacialaugment.png',
  },
  {
    matches: ['Cheap Shot'],
    icon: 'cdragon/runes/images/styles/domination/cheapshot/cheapshot.png',
  },
  {
    matches: ['Taste of Blood'],
    icon: 'cdragon/runes/images/styles/domination/tasteofblood/greenterror_tasteofblood.png',
  },
  {
    matches: ['Sudden Impact'],
    icon: 'cdragon/runes/images/styles/domination/suddenimpact/suddenimpact.png',
  },
  { matches: ['Scorch'], icon: 'cdragon/runes/images/styles/sorcery/scorch/scorch.png' },
  {
    matches: ['Shield Bash'],
    icon: 'cdragon/runes/images/styles/resolve/mirrorshell/mirrorshell.png',
  },
  {
    matches: ['Bone Plating'],
    icon: 'cdragon/runes/images/styles/resolve/boneplating/boneplating.png',
  },
  {
    matches: ['Second Wind'],
    icon: 'cdragon/runes/images/styles/resolve/secondwind/secondwind.png',
  },
  {
    matches: ['Font of Life'],
    icon: 'cdragon/runes/images/styles/resolve/fontoflife/fontoflife.png',
  },
  {
    matches: ['Biscuit'],
    icon: 'cdragon/runes/images/styles/inspiration/biscuitdelivery/biscuitdelivery.png',
  },
  { matches: ['Triumph'], icon: 'cdragon/runes/images/styles/precision/triumph.png' },
  {
    matches: ['Absorb Life'],
    icon: 'cdragon/runes/images/styles/precision/absorblife/absorblife.png',
  },
  {
    matches: ['PoM'],
    icon: 'cdragon/runes/images/styles/precision/presenceofmind/presenceofmind.png',
  },
  {
    matches: ['Axiom Arcanist'],
    icon: 'cdragon/runes/images/styles/sorcery/nullifyingorb/axiom_arcanist.png',
  },
  { matches: ['Conq Vamp'], icon: 'cdragon/runes/images/styles/precision/conqueror/conqueror.png' },
]

const DOT_RULES: readonly {
  types: readonly string[]
  names: readonly string[]
  icon: string
  isDdragonPatch?: boolean
}[] = [
  {
    types: ['blackfire'],
    names: ['baleful', 'blackfire'],
    icon: 'cdragon/items/icons/2503_blackfiretorch64.png',
  },
  {
    types: ['liandry'],
    names: ['torment', 'liandry'],
    icon: 'cdragon/items/icons/6653_mage_t4_liandrysanguish.png',
  },
  {
    types: ['sunfire'],
    names: ['sunfire'],
    icon: 'cdragon/items/icons/3068_tank_t4_sunfireaegis.png',
  },
  { types: ['hollow'], names: ['hollow'], icon: 'cdragon/items/icons/6664_hollowradiance.png' },
  {
    types: ['dft'],
    names: ['deathfire'],
    icon: 'cdragon/runes/images/styles/sorcery/deathfiretouch/deathfire_touch_keystone.png',
  },
  { types: ['yun_tal'], names: ['yun tal'], icon: 'cdragon/items/icons/3032_yuntalwildarrows.png' },
  {
    types: ['zekes'],
    names: ['zeke'],
    icon: 'cdragon/items/icons/3050_enchanter_t3_zekesconvergence.png',
  },
  {
    types: ['teemo_shroom'],
    names: ['noxious trap'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/TeemoR.png',
    isDdragonPatch: true,
  },
  {
    types: ['malzahar_null_zone'],
    names: ['null zone'],
    icon: 'https://ddragon.leagueoflegends.com/cdn/{patch}/img/spell/MalzaharR.png',
    isDdragonPatch: true,
  },
]

const BADGE_PREFIX_RE = /^[^\w\s+()%-&]+/
const stripBadgePrefix = (text: string): string => text.replace(BADGE_PREFIX_RE, '').trim()

export const getBadgeDisplay = (badgeText: string): { label: string; iconUrl?: string } => {
  const clean = badgeText.trim()
  const base = import.meta.env.BASE_URL

  for (const rule of BADGE_RULES) {
    if (rule.matches.some((m) => clean.includes(m))) {
      const iconUrl = rule.isDdragonPatch
        ? rule.icon.replace('{patch}', useDDragonStore().latestPatchVersion || 'latest')
        : `${base}${rule.icon}`
      return {
        label: rule.label ?? stripBadgePrefix(clean),
        iconUrl,
      }
    }
  }

  return { label: clean }
}

export const getDoTIconUrl = (dot: { type?: string; name: string }): string | null => {
  const base = import.meta.env.BASE_URL
  const type = (dot.type || '').toLowerCase()
  const name = (dot.name || '').toLowerCase()

  for (const rule of DOT_RULES) {
    if (rule.types.includes(type) || rule.names.some((n) => name.includes(n))) {
      return rule.isDdragonPatch
        ? rule.icon.replace('{patch}', useDDragonStore().latestPatchVersion || 'latest')
        : `${base}${rule.icon}`
    }
  }

  return null
}
