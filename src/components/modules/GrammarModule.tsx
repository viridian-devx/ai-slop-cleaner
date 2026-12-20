import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  EngineMode,
  GrammarExample,
  GrammarMode,
  GrammarResult,
} from '../../core/types';
import { applyGrammarFixes } from '../../core/localGrammar';
import { extractProtectedFacts } from '../../core/factGuard';
import { detectLanguage } from '../../core/slopRules';
import { downloadTextFile, generateGrammarMarkdown } from '../../core/export';
import { useLanguage } from '../../i18n';
import { DiffViewer } from '../DiffViewer';
import { FactGuardBar } from '../FactGuardBar';
import { GRAMMAR_SEV_STYLES } from '../categoryTheme';

type TabId = 'text' | 'issues' | 'diff';

interface GrammarModuleProps {
  text: string;
  mode: GrammarMode;
  engineMode: EngineMode;
  result: GrammarResult | null;
  editedOutput: string;
  ignoredIds: Set<string>;
  isRunning: boolean;
  fallbackError: string | null;
  examples: GrammarExample[];
  onChangeText: (v: string) => void;
  onChangeMode: (m: GrammarMode) => void;
  onChangeEngine: (e: EngineMode) => void;
  onChangeEdited: (v: string) => void;
  onToggleIgnore: (issueId: string) => void;
  onSelectExample: (ex: GrammarExample) => void;
  onRun: () => void;
  onClear: () => void;
  onSendToHumanizer: (text: string) => void;
  onSendToCleaner: (text: string) => void;
  onSwitchLanguage: (lang: 'zh' | 'en') => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const GrammarModule: React.FC<GrammarModuleProps> = ({
  text,
  mode,
  engineMode,
  result,
  editedOutput,
  ignoredIds,
  isRunning,
  fallbackError,
  examples,
  onChangeText,
  onChangeMode,
  onChangeEngine,
  onChangeEdited,
  onToggleIgnore,
  onSelectExample,
  onRun,
  onClear,
  onSendToHumanizer,
  onSendToCleaner,
  onSwitchLanguage,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<TabId>('issues');
  const [menuOpen, setMenuOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const detectedLang = useMemo(
    () => (text.trim().length >= 20 ? detectLanguage(text) : null),
    [text]
  );
  const showMismatch = detectedLang !== null && detectedLang !== lang;

  const counts = useMemo(() => {
    const list = result?.issues ?? [];
    return {
      error: list.filter((i) => i.severity === 'error').length,
      warning: list.filter((i) => i.severity === 'warning').length,
      style: list.filter((i) => i.severity === 'style').length,
    };
  }, [result]);

  // Live preview when toggling individual fix cards on located issues
  const effectiveOut = useMemo(() => {
    if (!result) return '';
    const allLocated = result.issues.every((i) => typeof i.start === 'number' && typeof i.end === 'number');
    if (allLocated && result.issues.length > 0 && ignoredIds.size > 0) {
      return applyGrammarFixes(text, result.issues, ignoredIds);
    }
    return editedOutput || result.corrected_text;
  }, [editedOutput, ignoredIds, result, text]);

  const resultFacts = useMemo(
    () => (result ? extractProtectedFacts(text, effectiveOut) : []),
    [result, text, effectiveOut]
  );

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) onChangeText(clip);
    } catch {
      onNotify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveOut);
      onNotify(t.toast.copied, 'success');
    } catch {
      onNotify('Copy failed', 'warning');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3.5">
        <div className="min-w-0">
          <h1 className="font-serif text-[20px] font-semibold leading-tight tracking-tight text-ink">
            {t.grammar.title}
          </h1>
          <p className="mt-0.5 truncate text-[12px] text-ink-muted">{t.grammar.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-canvas px-3 text-[12px] font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
            >
              <span>{t.common.examples}</span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
            </button>
            {menuOpen && (
              <div
                className="absolute right-0 z-30 mt-1.5 w-64 rounded-lg border border-line-strong bg-surface p-1 shadow-float animate-fade-in"
                onMouseLeave={() => setMenuOpen(false)}
              >
                {examples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelectExample(ex);
                      setTab(ex.result.issues.length > 0 ? 'issues' : 'text');
                      setMenuOpen(false);
                    }}
                    className="block w-full rounded-md px-3 py-2 text-left hover:bg-elevated"
                  >
                    <div className="text-[12px] font-medium text-ink">{ex.title}</div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">
                      {ex.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            value={engineMode}
            onChange={(e) => onChangeEngine(e.target.value as EngineMode)}
            className="h-8 rounded-md border border-line bg-canvas px-2.5 text-[12px] text-ink-secondary focus:border-accent focus:outline-none"
          >
            <option value="auto">{t.common.engine.auto}</option>
            <option value="local">{t.common.engine.local}</option>
            <option value="llm">{t.common.engine.llm}</option>
          </select>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* LEFT: Input */}
        <section className="flex min-h-0 flex-col border-b border-line bg-surface md:border-b-0 md:border-r">
          <div className="flex shrink-0 items-center justify-between border-b border-line px-6 py-2.5 text-[12px]">
            <span className="tabular-nums text-ink-secondary">
              {text.length} {t.common.chars}
            </span>
            <div className="flex items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.markdown"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) onChangeText(await f.text());
                  e.target.value = '';
                }}
              />
              <button type="button" onClick={() => fileRef.current?.click()} title={t.common.importFile} className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink">
                <Upload className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => void handlePaste()} title={t.common.paste} className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink">
                <ClipboardPaste className="h-3.5 w-3.5" />
              </button>
              {text && (
                <button type="button" onClick={onClear} title={t.common.clear} className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-accent">
                  <Eraser className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {showMismatch && detectedLang && (
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-amber-500/10 px-6 py-1.5 text-[12px] text-amber-800 dark:text-amber-200">
              <span>{t.common.langMismatch}</span>
              <button
                type="button"
                onClick={() => onSwitchLanguage(detectedLang)}
                className="font-medium underline underline-offset-2"
              >
                {t.common.switchLang}
              </button>
            </div>
          )}

          <textarea
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={t.grammar.placeholder}
            spellCheck={false}
            className="prose-editor min-h-0 flex-1 resize-none px-6 py-5 text-ink placeholder:text-ink-muted focus:outline-none"
          />

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-6 py-3">
            <div className="flex gap-1 text-[12px]">
              {(['strict', 'polish'] as GrammarMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMode(m)}
                  title={t.grammar.modes[m].desc}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition ${
                    mode === m
                      ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.grammar.modes[m].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRun}
              disabled={isRunning || !text.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-4 text-[12px] font-medium text-white transition hover:bg-accent-hover disabled:opacity-45"
            >
              {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isRunning ? t.common.running : t.grammar.run}
            </button>
          </div>
        </section>

        {/* RIGHT: Correctness Score + Severity Counters + Cards */}
        <section className="flex min-h-0 flex-col bg-canvas">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <h2 className="font-serif text-[19px] font-semibold text-ink">
                {t.grammar.emptyTitle}
              </h2>
              <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-ink-muted">
                {t.grammar.emptyDesc}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (examples[0]) {
                    onSelectExample(examples[0]);
                    setTab('issues');
                  }
                }}
                className="mt-5 rounded-md border border-line-strong bg-surface px-4 py-2 text-[12px] font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {t.grammar.tryDemo}
              </button>
            </div>
          ) : (
            <>
              {fallbackError && (
                <div className="flex shrink-0 items-center gap-2 border-b border-line bg-amber-500/10 px-6 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t.common.fallbackNotice} {fallbackError}
                  </span>
                </div>
              )}

              {/* Summary Strip */}
              <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-4 border-b border-line px-6 py-4">
                <div className="flex flex-wrap items-baseline gap-6">
                  <div>
                    <div className="text-[11px] text-ink-muted">{t.grammar.scoreLabel}</div>
                    <div className="flex items-baseline gap-1">
                      <span className={`font-serif text-[26px] font-semibold leading-none tabular-nums ${result.score >= 85 ? 'text-sage' : result.score >= 65 ? 'text-amber-700 dark:text-amber-300' : 'text-accent'}`}>
                        {result.score}
                      </span>
                      <span className="text-[12px] text-ink-muted">/100</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                      <span className="h-2 w-2 rounded-full bg-rose-600 dark:bg-rose-400" />
                      {t.grammar.severities.error} {counts.error}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <span className="h-2 w-2 rounded-full bg-amber-600 dark:bg-amber-400" />
                      {t.grammar.severities.warning} {counts.warning}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sky-800 dark:text-sky-300">
                      <span className="h-2 w-2 rounded-full bg-sky-600 dark:bg-sky-400" />
                      {t.grammar.severities.style} {counts.style}
                    </span>
                  </div>
                </div>

                <span className="text-[11px] text-ink-muted">
                  {t.common.engineBadge[result.engine ?? 'local']}
                  {result.model ? ` · ${result.model}` : ''}
                </span>
              </div>

              {/* Shared Fact Guard Bar */}
              <FactGuardBar facts={resultFacts} />

              {/* Tabs */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-6">
                <div className="flex gap-5 text-[12px]">
                  {(
                    [
                      ['text', t.grammar.tabs.text],
                      ['issues', `${t.grammar.tabs.issues} (${result.issues.length})`],
                      ['diff', t.grammar.tabs.diff],
                    ] as Array<[TabId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`border-b-2 py-2.5 font-medium transition ${
                        tab === id ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => void handleCopy()} className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-elevated hover:text-ink">
                    <Copy className="h-3 w-3" />
                    {t.common.copy}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        `antislop-grammar-${Date.now()}.md`,
                        generateGrammarMarkdown({ ...result, corrected_text: effectiveOut }, lang),
                        'text/markdown;charset=utf-8'
                      );
                      onNotify(t.toast.exported, 'success');
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-elevated hover:text-ink"
                  >
                    <Download className="h-3 w-3" />
                    MD
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
                {tab === 'text' && (
                  <textarea
                    value={effectiveOut}
                    onChange={(e) => onChangeEdited(e.target.value)}
                    spellCheck={false}
                    className="prose-editor h-full min-h-[240px] w-full resize-none text-ink focus:outline-none"
                  />
                )}

                {tab === 'issues' && (
                  <div className="space-y-3 animate-fade-in">
                    {result.summary && (
                      <p className="text-[12px] text-ink-secondary">{result.summary}</p>
                    )}
                    {result.issues.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <CheckCircle2 className="mb-2 h-6 w-6 text-sage" />
                        <div className="font-serif text-[16px] font-semibold text-ink">
                          {t.grammar.noIssuesTitle}
                        </div>
                        <p className="mt-1 text-[12px] text-ink-muted">{t.grammar.noIssuesDesc}</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {result.issues.map((issue) => {
                          const sevStyle = GRAMMAR_SEV_STYLES[issue.severity];
                          const ignored = ignoredIds.has(issue.id);
                          const canToggle = typeof issue.start === 'number' && typeof issue.end === 'number';
                          return (
                            <div
                              key={issue.id}
                              className={`border-l-2 bg-surface py-3 pl-4 pr-3 shadow-sm ring-1 ring-line transition ${sevStyle.border} ${ignored ? 'opacity-45' : ''}`}
                            >
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-[11px]">
                                  <span className={`rounded border px-1.5 py-0.5 font-medium ${sevStyle.badge}`}>
                                    {t.grammar.severities[issue.severity]}
                                  </span>
                                  <span className="text-ink-muted">
                                    {t.grammar.categories[issue.category]}
                                  </span>
                                </div>
                                {canToggle && (
                                  <button
                                    type="button"
                                    onClick={() => onToggleIgnore(issue.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                                  >
                                    {ignored ? <RotateCcw className="h-3 w-3" /> : <Check className="h-3 w-3 text-sage" />}
                                    {ignored ? t.grammar.apply : t.grammar.ignore}
                                  </button>
                                )}
                              </div>

                              <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[12.5px]">
                                <del className="rounded-sm bg-rose-500/15 px-1 text-rose-800 line-through dark:bg-rose-400/20 dark:text-rose-200">
                                  {issue.original}
                                </del>
                                <span className="text-ink-muted">→</span>
                                <ins className="rounded-sm bg-emerald-600/15 px-1 text-emerald-900 no-underline dark:bg-emerald-400/20 dark:text-emerald-200">
                                  {issue.corrected || '∅'}
                                </ins>
                              </div>
                              <p className="text-[12px] text-ink-secondary">{issue.explanation}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'diff' && (
                  <DiffViewer original={text} revised={effectiveOut} lang={result.language ?? lang} />
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-6 py-3">
                <span className="text-[11px] text-ink-muted">{t.grammar.appliedNote}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSendToCleaner(effectiveOut)}
                    className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-secondary hover:text-ink"
                  >
                    {t.common.sendToCleaner}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToHumanizer(effectiveOut)}
                    className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12px] font-medium text-ink hover:border-accent hover:text-accent"
                  >
                    {t.common.sendToHumanizer}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
