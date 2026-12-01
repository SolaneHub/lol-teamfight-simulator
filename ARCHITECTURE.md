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
   - Analytical Study Lab engines (`studies/`: `helia/`, `bloodletter/`, `seraphine/`, `armorPenMath.ts`, `adcFirstItemMath.ts`)
4. **State & Routing (`src/stores/`, `src/router/`, `src/types/`)**: Pinia stores, safe versioned `localStorage` persistence (`persistence.ts`), hash routing across 7 public routes (including `#/seraphine`), and canonical TypeScript interfaces.
5. **Vue 3 Presentation (`src/views/`, `src/components/`, `src/utils/`)**: Page views, reusable UI components, display/tooltip/ability-kit helpers (`calculatorDisplay.ts`, `tooltipFormatter.ts`, `abilityKitHelpers.ts`), and Tailwind v4 styles (`src/index.css`).

---

## 2. Unified Modular Architecture (SSOT)

```text
src/
├── main.ts                       # Application bootstrap (Pinia + Router + CSS)
├── App.vue                       # Root responsive shell & native Popover nav
├── index.css                     # Tailwind v4 & design tokens
├── router/index.ts               # Hash routes (7 public routes: Workshop, Calculator & 5 Study Labs incl. #/seraphine)
├── stores/                       # Pinia stores (ddragon, draft, calculator, persistence)
├── types/                        # Canonical TypeScript interfaces (champions, items, runes, draft)
├── data/                         # DDragon/CDragon adapters (championService, itemService, runeService, itemIconMap.json)
├── engine/                       # Pure calculation & simulation engines (zero UI/store deps)
│   ├── mitigation.ts             # Canonical Riot 4-step resistance & penetration math
│   ├── types.ts                  # Shared math/engine types
│   ├── combat/                   # Teamfight simulator (orchestrator, executor, pipeline, DoTs, overrides, procs, onHit)
│   ├── formulas/                 # Pure flat calculators (draft, spells, status, itemPassives, monsters, runeStacks)
│   └── studies/                  # Analytical Study Labs (helia/, bloodletter/, seraphine/, armorPenMath.ts, adcFirstItemMath.ts)
├── views/                        # Page-level Vue views (Customizer, Calculator, Helia, Bloodletter, ArmorPen, AdcFirstItem, Seraphine)
├── components/                   # Reusable Vue components (calculator/, customizer/, draft/, studies/, PatchSelector.vue)
└── utils/                        # Display & kit helpers (calculatorDisplay.ts, tooltipFormatter.ts, abilityKitHelpers.ts)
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
├── studies/                      # Study Lab math tests (Helia, Bloodletter, ArmorPen, AdcFirstItem, Seraphine)
├── ui/                           # Presentation, display formatter & abilityKitHelpers tests
├── ci/                           # Architectural DAG invariants & data pipeline JSON contract tests
├── harness/                      # Custom verification harness (invariants, golden scenarios, DDragon oracle, perf budgets, fuzzing)
└── e2e/                          # Playwright cross-browser flows (smoke-flows.spec.ts on Chromium Desktop/Mobile + WebKit)
```

---

## 4. CI & Verification Gates

- **Acyclic Dependency DAG** (`tests/ci/architectural-invariants.test.ts`):
  - `src/engine/**` → pure math & simulation (NEVER imports `views/`, `components/`, `stores/`, `router/`, or `utils/`).
  - `src/data/**` → external DDragon/CDragon adapters (NEVER imports `views/`, `components/`, `stores/`, `router/`, or `utils/`).
  - `src/stores/**` → Pinia state & persistence (NEVER imports `views/` or `components/`).
  - `src/**` → NEVER imports `tests/**`, and zero test files live inside `src/`.
- **DDragon Consistency Oracle** (`tests/harness/ddragon-consistency.test.ts`): Validates declarative Study Lab tables against frozen `public/ddragon/` snapshots.
- **Mathematical Invariants & Golden Scenarios** (`tests/harness/invariants.test.ts`, `golden-scenarios.test.ts`): Verifies mitigation monotonicity, combat conservation, and deterministic golden outputs.
- **Hot-Path Performance Budgets** (`tests/harness/perf-budget.test.ts`): Enforces `p95 < 10 ms` for 15s 5v5 simulations and `p95 < 16 ms` for Study Lab sweeps.
- **Versioned Persistence Fuzzing** (`tests/harness/fuzz-contracts.test.ts`): Fuzzes `localStorage` migration and malformed/corrupted payloads against `persistence.ts`.
- **E2E Route-Coverage** (`tests/e2e/smoke-flows.spec.ts`): Smoke-tests all 7 public routes (including `#/seraphine`) across Chromium Desktop/Mobile and WebKit.

---

## 5. Architectural Tradeoffs, Tensions & Planned Evolutions

- **Simulation Tick (`0.1s` discrete step)**: Balances sub-second combat fidelity (DoTs, attack speed weaving, cooldowns) against the `p95 < 10 ms` 5v5 simulation budget.
- **Offline-First Snapshots vs Live CDN**: Local frozen `public/ddragon/<patch>/` + `public/data/spellFormulas.json` guarantee deterministic CI, zero network flakiness, and <5 MB PWA precache, at the cost of requiring periodic `patch-update` syncs.
- **Open Tensions**:
  - `championOverrides.ts` covers only a subset of the champion roster; remaining champions fall back to generic spell/auto-attack profiles.
  - Some UI components/views remain large (`RuneBuilderModal.vue`, `BuildWorkbenchPanel.vue`, `CalculatorView.vue`) and could be incrementally decomposed.
  - Study Lab views and shared UI controls still have room for further deduplication.
- **Planned Evolutions**:
  - Expand `championOverrides.ts` coverage via data-driven `spellFormulas.json` bindings.
  - Decompose remaining large UI components and deduplicate Study Lab UI shells while keeping `src/engine/` and `src/data/` strictly pure.
