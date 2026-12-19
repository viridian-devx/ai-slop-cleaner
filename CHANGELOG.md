# Changelog

## [0.2.0] - 2026-12-20

### Added
- **Desktop & Web Dual Runtime (Tauri v2 + React + TypeScript + Tailwind)**: Native Rust `reqwest` proxy commands (`llm_chat_completion`, `ollama_list_models`) eliminate CORS errors inside Tauri desktop builds while falling back cleanly to browser `fetch()`.
- **Zero-API Offline Cleaning Engine**: Instant deterministic cleaning (`gentle` / `balanced` / `ruthless`), heuristic information skeleton extraction, follow-up question prompts, and live ignore/restore re-scoring.
- **140+ Bilingual Slop Rules & Algorithms**: 75+ Chinese and 75+ English patterns across 6 categories, overlap resolution, algorithmic Jaccard repetition detection, burstiness CV cadence metric, bold-lead bullet & em-dash overload checks, plus custom rules (import/export JSON) and whitelist terms.
- **4 Cleaning Modes**: `trim`, `skeleton`, `humanize`, and `bullet_brief`.
- **LLM Workbench**: Multiple provider profiles, 8 presets (Ollama, LM Studio, DeepSeek, OpenAI, Gemini, OpenRouter, SiliconFlow, Custom), Ollama model auto-detection, latency probe, session-only API key toggle, and fault-tolerant JSON parser handling `<think>` reasoning tags, markdown fences, and trailing commas.
- **Interactive UI**: 6-dimension SVG score gauge, live highlight view with category filter pills and click-to-sync issue list, CJK-aware inline & split Diff viewer, editable output with iterative re-clean loop, local history drawer (pin/search), batch queue modal, `Ctrl+K` command palette, drag-and-drop import, Dark/Light themes, and Markdown/HTML/TXT/JSON exports.
- **8 Bilingual Built-in Demos** (4 ZH + 4 EN).
- **CI/CD & Packaging**: Vitest unit test suite, programmatic PNG/ICO/ICNS icons, and GitHub Actions workflow for CI + cross-platform Tauri installers.
