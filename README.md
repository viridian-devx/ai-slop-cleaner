# AntiSlop Studio — Cut AI Fluff for Humans. Compile Tight Prompts for AI.

**[中文文档 (README.zh-CN.md)](./README.zh-CN.md)** · **[Download Desktop App (Releases)](https://github.com/viridian-devx/ai-slop-cleaner/releases/latest)**

> **Stop sending bloated AI drafts to humans — and stop feeding messy, half-baked prompts to AI.**
>
> A fast, **offline-first bilingual (EN/ZH) desktop workbench** built with **Tauri v2 + React + TypeScript**: works **100% offline with zero API keys**, or connects **Ollama / LM Studio / DeepSeek / OpenAI / Gemini** with deterministic fact-checking guardrails.

### Why People Use It (3-Second Before → After)

| Tool | Before | After |
| :--- | :--- | :--- |
| **Slop Cleaner** *(for humans)* | `"Sure thing! Here is a polite email..."` + corporate padding + closing fluff | Clean, natural paragraphs — exact numbers, dates, URLs, and code verified intact by **Fact Guard** |
| **Prompt Lint** *(for AI — single prompt)* | Rambling spoken/ASR prompt with fillers, typos & missing table specs (`−3%` naive cut) | **−34% tighter**, detects `Markdown Table` + missing raw data, flags `待亏率 → 佩戴率` non-destructively |
| **Prompt Lint** *(for AI — multi-file)* | `"Follow the files"` + PDF / Word `.docx` / screenshots | Reads PDF & `.docx` locally, lists file roles, defaults to **`A Confirm first`** with **zero unsolicited rule bloat** |

---

AntiSlop Studio unifies four clearly separated tools behind one editorial sidebar (integrating **Prompt Lint**, merged from `viridian-devx/promptlint`):

1. **Slop Cleaner** — Strips pleasantries, buzzwords, repetition, and filler while **preserving natural prose paragraphs** by default (`Keep Article` / `Tight Essay` / `Skeleton`). Hardened with meta-quote protection and engineering/culinary polysemy guards.
2. **Humanizer** — Pairs **local statistical diagnostics** (sentence-length burstiness σ & CV, connector density, lexical diversity, paragraph symmetry, flagged AI markers) with rhythm-aware rewriting (`Academic` / `Casual` / `Professional`).
3. **Grammar Check** — Proofreads spelling/typos, CJK/English punctuation & spacing, agreement errors, collocations, and awkward/Chinglish phrasing (`Strict Fix` / `With Polish`) with individual `Apply / Ignore` cards.
4. **Prompt Lint** — Dedicated compiler for **instructions sent to AI** (`General / Code / Agent / Analysis / Writing / Academic`): flags vague words, redundant personas, logic conflicts, missing guardrails, and spoken/ASR fillers (`接下去的话`, `看一下那个`, `um/uh/and then like`); reads **attached PDF / Word (`.docx`) / Screenshots / TXT / MD / CSV locally** (`pdfjs-dist` + `mammoth` + `Ctrl+V` image paste); supports **Constraint Restraint (`Relaxed / Balanced / Strict`)**, decoupled **Optional Guardrails**, and **`A Confirm first / B Direct`** workflow; detects **27 input types & 32 output formats** (`ioCatalog.ts`); generates **Concise / Standard / Detailed** three-tier outputs plus a structured **Analysis (`requirements.ts`)** tab; preserves `{{placeholders}}` & code blocks; includes one-click fixes, Diff across all 3 tiers, and `Copy for Web AI`.

> **Works 100% offline with zero API keys** via deterministic local engines for all four modules — or connect **local Ollama** / any OpenAI-compatible endpoint (LM Studio, DeepSeek, OpenAI, Gemini, OpenRouter, SiliconFlow) for semantic rewriting. Inside Tauri desktop builds, requests route through a native Rust HTTP proxy (`reqwest` + `rustls-tls`) to avoid WebView CORS errors.

![AntiSlop Studio Demo — Multi-File Confirm-First Prompt & Reversible Red-Pen Cleanup](./docs/demo.gif)

> **Honest note on scores:** Both the Slop Score and the Humanizer's Rhythm Risk estimate are transparent **local statistical heuristics** (sentence variance, marker hits, connector density) designed to help improve writing flow and information density. They are **not** official scores from any commercial AI detector.

---

## Key Features

- **Unified Cross-Module Pipeline**: Pass edited text directly between **Slop Cleaner → Humanizer → Grammar Check** in one click without losing your draft.
- **Prose-Preserving Slop Cleaner**: Enforces cohesive paragraphs in `Keep Article` and `Tight Essay` modes (both via System Prompt constraints and deterministic post-processing `ensureProseParagraphs`). Only `Skeleton` mode emits structured bullet/heading summaries.
- **Local Statistical Analyzer (`analyzer.ts`)**: Abbreviation- and decimal-safe sentence splitting (`Dr.`, `e.g.`, `v2.1`, CJK punctuation), Burstiness (`σ` & `CV`), connector density, lexical diversity, paragraph symmetry, and side-by-side **Before → After** numeric deltas.
- **Copy-Editing Precision (`Grammar Check`)**: `Strict Fix` mode leaves clean prose untouched instead of inventing edits. Toggle individual `original → corrected` cards to update the final text and Diff live.
- **Warm Editorial UI**: Warm Paper Light (default) and Warm Espresso Dark themes with serif headings, tabular numerals, hairline split sheets, and zero visual clutter.
- **Bilingual (`中 / EN`)**: Instant UI, rule dictionary, analyzer lexicon, demos (12 built-in: 2 ZH + 2 EN per module), and prompt switching.
- **Interactive Offset-Based Red-Pen Markup (`redPen.ts`)**: Click red strikethroughs or sage edits in **Slop Cleaner** to restore or re-cut deterministically without offset drift; amber wavy notes stay non-destructive; cleaned text, compression ratio, and Fact Guard update live.
- **Shared Fact Guard Bar (`factGuard.ts`)**: Mounted across **Slop Cleaner**, **Humanizer**, and **Grammar Check** — allows thousands-comma/space equivalence while flagging altered numbers, dropped units, or truncated URL query parameters.
- **Prompt Lint v1.2 Differentiation**: Scoped blueprint compiler styling (`data-tool="promptlint"`) vs editorial red-pen styling (`data-tool="slopclean"`), 4-item executability checklist, `↔` Conflict Pair Cards, incomplete-task score cap (`≤ 48`), **local multi-file attachment reader (`pdfjs-dist` + `mammoth` + screenshot paste/vision fallback)** with **`A Confirm first` / `B Direct`** workflow, **Constraint Restraint dial (`Relaxed / Balanced / Strict`)** with decoupled **Optional Guardrails**, dirty-safe bilingual demo sync, and dismissible cross-intent handoff banners.
- **Desktop & Power Tools**: Custom rules (plain/regex, JSON import/export) + whitelist, saved multi-provider profiles, Ollama model auto-detection, session-only API key option, cross-module local history drawer (FIFO cap 50, pinned/searchable), `Ctrl/Cmd+K` command palette, `React.lazy` chunk splitting (zero `>500 kB` warnings), per-module `AbortController` + race guards, drag-and-drop file import, and Markdown/TXT exports.

---

## Download & Install

Grab the latest installers from **[GitHub Releases (Latest)](https://github.com/viridian-devx/ai-slop-cleaner/releases/latest)**:

| Platform | Asset | Notes |
| :--- | :--- | :--- |
| **Windows (recommended)** | `AntiSlop.Studio_*_x64-setup.exe` | NSIS installer (~3 MB), fast launch, CORS-free Ollama proxy |
| **Windows** | `AntiSlop.Studio_*_x64_en-US.msi` | MSI installer |
| **macOS (Apple Silicon)** | `AntiSlop.Studio_*_aarch64.dmg` | M-series desktop build |
| **Linux (Debian/Ubuntu)** | `AntiSlop.Studio_*_amd64.deb` | System package |
| **Linux (Portable)** | `AntiSlop.Studio_*_amd64.AppImage` | Mark executable and launch |
| **Static Web Bundle** | `AntiSlop-Studio-v*-web.zip` | Serve locally with any static server (zero API key required) |

> **First-launch note:** Community builds are not code-signed yet. On Windows SmartScreen, click **More info → Run anyway**; on macOS, allow under **System Settings → Privacy & Security**.

---

## Usage Guide (3 Ways to Run)

Switch engines anytime from the top-right selector: **`Local`** (default, zero-config offline) / **`Auto`** (uses configured model; falls back quietly when a local endpoint is offline) / **`LLM Deep`** (forces model call and shows errors before falling back).

| Mode | Cost | Privacy / Network | Best For |
| :--- | :--- | :--- | :--- |
| **1. Direct Use (Local Rules)** | Free | 100% offline, stays on device | Fast de-fluffing, red-pen markup, burstiness stats, typos, conflict checks, quick requirement breakdown |
| **2. Local LLM (Ollama / LM Studio)** | Free | 100% offline, stays on device | Semantic rewriting without API fees or sending drafts to the cloud |
| **3. Cloud API (BYOK)** | Provider pricing | Direct to your endpoint (no relay) | Heavy spoken/ASR drafts, deep business requirement analysis, nuanced humanizing & proofreading |

### Option 1: Direct Use (Zero API Key, Zero Setup)

1. Launch AntiSlop Studio — it starts in **`Local`** mode ready to use.
2. Pick a workspace on the left (or load a sample from **`Examples`**):
   - **Prose for human readers (connected pipeline):** `01 Slop Cleaner` (high-density cut + reversible red-pen markup) → `02 Humanizer` (vary sentence cadence) → `03 Grammar Check` (per-issue `Apply / Ignore`). The shared **Fact Guard Bar** flags altered numbers, dates, units, or URL params.
   - **Prompts for AI models:** `Prompt Lint` (conflict pairs, vague qualifiers, ASR fillers, 27×32 I/O detection, Concise / Standard / Detailed outputs, and the **`Analysis`** tab).
3. **Free Web-AI Bridge:** In `Prompt Lint`, click **`Copy for Web AI`** to copy your text bundled with compiler instructions, then paste straight into free web DeepSeek / Gemini / ChatGPT / Claude.

### Option 2: Local Model (Ollama / LM Studio)

Use the **native desktop installer** from Releases so requests flow through Tauri's Rust HTTP proxy without browser CORS errors.

#### Ollama (Recommended)
1. Install Ollama from [ollama.com](https://ollama.com).
2. Pull a model suited to your hardware:
   ```bash
   ollama pull qwen2.5:7b    # Balanced bilingual default
   # Smaller: ollama pull qwen2.5:3b  or  gemma3:4b
   # Larger:  ollama pull qwen3:8b    or  deepseek-r1:8b
   ```
3. Open **`Settings → LLM & Endpoints`** in AntiSlop Studio:
   - Select **`Ollama (Local)`** (`Base URL`: `http://localhost:11434/v1`; leave `API Key` blank or `ollama`).
   - Click **`Detect Ollama Models`** and pick your downloaded model.
   - Click **`Test Connection`**, then **`Save`**.
4. Switch the top-right engine selector to **`Auto`** or **`LLM Deep`**.

#### LM Studio
1. Load a model in LM Studio and start the **Local Server** (default port `1234`).
2. Select **`LM Studio`** in **`Settings → LLM & Endpoints`** (`http://localhost:1234/v1`), enter the model ID, test connection, and save.

### Option 3: Cloud API (BYOK)

> **What does the app add on top of an API?** It wraps your LLM with **opinionated editing guardrails (built-in skill prompts) + deterministic verification + an interactive editor**: strict JSON outputs across 3 tiers & `Analysis`, rules forbidding silent invention of unconfirmed metric formulas (`[suggested default — confirm]`), automatic **Fact Guard** checks for altered digits/URLs, reversible Red-Pen markup, and side-by-side Diff views.

1. Get an API key from any OpenAI-compatible provider.
2. Open **`Settings → LLM & Endpoints`** (use **`New`** to save multiple profiles):

| Preset | Base URL | Default Model Example | Key Required |
| :--- | :--- | :--- | :---: |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | Yes |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` | Yes |
| **Gemini API** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` | Yes |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `deepseek/deepseek-chat-v3-0324:free` | Yes |
| **SiliconFlow** | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-7B-Instruct` | Yes |
| **Custom Endpoint** | Any `/chat/completions`-compatible URL | Per provider docs | Optional |

3. Enter your `API Key` and exact `Model` ID → click **`Test Connection`** → **`Save`**.
4. Set the top-right engine selector to **`Auto`** or **`LLM Deep`**.

> **Privacy:** There is no backend server. Keys stay locally in `localStorage` and requests go directly to the endpoint you configure. On shared computers, enable **`Keep API keys in memory only`**.

---

## Shortcuts

- `Ctrl / Cmd + Enter` — Run the active tool
- `Ctrl / Cmd + K` — Open Command Palette (switch tools, language, or settings)
- `Esc` — Close modal, drawer, or palette

## FAQ

- **Why didn't an offline Ollama show a red error banner?** In `Auto` mode, unreachable local endpoints (`localhost` / `127.0.0.1`) fall back quietly to the `Local` rules engine with a subtle info toast. Use `Test Connection` in Settings to troubleshoot when Ollama is running.
- **Why does the top button say `Auto-fix (3)` when `Issues (8)` is shown?** Only issues matching deterministic local rules can be auto-patched in place; review the remaining semantic items manually or via `Use in Editor`.
- **Browser mode CORS errors with Ollama?** Use the native desktop installer (CORS-free Rust proxy) or configure `OLLAMA_ORIGINS` for Ollama.

---

## Development & Desktop Build

```bash
npm install
npm run dev          # http://localhost:1420
npm test             # Vitest Layer 1 + Layer 2 tests (204 tests across 20 files)
npm run test:e2e     # Playwright Layer 3 smoke suite (3 tests via local Chrome)
npm run lint         # TypeScript check (tsc --noEmit)
npm run build        # Production web bundle (zero >500 kB chunk warnings)
```

### Tauri v2 Desktop App

Requires [Rust](https://rustup.rs/) and platform prerequisites ([Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/)):

```bash
npm run tauri:dev    # Native desktop window (1320×840, min 960×660)
npm run tauri:build  # Package .msi/.exe, .dmg, .deb/.AppImage
```

Cross-platform installers (Windows `.exe`/`.msi`, macOS `.dmg`, Linux `.AppImage`/`.deb`) are built automatically via GitHub Actions ([`.github/workflows/ci-and-release.yml`](./.github/workflows/ci-and-release.yml)) on `v*` tags or manual dispatch.

### Using Local Ollama

```bash
ollama pull qwen2.5:7b
```

Open **Settings → LLM & Endpoints → Ollama (Local)**, click **Detect Ollama Models**, test connection, and save. API Key can be blank or `ollama`.

## License

[MIT](./LICENSE) © 2026 viridian-devx
