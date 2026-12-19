# AI Slop Cleaner

**[中文文档 (README.zh-CN.md)](./README.zh-CN.md)**

A **local-first, bilingual (EN/ZH) desktop & web utility** built with **Tauri v2 + Vite + React + TypeScript + Tailwind CSS**.

Paste any verbose, sycophantic, AI-flavored text ("sounds right, says nothing"). **AI Slop Cleaner** detects fluff across 6 diagnostic dimensions, strips the noise, and distills the content into a high-density **Information Skeleton** (`Core Conclusion` + `Verifiable Facts` + `Assumptions & Evidence Gaps`).

> Works **100% offline with zero API keys** via its built-in deterministic rule & algorithm engine — or connect to **local Ollama** / any OpenAI-compatible endpoint (LM Studio, DeepSeek, OpenAI, Gemini, OpenRouter, SiliconFlow) for semantic rewriting.

![AI Slop Cleaner Preview](./docs/preview.png)

---

## Features

- **Dual Runtime (Desktop & Web)**:
  - **Tauri v2 Desktop App** (`1280×800`, min `900×640`) with native Rust `reqwest` (`rustls-tls`) proxy commands (`llm_chat_completion`, `ollama_list_models`) so Ollama and cloud APIs run **without WebView CORS issues**.
  - Runs identically as a zero-backend static web app with automatic browser `fetch()` fallback.
- **Zero-API Offline Engine (`<10ms`)**:
  - Real rule-based clause/sentence stripping with 3 strictness presets: **Gentle**, **Balanced**, **Ruthless**.
  - Heuristic skeleton extractor + automated follow-up questions when evidence/numbers are missing.
  - Interactive **Ignore / Restore** per issue with live re-scoring.
- **140+ Bilingual Rules & Structural Algorithms**:
  - **6 categories**: `opening_closing_fluff`, `transition_cliche`, `empty_claim`, `hedging`, `repetition`, and `structural_tell`.
  - **75+ Chinese + 75+ English** curated regex rules with non-overlapping interval merging.
  - Algorithmic **Jaccard repetition detection**, **sentence-length burstiness (CV)** cadence metric, **bold-lead bullet** spam detector, and **em-dash overload** detector (`>= 3`).
  - **Custom Rules (plain & regex)** with JSON import/export + **Whitelist protection**.
- **4 Cleaning Modes**:
  - `Trim Fluff` · `Skeleton` · `Humanize` · `Action Brief`
- **Multi-Provider LLM Workbench**:
  - Multiple saved profiles & 8 presets: **Ollama**, **LM Studio**, **DeepSeek**, **OpenAI**, **Gemini (OpenAI-compat)**, **OpenRouter**, **SiliconFlow**, **Custom**.
  - One-click **Detect Ollama Models** (`/api/tags`) and **Test Connection** latency probe.
  - Optional **session-only API keys** (keeps cloud keys out of `localStorage`).
  - Fault-tolerant JSON parser: strips `<think>...</think>` reasoning tags (DeepSeek-R1 / Qwen3), strips markdown fences, extracts outermost balanced JSON, repairs trailing commas, and clamps scores safely.
- **Rich Inspection & Workflows**:
  - **SVG Slop Score Gauge (0–100)** + 6-dimension breakdown bars + CJK-aware word/char metrics.
  - **Live Highlight View** with category filter pills, hover inspector, and click-to-sync issue list.
  - **CJK-aware Diff Viewer**: `diffChars` for Chinese, `diffWordsWithSpace` for English — toggle **Inline** or **Split Side-by-Side**.
  - **Editable Output** + **Re-clean** iterative pass.
  - **Local History Drawer** (search, pin, up to 50 entries), **Batch Queue** (multi-snippet & multi-file upload + combined Markdown export), **Command Palette (`Ctrl/Cmd+K`)**, **Drag & Drop import**, **Dark/Light themes**, and **Markdown / HTML / TXT / JSON exports**.
- **8 Built-in Bilingual Demos** (4 ZH + 4 EN) so you can explore every view immediately with no setup.

---

## Architecture

```text
ai-slop-cleaner/
├── src-tauri/                  # Tauri v2 Rust backend (CORS-free HTTP proxy & Ollama discovery)
│   ├── src/lib.rs              # llm_chat_completion & ollama_list_models commands
│   ├── capabilities/default.json
│   ├── icons/                  # PNG, ICO, ICNS app icons
│   ├── Cargo.toml
│   └── tauri.conf.json
├── src/
│   ├── core/
│   │   ├── types.ts            # Shared TypeScript interfaces
│   │   ├── slopRules.ts        # 140+ ZH/EN rules, custom rules, whitelist, overlap resolver
│   │   ├── metrics.ts          # CJK-aware counting, burstiness CV, repetition & structural tells
│   │   ├── localCleaner.ts     # Instant deterministic offline cleaning engine
│   │   ├── prompts.ts          # Bilingual dynamic system prompts for 4 modes
│   │   ├── jsonParser.ts       # Fault-tolerant LLM JSON extractor & schema clamping
│   │   ├── llm.ts              # Dual-transport client (Tauri proxy / fetch), presets, health check
│   │   ├── diff.ts             # CJK-aware diff helpers
│   │   ├── export.ts           # Markdown, printable HTML, batch MD & download helpers
│   │   ├── storage.ts          # Safe localStorage persistence (optional session-only keys)
│   │   └── examples.ts         # 4 ZH + 4 EN built-in demos
│   ├── i18n/                   # Auto-detected EN / ZH translations
│   └── components/             # Modular UI panels, modals, diff viewer, gauge, palette
├── tests/                      # Vitest unit tests
├── docs/SPEC_OPTIMIZATION.md   # Audit & upgrades vs. original v0.1 proposal
└── docs/ci-and-release.yml.template # Ready-to-enable GitHub Actions CI + Tauri matrix
```

---

## Getting Started

### Web / Frontend Development

```bash
npm install
npm run dev      # Dev server at http://localhost:1420
npm test         # Run Vitest unit tests
npm run lint     # TypeScript typecheck (tsc --noEmit)
npm run build    # Production bundle in dist/
```

### Desktop App (Tauri v2)

Requires [Rust](https://rustup.rs/) and platform WebView prerequisites ([Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/)).

```bash
npm run tauri:dev    # Launch native desktop window
npm run tauri:build  # Package .msi/.exe (Windows), .dmg (macOS), .deb/.AppImage (Linux)
```

### Pre-built Installers (GitHub Actions)

A ready-to-use cross-platform CI & Tauri v2 desktop release workflow template is provided at [`docs/ci-and-release.yml.template`](./docs/ci-and-release.yml.template). To enable automated builds across `windows-latest`, `ubuntu-22.04`, and `macos-latest`, copy it to `.github/workflows/ci-and-release.yml` (directly on GitHub or after granting the `workflow` token scope via `gh auth refresh -s workflow`).

### Using Local Ollama (100% Offline)

1. Install [Ollama](https://ollama.com/) and pull a model:
   ```bash
   ollama pull qwen2.5:7b
   ```
2. Open **Settings → LLM & Endpoints → Ollama (Local Offline)**.
3. Click **Detect Ollama Models**, then **Test Connection**, and save.
4. API Key can be left blank or set to `ollama`.

---

## Optimization Notes

See [`docs/SPEC_OPTIMIZATION.md`](./docs/SPEC_OPTIMIZATION.md) for the detailed comparison between the initial v0.1 Gemini proposal and the v0.2 implementation.

## License

[MIT](./LICENSE) © 2026 Eric-gui-1
