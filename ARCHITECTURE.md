# Architecture & System Design: LoL Teamfight Simulator

This document defines the architectural mental model, idiomatic Vue 3 module hierarchy, acyclic dependency invariants, and verification contracts of `lol-teamfight-simulator`.

---

## 1. 5-Minute Mental Model

The application operates as a deterministic, offline-first client-side pipeline:

1. **Data Pipeline (`scripts/` & `public/`)**: Freezes official Riot Data Dragon (`public/ddragon/<patch>/`) and Community Dragon (`public/cdragon/`, `public/data/spellFormulas.json`) snapshots.
2. **Data Adapters (`src/data/`)**: Offline-first loaders for champions, items, runes, and icon URL resolution (local snapshot first, remote CDN fallback, graceful empty fallback offline).
3. **Simulation & Math Engine (`src/engine/`)**: Pure, deterministic calculation engines with zero UI or Pinia store dependencies:
   - Canonical Riot 4-step resistance mitigation (`mitigation.ts`)
   - Modular teamfight combat simulator (`combat/`: `combatSimulationService`, `participantInit`, `actionExecutor`, `damagePipeline`, `dotEngine`, `championOverrides`, `keystoneProcs`, `onHitEffects`)
   - Pure formula modules (`formulas/`: `draftService`, `spellCalculatorService`, `championStatusService`, `itemPassiveService`, `monsterService`, `runeStackService`)
   - Analytical Study Lab engines (`studies/`: `heliaMath`, `heliaProfiles`, `bloodletterMath`, `armorPenMath`, `adcFirstItemMath`)
4. **State & Routing (`src/stores/`, `src/router/`, `src/types/`)**: Pinia stores, safe versioned `localStorage` persistence (`persistence.ts`), hash routing, and canonical TypeScript interfaces.
5. **Vue 3 Presentation (`src/views/`, `src/components/`, `src/utils/`)**: Page views, reusable UI components, data-driven combat badge display, and Tailwind v4 styles (`src/index.css`).

---

## 2. Unified Modular Architecture (SSOT)

```text
src/
├── main.ts                       # Application bootstrap (Pinia + Router + CSS)
├── App.vue                       # Root responsive shell & native Popover nav
├── index.css                     # Tailwind v4 & design tokens
├── router/index.ts               # Hash routes for Workshop, Calculator & Study Labs
├── stores/                       # Pinia stores (ddragon, draft, calculator, persistence)
├── types/                        # Canonical TypeScript interfaces (champions, items, runes, draft)
├── data/                         # DDragon/CDragon adapters (championService, itemService, runeService, itemIconMap.json)
├── engine/                       # Pure calculation & simulation engines (zero UI/store deps)
│   ├── mitigation.ts             # Canonical Riot 4-step resistance & penetration math
│   ├── types.ts                  # Shared math/engine types
│   ├── combat/                   # Teamfight simulator (orchestrator, executor, pipeline, DoTs, overrides, procs, onHit)
│   ├── formulas/                 # Pure flat calculators (draft, spells, status, itemPassives, monsters, runeStacks)
│   └── studies/                  # Analytical Study Labs (Helia, Bloodletter, ArmorPen, AdcFirstItem)
├── views/                        # Page-level Vue views
├── components/                   # Reusable Vue components (calculator/, customizer/, draft/, PatchSelector.vue)
└── utils/                        # Display formatters (calculatorDisplay.ts)
```

---

## 3. Mirrored Test Architecture (`tests/`)

All tests live strictly outside `src/` and mirror the simulator's domains, plus dedicated verification tiers:

```text
tests/
├── helpers/                      # Shared offline DDragon fixtures (ddragonFixture.ts)
├── stores/                       # Store, offline loader & persistence tests
├── data/                         # DDragon/CDragon parser & adapter tests
├── engine/                       # Combat simulation, draft stats, mitigation, spells, items & runes tests
├── studies/                      # Study Lab math tests (Helia, Bloodletter, ArmorPen, AdcFirstItem)
├── ui/                           # Presentation & display formatter tests
├── ci/                           # Architectural DAG invariants & data pipeline JSON contract tests
├── harness/                      # Custom verification harness (invariants, golden scenarios, DDragon oracle, perf budgets)
└── e2e/                          # Playwright cross-browser flows (Chromium Desktop/Mobile + WebKit)
```

---

## 4. Acyclic Dependency DAG (CI-Enforced)

Enforced automatically by `tests/ci/architectural-invariants.test.ts`:
- `src/engine/**` → pure math & simulation (NEVER imports `views/`, `components/`, `stores/`, `router/`, or `utils/`).
- `src/data/**` → external DDragon/CDragon adapters (NEVER imports `views/`, `components/`, `stores/`, `router/`, or `utils/`).
- `src/stores/**` → Pinia state & persistence (NEVER imports `views/` or `components/`).
- `src/**` → NEVER imports `tests/**`, and zero test files live inside `src/`.
