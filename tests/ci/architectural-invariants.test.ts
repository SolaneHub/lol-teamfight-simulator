import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(__dirname, '..', '..')
const SRC_DIR = path.join(ROOT_DIR, 'src')

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) {
    return out
  }
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (fs.statSync(full).isDirectory()) {
      walkFiles(full, out)
    } else if (full.endsWith('.ts') || full.endsWith('.vue')) {
      out.push(full)
    }
  }
  return out
}

function extractImports(content: string): string[] {
  const specs: string[] = []
  const re = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/gu
  let match: RegExpExecArray | null = re.exec(content)
  while (match !== null) {
    if (match[1]) {
      specs.push(match[1])
    }
    match = re.exec(content)
  }
  return specs
}

function toPosixRel(absPath: string): string {
  return path.relative(ROOT_DIR, absPath).split(path.sep).join('/')
}

const UI_OR_STATE_PREFIXES = ['@/views/', '@/components/', '@/stores/', '@/router/', '@/utils/']

describe('CI Architectural Invariants (Vue 3 + LoL Simulator DAG)', () => {
  const srcFiles = walkFiles(SRC_DIR)

  it('keeps all test files outside src/ (zero __tests__ or *.test.ts inside src/)', () => {
    const misplaced = srcFiles
      .map(toPosixRel)
      .filter(
        (rel) => rel.includes('__tests__') || rel.endsWith('.test.ts') || rel.endsWith('.spec.ts'),
      )
    expect(misplaced).toEqual([])
  })

  it('forbids any src/ module from importing from tests/', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      for (const spec of imports) {
        if (spec.includes('/tests/') || spec.startsWith('tests/')) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces pure src/engine/ boundary (no imports from views/, components/, stores/, router/, or utils/)', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      if (!rel.startsWith('src/engine/')) {
        continue
      }
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      for (const spec of imports) {
        if (UI_OR_STATE_PREFIXES.some((prefix) => spec.startsWith(prefix))) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces src/data/ boundary (no imports from views/, components/, stores/, router/, or utils/)', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      if (!rel.startsWith('src/data/')) {
        continue
      }
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      for (const spec of imports) {
        if (UI_OR_STATE_PREFIXES.some((prefix) => spec.startsWith(prefix))) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces src/stores/ boundary (no imports from views/ or components/)', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      if (!rel.startsWith('src/stores/')) {
        continue
      }
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      for (const spec of imports) {
        if (spec.startsWith('@/views/') || spec.startsWith('@/components/')) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})
