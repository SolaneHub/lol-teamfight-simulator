# AI Agent & Developer Directives: LoL Teamfight Simulator

Imperative directives for LLMs and developers modifying this codebase. Zero ambiguity, zero fluff.

## 1. Development & Quality Commands

Always verify changes using `pnpm`. Never push unverified code.

- **Inner Loop (Fast Track — SLA < 3s tests)**:
  `pnpm run verify:inner`
  *(Runs `biome ci --error-on-warnings`, `vue-tsc --build`, and `vitest run` across `tests/{stores,data,engine,studies,ui}/`)*
- **Custom Verification Harness (Invariants, Golden, DDragon Oracle, Perf Budgets)**:
  `pnpm run test:harness`
- **CI Architectural & Data Pipeline Contracts**:
  `pnpm run test:pipeline` *(runs `tests/ci/**/*.test.ts`)*
- **Pre-Release Full Matrix (Inner + Harness + CI + Playwright Chromium Desktop/Mobile & WebKit)**:
  `pnpm run verify:release`

## 2. Core Engineering Directives

1. **Franciscan Minimalism (YAGNI)**: Reject speculative abstractions, unused config knobs, dead code, 1-file nested folders, and barrel re-export shims (import directly from `@/engine/...`, `@/data/...`, `@/stores/...`, `@/views/...`).
2. **Acyclic Dependency DAG (CI-Enforced in `tests/ci/architectural-invariants.test.ts`)**:
   - `src/engine/**`: pure deterministic math & simulation (`mitigation`, `combat/`, `formulas/`, `studies/`). Never imports `views/`, `components/`, `stores/`, `router/`, or `utils/`.
   - `src/data/**`: DDragon/CDragon loaders & parsers. Never imports `views/`, `components/`, `stores/`, `router/`, or `utils/`.
   - `src/stores/**`: Pinia state & safe persistence. Never imports `views/` or `components/`.
   - All tests live strictly under `tests/` (never inside `src/`).
3. **Hot-Path Performance Budgets (Enforced in `tests/harness/perf-budget.test.ts`)**:
   - Extended 5v5 simulation (15s, 10 champions with items & keystones): **`p95 < 10 ms`**.
   - Study Labs full sweeps: **`p95 < 16 ms`** (60fps live sliders).
   - Never introduce per-hit `detectItemPassives` scans, unnecessary allocations, or artificial DI layers in `src/engine/combat/`.
4. **Integration-Heavy, Unit-Light**: Prefer contract-level integration tests against real frozen DDragon snapshots (`public/ddragon/latest.json`) over brittle mocked unit tests.
5. **Zero Patch Hardcoding**: Tests and scripts must resolve the active patch dynamically from `public/ddragon/latest.json`.
6. **Hard Stop on Semi-Reversible Choices**: Never add runtime npm dependencies, alter the Windows/.NET CDragon pipeline contract (`.github/workflows/patch-update.yml`), or break `public/ddragon/` / `public/data/spellFormulas.json` schemas without explicit approval.
