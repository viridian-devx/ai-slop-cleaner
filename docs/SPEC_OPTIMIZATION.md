# Spec Optimization Log: Gemini v0.1 → AI Slop Cleaner v0.2

This document summarizes the architectural audit and concrete upgrades made to the original Gemini v0.1 proposal.

## Key Gaps Fixed

| Area | Original Gemini v0.1 Proposal | Optimized v0.2 Implementation |
| --- | --- | --- |
| **Tauri CORS Assumption** | Assumed Tauri WebView `fetch()` automatically bypasses CORS for local Ollama / APIs. | Added native **Rust Tauri commands** (`llm_chat_completion`, `ollama_list_models`) via `reqwest` (`rustls-tls`) so desktop builds genuinely bypass WebView CORS & mixed-content limits, with seamless browser `fetch()` fallback. |
| **Zero-Key Usability** | Only allowed viewing static examples without an API key. | Added a full **deterministic Local Offline Cleaner** (`localCleaner.ts`) with strictness presets (`gentle` / `balanced` / `ruthless`), real clause/sentence stripping, heuristic skeleton extraction, follow-up questions, and live ignore-issue re-scoring in `<10ms`. |
| **Slop Rule Depth** | ~15–20 plain phrases per language, 5 categories, no overlap handling. | **140+ curated rules** (75+ ZH + 75+ EN) across **6 categories** (added `structural_tell` for `"not just X, but Y"`, em-dash overload, bold-lead bullets, and burstiness CV) + algorithmic Jaccard **repetition detection**, non-overlapping interval resolution, **custom rules (plain & regex)**, JSON import/export, and **whitelist protection**. |
| **Clean Modes** | 2 modes (`trim` / `skeleton`). | 4 modes: `trim`, `skeleton`, `humanize`, and `bullet_brief`. |
| **LLM Reliability** | Only stripped ```` ```json ```` fences; single `{ baseUrl, apiKey, model }`. | Multiple saved **profiles**, 8 provider presets (Ollama, LM Studio, DeepSeek, OpenAI, Gemini, OpenRouter, SiliconFlow, Custom), **Ollama model auto-discovery**, **connection test with latency**, optional **session-only API keys** (no `localStorage` persistence), and fault-tolerant JSON parsing (strips `<think>...</think>` reasoning blocks, extracts balanced `{...}`, repairs trailing commas, clamps scores). |
| **Diff Quality** | Unspecified diff granularity. | **CJK-aware diff engine**: uses `diffChars` for Chinese and `diffWordsWithSpace` for English, supporting both **Inline** and **Split Side-by-Side** views with added/removed stats. |
| **Workflow & Export** | Copy text / export Markdown. | Editable output, **Re-clean iterative pass**, **local history drawer** (pin/search/max 50), **batch queue** (multi-snippet & multi-file upload + combined MD export), **Command Palette (`Ctrl/Cmd+K`)**, **Drag & Drop import**, **Dark/Light themes**, and **Markdown / HTML / TXT / JSON** exports. |
| **Examples** | 3 ZH + 3 EN static demos. | **4 ZH + 4 EN** realistic demos (Weekly Report, Both-Sides Advice, Thought-Leadership/Chicken-Soup Essay, Buzzword-Heavy Release Note) with pre-computed skeletons, follow-up questions, and click-to-jump highlighting. |
| **Testing & Packaging** | Manual checks only. | **Vitest unit test suite** (`tests/`), generated PNG/ICO/ICNS icons, lean `Cargo.toml` (`rustls-tls` for OpenSSL-free Linux builds), and **GitHub Actions CI + cross-platform Tauri release matrix template** (`docs/ci-and-release.yml.template` for Windows `.msi`/`.exe`, macOS `.dmg`, Linux `.deb`/`.AppImage`). |
