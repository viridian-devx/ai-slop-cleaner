# AntiSlop Studio

**[中文文档 (README.zh-CN.md)](./README.zh-CN.md)**

A calm, **local-first, bilingual (EN/ZH) desktop writing suite** built with **Tauri v2 + Vite + React + TypeScript + Tailwind CSS**.

AntiSlop Studio unifies four complementary tools behind a single editorial sidebar and connected workspace (now integrating **Prompt Lint** merged from `viridian-devx/promptlint`):

1. **Slop Cleaner** — Strips pleasantries, buzzwords, repetition, and filler while **preserving natural prose paragraphs** by default (`Keep Article` / `Tight Essay` / `Skeleton`). Hardened with meta-quote protection and engineering/culinary polysemy guards.
2. **Humanizer** — Pairs **local statistical diagnostics** (sentence-length burstiness σ & CV, connector density, lexical diversity, paragraph symmetry, flagged AI markers) with rhythm-aware rewriting (`Academic` / `Casual` / `Professional`).
3. **Grammar Check** — Proofreads spelling/typos, CJK/English punctuation & spacing, agreement errors, collocations, and awkward/Chinglish phrasing (`Strict Fix` / `With Polish`) with individual `Apply / Ignore` cards.
4. **Prompt Lint** — Dedicated compiler for **instructions sent to AI** (`General / Code / Agent / Analysis / Writing / Academic`): flags vague words, redundant personas, logic conflicts, missing guardrails, and spoken/ASR fillers (`接下去的话`, `看一下那个`, `um/uh/and then like`); detects **27 input types & 32 output formats** (`ioCatalog.ts`, including stats/aggregation → Markdown table); generates **Concise / Standard / Detailed** three-tier outputs plus a structured **Analysis (`requirements.ts`)** tab (task type, objective, steps, dimensions, metrics, non-destructive typo/ASR slip warnings, copyable open questions); preserves `{{placeholders}}` & code blocks; includes one-click fixes, guardrail chips, Diff across all 3 tiers, and `Copy for Web AI`.

> **Works 100% offline with zero API keys** via deterministic local engines for all four modules — or connect **local Ollama** / any OpenAI-compatible endpoint (LM Studio, DeepSeek, OpenAI, Gemini, OpenRouter, SiliconFlow) for semantic rewriting. Inside Tauri desktop builds, requests route through a native Rust HTTP proxy (`reqwest` + `rustls-tls`) to avoid WebView CORS errors.

![AntiSlop Studio Preview](./docs/preview.png)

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
- **Prompt Lint v1.2 Differentiation**: Scoped blueprint compiler styling (`data-tool="promptlint"`) vs editorial red-pen styling (`data-tool="slopclean"`), 4-item executability checklist, `↔` Conflict Pair Cards (length, cross-unit duration, pure JSON + prose, language mode, verbatim vs rewrite, examples, source-only vs web, numbering, mid-prompt reversal), incomplete-task score cap (`≤ 48`), dirty-safe bilingual demo sync, and dismissible cross-intent handoff banners.
- **Desktop & Power Tools**: Custom rules (plain/regex, JSON import/export) + whitelist, saved multi-provider profiles, Ollama model auto-detection, session-only API key option, cross-module local history drawer (FIFO cap 50, pinned/searchable), `Ctrl/Cmd+K` command palette, `React.lazy` chunk splitting (zero `>500 kB` warnings), per-module `AbortController` + race guards, drag-and-drop file import, and Markdown/TXT exports.

---

## Development & Desktop Build

```bash
npm install
npm run dev          # http://localhost:1420
npm test             # Vitest Layer 1 + Layer 2 tests (195 tests across 19 files)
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

A cross-platform GitHub Actions CI & desktop release workflow template is included at [`docs/ci-and-release.yml.template`](./docs/ci-and-release.yml.template) — copy it to `.github/workflows/ci-and-release.yml` (via GitHub UI or after running `gh auth refresh -s workflow`) to build installers in the cloud.

### Using Local Ollama

```bash
ollama pull qwen2.5:7b
```

Open **Settings → LLM & Endpoints → Ollama (Local)**, click **Detect Ollama Models**, test connection, and save. API Key can be blank or `ollama`.

## License

[MIT](./LICENSE) © 2026 viridian-devx
