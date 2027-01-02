# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.11.0] - 2027-01-02

### Added

- **Combat Engine & Spell Formulas Expansion (+32 Abilities, 6 New Champions)**: Added Vayne (Q/W/E/R), Kog'Maw (Q/W/R), Syndra (Q/R), Fiora (Passive/Q/R), Kha'Zix (Passive/Q), and Kai'Sa (Passive/Q/W/R), and expanded existing roster mechanics for Akali (Passive/E), Riven (Q/R), Brand (E/R), Teemo (R), Malzahar (W/R), Zed (Q/W/E), Malphite (W/E/R), and Thresh (W/E/R), updating `docs/status/champions.md` to 24 implemented champions and 75 tested abilities.
- **Combat Badge & DoT Icon Mapping**: Added DDragon icon/label mappings in `src/utils/calculatorDisplay.ts` for all new champion combat badges and DoT effects (`teemo_shroom`, `malzahar_null_zone`).
- **Calculator & Study Views Loading/Empty States**: Added loading and empty-draft/empty-item banners in `CalculatorView.vue`, `AdcFirstItemStudyView.vue`, and `ArmorPenStudyView.vue` with navigation CTA back to the workshop.

### Changed / Refactored

- **CI & Dependencies**: Pinned GitHub Actions to commit SHAs and bumped `vite-plugin-pwa` (2.0.0), `actions/setup-dotnet` (6), and `actions/github-script` (9).

### Testing

- **Engine, UI, Harness & E2E Coverage**: Added unit/integration tests for the 32 new champion mechanics (`combat-simulation.test.ts`, `spell-calculator.test.ts`), new badge/status integration suite (`tests/ui/calculator-display.test.ts`), re-baselined golden scenario S7 in `tests/harness/golden-scenarios.test.ts`, and added Playwright E2E smoke tests for Calculator empty draft and Study Views loading/empty banners.

## [1.10.0] - 2027-01-02

### Added

- **Combat Engine Champion Mechanics (+6 Abilities)**: Implemented Twitch E (Contaminate) & R (Spray and Pray), Ahri Q (Orb of Deception outbound magic + return true damage), Zed Passive (Contempt for the Weak) & R (Death Mark 3s damage accumulation and detonation), and Aatrox E (Umbral Dash passive omnivamp amplified by World Ender R), with integration tests and updated `docs/status/champions.md` (43/90 tested roster abilities).
- **Global DDragon Error Banner & UI States**: Added global DDragon error alert with Retry in `App.vue` (suppressed on the workshop grid) and loading/error/empty states in `ItemSelectorModal`, `RuneBuilderModal`, `HeliaCalculatorView`, `BloodletterCalculatorView`, and `SeraphineStudyView`.

### Changed / Refactored

- **DDragon Store Simplification**: Removed unused multi-patch switching state and persistence (`availablePatches`, `currentPatch`, `isPatchLoading`, `setPatch`) from `ddragonStore`, keeping offline-first `fetchLatestPatch` and `loadData`.

### Testing

- **E2E Smoke Coverage**: Added Playwright smoke test covering global DDragon error banner display and Retry recovery on `#/helia`, and updated store tests for the simplified `ddragonStore` API.

## [1.9.0] - 2027-01-02

### Added

- **Objective Buffs Panel**: Added collapsible `ObjectiveBuffsPanel` in `CalculatorView` for Blue/Red Baron, Elder, Red/Blue buffs, elemental drake stacks (0–4), Dragon Soul selection, and per-side reset.
- **Combat Engine Champion Mechanics (+12 Abilities)**: Implemented Aatrox R (World Ender AD & incoming heal amplification), Darius W (Crippling Strike) & E (passive armor pen), Garen Q (Decisive Strike), W (Courage DR + shield) & E (-25% armor shred), Brand W (Ablaze bonus), Riven Passive (Runic Blade) & E (Valor shield), Jinx Q (Fishbones toggle), Cassiopeia E (Twin Fang poison bonus & heal), and Ahri W (3-flame multi-hit), with full integration tests and updated `docs/status/champions.md` (37/90 tested roster abilities).

### Changed / Refactored

- **Stores Persistence & Cleanup**: Removed dead legacy fields from `calculatorStore`, clamped elemental drake stacks (`0..4`) and validated Dragon Soul on hydration, persisted/sanitized `masterworkItems`, `runeStacks`, and dedicated stack fields in `draftStore`, and ensured complete slot cleanup on unassign/reset/item replacement.
- **CI & Dependencies**: Split GitHub Pages build and deploy jobs in `deploy.yml` and bumped `vue-tsc`.

### Fixed

- **Customizer Icons & DDragon Error State**: Prevented double-prefixing in `getRuneIconUrl`, fixed stat shard keys/icons/descriptions in `RuneBuilderModal` and `CustomizerView`, and added a DDragon error alert with Retry action in `ChampionSelectionGrid`.

### Testing

- **E2E & Golden Scenarios**: Added E2E smoke flows for DDragon retry recovery, Objective Buffs persistence/reset, and workshop champion switching; recalibrated golden regression bands for the new champion mechanics.

## [1.8.4] - 2026-12-30

### Fixed

- **Helia / Mel E Formula**: Synced Mel E (Solar Snare) formula with patch `16.23.1` (`5148243`).
- **CI Workflow**: Fixed environment variable quoting in `patch-update.yml` (`02ad27e`).

### Changed / Refactored

- **Combat Engine**: Memoized `getLiveStats` calls and removed dead lifeline branch in `damagePipeline.ts`; slimmed down `championStatusService.ts`.
- **Test Architecture & Harness**: Consolidated engine, data, and store tests onto the shared `ddragonFixture`, added full active DDragon `catalog-sweep.test.ts`, enforced acyclic module graph inside `src/engine/`, expanded E2E smoke flows, and streamlined Vitest/Playwright runner configs.
- **Security & Documentation**: Added CodeQL workflow (`codeql.yml`), updated `README.md` with official banner, and refreshed `docs/status/champions.md` test references.

## [1.8.3] - 2026-12-29

### Changed

- **CI & Automation**: Hardened `patch-update.yml` (concurrency group, least-privilege permissions, patch-aware PR titles, and rework issue deduplication), added grouped Dependabot config, Dependabot auto-merge workflow for passing minor/patch PRs, and GitHub issue templates.
- **Documentation & Governance**: Added `LICENSE` and `SECURITY.md`, relocated `ARCHITECTURE.md` to `docs/ARCHITECTURE.md`, and updated `README.md` structure and license links.
- **Repository Config**: Removed `.editorconfig`, `.vscode/` settings/extensions, and the redundant editor block in `.gitignore`.

## [1.8.2] - 2026-12-19

### Fixed

- **Jack Of All Trades Scaling**: Aligned adaptive force bonuses at 5+ (`+8 AP / +4.8 AD`) and 10+ (`+20 AP / +12 AD`) stacks with DDragon across combat stats, rune stack descriptions, Seraphine Study Lab, and engine tests (`24ca8cc`).

## [1.8.1] - 2026-12-02

### Fixed

- **Seraphine W Heal Formula**: Aligned Seraphine W missing-HP heal formula in the combat simulator (`c20a9d7`).
- **Tooltip XSS Sanitization**: Relocated `abilityKitHelpers` to `src/utils/` with XSS sanitization and added unit tests (`c707d1f`).

### Changed / Refactored

- **Seraphine Study Lab Modularization**: Decomposed Seraphine engine modules into `src/engine/studies/seraphine/` and centralized Helia synergy item specs in `src/engine/studies/helia/constants.ts` (`aa921a2`).

### Testing & CI

- **Verification Harness & Docs**: Expanded Study Lab oracle, architectural invariants, fuzz contracts, performance budgets, E2E smoke flows, and `ARCHITECTURE.md` (`5241236`).

## [1.8.0] - 2026-12-01

### Added

- **Seraphine Study Lab**: Added dedicated Seraphine Study Lab with W aura math engine, multi-cast cycle simulator, runes/boots/scaling UI, and test suite (`46df390`).

### Changed / Refactored

- **Heal Calculator Expansion**: Expanded Echoes of Helia Lab into Heal Calculator with Echoes of Helia, Redemption, Mikael's Blessing, Imperial Mandate, and Shurelya's Battlesong toggles, Grievous Wounds switch, official LoL Attack Speed ratio / windup-backswing frame math, and optimal AA weaving (`eccf8fb`).

### Fixed

- **Solstice Sleigh Heal Calculation**: Fixed Solstice Sleigh 2× heal calculation (support + nearby ally) in Heal Calculator (`eccf8fb`).

## [1.7.0] - 2026-11-30

### Added

- **Versioned Draft Persistence**: Added versioned `localStorage` persistence for `draftStore` so drafted teams, items, runes, and buffs survive page reloads, backed by reload E2E coverage (`137e428`).

### Changed / Refactored

- **Study Labs & Monolith View Decomposition**: Decomposed monolith views, removed the dead Proplay toggle, and unified the Study Labs layout (`2772f3f`).
- **Tooling & Formatting Alignment**: Silenced Biome info noise, aligned `.husky/pre-commit` hooks, and normalized repository formatting (`316a09c`).

### Fixed

- **Tooltip XSS Sanitization & Data Catch Cleanup**: Enforced strict HTML sanitization for tooltips and cleaned up redundant catch blocks in `src/data/` (`8264b92`).
- **Calculator & SquadPanel Fixes**: Resolved mojibake, fixed `SquadPanel` Blue/Red rendering, corrected combat log timestamp binding, and tightened strict typing (`b1b5da6`).

### Testing & CI

- **Exhaustive Contract & Fuzz Harness**: Added exhaustive JSON contract validation, a property/fuzz harness, and updated architecture documentation (`08bda9d`).

## [1.6.2] - 2026-11-30

### Fixed

- **Stale `WeakMap` Cache on In-Place Mutations**: Eliminated stale `WeakMap` cache hits when `slot.items` or `SideBuffs` are mutated in place.
- **Aftershock Bonus MR**: Fixed Aftershock bonus Magic Resist calculation to use `target.baseBonusMr` instead of the hardcoded `20` fallback.

### Performance

- **Bounded Workbox PWA Precache (<5 MB)**: Configured Workbox precaching under 5 MB with `cleanupOutdatedCaches` and `CacheFirst` runtime caching for local DDragon/CDragon assets.
- **Boot Fetch Removal**: Removed the unused 655 KB `spellFormulas` fetch during `ddragon` store initialization.
- **Hot-Path Precomputation**: Precomputed participant and rune flags in `participantInit` and `combatSimulationService` to eliminate per-hit scans in `actionExecutor` and `damagePipeline`.

### Changed / Refactored

- **Flattened `src/types/*.ts`**: Removed `src/types/index.ts` and nested `*/index.ts` barrel shims in favor of direct domain modules (`champions.ts`, `draft.ts`, `items.ts`, `runes.ts`).
- **Store & Tooltip Cleanup**: Deduplicated `SideBuffs` and `CombatAction` in `src/stores/calculator.ts` and extracted `formatTooltipTags` into `src/utils/tooltipFormatter.ts`.
- **Modular Study Labs**: Decomposed `heliaMath.ts`, `bloodletterMath.ts`, and their Vue views into cohesive modules under `src/engine/studies/{helia,bloodletter}/` and `src/components/studies/`.

### Testing & CI

- **Hardened DAG Invariants**: Extended `tests/ci/architectural-invariants.test.ts` to enforce relative import boundaries, engine sub-layering, and pure `src/data/` isolation.
- **Expanded DDragon Oracle & Regression Tests**: Extended `tests/harness/ddragon-consistency.test.ts` to Bloodletter synergy items and Echoes of Helia, and added in-place mutation regression tests.
- **Node 24 CI & E2E Coverage**: Aligned GitHub Actions workflows to Node 24, deduplicated CI builds, aligned `.husky/pre-commit` to `check:ci`, and expanded Playwright E2E coverage for item equip -> Calculator, Study Labs, and PWA budget.

## [1.6.1] - 2026-11-29

### Changed / Refactored

- **Maximum TypeScript 6 Strictness**: Enabled `strict`, `checkJs`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedSideEffectImports`, `erasableSyntaxOnly`, and `verbatimModuleSyntax` across `tsconfig.app.json`, `tsconfig.node.json`, and the new `tsconfig.tests.json` (wired into `tsconfig.json`).
- **Biome `preset: "all"` & Domain Rules**: Upgraded `biome.json` to `preset: "all"` with full `vue`, `project`, `types`, `tailwind`, `test`, and `playwright` domains plus automatic import organization.
- **Core, Store & UI Hardening**: Aligned `src/data/`, `src/engine/`, `src/stores/`, `src/router/`, `src/components/`, and `src/views/` with strict TypeScript 6 and Biome rules (named `router` export, optional `attackerBuffs`/`defenderBuffs` in `CombatSimulationInput`, hoisted Unicode regexes, JSON import attributes, explicit block braces, and semantic `<fieldset>` rank controls in `AbilityKitInspector.vue`).

### Tooling & Testing

- **Node 24 Pinning**: Added `.node-version` (`24`) for consistent local and toolchain runtime selection.
- **Test Suite Alignment & Rename**: Renamed `tests/data/champion-stats.test.ts` to `tests/data/item-stats.test.ts` and updated all unit, integration, harness, CI, and Playwright E2E suites plus `playwright.config.ts` to pass `vue-tsc --build` and zero-warning Biome CI.

## [1.6.0] - 2026-11-29

### Added

- **PR Verification Workflow (`.github/workflows/ci.yml`)**: Added dedicated pull request CI workflow running `verify:inner`, `test:harness`, `test:pipeline`, Chromium E2E, and `build`.
- **CI-Enforced Architectural DAG Invariants (`tests/ci/architectural-invariants.test.ts`)**: Enforced acyclic dependency boundaries across `src/engine/`, `src/data/`, `src/stores/`, and `tests/`.
- **DDragon ↔ Study Labs Consistency Oracle (`tests/harness/ddragon-consistency.test.ts`)**: Automated verification that Study Lab item stats and gold costs match frozen DDragon `item.json` snapshots.
- **WebKit E2E Release Matrix**: Added `webkit-desktop` to `playwright.config.ts`, `test:e2e:release` script, and updated `.github/workflows/deploy.yml` to run Chromium + WebKit.
- **SSOT Engineering Documentation**: Added `ARCHITECTURE.md` and `AGENTS.md` documenting module hierarchy, test architecture, DAG invariants, performance budgets, and verification commands.

### Changed / Refactored

- **Unified Modular Architecture (`src/data/` & `src/engine/`)**: Eliminated `src/services/` and its barrel re-export shim (`src/services/index.ts`) by migrating external DDragon/CDragon adapters to `src/data/` and pure calculation modules to `src/engine/{combat,formulas,studies}/`.
- **Combat Executor Decomposition**: Split the 1,521-line `actionExecutor.ts` into 4 cohesive combat modules (`actionExecutor.ts`, `championOverrides.ts`, `keystoneProcs.ts`, `onHitEffects.ts`) and optimized `participantInit.ts`.
- **UI & Store Simplification**: Refactored `src/utils/calculatorDisplay.ts` into a data-driven `BADGE_RULES` table and extracted `createEmptyDraftSlot` factory in `src/stores/draft.ts`.
- **Mirrored Test Hierarchy (`tests/`)**: Moved all unit/integration suites from `src/__tests__/` into `tests/{helpers,data,stores,engine,studies,ui}/` and pipeline contract tests to `tests/ci/`.
- **Strict Zero-Warning Biome Checks**: Upgraded `check:ci` to `biome ci --error-on-warnings src/ tests/` and updated `biome.json` test overrides.

### Fixed

- **Dynamic Patch Fallback**: Replaced hardcoded `'16.18.1'` / `'16.23.1'` fallback patch strings in `scripts/{diff-patch,generate-spell-formulas,pipeline}.cjs` and `src/App.vue` with dynamic resolution from `public/ddragon/latest.json` / `'latest'`.
- **Dead Code & Hygiene**: Removed dead `sanitizeActions` helper in `src/stores/calculator.ts`, removed `!important` overrides in `src/index.css`, and fixed strict Biome/template warnings across views and components.

### Testing & CI

- **Expanded Integration & Study Lab Coverage**: Expanded `ddragonStore`, `draftStore`, `calculatorStore`, persistence, Study Labs monotonicity/crossover, and end-to-end combat integration tests.
- **Tightened Performance & Invariant Gates**: Expanded golden scenarios & invariants and tightened the 5v5 simulation performance budget from `p95 < 50 ms` to `p95 < 10 ms`.

## [1.5.0] - 2026-11-29

### Added

- **4 Theorycrafting Study Labs**:
  - **Echoes of Helia Study Lab**: Mathematical modeling, soul shard procs, and interactive break-even analysis.
  - **Bloodletter's Curse Study Lab**: Carrier role profiling, MR shred stacking, and teamfight value analysis.
  - **Armor Penetration Study Lab**: Lethality vs. % Armor Pen curves and Mortal Reminder vs. Lord Dominik's Regards break-even calculations.
  - **ADC 1st Item Study Lab**: Decision matrix comparing Kraken Slayer, Blade of the Ruined King, and Yun Tal Wildarrows across target HP/Armor profiles.
- **Runes Combat Triggers & Stack UI**:
  - Added combat rune triggers and interactive stack UI support for scaling runes and items.
- **Versioned Persistence & Store Safety**:
  - Added Node-safe `localStorage` wrapper (`src/stores/persistence.ts`) with `schemaVersion: 1`, migration/fallback handling, debounced writes in `calculator.ts`, deterministic action IDs, and `resetActivePatch` in `championService.ts`.

### Changed / Refactored

- **Modular Combat Engine (`src/services/combat/`)**:
  - Decomposed the 3,035-line `combatSimulationService.ts` monolith into 5 cohesive modules (`types.ts`, `participantInit.ts`, `damagePipeline.ts`, `dotEngine.ts`, `actionExecutor.ts`) plus a lean 267-line orchestrator.
  - Unified all damage mitigation calculations onto `src/engine/mitigation.ts` (including `computeEffectiveResistanceValue`).
- **Item Stat Parser Deduplication**:
  - Unified HTML stat parsing between `parseItemStatsFromDescription` and `parseStatsFromDescription` in `src/services/items/itemService.ts` while preserving public exports.
- **Tooling & UI Polish**:
  - Migrated linting/formatting to **Biome** (`check`, `check:ci`) and improved responsive accessibility (a11y) and Largest Contentful Paint (LCP) UI performance.
  - Removed orphaned `src/views/BrowserView.vue` and unused interfaces in `src/engine/types.ts`.

### Fixed

- **Thornmail Reflect Bug**: Fixed Thornmail reflect damage calculation and mitigation handling in the unified combat pipeline.
- **Template Syntax**: Removed duplicate closing `</script>` tag in `AbilityKitInspector.vue` and normalized trailing newline in `calculatorDisplay.ts`.

### Testing & CI

- **Draft-to-Sim Integration & Mitigation Regression Suites**:
  - Added `src/__tests__/integration-draft-to-sim.test.ts` (full 5v5 simulation on real DDragon `16.23.1` data), `src/__tests__/mitigation-regression.test.ts`, and `src/__tests__/stores-persistence.test.ts`.
- **Custom Isolated Test Harness (`tests/harness/`)**:
  - Added `vitest.harness.config.ts` with 120 seeded invariant tests, 10 golden scenarios, and micro-benchmark performance budgets (`p95 < 16ms` / `< 50ms`).
- **Playwright E2E & Release Gates**:
  - Added `playwright.config.ts` and `tests/e2e/smoke-flows.spec.ts` covering Chromium Desktop and Mobile viewports.
  - Added `test:e2e` and `verify:release` scripts and integrated `check:ci`, `test:harness`, `test:pipeline`, and `test:e2e` into `.github/workflows/deploy.yml`.

## [1.4.0] - 2026-09-10

### Added

- **Dynamic Latest vs Previous Patch Diffing**:
  - Upgraded `scripts/diff-patch.cjs` and `scripts/pipeline.cjs` to automatically query Riot's API (`versions.json`) and compare the latest live patch against its immediate predecessor (e.g. `16.17.1` ➔ `16.18.1`).
  - Added autonomous fallback to local semver-sorted versions if offline.
  - Automatically fetches missing Data Dragon assets and compiles formula files on demand.
- **Automated Patch Data Cleaner (`npm run clean:patches`)**:
  - Added [`scripts/clean-patches.cjs`](scripts/clean-patches.cjs) to automatically prune obsolete DDragon version directories and older `spellFormulas-<patch>.json` files based on a configurable retention policy (default: retains the 2 most recent patches for diff comparisons).
  - Automatically cleans redundant legacy files (`spellFormulas-latest.json`, etc.).
  - Integrated into [`scripts/pipeline.cjs`](scripts/pipeline.cjs) as Step 6/6 during automated patch synchronization.
- **Full Implementation of All 24 AP Legendary Items**:
  - Implemented all remaining 24 AP Legendary items into the simulator engine while strictly preserving `itemClassMap` in `src/services/items/itemService.ts`:
    - **Nashor's Tooth**: Icathian Bite on-hit magic damage scaling (`15 + 15% AP`) with combat badge `🦷 Nashor`.
    - **Guinsoo's Rageblade**: Wrath on-hit flat magic damage (`30`) with combat badge `⚔️ Guinsoo`.
    - **Hextech Gunblade**: Active lightning bolt burst (`150-250 + 30% AP`) with combat badge `⚡ Gunblade`.
    - **Hextech Rocketbelt**: Supersonic active dash burst (`125 + 15% AP`) with combat badge `🚀 Rocketbelt`.
    - **Dusk and Dawn**: Solar/Lunar strike scaling (`100% Base AD + 50% AP`) with combat badge `🌅 Dusk & Dawn`.
    - **Imperial Mandate**: Coordinated Fire ability damage scaling (`60 + 3.5/lvl`) with combat badge `👑 Mandate`.
    - **Echoes of Helia**: Soul Siphon ability damage scaling (`60 + 3/lvl`) with combat badge `🌟 Helia`.
    - **Ardent Censer**: Sanctify bonus on-hit magic damage (`20`) with combat badge `✨ Ardent`.
    - **Horizon Focus**: Hyperfocus +10% damage amplification in both `spellCalculatorService` and `combatSimulationService` with combat badge `🎯 Horizon (+10%)`.
    - **Actualizer**: +15% spell damage amplification with combat badge `⚡ Actualizer (+15%)`.
    - **Rylai's Crystal Scepter**: Rimefrost ability slow with combat badge `❄️ Rylai Slow`.
    - **Banshee's Veil**: Annul spell shield blocking the first hostile magic damage spell (`0 damage`, `🛡️ Banshee Blocked`) and zeroing attacker inflated metrics.
    - **Morellonomicon**: Affliction applying Grievous Wounds for 3.0s (`🩸 Grievous Wounds`), cutting incoming heals by 40%.
    - **Seraph's Embrace**: Awe bonus AP from bonus mana (`2% bonus mana`) and Lifeline emergency shield (`250 + 20% max mana`) triggered below 30% HP with combat badge `🛡️ Lifeline (+Shield)`.
    - **Archangel's Staff**: Awe bonus AP from bonus mana (`1% bonus mana`).
    - **Rod of Ages**: Timeless stacking (+10 HP, +30 MP, +3 AP per stack up to 10 stacks, default 10 stacks) with custom stack control.
    - **Mejai's Soulstealer**: Glory stack scaling (+5 AP per stack up to 25 stacks, +10% Move Speed at >= 10 stacks).
    - **Cryptbloom**: 30% Magic Penetration and Life from Death healing nova (`50 + 50% AP`) on champion takedown to all living allies with combat badge `🌸 Cryptbloom Nova`.
    - **Dawncore**: First Light AP & Heal/Shield conversion (+10 AP & +2% Heal/Shield Power per 100% base mana regen).
    - **Cosmic Drive, Zhonya's Hourglass, Moonstone Renewer, Shurelya's Battlesong, Staff of Flowing Water**: Full passive detection, ability haste, and live stat tracking.
- **Dedicated Unit Test Suite (`ap-legendaries.test.ts`)**: Added 21 unit tests validating all 24 AP Legendary item passives, scalings, shields, heals, damage amps, and combat events (100% passing).
- **Documentation Matrix Update**: Updated `docs/status/items.md` tracking matrix, elevating Legendary coverage to 43% (48/111 items) and total coverage to 46% (94/203 items).

---

## [1.3.1] - 2026-09-09

### Added

- **Void Staff Implementation**: Fully implemented Void Staff (ID 3135, 3000g) with Dissolve (+40% Magic Penetration) and +95 AP:
  - Integrated into `ItemPassiveState` (`hasVoidStaff`) and `detectItemPassives`.
  - Added Magic Penetration and Armor Penetration filters and Italian keyword resolution (`bastone del vuoto`) to `ItemSelectorModal.vue`.
  - Added support for `rPercentMagicPenetrationMod` and `rFlatMagicPenetrationMod` in `parseItemStatsFromDescription`, `mapItem`, and `draftService`.
  - Verified spell damage mitigation (+25% damage against 100 MR targets) and combat simulation scaling with dedicated test suite (`void-staff.test.ts`).
  - Updated `docs/status/items.md` tracking matrix.
- **Deathfire Touch Keystone**: Fully simulated Deathfire Touch (ID 8992) with 2s AoE / 4s Single Target magic burn (3–12 + 2.5% AP + 7% bAD/s) and +75% damage amplification after 3 seconds of continuous burn (`🔥 DFT +75%`).
- **Runes & Keystones Matrix**: Added `docs/status/runes.md` tracking all active and backlog Keystones and combat runes.
- **Action Creator Quick Snap**: Added `⏱️ Last Damage (X.Xs)` button in the Action Creator toolbar and made combat log event timestamps directly clickable to instantly snap next action timestamps.

### Changed & Improved

- **Blackfire Torch (Baleful Blaze) Engine Accuracy**:
  - Implemented 1st tick instant proc upon ability impact + remaining 5 periodic ticks over 2.5s (total 6 ticks = 60 + 6% AP).
  - Stacks additively with Rabadon's Deathcap and Infernal Might AP multipliers.
  - Multi-user stacking across different champions.
  - Simultaneous spells at $t=0.0s$ stay at 6 ticks (no duplicate proc).
  - Recasting while burning refreshes duration to 3.0s without duplicate proc, extending ticks (e.g. 7 ticks for recast at 0.1s–0.5s) matching live League of Legends behavior verified in Practice Tool.
- **Seraphine Combat Alignment**:
  - Unified Surround Sound (W) team shield and missing HP heal into a single log event per ally with silver shield and emerald green heal badges; heal activates only on Echo or pre-existing shield.
  - Unified Echo Q and E double-cast into a single combat action with `🎶 Echo` badge, computing dynamic execute damage on the 2nd wave.
- **Cleaned UI Controls**: Removed redundant `Reset 0s` button from the Action Creator toolbar.

---

## [1.3.0] - 2026-09-09

### Added

- **Unified Draft & Workshop View**: Merged the Draft Simulator and Build Workbench into a unified, seamless "Draft & Workshop" experience with slot assignment, picking mode, and quick unassignment.
- **Search Bar Clear Button**: Added an instant `✕` button to clear champion search filters in workshop and browser views.
- **Champion Name Marquee Animation**: Implemented continuous horizontal marquee scrolling on hover for champion portraits with names longer than 6 characters.
- **Untested Champion Grayscale Indicator**: Added visual status differentiation rendering untested champions in grayscale (`grayscale contrast-125 brightness-90`) and tested champions in vibrant full color.
- **Champion Implementation Registry**: Created `championStatusService` centralizing verification status and test suites for all champions.
- **Real-Time Combat Simulation Engine**: Implemented simulation engine (`combatSimulationService`) with customizable test durations (1–20s), spell cooldown enforcement, ticking DoTs, armor/MR shred stacking, and item passives.
- **Item Passives Expansion**: Added combat simulation support for Immolate auras (Sunfire Aegis, Hollow Radiance), Hatefog pool (Malignance), and burn DoTs (Fated Ashes).
- **Comprehensive Documentation Matrices**: Added complete tracking registries under `docs/status/`:
  - `docs/status/champions.md`: Tracks all 173 champions broken down by Passive, Q, W, E, R with GitHub Flavored Markdown (GFM) task list checkboxes.
  - `docs/status/items.md`: Tracks all 203 items categorized into Unique, Starter, Basic, Epic, and Legendary tiers.
- **Modernized README Dashboard**: Updated `README.md` with an overview table linking directly to documentation matrices.

### Fixed & Styled

- **GFM Task List Checkboxes**: Switched documentation checkboxes from raw HTML `<input>` tags to GitHub Flavored Markdown (`- [x]` / `- [ ]`) syntax so they render as native interactive checkboxes directly on GitHub.
- **Slot Card Interaction & Selection Styling**: Harmonized draft slot card borders, eliminated dashed borders and opacity jumps, and centered vector SVG `+` and `✕` icons.
- **Rune Selection Circle Animations**: Fixed visual jumping in `RuneBuilderModal.vue` by keeping constant 2px borders and adding glowing concentric rings per rune tree.

---

## [1.2.1] - 2026-09-08

### Added

- **Patch 16.17.1 Assets**: Updated Data Dragon and Community Dragon game assets for patch 16.17.1.
- **Customizer Enhancements**: Added Mid quest toggle, level 19–20 stats extrapolation, and Heal/Shield power scaling.
- **Unified Pipeline Script**: Added `scripts/pipeline.cjs` for automated patch data fetching and semantic diff analysis.

### CI / CD

- **Decoupled Workflows**: Split patch updates into `patch-update.yml` and dedicated GitHub Pages deployment into `deploy.yml`.
- **Fast Deployments**: Optimized GitHub Pages deployment to run on Ubuntu with `pnpm 10` and frozen lockfiles.

---

## [1.2.0] - 2026-09-04

### Added

- **Automated Patch Pipeline & Semantic Diff**: Added `diff-patch.cjs` to categorize patch updates into safe numeric changes vs reworks/mechanic changes.
- **GitHub Action Automation**: Integrated complete patch update & deploy workflow (`deploy.yml`) with automated test runs, artifact upload, and automated Pull Requests on safe diff reports.
- **DDragon Offline Sync Utility**: Added `sync-ddragon.cjs` downloading deterministic, frozen JSON files (`championFull`, `item`, `runesReforged`).
- **Headless CDragon Downloader**: Replaced manual binaries with `scripts/download-cdragon.ps1` that automatically downloads and manages `snip-snip` without committing executables.
- **Blackfire Torch Stack Calculations**: Integrated dynamic AP escalation based on maximum ability targets hit in `CalculatorView.vue`.

### Changed / Refactored

- **Public Directory Reorganization**: Centralized static assets cleanly under `public/`:
  - `public/cdragon/`: Community Dragon game data and 2D assets.
  - `public/ddragon/`: Frozen Data Dragon JSON assets per patch version.
  - `public/data/`: Generated spell formulas and HUD mappings.
- **Vite Configuration Streamlining**: Removed manual stream file-serving and directory copy plugins in `vite.config.ts`, delegating asset serving natively to Vite.
- **Repository Cleanup**: Removed deprecated `snip-snip-win-x64/` directory and obsolete `update-patches.yml` workflow.

### Fixed

- **Patch Selector Version Format**: Resolved 404 network failure on patch switching by transmitting valid semantic patch versions (`16.16.1`) while displaying short labels (`16.16`).
- **Offline Patch Switching**: Enabled instant fallback to local `public/ddragon/{patch}` assets for champions and items.

---

## [1.1.0] - 2026-08-04

### Added

- **Dynamic Multi-Patch Selection**: Dynamic loading of the latest patch and top 3 previous versions from Riot's API in a clean dropdown.
- **Auto-Updater Patch Workflow**: Automated weekly GitHub Actions patch workflow for regenerating spell formulas.
- **Improved Formula Parser**: Summation support for composite formula parts in `generate-spell-formulas.cjs`.
- **Aatrox E Omnivamp Scaling**: Full support for Aatrox E healing scaling dynamically on bonus HP.
- **Dynamic Formatting**: Smart health-scaling ratios formatting as `per 100 health` to match official LoL descriptions.

---

## [1.0.5] - 2026-07-31

### Added

- **Dynamic Spell Damage Engine**: Implemented spell calculator executing formulas from CDragon and DDragon data.
- **Dynamic Execute Scaling**: Integrated target HP execute scaling (e.g. Amumu W) and stats-based modifiers in simulation.
- **Modular Item Passives Service**: Added `itemPassiveService` resolving stats, burns (Liandry/Blackfire), and resistance shreds.

### Tested

- **Level Scaling Test Suite**: Added a comprehensive test suite verifying base stats scaling up to Level 18 for all 173 champions.

---

## [1.0.4] - 2026-07-28

### Added

- **Vite PWA Plugin**: Integrated Vite PWA plugin with runtime caching strategies for Riot Data Dragon and Community Dragon CDN resources.

### Refactored

- **CDN Migration**: Migrated all local Data Dragon JSON and image folders to fetch directly from Riot and Community Dragon CDNs to reduce project size.
- **Cleanup**: Removed unused local ddragon assets replaced by CDN.

---

## [1.0.3] - 2026-07-26

### Fixed

- **NaN Stats**: Resolved NaN calculations for armor, magic resistance, and attack speed on Level/Item customizer changes.
- **Item Procs**: Fixed Luden's Companion and Blackfire Torch interaction calculations.
- **ESLint Compliance**: Enforced strict ESLint rules and fixed Vite public imports.
- **UI Artifacts**: Removed white border artifacts by replacing invalid `border-slate-850` with `border-slate-800`.

### Refactored

- **Strict TypeScript Types**: Eliminated multiple `any` occurrences across data stores and services for type safety.

---

## [1.0.2] - 2026-07-24

### Added

- **Seraphine Passive double-cast**: Implemented Echo passive double cast logic in combat simulation.
- **Aatrox Specific Mechanics**: Added Q sequence escalation (Q1, Q2, Q3) with sweetspot multipliers.
- **Muramana Shock**: Added shock on-hit physical damage scaling on Mana in calculation.

### Style

- **Team Splash Arts**: Flipped Blue Team splash images to face right and Red Team to face left.
- **Adaptive Containers**: Equalized containers height in Teamfight Action Creator.
- **Navbar Layout**: Centered desktop navigation links in the header.
- **Responsive Draft Grid**: Configured draft slots to fit dynamically with flex-wrap and responsive font sizes.

---

## [1.0.1] - 2026-07-23

### Fixed

- **GitHub Pages Routing**: Switched to Vue Router Hash Mode and prepended `BASE_URL` to public assets fetching.

### Added

- **CI/CD Deployment**: Setup GitHub Pages CI/CD deploy workflow.

---

## [1.0.0] - 2026-07-22

### Added

- **Initial Release**: Comprehensive 5v5 teamfight simulator for League of Legends.
- **Vue 3 & TypeScript**: Core setup configured with Vite and Tailwind CSS.
- **Vue Router**: Client-side page navigation mapping the Draft Simulator (`/`) and Build Workbench (`/workbench`).
- **Pinia State Management**: Global stores (`ddragon` and `draft`) for loading Riot game data and handling draft slot configurations.
- **Modular Architecture**: Reorganized services and type definitions categorized into modular packages (`champions`, `items`, `runes`, `draft`).
- **Interactive Workbench**: Customizer view enabling levels selection, items selection (including Ornn masterworks), rune setups, and calculated stat overlays.
- **Unit Tests**: Full unit test coverage verifying champion stats overlays and inventory build logic.
