export function formatTooltipTags(text: string): string {
  if (!text) {
    return ''
  }
  return (
    text
      // Replace legacy Riot <font color="..."> tags for keywords like Curse (#9b0f5f) to match keywordMajor styling
      .replace(
        /<font color=['"]#9b0f5f['"]>(.*?)<\/font>/giu,
        '<span class="text-indigo-300 font-semibold underline decoration-indigo-500">$1</span>',
      )
      .replace(
        /<font color=['"]#([\da-f]{3,6})['"]>(.*?)<\/font>/gi,
        '<span style="color: #$1">$2</span>',
      )
      .replace(/<magicDamage>/giu, '<span class="text-cyan-400 font-semibold">')
      .replace(/<\/magicDamage>/giu, '</span>')
      .replace(/<physicalDamage>/giu, '<span class="text-orange-400 font-semibold">')
      .replace(/<\/physicalDamage>/giu, '</span>')
      .replace(/<trueDamage>/giu, '<span class="text-white font-bold">')
      .replace(/<\/trueDamage>/giu, '</span>')
      .replace(
        /<shield>/giu,
        '<span class="text-slate-100 font-semibold bg-slate-800/60 px-1 rounded border border-slate-700">',
      )
      .replace(/<\/shield>/giu, '</span>')
      .replace(/<(healing|lifeSteal|omnivamp)>/giu, '<span class="text-emerald-400 font-semibold">')
      .replace(/<\/(healing|lifeSteal|omnivamp)>/giu, '</span>')
      .replace(/<(speed|attackSpeed)>/giu, '<span class="text-teal-300 font-semibold">')
      .replace(/<\/(speed|attackSpeed)>/giu, '</span>')
      .replace(/<(status|slow)>/giu, '<span class="text-purple-400 font-semibold">')
      .replace(/<\/(status|slow)>/giu, '</span>')
      .replace(
        /<(recast|active|spellActive|spellPassive|spellName|passive|toggle|tap|hold|release|charge|evolve)>/giu,
        '<span class="text-amber-400 font-bold">',
      )
      .replace(
        /<\/(recast|active|spellActive|spellPassive|spellName|passive|toggle|tap|hold|release|charge|evolve)>/giu,
        '</span>',
      )
      .replace(/<scaleAD>/giu, '<span class="text-orange-400 font-semibold">')
      .replace(/<\/scaleAD>/giu, '</span>')
      .replace(/<scaleAP>/giu, '<span class="text-cyan-400 font-semibold">')
      .replace(/<\/scaleAP>/giu, '</span>')
      .replace(
        /<(scaleHealth|scaleArmor|scaleMR|scaleMana)>/giu,
        '<span class="text-emerald-400 font-semibold">',
      )
      .replace(/<\/(scaleHealth|scaleArmor|scaleMR|scaleMana)>/giu, '</span>')
      .replace(
        /<(keyword|keywordMajor|keywordName|keywordStealth)>/giu,
        '<span class="text-indigo-300 font-semibold underline decoration-indigo-500">',
      )
      .replace(/<\/(keyword|keywordMajor|keywordName|keywordStealth)>/giu, '</span>')
      .replace(/<(attention|danger)>/giu, '<span class="text-rose-400 font-bold uppercase">')
      .replace(/<\/(attention|danger)>/giu, '</span>')
      .replace(/<armorPen>/giu, '<span class="text-red-400 font-semibold">')
      .replace(/<\/armorPen>/giu, '</span>')
      .replace(/<OnHit>/giu, '<span class="text-yellow-300 font-semibold">')
      .replace(/<\/OnHit>/giu, '</span>')
      .replace(/<br\s*\/?>/giu, '<br />')
  )
}
