import { describe, expect, it } from 'vitest'
import { formatTooltipTags, sanitizeTooltipHtml } from '@/utils/tooltipFormatter'

describe('tooltipFormatter XSS & allowlist sanitization', () => {
  it('escapes arbitrary HTML and script tags before mapping Riot tags', () => {
    const payload = '<script>alert("xss")</script><magicDamage>100</magicDamage>'
    const result = formatTooltipTags(payload)
    expect(result).not.toContain('<script>')
    expect(result).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;')
    expect(result).toContain('<span class="text-cyan-400 font-semibold">100</span>')
  })

  it('neutralizes event handlers and javascript: URLs', () => {
    const payload =
      '<img src=x onerror=alert(1)><svg onload="alert(2)"><a href="javascript:alert(3)">click</a>'
    const result = formatTooltipTags(payload)
    expect(result).not.toContain('<img')
    expect(result).not.toContain('<svg')
    expect(result).not.toContain('<a ')
    expect(result).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('preserves valid Riot tags and hex font colors', () => {
    const input =
      '<font color="#9b0f5f">Curse</font> deals <physicalDamage>50</physicalDamage><br/>and <font color="#12ab34">heals</font>.'
    const result = formatTooltipTags(input)
    expect(result).toContain(
      '<span class="text-indigo-300 font-semibold underline decoration-indigo-500">Curse</span>',
    )
    expect(result).toContain('<span class="text-orange-400 font-semibold">50</span>')
    expect(result).toContain('<br />')
    expect(result).toContain('<span style="color: #12ab34">heals</span>')
  })

  it('sanitizeTooltipHtml strips disallowed tags and unsafe attributes', () => {
    const dirty =
      '<span class="text-cyan-400" onclick="alert(1)">ok</span><span style="background:url(javascript:alert(1))">badstyle</span><iframe src="https://evil.com"></iframe>'
    const clean = sanitizeTooltipHtml(dirty)
    expect(clean).toContain('<span class="text-cyan-400">ok</span>')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('javascript:')
    expect(clean).not.toContain('<iframe')
  })
})
