import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Eye,
  Loader2,
  PenLine,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  CleanMode,
  CleanerExample,
  CleanerResult,
  CustomRule,
  EngineMode,
  Language,
  RuleMatch,
  SLOP_CATEGORIES,
  SlopCategory,
  SlopIssue,
} from '../../core/types';
import { detectLanguage, scanSlopRules } from '../../core/slopRules';
import {
  computeSlopScore,
  computeTextMetrics,
  countWordsSmart,
  detectRepetitions,
  detectStructuralTells,
  getWaterRatioLabel,
} from '../../core/metrics';
import { computeCompressionPct } from '../../core/diff';
import { downloadTextFile, generateCleanerMarkdown } from '../../core/export';
import { useLanguage } from '../../i18n';
import { extractProtectedFacts } from '../../core/factGuard';
import { detectCrossIntent } from '../../core/intentDetector';
import { buildRedPenEdits, synthesizeCleanedText } from '../../core/redPen';
import { FactGuardBar } from '../FactGuardBar';
import { SlopHighlight } from '../SlopHighlight';
import { DiffViewer } from '../DiffViewer';
import { RedPenMarkup } from '../RedPenMarkup';
import { CATEGORY_STYLES, getRiskTextClass } from '../categoryTheme';

type TabId = 'article' | 'redpen' | 'skeleton' | 'issues';

interface CleanerModuleProps {
  text: string;
  mode: CleanMode;
  engineMode: EngineMode;
  result: CleanerResult | null;
  editedOutput: string;
  ignoredIds: Set<string>;
  isRunning: boolean;
  fallbackError: string | null;
  examples: CleanerExample[];
  customRules: CustomRule[];
  whitelist: string[];
  onChangeText: (v: string) => void;
  onChangeMode: (m: CleanMode) => void;
  onChangeEngine: (e: EngineMode) => void;
  onChangeEdited: (v: string) => void;
  onToggleIgnore: (issueId: string) => void;
  onSelectExample: (ex: CleanerExample) => void;
  onRun: () => void;
  onClear: () => void;
  onSendToHumanizer: (text: string) => void;
  onSendToGrammar: (text: string) => void;
  onSendToPromptLint: (text: string) => void;
  onSwitchLanguage: (lang: Language) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const CleanerModule: React.FC<CleanerModuleProps> = ({
  text,
  mode,
  engineMode,
  result,
  editedOutput,
  ignoredIds,
  isRunning,
  fallbackError,
  examples,
  customRules,
  whitelist,
  onChangeText,
  onChangeMode,
  onChangeEngine,
  onChangeEdited,
  onToggleIgnore,
  onSelectExample,
  onRun,
  onClear,
  onSendToHumanizer,
  onSendToGrammar,
  onSendToPromptLint,
  onSwitchLanguage,
  onOpenSettings,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [viewMode, setViewMode] = useState<'edit' | 'highlight'>('edit');
  const [tab, setTab] = useState<TabId>('article');
  const [markupView, setMarkupView] = useState<'redpen' | 'diff'>('redpen');
  const [rejectedEditIds, setRejectedEditIds] = useState<Set<string>>(new Set());
  const [dismissedIntent, setDismissedIntent] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [disabledCats, setDisabledCats] = useState<Set<SlopCategory>>(new Set());
  const [activeRange, setActiveRange] = useState<{ start: number; end: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const live = useMemo(() => {
    const detected = text.trim().length >= 20 ? detectLanguage(text) : null;
    const scanLang = detected ?? lang;
    const matches = scanSlopRules(text, scanLang, { customRules, whitelist });
    const metrics = computeTextMetrics(text, scanLang);
    const extra = [...detectRepetitions(text, scanLang), ...detectStructuralTells(metrics, scanLang)];
    const { score } = computeSlopScore(matches, extra, metrics);
    return { matches, score, words: countWordsSmart(text), detected };
  }, [text, lang, customRules, whitelist]);

  const baseOutput = editedOutput || result?.cleaned_text || '';
  const redPenEdits = useMemo(
    () =>
      result
        ? buildRedPenEdits(text, result.cleaned_text, result.issues, result.language ?? lang)
        : [],
    [result, text, lang]
  );
  const synthesizedOut = useMemo(
    () =>
      result && rejectedEditIds.size > 0
        ? synthesizeCleanedText(text, redPenEdits, rejectedEditIds)
        : baseOutput,
    [result, text, redPenEdits, rejectedEditIds, baseOutput]
  );
  const effectiveOut = synthesizedOut;
  const compression = result ? computeCompressionPct(text, effectiveOut) : 0;
  const showMismatch = text.trim().length >= 24 && live.detected !== null && live.detected !== lang;
  const crossIntent = useMemo(() => {
    const det = detectCrossIntent(text, 'cleaner');
    if (!det || dismissedIntent === text.slice(0, 60)) return null;
    return det;
  }, [text, dismissedIntent]);
  const liveFacts = useMemo(() => extractProtectedFacts(text, null), [text]);
  const resultFacts = useMemo(
    () => (result ? extractProtectedFacts(text, effectiveOut) : []),
    [result, text, effectiveOut]
  );

  const toggleRejectEdit = (editId: string) => {
    setRejectedEditIds((prev) => {
      const next = new Set(prev);
      if (next.has(editId)) next.delete(editId);
      else next.add(editId);
      return next;
    });
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        onChangeText(clip);
        setViewMode('edit');
      }
    } catch {
      onNotify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleFile = async (file: File) => {
    const content = await file.text();
    onChangeText(content);
    setViewMode('highlight');
    onNotify(`${t.toast.fileLoaded}: ${file.name}`, 'info');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveOut);
      onNotify(t.toast.copied, 'success');
    } catch {
      onNotify('Copy failed', 'warning');
    }
  };

  const jumpToIssue = (issue: SlopIssue) => {
    setViewMode('highlight');
    if (typeof issue.start === 'number' && typeof issue.end === 'number') {
      setActiveRange({ start: issue.start, end: issue.end });
      window.setTimeout(() => setActiveRange(null), 2000);
    }
  };

  const handleSelectMatch = (m: RuleMatch) => {
    setActiveRange({ start: m.start, end: m.end });
    window.setTimeout(() => setActiveRange(null), 1500);
  };

  const toggleCat = (cat: SlopCategory) => {
    setDisabledCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  return (
    <div data-tool="slopclean" className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Module Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-serif text-[20px] font-semibold leading-tight tracking-tight text-ink">
              {t.cleaner.title}
            </h1>
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent">
              {t.sidebar.groupHuman}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[12px] text-ink-muted">{t.cleaner.boundaryHint}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Examples dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-canvas px-3 text-[12px] font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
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
                      setRejectedEditIds(new Set());
                      setViewMode('highlight');
                      setTab('article');
                      setMenuOpen(false);
                    }}
                    className="block w-full rounded-md px-3 py-2 text-left transition hover:bg-elevated"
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

      {/* Dual full-bleed writing sheets */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* LEFT: Source sheet */}
        <section
          className={`relative flex min-h-0 flex-col border-b border-line bg-surface md:border-b-0 md:border-r ${
            dragging ? 'ring-2 ring-inset ring-accent/40' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
        >
          {dragging && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-surface/85 text-[13px] font-medium text-accent">
              {t.common.dropHint}
            </div>
          )}

          {/* Left quiet toolbar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-6 py-2.5 text-[12px]">
            <div className="flex items-center gap-3">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('edit')}
                  className={`inline-flex items-center gap-1 font-medium transition ${
                    viewMode === 'edit' ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <PenLine className="h-3.5 w-3.5" />
                  {t.common.edit}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('highlight')}
                  className={`inline-flex items-center gap-1 font-medium transition ${
                    viewMode === 'highlight' ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {t.common.highlight}
                </button>
              </div>
              {text.trim() && (
                <span className={`font-mono text-[11px] tabular-nums ${getRiskTextClass(live.score)}`}>
                  {t.cleaner.slopScore} {live.score}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.markdown"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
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

          {showMismatch && live.detected && (
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-amber-500/10 px-6 py-1.5 text-[12px] text-amber-800 dark:text-amber-200">
              <span>{t.common.langMismatch}</span>
              <button
                type="button"
                onClick={() => onSwitchLanguage(live.detected!)}
                className="font-medium underline underline-offset-2"
              >
                {t.common.switchLang}
              </button>
            </div>
          )}

          {viewMode === 'highlight' && (
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-6 py-2 text-[11px]">
              <button
                type="button"
                onClick={() => setDisabledCats(new Set())}
                className={disabledCats.size === 0 ? 'font-medium text-ink' : 'text-ink-muted hover:text-ink'}
              >
                {t.cleaner.allOn}
              </button>
              {SLOP_CATEGORIES.map((cat) => {
                const count = live.matches.filter((m) => m.category === cat).length;
                if (count === 0) return null;
                const off = disabledCats.has(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCat(cat)}
                    className={`inline-flex items-center gap-1.5 transition ${off ? 'opacity-35' : 'text-ink-secondary hover:text-ink'}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES[cat].dot}`} />
                    <span>{t.categories[cat].short}</span>
                    <span className="font-mono text-[10px] tabular-nums text-ink-muted">{count}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden">
            {viewMode === 'edit' ? (
              <textarea
                value={text}
                onChange={(e) => onChangeText(e.target.value)}
                placeholder={t.cleaner.placeholder}
                spellCheck={false}
                className="prose-editor h-full w-full resize-none px-6 py-5 text-ink placeholder:text-ink-muted focus:outline-none"
              />
            ) : (
              <SlopHighlight
                text={text}
                matches={live.matches}
                activeRange={activeRange}
                disabledCategories={disabledCats}
                onSelectMatch={handleSelectMatch}
              />
            )}
          </div>

          {crossIntent && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#2D5D8F]/20 bg-[#2D5D8F]/[0.06] px-6 py-2 text-[11.5px] text-[#234A74] dark:border-[#6CA6DF]/25 dark:bg-[#6CA6DF]/10 dark:text-[#9AC6F2]">
              <span>{t.cleaner.looksLikePrompt}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSendToPromptLint(text)}
                  className="shrink-0 rounded-md border border-[#2D5D8F]/30 bg-surface px-2.5 py-0.5 font-medium transition hover:bg-[#2D5D8F] hover:text-white dark:border-[#6CA6DF]/40 dark:hover:bg-[#6CA6DF] dark:hover:text-[#0e1722]"
                >
                  {t.cleaner.switchToPromptLint}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedIntent(text.slice(0, 60))}
                  aria-label="Dismiss"
                  className="rounded px-1 text-[11px] opacity-65 hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Left Action Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-6 py-3">
            <div className="flex items-center gap-1 text-[12px]">
              {(['article', 'concise_article', 'skeleton'] as CleanMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMode(m)}
                  title={t.cleaner.modes[m].desc}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition ${
                    mode === m
                      ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.cleaner.modes[m].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] tabular-nums text-ink-muted sm:inline">
                {text.length} {t.common.chars}
                {liveFacts.length > 0 && ` · ${liveFacts.length} ${t.cleaner.protectedFactsCount}`}
              </span>
              <button
                type="button"
                onClick={onRun}
                disabled={isRunning || !text.trim()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-4 text-[12px] font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isRunning ? t.common.running : t.cleaner.run}
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Editorial Result Sheet */}
        <section className="flex min-h-0 flex-col bg-canvas">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <h2 className="font-serif text-[19px] font-semibold text-ink">
                {t.cleaner.emptyTitle}
              </h2>
              <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-ink-muted">
                {t.cleaner.emptyDesc}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (examples[0]) {
                    onSelectExample(examples[0]);
                    setRejectedEditIds(new Set());
                    setViewMode('highlight');
                    setTab('article');
                  }
                }}
                className="mt-5 rounded-md border border-line-strong bg-surface px-4 py-2 text-[12px] font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {t.cleaner.tryDemo}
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

              {/* Typographic summary bar (NO heavy ring gauges or pill soup!) */}
              <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-4 border-b border-line px-6 py-4">
                <div className="flex flex-wrap items-baseline gap-6">
                  <div>
                    <div className="text-[11px] text-ink-muted">{t.cleaner.slopScore}</div>
                    <div className="flex items-baseline gap-2">
                      <span className={`font-serif text-[26px] font-semibold leading-none tabular-nums ${getRiskTextClass(result.slop_score)}`}>
                        {result.slop_score}
                      </span>
                      <span className="text-[12px] text-ink-secondary">
                        {result.language === lang
                          ? result.water_ratio_label
                          : getWaterRatioLabel(
                              result.slop_score,
                              lang,
                              result.metrics_before?.concreteFactCount,
                              result.metrics_before?.words
                            )}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-ink-muted">{t.cleaner.lengthDelta}</div>
                    <div className="font-mono text-[13px] tabular-nums text-ink">
                      {text.trim().length} → {effectiveOut.trim().length}{' '}
                      <span className={compression > 0 ? 'text-sage' : 'text-ink-muted'}>
                        ({compression > 0 ? `−${compression}%` : compression < 0 ? `+${Math.abs(compression)}%` : '0%'})
                      </span>
                    </div>
                  </div>
                </div>

                <span className="text-[11px] text-ink-muted">
                  {t.common.engineBadge[result.engine ?? 'local']}
                  {result.model ? ` · ${result.model}` : ''}
                  {result.latencyMs ? ` · ${result.latencyMs}ms` : ''}
                </span>
              </div>

              {/* Shared Fact Guard Bar */}
              <FactGuardBar facts={resultFacts} />

              {/* Clean underline tabs */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-6">
                <div className="flex gap-5 overflow-x-auto text-[12px]">
                  {(
                    [
                      ['article', t.cleaner.tabs.article],
                      ['redpen', t.cleaner.tabs.redpen],
                      ['issues', `${t.cleaner.tabs.issues} (${result.issues.length})`],
                      ['skeleton', t.cleaner.tabs.skeleton],
                    ] as Array<[TabId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`shrink-0 border-b-2 py-2.5 font-medium transition ${
                        tab === id
                          ? 'border-accent text-ink'
                          : 'border-transparent text-ink-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-elevated hover:text-ink"
                  >
                    <Copy className="h-3 w-3" />
                    {t.common.copy}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        `antislop-cleaned-${Date.now()}.md`,
                        generateCleanerMarkdown(text, { ...result, cleaned_text: effectiveOut }, lang),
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

              {/* Active tab body */}
              <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
                {tab === 'article' && (
                  <div className="flex h-full flex-col gap-3">
                    <textarea
                      value={effectiveOut}
                      onChange={(e) => {
                        if (rejectedEditIds.size > 0) setRejectedEditIds(new Set());
                        onChangeEdited(e.target.value);
                      }}
                      spellCheck={false}
                      className="prose-editor min-h-[200px] w-full flex-1 resize-none text-ink focus:outline-none"
                    />
                    {result.engine === 'local' && (
                      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-[11px] text-ink-muted">
                        <span>{t.cleaner.localSemanticHint}</span>
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="shrink-0 font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
                        >
                          {t.cleaner.configureModel}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'skeleton' && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="border-l-2 border-sage pl-4">
                      <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-sage">
                        {t.cleaner.conclusion}
                      </div>
                      <p className="prose-editor font-medium text-ink">
                        {result.skeleton.core_conclusion || '—'}
                      </p>
                    </div>
                    <div>
                      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        {t.cleaner.facts}
                      </div>
                      {result.skeleton.key_facts.length > 0 ? (
                        <ul className="space-y-2 text-[14px] leading-relaxed text-ink">
                          {result.skeleton.key_facts.map((f, i) => (
                            <li key={i} className="flex gap-2.5">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sage" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[13px] text-ink-muted">{t.cleaner.noFacts}</p>
                      )}
                    </div>
                    <div>
                      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        {t.cleaner.gaps}
                      </div>
                      {result.skeleton.assumptions_or_gaps.length > 0 ? (
                        <ul className="space-y-2 text-[14px] leading-relaxed text-ink-secondary">
                          {result.skeleton.assumptions_or_gaps.map((g, i) => (
                            <li key={i} className="flex gap-2.5">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                              <span>{g}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[13px] text-ink-muted">{t.cleaner.noGaps}</p>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'issues' && (
                  <div className="divide-y divide-line animate-fade-in">
                    {result.issues.length === 0 ? (
                      <p className="py-8 text-center text-[13px] text-ink-muted">
                        {t.cleaner.issuesEmpty}
                      </p>
                    ) : (
                      result.issues.map((issue) => {
                        const ignored = ignoredIds.has(issue.id);
                        return (
                          <div
                            key={issue.id}
                            onClick={() => jumpToIssue(issue)}
                            className={`cursor-pointer py-3.5 transition ${ignored ? 'opacity-45' : ''}`}
                          >
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                                <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES[issue.category].dot}`} />
                                <span className={CATEGORY_STYLES[issue.category].badge}>
                                  {t.categories[issue.category].label}
                                </span>
                              </span>
                              {result.engine === 'local' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleIgnore(issue.id);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink"
                                >
                                  {ignored && <RotateCcw className="h-3 w-3" />}
                                  {ignored ? t.cleaner.restore : t.cleaner.ignore}
                                </button>
                              )}
                            </div>
                            {issue.quote && (
                              <div className={`mb-1 font-mono text-[12px] text-ink ${ignored ? 'line-through' : ''}`}>
                                &ldquo;{issue.quote}&rdquo;
                              </div>
                            )}
                            <p className="text-[12px] text-ink-secondary">{issue.reason}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {tab === 'redpen' && (
                  <div className="flex h-full flex-col gap-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMarkupView('redpen')}
                        className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                          markupView === 'redpen'
                            ? 'bg-accent text-white'
                            : 'bg-surface text-ink-secondary hover:bg-elevated'
                        }`}
                      >
                        {t.cleaner.redpenToggle}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMarkupView('diff')}
                        className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                          markupView === 'diff'
                            ? 'bg-ink text-canvas'
                            : 'bg-surface text-ink-secondary hover:bg-elevated'
                        }`}
                      >
                        {t.cleaner.diffToggle}
                      </button>
                    </div>
                    <div className="min-h-0 flex-1">
                      {markupView === 'redpen' ? (
                        <RedPenMarkup
                          original={text}
                          edits={redPenEdits}
                          rejectedIds={rejectedEditIds}
                          lang={result.language ?? lang}
                          onToggleReject={toggleRejectEdit}
                          onResetAll={() => setRejectedEditIds(new Set())}
                        />
                      ) : (
                        <div className="h-full overflow-auto rounded-xl border border-line bg-surface p-5">
                          <DiffViewer
                            original={text}
                            revised={effectiveOut}
                            lang={result.language ?? lang}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Cross-module pipeline footer */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-6 py-3">
                <span className="text-[11px] text-ink-muted">{t.cleaner.proseNote}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSendToHumanizer(effectiveOut)}
                    className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition hover:border-accent hover:text-accent"
                  >
                    {t.common.sendToHumanizer}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToGrammar(effectiveOut)}
                    className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
                  >
                    {t.common.sendToGrammar}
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
