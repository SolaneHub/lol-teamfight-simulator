function escapeHtml(raw: string): string {
  return raw
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Strips any HTML tags/attributes not in the strict allowlist (<span> with class/safe color style, <br />).
 * Used as a defense-in-depth final pass for v-html bindings.
 */
export function sanitizeTooltipHtml(html: string): string {
  if (!html) {
    return ''
  }
  // Replace any tag that is not an allowlisted <span>, </span>, or <br />
  return html.replace(
    /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g,
    (full, tagName: string, attrs: string) => {
      const tag = tagName.toLowerCase()
      if (tag === 'br') {
        return full.startsWith('</') ? '' : '<br />'
      }
      if (tag === 'span') {
        if (full.startsWith('</')) {
          return '</span>'
        }
        // Only allow class="..." (safe characters) and style="color: #hex"
        const safeAttrs: string[] = []
        const classMatch = attrs.match(/\bclass="([a-zA-Z0-9\s\-_/:[\].]+)"/)
        if (classMatch) {
          safeAttrs.push(`class="${classMatch[1]}"`)
        }
        const styleMatch = attrs.match(/\bstyle="color:\s*(#[\da-fA-F]{3,6})"/)
        if (styleMatch) {
          safeAttrs.push(`style="color: ${styleMatch[1]}"`)
        }
        return safeAttrs.length > 0 ? `<span ${safeAttrs.join(' ')}>` : '<span>'
      }
      return escapeHtml(full)
    },
  )
}

export function formatTooltipTags(text: string): string {
  if (!text) {
    return ''
  }
  const escaped = escapeHtml(text)
  return (
    escaped
      // Replace legacy Riot <font color="..."> tags for keywords like Curse (#9b0f5f) to match keywordMajor styling
      .replace(
        /&lt;font color=(?:&quot;|&#39;)#9b0f5f(?:&quot;|&#39;)&gt;(.*?)&lt;\/font&gt;/giu,
        '<span class="text-indigo-300 font-semibold underline decoration-indigo-500">$1</span>',
      )
      .replace(
        /&lt;font color=(?:&quot;|&#39;)#([\da-f]{3,6})(?:&quot;|&#39;)&gt;(.*?)&lt;\/font&gt;/gi,
        '<span style="color: #$1">$2</span>',
      )
      .replace(/&lt;magicDamage&gt;/giu, '<span class="text-cyan-400 font-semibold">')
      .replace(/&lt;\/magicDamage&gt;/giu, '</span>')
      .replace(/&lt;physicalDamage&gt;/giu, '<span class="text-orange-400 font-semibold">')
      .replace(/&lt;\/physicalDamage&gt;/giu, '</span>')
      .replace(/&lt;trueDamage&gt;/giu, '<span class="text-white font-bold">')
      .replace(/&lt;\/trueDamage&gt;/giu, '</span>')
      .replace(
        /&lt;shield&gt;/giu,
        '<span class="text-slate-100 font-semibold bg-slate-800/60 px-1 rounded border border-slate-700">',
      )
      .replace(/&lt;\/shield&gt;/giu, '</span>')
      .replace(
        /&lt;(healing|lifeSteal|omnivamp)&gt;/giu,
        '<span class="text-emerald-400 font-semibold">',
      )
      .replace(/&lt;\/(healing|lifeSteal|omnivamp)&gt;/giu, '</span>')
      .replace(/&lt;(speed|attackSpeed)&gt;/giu, '<span class="text-teal-300 font-semibold">')
      .replace(/&lt;\/(speed|attackSpeed)&gt;/giu, '</span>')
      .replace(/&lt;(status|slow)&gt;/giu, '<span class="text-purple-400 font-semibold">')
      .replace(/&lt;\/(status|slow)&gt;/giu, '</span>')
      .replace(
        /&lt;(recast|active|spellActive|spellPassive|spellName|passive|toggle|tap|hold|release|charge|evolve)&gt;/giu,
        '<span class="text-amber-400 font-bold">',
      )
      .replace(
        /&lt;\/(recast|active|spellActive|spellPassive|spellName|passive|toggle|tap|hold|release|charge|evolve)&gt;/giu,
        '</span>',
      )
      .replace(/&lt;scaleAD&gt;/giu, '<span class="text-orange-400 font-semibold">')
      .replace(/&lt;\/scaleAD&gt;/giu, '</span>')
      .replace(/&lt;scaleAP&gt;/giu, '<span class="text-cyan-400 font-semibold">')
      .replace(/&lt;\/scaleAP&gt;/giu, '</span>')
      .replace(
        /&lt;(scaleHealth|scaleArmor|scaleMR|scaleMana)&gt;/giu,
        '<span class="text-emerald-400 font-semibold">',
      )
      .replace(/&lt;\/(scaleHealth|scaleArmor|scaleMR|scaleMana)&gt;/giu, '</span>')
      .replace(
        /&lt;(keyword|keywordMajor|keywordName|keywordStealth)&gt;/giu,
        '<span class="text-indigo-300 font-semibold underline decoration-indigo-500">',
      )
      .replace(/&lt;\/(keyword|keywordMajor|keywordName|keywordStealth)&gt;/giu, '</span>')
      .replace(/&lt;(attention|danger)&gt;/giu, '<span class="text-rose-400 font-bold uppercase">')
      .replace(/&lt;\/(attention|danger)&gt;/giu, '</span>')
      .replace(/&lt;armorPen&gt;/giu, '<span class="text-red-400 font-semibold">')
      .replace(/&lt;\/armorPen&gt;/giu, '</span>')
      .replace(/&lt;OnHit&gt;/giu, '<span class="text-yellow-300 font-semibold">')
      .replace(/&lt;\/OnHit&gt;/giu, '</span>')
      .replace(/&lt;br\s*\/?&gt;/giu, '<br />')
  )
}
