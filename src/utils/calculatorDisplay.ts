import { useDDragonStore } from '@/stores/ddragon'

export const getBadgeDisplay = (badgeText: string): { label: string; iconUrl?: string } => {
  const ddragonStore = useDDragonStore()
  const clean = badgeText.trim()
  const base = import.meta.env.BASE_URL

  // 1. Seraph's Embrace / Lifeline
  if (clean.includes('Lifeline')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3048_mage_t3_seraphsembrace.png`,
    }
  }

  // 2. Cryptbloom Nova
  if (clean.includes('Cryptbloom')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3137_cryptbloom.png`,
    }
  }

  // 3. Banshee's Veil
  if (clean.includes('Banshee')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3102_mage_t3_bansheesveil.png`,
    }
  }

  // 4. Blade of the Ruined King (Bork)
  if (clean.includes('Bork')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3153_fighter_t3_bladeoftheruinedking.png`,
    }
  }

  // 5. Muramana
  if (clean.includes('Muramana')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3042_marksman_t3_muramana.png`,
    }
  }

  // 6. Luden's Companion / Tempest
  if (clean.includes("Luden's") || clean.includes('Ludens')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6655_mage_t4_ludenstempest.png`,
    }
  }

  // 7. Nashor's Tooth
  if (clean.includes('Nashor')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3115_mage_t3_nashorstooth.png`,
    }
  }

  // 8. Guinsoo's Rageblade
  if (clean.includes('Guinsoo')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3124_marksman_t3_guinsoosrageblade.png`,
    }
  }

  // 9. Hextech Gunblade
  if (clean.includes('Gunblade')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3146_hextechgunblade.png`,
    }
  }

  // 10. Hextech Rocketbelt
  if (clean.includes('Rocketbelt')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3152_mage_t4_hextechrocketbelt.png`,
    }
  }

  // 11. Dusk and Dawn
  if (clean.includes('Dusk & Dawn') || clean.includes('Dusk and Dawn')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6691_assassin_t4_duskbladeofdraktharr.png`,
    }
  }

  // 12. Imperial Mandate
  if (clean.includes('Mandate')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/4005_enchanter_t4_imperialmandate.png`,
    }
  }

  // 13. Ardent Censer
  if (clean.includes('Ardent')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3504_enchanter_t3_ardentcenser.png`,
    }
  }

  // 14. Echoes of Helia
  if (clean.includes('Helia')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6620_echoes_of_helia.png`,
    }
  }

  // 15. Horizon Focus
  if (clean.includes('Horizon')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/4628_mage_t3_horizonfocus.png`,
    }
  }

  // 16. Malignance / Actualizer
  if (clean.includes('Actualizer') || clean.includes('Malignance')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3118_malignance.png`,
    }
  }

  // 17. Rylai's Crystal Scepter
  if (clean.includes('Rylai')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3116_mage_t3_rylajscrystalscepter.png`,
    }
  }

  // 18. Black Cleaver
  if (clean.includes('BC ')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3071_fighter_t3_blackcleaver.png`,
    }
  }

  // 19. Vile Decay (Sunfire / Hollow / Abyssal)
  if (clean.includes('VD ')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3068_tank_t4_sunfireaegis.png`,
    }
  }

  // 20. Grievous Wounds
  if (clean.includes('Grievous Wounds')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3916_mage_t2_oblivionorb.png`,
    }
  }

  // 21. The Collector execute
  if (clean.includes('Execute')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6676_marksman_t3_thecollector.png`,
    }
  }

  // Heartsteel
  if (clean.includes('Heartsteel')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3084_tank_t4_heartsteel.png`,
    }
  }

  // Sundered Sky
  if (clean.includes('Sundered Sky')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6610_sunderedsky.png`,
    }
  }

  // Eclipse
  if (clean.includes('Eclipse')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6692_assassin_t4_eclipse.png`,
    }
  }

  // Sterak's Gage
  if (clean.includes("Sterak's Shield") || clean.includes('Sterak')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3053_steraks_gage.png`,
    }
  }

  // Maw of Malmortius
  if (clean.includes('Maw Shield') || clean.includes('Maw')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3156_fighter_t3_mawofmalmortius.png`,
    }
  }

  // Immortal Shieldbow
  if (clean.includes('Shieldbow')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6673_marksman_t4_crimsonshieldbow.png`,
    }
  }

  // Spear of Shojin
  if (clean.includes('Shojin')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3161_fighter_t3_spearofshojin.png`,
    }
  }

  // Thornmail
  if (clean.includes('Thornmail')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3075_tank_t3_thornmail.png`,
    }
  }

  // Titanic Hydra
  if (clean.includes('Titanic')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3748_fighter_t3_titanichydra.png`,
    }
  }

  // Statikk Shiv
  if (clean.includes('Statikk')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3087_statikk_shiv.png`,
    }
  }

  // Rapid Firecannon
  if (clean.includes('Rapid Firecannon')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3094_marksman_t3_rapidfirehandcannon.png`,
    }
  }

  // Wit's End
  if (clean.includes("Wit's End")) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3091_fighter_t3_witsend.png`,
    }
  }

  // Runaan's Hurricane
  if (clean.includes('Runaan')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3085_marksman_t3_runaans.png`,
    }
  }

  // Yun Tal Wildarrows
  if (clean.includes('Yun Tal')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3032_yuntalwildarrows.png`,
    }
  }

  // Bloodsong
  if (clean.includes('Bloodsong')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3877_bloodsong.png`,
    }
  }

  // Zaz'Zak's Realmspike
  if (clean.includes("Zaz'Zak") || clean.includes('ZazZak')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3871_zazzaksrealmspike.png`,
    }
  }

  // Celestial Opposition
  if (clean.includes('Celestial Opposition') || clean.includes('Celestial Exalted')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3869_celestialopposition.png`,
    }
  }

  // Dream Maker
  if (clean.includes('Dream Maker')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3870_dreammaker.png`,
    }
  }

  // Solstice Sleigh
  if (clean.includes('Solstice Sleigh') || clean.includes('Solstice')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3876_solticesleigh.png`,
    }
  }

  // Edge of Night
  if (clean.includes('Edge of Night') || clean.includes('Annul')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3814_assassin_t3_edgeofnight.png`,
    }
  }

  // Death's Dance
  if (
    clean.includes("Death's Dance") ||
    clean.includes('Ignore Pain') ||
    clean.includes('DD Defy')
  ) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6333_fighter_t3_deathsdance.png`,
    }
  }

  // Hullbreaker
  if (clean.includes('Hullbreaker') || clean.includes('Boarding Party')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3181_hullbreaker.png`,
    }
  }

  // Dead Man's Plate
  if (clean.includes('Dead Man') || clean.includes('Shipwrecker')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3742_tank_t3_deadmansplate.png`,
    }
  }

  // Stridebreaker
  if (clean.includes('Stridebreaker') || clean.includes('Shockwave')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6631_fighter_t4_stridebreaker.png`,
    }
  }

  // Stormrazor
  if (clean.includes('Stormrazor') || clean.includes('Bolt')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3095_windblade.png`,
    }
  }

  // Recurve Bow
  if (clean.includes('Recurve Bow') || clean.includes('Recurve')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/1043_base_t2_recurvebow.png`,
    }
  }

  // Hextech Alternator
  if (clean.includes('Alternator') || clean.includes('Revved')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3145_mage_t2_hextechalternator.png`,
    }
  }

  // Tiamat
  if (clean.includes('Tiamat') || clean.includes('Tiamat Cleave')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3077_fighter_t2_tiamat.png`,
    }
  }

  // Ravenous Hydra
  if (clean.includes('Ravenous') || clean.includes('Crescent')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3074_fighter_t3_ravenoushydra.png`,
    }
  }

  // Profane Hydra
  if (clean.includes('Profane') || clean.includes('Heretic')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6698_profanehydra.png`,
    }
  }

  // Experimental Hexplate
  if (clean.includes('Hexplate') || clean.includes('Overdrive')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3073_hexaegis.png`,
    }
  }

  // Haunting Guise
  if (clean.includes('Haunting Guise') || clean.includes('Madness')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3147_hauntingguise.png`,
    }
  }

  // Redemption
  if (clean.includes('Redemption') || clean.includes('Intervention')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3107_enchanter_t3_redemption.png`,
    }
  }

  // Mikael's Blessing
  if (clean.includes("Mikael's Blessing") || clean.includes('Mikael')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3222_enchanter_t3_mikaelsblessing.png`,
    }
  }

  // Trailblazer
  if (clean.includes('Trailblazer') || clean.includes('Lead the Way')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3002_trailblazer.png`,
    }
  }

  // Warden's Mail
  if (clean.includes("Warden's Mail") || clean.includes('Rock Solid')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3082_tank_t2_wardensmail.png`,
    }
  }

  // Force of Nature
  if (clean.includes('Force of Nature') || clean.includes('Steadfast')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/4401_tank_t3_forceofnature.png`,
    }
  }

  // Knight's Vow
  if (clean.includes("Knight's Vow") || clean.includes('Knights Vow')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3109_tank_t3_knightsvow.png`,
    }
  }

  // Hexdrinker
  if (clean.includes('Hexdrinker')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3155_fighter_t2_hexdrinker.png`,
    }
  }

  // Essence Reaver
  if (clean.includes('Essence Reaver')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3508_marksman_t3_essencereaver.png`,
    }
  }

  // Axiom Arc
  if (clean.includes('Axiom Arc') || clean.includes('Axiom')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6696_axiomarc.png`,
    }
  }

  // Warmog's Armor
  if (
    clean.includes("Warmog's Armor") ||
    clean.includes("Warmog's Heart") ||
    clean.includes('Warmog')
  ) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3083_tank_t3_warmogs.png`,
    }
  }

  // Phantom Dancer
  if (clean.includes('Phantom Dancer')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3046_marksman_t3_phantomdancer.png`,
    }
  }

  // Youmuu's Ghostblade
  if (clean.includes("Youmuu's Ghostblade") || clean.includes('Youmuu')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3142_assassin_t3_youmuusghostblade.png`,
    }
  }

  // Mercurial Scimitar
  if (
    clean.includes('Mercurial Scimitar') ||
    clean.includes('Mercurial') ||
    clean.includes('Quicksilver')
  ) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3139_marksman_t3_mercurialscimitar.png`,
    }
  }

  // Umbral Glaive
  if (clean.includes('Umbral Glaive') || clean.includes('Blackout')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3179_assassin_t3_umbralglaive.png`,
    }
  }

  // Voltaic Cyclosword
  if (clean.includes('Voltaic') || clean.includes('Cyclosword')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6699_voltaiccyclosword.png`,
    }
  }

  // Hubris
  if (clean.includes('Hubris') || clean.includes('Eminence')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6697_hubris.png`,
    }
  }

  // Liandry's Torment
  if (clean.includes("Liandry's") || clean.includes('Liandry') || clean.includes('Torment')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6653_mage_t4_liandrysanguish.png`,
    }
  }

  // Blackfire Torch
  if (clean.includes('Blackfire')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2503_blackfiretorch64.png`,
    }
  }

  // Arena items
  if (clean.includes('Endless Hunger')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2517_adfighteromnivamp.png`,
    }
  }

  if (clean.includes('Bastionbreaker')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2520_adassassingameender.png`,
    }
  }

  if (clean.includes('Fiendhunter')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2512_adcallin.png`,
    }
  }

  if (clean.includes('Hexoptics')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2523_adcscope.png`,
    }
  }

  if (clean.includes('Bandlepipes')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2524_tankasaura.png`,
    }
  }

  if (clean.includes('Protoplasm')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2525_tanklifeline.png`,
    }
  }

  // Zeke's Convergence
  if (clean.includes('Zeke')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3050_enchanter_t3_zekesconvergence.png`,
    }
  }

  // Unending Despair / Anguish
  if (clean.includes('Unending Despair') || clean.includes('Anguish')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/2502_unendingdespair.png`,
    }
  }

  // Serpent's Fang
  if (clean.includes("Serpent's Fang")) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/6695_assassin_t3_serpentsfang.png`,
    }
  }

  // Guardian Angel
  if (clean.includes('Guardian Angel')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/items/icons/3026_fighter_t3_guardianangel.png`,
    }
  }

  // Runes
  // 22. Press the Attack
  if (clean.includes('PtA')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/presstheattack/presstheattack.png`,
    }
  }

  // 23. Electrocute
  if (clean.includes('Electrocute')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/domination/electrocute/electrocute.png`,
    }
  }

  // 24. Dark Harvest
  if (clean.includes('Dark Harvest')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/domination/darkharvest/darkharvest.png`,
    }
  }

  // 25. Lethal Tempo
  if (clean.includes('LT Max')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/lethaltempo/lethaltempotemp.png`,
    }
  }

  // 26. Coup de Grace
  if (clean.includes('CdG')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/coupdegrace/coupdegrace.png`,
    }
  }

  // 27. Cut Down
  if (clean.includes('Cut Down')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/cutdown/cutdown.png`,
    }
  }

  // 28. Last Stand
  if (clean.includes('Last Stand')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/laststand/laststand.png`,
    }
  }

  // 29. Deathfire Touch
  if (clean.includes('DFT')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/deathfiretouch/deathfire_touch_keystone.png`,
    }
  }

  // 30. Seraphine Echo
  if (clean.includes('Echo')) {
    const patch = ddragonStore.latestPatchVersion || '16.18.1'
    return {
      label: 'Echo',
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/${patch}/img/passive/Seraphine_Passive.png`,
    }
  }

  // 31. Arcane Comet
  if (clean.includes('Arcane Comet')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/arcanecomet/arcanecomet.png`,
    }
  }

  // 32. Summon Aery
  if (clean.includes('Aery')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/summonaery/summonaery.png`,
    }
  }

  // 33. Phase Rush
  if (clean.includes('Phase Rush')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/phaserush/stormraiderssurgeruneicon2.png`,
    }
  }

  // 34. Fleet Footwork
  if (clean.includes('Fleet')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/fleetfootwork/fleetfootwork.png`,
    }
  }

  // 35. Grasp of the Undying
  if (clean.includes('Grasp')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/graspoftheundying/graspoftheundying.png`,
    }
  }

  // 36. Aftershock
  if (clean.includes('Aftershock')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/veteranaftershock/veteranaftershock.png`,
    }
  }

  // 37. Guardian
  if (clean.includes('Guardian') && !clean.includes('Angel')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/guardian/guardian.png`,
    }
  }

  // 38. Glacial Augment
  if (clean.includes('Glacial')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/inspiration/glacialaugment/glacialaugment.png`,
    }
  }

  // 39. Cheap Shot
  if (clean.includes('Cheap Shot')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/domination/cheapshot/cheapshot.png`,
    }
  }

  // 40. Taste of Blood
  if (clean.includes('Taste of Blood')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/domination/tasteofblood/greenterror_tasteofblood.png`,
    }
  }

  // 41. Sudden Impact
  if (clean.includes('Sudden Impact')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/domination/suddenimpact/suddenimpact.png`,
    }
  }

  // 42. Scorch
  if (clean.includes('Scorch')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/scorch/scorch.png`,
    }
  }

  // 43. Shield Bash
  if (clean.includes('Shield Bash')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/mirrorshell/mirrorshell.png`,
    }
  }

  // 44. Bone Plating
  if (clean.includes('Bone Plating')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/boneplating/boneplating.png`,
    }
  }

  // 45. Second Wind
  if (clean.includes('Second Wind')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/secondwind/secondwind.png`,
    }
  }

  // 46. Font of Life
  if (clean.includes('Font of Life')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/resolve/fontoflife/fontoflife.png`,
    }
  }

  // 47. Biscuit Delivery
  if (clean.includes('Biscuit')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/inspiration/biscuitdelivery/biscuitdelivery.png`,
    }
  }

  // 48. Triumph
  if (clean.includes('Triumph')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/triumph.png`,
    }
  }

  // 49. Absorb Life
  if (clean.includes('Absorb Life')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/absorblife/absorblife.png`,
    }
  }

  // 50. Presence of Mind
  if (clean.includes('PoM')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/presenceofmind/presenceofmind.png`,
    }
  }

  // 51. Axiom Arcanist
  if (clean.includes('Axiom Arcanist')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/sorcery/nullifyingorb/axiom_arcanist.png`,
    }
  }

  // 52. Conqueror Vamp
  if (clean.includes('Conq Vamp')) {
    return {
      label: clean.replace(/^[^\w\s+()%-&]+/, '').trim(),
      iconUrl: `${base}cdragon/runes/images/styles/precision/conqueror/conqueror.png`,
    }
  }

  const withoutEmoji = clean.replace(/^[^\w\s+()%-&]+/, '').trim()
  return { label: withoutEmoji || clean }
}

export const getDoTIconUrl = (dot: { type?: string; name: string }): string | null => {
  const base = import.meta.env.BASE_URL
  const type = dot.type?.toLowerCase() || ''
  const name = dot.name?.toLowerCase() || ''

  if (type === 'blackfire' || name.includes('baleful') || name.includes('blackfire')) {
    return `${base}cdragon/items/icons/2503_blackfiretorch64.png`
  }
  if (type === 'liandry' || name.includes('torment') || name.includes('liandry')) {
    return `${base}cdragon/items/icons/6653_mage_t4_liandrysanguish.png`
  }
  if (type === 'sunfire' || name.includes('sunfire')) {
    return `${base}cdragon/items/icons/3068_tank_t4_sunfireaegis.png`
  }
  if (type === 'hollow' || name.includes('hollow')) {
    return `${base}cdragon/items/icons/6664_hollowradiance.png`
  }
  if (type === 'dft' || name.includes('deathfire')) {
    return `${base}cdragon/runes/images/styles/sorcery/deathfiretouch/deathfire_touch_keystone.png`
  }
  if (type === 'yun_tal' || name.includes('yun tal')) {
    return `${base}cdragon/items/icons/3032_yuntalwildarrows.png`
  }
  if (type === 'zekes' || name.includes('zeke')) {
    return `${base}cdragon/items/icons/3050_enchanter_t3_zekesconvergence.png`
  }
  return null
}

