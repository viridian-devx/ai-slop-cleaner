import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Loader2,
  Upload,
} from 'lucide-react';
import {
  EngineMode,
  HumanizerExample,
  Intensity,
  RewriteResult,
  RewriteStyle,
} from '../../core/types';
import { analyzeTextLocal } from '../../core/analyzer';
import { extractProtectedFacts } from '../../core/factGuard';
import { detectLanguage } from '../../core/slopRules';
import { downloadTextFile, generateHumanizerMarkdown } from '../../core/export';
import { useLanguage } from '../../i18n';
import { DiffViewer } from '../DiffViewer';
import { FactGuardBar } from '../FactGuardBar';
import { getRiskTextClass } from '../categoryTheme';

type TabId = 'rewrite' | 'diff' | 'notes';

interface HumanizerModuleProps {
  text: string;
  style: RewriteStyle;
  intensity: Intensity;
  engineMode: EngineMode;
  result: RewriteResult | null;
  editedOutput: string;
  isRunning: boolean;
  fallbackError: string | null;
  examples: HumanizerExample[];
  onChangeText: (v: string) => void;
  onChangeStyle: (s: RewriteStyle) => void;
  onChangeIntensity: (i: Intensity) => void;
  onChangeEngine: (e: EngineMode) => void;
  onChangeEdited: (v: string) => void;
  onSelectExample: (ex: HumanizerExample) => void;
  onRun: () => void;
  onClear: () => void;
  onSendToGrammar: (text: string) => void;
  onSendToCleaner: (text: string) => void;
  onSwitchLanguage: (lang: 'zh' | 'en') => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const HumanizerModule: React.FC<HumanizerModuleProps> = ({
  text,
  style,
  intensity,
  engineMode,
  result,
  editedOutput,
  isRunning,
  fallbackError,
  examples,
  onChangeText,
  onChangeStyle,
  onChangeIntensity,
  onChangeEngine,
  onChangeEdited,
  onSelectExample,
  onRun,
  onClear,
  onSendToGrammar,
  onSendToCleaner,
  onSwitchLanguage,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<TabId>('rewrite');
  const [menuOpen, setMenuOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const detectedLang = useMemo(
    () => (text.trim().length >= 24 ? detectLanguage(text) : null),
    [text]
  );
  const showMismatch = detectedLang !== null && detectedLang !== lang;
  const metricsLang = detectedLang ?? lang;

  const liveMetrics = useMemo(() => analyzeTextLocal(text, metricsLang), [text, metricsLang]);
  const effectiveOut = editedOutput || result?.rewritten_text || '';
  const afterMetrics = useMemo(
    () => (result ? analyzeTextLocal(effectiveOut, metricsLang) : null),
    [effectiveOut, metricsLang, result]
  );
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

  const riskDelta =
    result && afterMetrics ? afterMetrics.ai_risk_score - liveMetrics.ai_risk_score : 0;
  const burstDelta =
    result && afterMetrics
      ? Number((afterMetrics.burstiness - liveMetrics.burstiness).toFixed(1))
      : 0;

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3.5">
        <div className="min-w-0">
          <h1 className="font-serif text-[20px] font-semibold leading-tight tracking-tight text-ink">
            {t.humanizer.title}
          </h1>
          <p className="mt-0.5 truncate text-[12px] text-ink-muted">{t.humanizer.subtitle}</p>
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
                      setTab('rewrite');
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
        {/* LEFT: Input + Local statistical radar strip */}
        <section className="flex min-h-0 flex-col border-b border-line bg-surface md:border-b-0 md:border-r">
          <div className="flex shrink-0 items-center justify-between border-b border-line px-6 py-2.5 text-[12px]">
            <span className="tabular-nums text-ink-secondary">
              {liveMetrics.sentence_count} {t.common.sentences} · {liveMetrics.word_count} {t.common.words}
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

          {/* Local statistical radar strip (zero API latency) */}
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

          {text.trim() && (
            <div className="shrink-0 space-y-2 border-b border-line bg-elevated/45 px-6 py-3">
              <div className="grid grid-cols-3 gap-3 text-[11px] sm:grid-cols-5">
                <div>
                  <div className="text-ink-muted">{t.humanizer.riskScore}</div>
                  <div className={`font-mono text-[14px] font-semibold tabular-nums ${getRiskTextClass(liveMetrics.ai_risk_score)}`}>
                    {liveMetrics.ai_risk_score}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">{t.humanizer.burstiness}</div>
                  <div className="font-mono text-[14px] font-semibold tabular-nums text-ink">
                    {liveMetrics.burstiness}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">{t.humanizer.avgLen}</div>
                  <div className="font-mono text-[14px] font-semibold tabular-nums text-ink">
                    {liveMetrics.avg_sentence_len}
                  </div>
                </div>
                <div className="hidden sm:block">
                  <div className="text-ink-muted">{t.humanizer.connectors}</div>
                  <div className="font-mono text-[14px] font-semibold tabular-nums text-ink">
                    {liveMetrics.connector_density}%
                  </div>
                </div>
                <div className="hidden sm:block">
                  <div className="text-ink-muted">{t.humanizer.diversity}</div>
                  <div className="font-mono text-[14px] font-semibold tabular-nums text-ink">
                    {liveMetrics.lexical_diversity}
                  </div>
                </div>
              </div>

              {liveMetrics.flagged_words.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-1.5 text-[11px]">
                  <span className="text-ink-muted">{t.humanizer.flaggedWords}:</span>
                  {liveMetrics.flagged_words.slice(0, 10).map((w) => (
                    <span
                      key={w}
                      className="border-b border-accent/60 font-mono text-accent"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <textarea
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={t.humanizer.placeholder}
            spellCheck={false}
            className="prose-editor min-h-0 flex-1 resize-none px-6 py-5 text-ink placeholder:text-ink-muted focus:outline-none"
          />

          {/* Controls footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-6 py-3">
            <div className="flex items-center gap-1 text-[12px]">
              {(['academic', 'casual', 'professional'] as RewriteStyle[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeStyle(s)}
                  title={t.humanizer.styles[s].desc}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition ${
                    style === s
                      ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.humanizer.styles[s].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={intensity}
                onChange={(e) => onChangeIntensity(e.target.value as Intensity)}
                className="h-8 rounded-md border border-line bg-surface px-2 text-[11px] text-ink-secondary focus:border-accent focus:outline-none"
              >
                <option value="light">{t.humanizer.intensities.light}</option>
                <option value="balanced">{t.humanizer.intensities.balanced}</option>
                <option value="deep">{t.humanizer.intensities.deep}</option>
              </select>

              <button
                type="button"
                onClick={onRun}
                disabled={isRunning || !text.trim()}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-4 text-[12px] font-medium text-white transition hover:bg-accent-hover disabled:opacity-45"
              >
                {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isRunning ? t.common.running : t.humanizer.run}
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Before -> After metrics + Rewrite */}
        <section className="flex min-h-0 flex-col bg-canvas">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <h2 className="font-serif text-[19px] font-semibold text-ink">
                {t.humanizer.emptyTitle}
              </h2>
              <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-ink-muted">
                {t.humanizer.emptyDesc}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (examples[0]) {
                    onSelectExample(examples[0]);
                    setTab('rewrite');
                  }
                }}
                className="mt-5 rounded-md border border-line-strong bg-surface px-4 py-2 text-[12px] font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {t.humanizer.tryDemo}
              </button>
              <p className="mt-6 max-w-xs text-[11px] leading-relaxed text-ink-muted">
                {t.humanizer.heuristicNote}
              </p>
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

              {/* Before -> After Editorial Comparison Strip */}
              <div className="shrink-0 space-y-2 border-b border-line px-6 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="flex flex-wrap items-baseline gap-7">
                    <div>
                      <div className="text-[11px] text-ink-muted">{t.humanizer.riskScore}</div>
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-[15px] text-ink-muted line-through">
                          {liveMetrics.ai_risk_score}
                        </span>
                        <span className="text-ink-muted">→</span>
                        <span className={`font-serif text-[26px] font-semibold leading-none ${getRiskTextClass(afterMetrics?.ai_risk_score ?? 0)}`}>
                          {afterMetrics?.ai_risk_score ?? 0}
                        </span>
                        {riskDelta !== 0 && (
                          <span className={`text-[11px] font-medium ${riskDelta < 0 ? 'text-sage' : 'text-accent'}`}>
                            {riskDelta > 0 ? `+${riskDelta}` : riskDelta}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-ink-muted">{t.humanizer.burstiness}</div>
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-[14px] text-ink-muted">
                          {liveMetrics.burstiness}
                        </span>
                        <span className="text-ink-muted">→</span>
                        <span className="font-serif text-[24px] font-semibold leading-none text-ink">
                          {afterMetrics?.burstiness ?? 0}
                        </span>
                        {burstDelta !== 0 && (
                          <span className={`text-[11px] font-medium ${burstDelta > 0 ? 'text-sage' : 'text-ink-muted'}`}>
                            {burstDelta > 0 ? `+${burstDelta}` : burstDelta}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="text-[11px] text-ink-muted">
                    {t.common.engineBadge[result.engine ?? 'local']}
                    {result.model ? ` · ${result.model}` : ''}
                  </span>
                </div>

                <p className="text-[11px] text-ink-muted">{t.humanizer.heuristicNote}</p>
              </div>

              {/* Shared Fact Guard Bar */}
              <FactGuardBar facts={resultFacts} />

              {/* Tabs */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-6">
                <div className="flex gap-5 text-[12px]">
                  {(
                    [
                      ['rewrite', t.humanizer.tabs.rewrite],
                      ['diff', t.humanizer.tabs.diff],
                      ['notes', t.humanizer.tabs.notes],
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
                        `antislop-humanized-${Date.now()}.md`,
                        generateHumanizerMarkdown({ ...result, rewritten_text: effectiveOut, metrics_after: afterMetrics ?? undefined }, lang),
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
                {tab === 'rewrite' && (
                  <textarea
                    value={effectiveOut}
                    onChange={(e) => onChangeEdited(e.target.value)}
                    spellCheck={false}
                    className="prose-editor h-full min-h-[240px] w-full resize-none text-ink focus:outline-none"
                  />
                )}
                {tab === 'diff' && (
                  <DiffViewer original={text} revised={effectiveOut} lang={result.language ?? lang} />
                )}
                {tab === 'notes' && (
                  <div className="space-y-6 animate-fade-in">
                    <div>
                      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        {t.humanizer.changesTitle}
                      </div>
                      <ul className="space-y-2 text-[14px] leading-relaxed text-ink">
                        {result.changes_summary.map((item, i) => (
                          <li key={i} className="flex gap-2.5">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {result.preserved_facts_note && (
                      <div className="border-l-2 border-sage pl-4">
                        <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-sage">
                          {t.humanizer.preservedTitle}
                        </div>
                        <p className="text-[13px] leading-relaxed text-ink-secondary">
                          {result.preserved_facts_note}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Handoff footer */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-elevated/40 px-6 py-3">
                <button
                  type="button"
                  onClick={() => onSendToCleaner(effectiveOut)}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
                >
                  {t.common.sendToCleaner}
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onSendToGrammar(effectiveOut)}
                  className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition hover:border-accent hover:text-accent"
                >
                  {t.common.sendToGrammar}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
