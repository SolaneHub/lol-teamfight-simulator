import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(__dirname, '..', '..')
const SRC_DIR = path.join(ROOT_DIR, 'src')
const SPAN_CLASS_RE = /<span\s+class=/iu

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

function resolveImportToPosixRel(fromAbsPath: string, spec: string): string | null {
  if (spec.startsWith('@/')) {
    return `src/${spec.slice(2)}`
  }
  if (spec.startsWith('./') || spec.startsWith('../')) {
    return toPosixRel(path.resolve(path.dirname(fromAbsPath), spec))
  }
  return null
}

const UI_OR_STATE_PREFIXES = [
  'src/views/',
  'src/components/',
  'src/stores/',
  'src/router/',
  'src/utils/',
]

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
        const resolved = resolveImportToPosixRel(file, spec)
        if (
          spec.includes('/tests/') ||
          spec.startsWith('tests/') ||
          resolved?.startsWith('tests/')
        ) {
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
        const resolved = resolveImportToPosixRel(file, spec)
        if (resolved && UI_OR_STATE_PREFIXES.some((prefix) => resolved.startsWith(prefix))) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces engine sub-layering (mitigation.ts and formulas/** cannot import combat/**)', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      if (rel !== 'src/engine/mitigation.ts' && !rel.startsWith('src/engine/formulas/')) {
        continue
      }
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      for (const spec of imports) {
        const resolved = resolveImportToPosixRel(file, spec)
        if (resolved?.startsWith('src/engine/combat/')) {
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
        const resolved = resolveImportToPosixRel(file, spec)
        if (resolved && UI_OR_STATE_PREFIXES.some((prefix) => resolved.startsWith(prefix))) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces pure data adapters in src/data/ (no HTML/Tailwind markup)', () => {
    const violations: string[] = []
    for (const file of srcFiles) {
      const rel = toPosixRel(file)
      if (!rel.startsWith('src/data/')) {
        continue
      }
      const content = fs.readFileSync(file, 'utf8')
      if (SPAN_CLASS_RE.test(content)) {
        violations.push(rel)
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
        const resolved = resolveImportToPosixRel(file, spec)
        if (resolved?.startsWith('src/views/') || resolved?.startsWith('src/components/')) {
          violations.push(`${rel} -> ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('enforces acyclic module graph inside src/engine/ (zero circular dependencies)', () => {
    const engineFiles = srcFiles.filter((file) => toPosixRel(file).startsWith('src/engine/'))
    const engineFileSet = new Set(engineFiles.map(toPosixRel))

    const resolveEngineTarget = (fromAbsPath: string, spec: string): string | null => {
      const resolved = resolveImportToPosixRel(fromAbsPath, spec)
      if (!resolved?.startsWith('src/engine/')) {
        return null
      }
      if (engineFileSet.has(resolved)) {
        return resolved
      }
      if (engineFileSet.has(`${resolved}.ts`)) {
        return `${resolved}.ts`
      }
      if (engineFileSet.has(`${resolved}/index.ts`)) {
        return `${resolved}/index.ts`
      }
      return null
    }

    const graph = new Map<string, string[]>()
    for (const file of engineFiles) {
      const rel = toPosixRel(file)
      const imports = extractImports(fs.readFileSync(file, 'utf8'))
      const targets: string[] = []
      for (const spec of imports) {
        const target = resolveEngineTarget(file, spec)
        if (target) {
          targets.push(target)
        }
      }
      graph.set(rel, targets)
    }

    const WHITE = 0
    const GRAY = 1
    const BLACK = 2
    const color = new Map<string, number>()
    const stack: string[] = []
    const cycles: string[] = []

    const dfs = (node: string) => {
      color.set(node, GRAY)
      stack.push(node)
      for (const next of graph.get(node) ?? []) {
        const nextColor = color.get(next) ?? WHITE
        if (nextColor === GRAY) {
          const cycleStart = stack.indexOf(next)
          cycles.push([...stack.slice(cycleStart), next].join(' -> '))
        } else if (nextColor === WHITE) {
          dfs(next)
        }
      }
      stack.pop()
      color.set(node, BLACK)
    }

    for (const node of graph.keys()) {
      if ((color.get(node) ?? WHITE) === WHITE) {
        dfs(node)
      }
    }

    expect(cycles).toEqual([])
  })

  it('enforces E2E smoke-flow coverage for every public route in src/router/index.ts', () => {
    const routerSource = fs.readFileSync(path.join(SRC_DIR, 'router', 'index.ts'), 'utf8')
    const smokeSource = fs.readFileSync(
      path.join(ROOT_DIR, 'tests', 'e2e', 'smoke-flows.spec.ts'),
      'utf8',
    )

    const routeBlockRe = /path:\s*['"]([^'"]+)['"][\s\S]*?(?=\n\s*\},)/gu
    const publicHashRoutes: string[] = []
    let match: RegExpExecArray | null = routeBlockRe.exec(routerSource)
    while (match !== null) {
      const block = match[0]
      const routePath = match[1]!
      if (!block.includes('redirect:') && !routePath.includes(':pathMatch')) {
        publicHashRoutes.push(`#${routePath}`)
      }
      match = routeBlockRe.exec(routerSource)
    }

    expect(publicHashRoutes.length).toBeGreaterThan(0)
    const missing = publicHashRoutes.filter((hashRoute) => !smokeSource.includes(`'${hashRoute}'`))
    expect(missing, 'Public routes missing from tests/e2e/smoke-flows.spec.ts').toEqual([])
  })
})
