# Changelog

## [1.0.0] - 2026-12-20

### Major Upgrade: AI Slop Cleaner → AntiSlop Studio
- **Unified 3-Module Editorial Suite**: Added sidebar navigation and cross-module handoff pipeline integrating **Slop Cleaner**, **Humanizer**, and **Grammar Check** with preserved per-module state.
- **Complete Editorial UI Redesign**: Replaced the generic dark-teal SaaS card layout with **Warm Paper Light** (default) and **Warm Espresso Dark** themes featuring serif headings, tabular numerals, single-axis hairline split sheets, and a restrained terracotta ink accent. Updated brand mark and regenerated PNG/ICO/ICNS icons.
- **Prose-First Slop Cleaner**: Added `article` (default) and `concise_article` modes enforcing coherent natural prose paragraphs (both in System Prompts and via deterministic `ensureProseParagraphs` post-processing); reserved bulleted summaries for `skeleton` mode.
- **Humanizer Module**: Built abbreviation-safe local statistical analyzer (`analyzer.ts` — Burstiness σ/CV, paragraph symmetry, lexical diversity, connector density, AI marker hits), deterministic offline humanizer (`localHumanizer.ts`), Before → After numeric comparison strip, transparent heuristic disclaimer, and style/intensity controls.
- **Grammar Check Module**: Built bilingual local grammar/punctuation/typo/Chinglish checker (`localGrammar.ts`), `strict` vs `polish` modes (strict keeps clean text untouched), severity counters (`error`/`warning`/`style`), and interactive per-issue `Apply / Ignore` cards updating live text and Diff.
- **12 Built-in Bilingual Demos**: 2 ZH + 2 EN realistic demos for each of the 3 modules.
- **Tests**: Expanded Vitest suite to 7 files / 30 passing tests.

## [0.2.0] - 2026-12-20
- Initial release of AI Slop Cleaner (Tauri v2 CORS-free Rust proxy, offline rule engine, custom rules, bilingual UI, history, diff viewer).
