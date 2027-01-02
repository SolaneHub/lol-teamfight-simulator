<p align="center">
  <img src="docs/github/official_banner.png" alt="LoL Teamfight Simulator — Deterministic 5v5 Engine &amp; Theorycrafting" width="100%">
</p>

<h1 align="center">LoL Teamfight Simulator</h1>

<p align="center">
  <strong>A deterministic, offline-first 5v5 teamfight simulator and theorycrafting suite powered by real Riot Data Dragon &amp; CommunityDragon data for <em>League of Legends</em>.</strong>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/release-v1.11.0-blue.svg" alt="Release"></a>
  <a href="https://developer.riotgames.com/docs/lol#data-dragon"><img src="https://img.shields.io/badge/LoL%20patch-16.23.1-c89b3c.svg" alt="LoL Patch"></a>
  <a href="https://vuejs.org/"><img src="https://img.shields.io/badge/Vue-3.5-42b883.svg?logo=vuedotjs&logoColor=white" alt="Vue 3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-3178c6.svg?logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://biomejs.dev/"><img src="https://img.shields.io/badge/code%20style-Biome-60a5fa.svg?logo=biome&logoColor=white" alt="Code Style: Biome"></a>
  <a href=".github/workflows/codeql.yml"><img src="https://img.shields.io/badge/CodeQL-enabled-brightgreen.svg?logo=github&logoColor=white" alt="CodeQL Enabled"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="https://solanehub.github.io/lol-teamfight-simulator/#/">
    <img src="https://img.shields.io/badge/Launch-Live%20Web%20App-5865F2?style=for-the-badge&logo=githubpages&logoColor=white" alt="Launch Live Web App">
  </a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> •
  <a href="#features">Features</a> •
  <a href="#study-labs">Study Labs</a> •
  <a href="#implementation-matrix">Implementation Matrix</a> •
  <a href="#development">Development</a> •
  <a href="#security">Security</a> •
  <a href="#license">License</a>
</p>

---

<h2 id="quick-start">🚀 Quick Start</h2>

1. **Use Online**: Open the deployed web app directly at [solanehub.github.io/lol-teamfight-simulator](https://solanehub.github.io/lol-teamfight-simulator/#/) (no install required).
2. **Run Locally**: Requires [Node.js](https://nodejs.org/) `^22.18.0 || >=24.12.0` and [pnpm](https://pnpm.io/).
   ```bash
   pnpm install
   pnpm dev
   ```
3. **Simulate**: Draft Blue & Red side compositions, customize levels, items, and runes, and run deterministic 5v5 combat simulations or live 60fps theorycrafting sweeps.

---

<h2 id="features">⚔️ Core Features</h2>

| Module | Capability | Data Source | Details |
| :--- | :--- | :--- | :--- |
| **Team Customizer** | Blue vs. Red 5v5 builder | DDragon `16.23.1` | Champion selection, level scaling, full item slots, runes & keystones |
| **Combat Simulator** | Deterministic teamfight engine | Pure TS math (`src/engine/`) | Mitigation, armor/magic pen, shields, healing, executes, item & keystone passives |
| **Damage Calculator** | Per-spell & rotation breakdown | `spellFormulas.json` + DDragon | Sanitized ability tooltips, ratio scaling, physical/magic/true damage split |
| **Automated Patch Pipeline** | Weekly Riot patch sync | CDragon + DDragon CI | Runs every Thursday at `06:00 UTC` via [patch-update.yml](.github/workflows/patch-update.yml) |

> [!NOTE]
> **UI Color Rule**: Implemented champions appear in **full vibrant color** in the draft and builder grids; untested backlog champions are rendered in **grayscale** (`grayscale opacity-60`).

---

<h2 id="study-labs">🧪 Study Labs</h2>

Interactive theorycrafting labs built with pure deterministic sweep engines (strictly budgeted at `p95 < 16 ms` for 60fps sliders):

| Lab | View | Focus |
| :--- | :--- | :--- |
| **Echoes of Helia** | `HeliaCalculatorView.vue` | Soul shard generation, damage-cap thresholds, uptime & champion DPS profiles |
| **Seraphine** | `SeraphineStudyView.vue` | Q/W/E/R scaling analysis, W heal/shield math & build comparisons |
| **Bloodletter's Curse** | `BloodletterCalculatorView.vue` | Magic resist shred stacking efficiency across multi-target spell rotations |
| **Armor Penetration** | `ArmorPenStudyView.vue` | Break-even enemy healing threshold (Mortal Reminder vs. LDR / Collector) |
| **ADC First Item** | `AdcFirstItemStudyView.vue` | Early-game DPS & gold-efficiency curves across marksman first-item spikes |

---

<h2 id="implementation-matrix">📊 Implementation Matrix</h2>

Exhaustive coverage registries are tracked under `docs/status/`:

| Category | Coverage | Detailed Registry |
| :--- | :---: | :--- |
| **Champions & Abilities** | **18 / 173** *(865 abilities tracked)* | [docs/status/champions.md](docs/status/champions.md) |
| **Items** | **69 / 203** *(Starter, Basic, Epic, Legendary)* | [docs/status/items.md](docs/status/items.md) |
| **Runes & Keystones** | **12 Verified** *(Keystones & Combat Modifiers)* | [docs/status/runes.md](docs/status/runes.md) |

---

<h2 id="development">🛠️ Development Guide</h2>

This project uses [`pnpm`](https://pnpm.io/) for dependency management and verification.

```bash
# Install dependencies
pnpm install

# Fast inner loop (Biome CI, vue-tsc type-check, Vitest unit/integration suite)
pnpm run verify:inner

# Verification harness (invariants, golden scenarios, DDragon oracle, perf budgets)
pnpm run test:harness

# CI architectural & data pipeline contracts
pnpm run test:pipeline

# Full pre-release matrix (Inner + Harness + Pipeline + Playwright Desktop/Mobile & WebKit)
pnpm run verify:release

# Production build
pnpm run build
```

Detailed architectural blueprints, DAG invariants, and hot-path budgets are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). For contributor guidelines and agent directives, refer to [AGENTS.md](AGENTS.md).

---

<h2 id="security">🔒 Security & Automation</h2>

- **Static Analysis**: CodeQL runs automatically on pushes/PRs to `main` and every Monday via [codeql.yml](.github/workflows/codeql.yml).
- **Dependency Hygiene**: Grouped `minor`/`patch` updates for `npm` and `github-actions` are managed by [dependabot.yml](.github/dependabot.yml) with guarded auto-merge via [dependabot-auto-merge.yml](.github/workflows/dependabot-auto-merge.yml).
- **Vulnerability Reporting**: Secret scanning, push protection, and Dependabot alerts are enabled. Report security issues privately as described in [SECURITY.md](SECURITY.md).

---

<h2 id="license">📜 License</h2>

Licensed under the **[MIT License](LICENSE)**. See [LICENSE](LICENSE) for full details.

*League of Legends* is a trademark of Riot Games, Inc. This project is an unofficial community tool and is not endorsed by or affiliated with Riot Games.
