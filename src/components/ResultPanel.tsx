import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileText,
  GitCompare,
  HelpCircle,
  ListChecks,
  Network,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  CleanerResult,
  Language,
  SLOP_CATEGORIES,
  SlopCategory,
  SlopIssue,
} from '../core/types';
import { computeCompressionPct } from '../core/diff';
import {
  downloadTextFile,
  generateMarkdownReport,
  generatePrintableHtml,
} from '../core/export';
import { getWaterRatioLabel } from '../core/metrics';
import { useLanguage } from '../i18n';
import { ScoreGauge } from './ScoreGauge';
import { DiffViewer } from './DiffViewer';
import { CATEGORY_STYLES } from './categoryTheme';

type ResultTab = 'cleaned' | 'skeleton' | 'issues' | 'diff' | 'json';

interface ResultPanelProps {
  originalText: string;
  result: CleanerResult | null;
  editedCleaned: string;
  ignoredIssueIds: Set<string>;
  fallbackError: string | null;
  onEditCleaned: (value: string) => void;
  onToggleIgnoreIssue: (issueId: string) => void;
  onJumpToIssue: (issue: SlopIssue) => void;
  onReclean: () => void;
  onLoadDemo: () => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const ResultPanel: React.FC<ResultPanelProps> = ({
  originalText,
  result,
  editedCleaned,
  ignoredIssueIds,
  fallbackError,
  onEditCleaned,
  onToggleIgnoreIssue,
  onJumpToIssue,
  onReclean,
  onLoadDemo,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<ResultTab>('cleaned');
  const [issueQuery, setIssueQuery] = useState('');
  const [issueCategory, setIssueCategory] = useState<SlopCategory | 'all'>('all');

  const displayLang: Language = result?.language ?? lang;
  const effectiveCleaned = editedCleaned || result?.cleaned_text || '';
  const compression = useMemo(
    () => (result ? computeCompressionPct(originalText, effectiveCleaned) : 0),
    [originalText, effectiveCleaned, result]
  );

  const timeSaved = useMemo(() => {
    if (!result?.metrics_before || !result?.metrics_after) return 0;
    return Math.max(0, result.metrics_before.estimatedReadSeconds - result.metrics_after.estimatedReadSeconds);
  }, [result]);

  const filteredIssues = useMemo(() => {
    if (!result) return [];
    const q = issueQuery.trim().toLowerCase();
    return result.issues.filter((it) => {
      if (issueCategory !== 'all' && it.category !== issueCategory) return false;
      if (!q) return true;
      return (
        it.quote.toLowerCase().includes(q) ||
        it.reason.toLowerCase().includes(q)
      );
    });
  }, [result, issueQuery, issueCategory]);

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(t.toast.copied, 'success');
    } catch {
      onNotify('Copy failed', 'warning');
    }
  };

  if (!result) {
    return (
      <section className="flex min-h-[280px] flex-1 flex-col items-center justify-center rounded-2xl border border-line bg-surface p-8 text-center shadow-panel">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/25 bg-accent-soft text-accent">
          <Sparkles className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-ink">{t.result.emptyTitle}</h2>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink-muted">
          {t.result.emptyDesc}
        </p>
        <button
          type="button"
          onClick={onLoadDemo}
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t.result.tryExample}
        </button>
      </section>
    );
  }

  const tabs: Array<{ id: ResultTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'cleaned', label: t.result.tabs.cleaned, icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'skeleton', label: t.result.tabs.skeleton, icon: <Network className="h-3.5 w-3.5" /> },
    {
      id: 'issues',
      label: t.result.tabs.issues,
      icon: <ListChecks className="h-3.5 w-3.5" />,
      badge: result.issues.length,
    },
    { id: 'diff', label: t.result.tabs.diff, icon: <GitCompare className="h-3.5 w-3.5" /> },
    { id: 'json', label: t.result.tabs.json, icon: <Code2 className="h-3.5 w-3.5" /> },
  ];

  const jsonString = JSON.stringify(
    {
      slop_score: result.slop_score,
      water_ratio_label: result.water_ratio_label,
      cleaned_text: effectiveCleaned,
      skeleton: result.skeleton,
      issues: result.issues.map(({ id: _id, ...rest }) => rest),
      ...(result.follow_up_questions ? { follow_up_questions: result.follow_up_questions } : {}),
    },
    null,
    2
  );

  const mdReport = generateMarkdownReport(originalText, { ...result, cleaned_text: effectiveCleaned }, lang);

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-panel">
      {/* Fallback notice */}
      {fallbackError && (
        <div className="flex shrink-0 items-start gap-2 border-b border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="line-clamp-2">
            {t.result.fallbackNotice} {fallbackError}
          </span>
        </div>
      )}

      {/* Score & Breakdown header */}
      <div className="shrink-0 space-y-2.5 border-b border-line p-3.5">
        <ScoreGauge
          score={result.slop_score}
          label={
            result.language === lang
              ? result.water_ratio_label
              : getWaterRatioLabel(result.slop_score, lang)
          }
          breakdown={result.category_breakdown}
        />

        {/* Metrics Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-line bg-elevated px-2 py-0.5 font-medium text-ink-secondary">
              {t.result.engineBadge[result.engine ?? 'local']}
              {result.model ? ` · ${result.model}` : ''}
              {result.latencyMs ? ` · ${result.latencyMs}ms` : ''}
            </span>
            <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono font-semibold text-teal-700 dark:text-teal-300">
              {t.result.compression}: {compression >= 0 ? `−${compression}%` : `+${Math.abs(compression)}%`}
            </span>
            {timeSaved > 0 && (
              <span className="rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-ink-secondary">
                {t.result.readingSaved}: {timeSaved}{t.result.seconds}
              </span>
            )}
            {result.metrics_before && (
              <>
                <span className="hidden rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-ink-secondary sm:inline">
                  {t.result.concreteFacts}: {result.metrics_before.concreteFactCount}
                </span>
                <span className="hidden rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-ink-secondary xl:inline">
                  {t.result.burstiness}: {result.metrics_before.burstinessCV}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs + Quick Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-elevated/40 px-3 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                    : 'text-ink-muted hover:bg-surface/60 hover:text-ink'
                }`}
              >
                {tab.icon}
                {tab.label}
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                      active ? 'bg-accent-soft text-accent' : 'bg-subtle text-ink-muted'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReclean}
            title={t.result.reclean}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[11px] font-medium text-ink-secondary transition hover:border-accent/50 hover:text-accent"
          >
            <ArrowLeft className="h-3 w-3" />
            <span className="hidden xl:inline">{t.result.reclean}</span>
          </button>
          <button
            type="button"
            onClick={() => copyToClipboard(activeTab === 'json' ? jsonString : effectiveCleaned)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink transition hover:border-line-strong hover:bg-subtle"
          >
            <Copy className="h-3 w-3" />
            {activeTab === 'json' ? t.result.copyJson : t.result.copyText}
          </button>
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {activeTab === 'cleaned' && (
          <div className="flex h-full flex-col gap-2">
            <textarea
              value={effectiveCleaned}
              onChange={(e) => onEditCleaned(e.target.value)}
              spellCheck={false}
              className="min-h-[200px] w-full flex-1 resize-none rounded-xl border border-line bg-elevated/40 p-3.5 font-sans text-[13.5px] leading-[1.8] text-ink focus:border-accent/60 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>{t.result.editableHint}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    copyToClipboard(mdReport);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-medium text-ink-secondary hover:text-ink"
                >
                  <Copy className="h-3 w-3" />
                  {t.result.copyMd}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      `ai-slop-report-${Date.now()}.md`,
                      mdReport,
                      'text/markdown;charset=utf-8'
                    );
                    onNotify(t.toast.exported, 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-medium text-ink-secondary hover:text-ink"
                >
                  <Download className="h-3 w-3" />
                  MD
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      `ai-slop-report-${Date.now()}.html`,
                      generatePrintableHtml(
                        originalText,
                        { ...result, cleaned_text: effectiveCleaned },
                        lang
                      ),
                      'text/html;charset=utf-8'
                    );
                    onNotify(t.toast.exported, 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-medium text-ink-secondary hover:text-ink"
                >
                  <Download className="h-3 w-3" />
                  HTML
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(`ai-slop-cleaned-${Date.now()}.txt`, effectiveCleaned);
                    onNotify(t.toast.exported, 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-medium text-ink-secondary hover:text-ink"
                >
                  <Download className="h-3 w-3" />
                  TXT
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'skeleton' && (
          <div className="space-y-3.5 animate-fade-in">
            {/* Core conclusion */}
            <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t.result.skeletonConclusion}
              </div>
              <p className="text-[13.5px] font-medium leading-relaxed text-ink">
                {result.skeleton.core_conclusion || '—'}
              </p>
            </div>

            {/* Key facts */}
            <div className="rounded-xl border border-line bg-elevated/50 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <ListChecks className="h-3.5 w-3.5" />
                {t.result.skeletonFacts}
              </div>
              {result.skeleton.key_facts.length > 0 ? (
                <ul className="space-y-1.5 text-[13px] leading-relaxed text-ink">
                  {result.skeleton.key_facts.map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">{t.result.noFacts}</p>
              )}
            </div>

            {/* Assumptions & Gaps */}
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <AlertCircle className="h-3.5 w-3.5" />
                {t.result.skeletonGaps}
              </div>
              {result.skeleton.assumptions_or_gaps.length > 0 ? (
                <ul className="space-y-1.5 text-[13px] leading-relaxed text-ink">
                  {result.skeleton.assumptions_or_gaps.map((gap, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{gap}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">{t.result.noGaps}</p>
              )}
            </div>

            {/* Suggested follow-ups */}
            {result.follow_up_questions && result.follow_up_questions.length > 0 && (
              <div className="rounded-xl border border-line bg-elevated/40 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  <HelpCircle className="h-3.5 w-3.5" />
                  {t.result.skeletonFollowUps}
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 text-[13px] leading-relaxed text-ink-secondary">
                  {result.follow_up_questions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {activeTab === 'issues' && (
          <div className="space-y-3 animate-fade-in">
            {/* Search & filter bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  value={issueQuery}
                  onChange={(e) => setIssueQuery(e.target.value)}
                  placeholder={t.result.issuesSearch}
                  className="h-8 w-full rounded-lg border border-line bg-elevated pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent/60 focus:outline-none"
                />
              </div>
              <select
                value={issueCategory}
                onChange={(e) => setIssueCategory(e.target.value as SlopCategory | 'all')}
                className="h-8 rounded-lg border border-line bg-elevated px-2.5 text-xs text-ink focus:border-accent/60 focus:outline-none"
              >
                <option value="all">{t.result.issuesAll}</option>
                {SLOP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat].label}
                  </option>
                ))}
              </select>
              {ignoredIssueIds.size > 0 && (
                <span className="rounded-md bg-subtle px-2 py-1 font-mono text-[10px] text-ink-muted">
                  {ignoredIssueIds.size} {t.result.ignoredCount}
                </span>
              )}
            </div>

            {filteredIssues.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line p-8 text-center text-xs text-ink-muted">
                {t.result.issuesEmpty}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredIssues.map((issue) => {
                  const style = CATEGORY_STYLES[issue.category];
                  const isIgnored = ignoredIssueIds.has(issue.id);
                  return (
                    <div
                      key={issue.id}
                      onClick={() => onJumpToIssue(issue)}
                      className={`group cursor-pointer rounded-xl border border-line bg-elevated/50 p-3 transition hover:border-line-strong hover:bg-elevated ${
                        isIgnored ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}
                          >
                            {t.categories[issue.category].short}
                          </span>
                          <span className="font-mono text-[10px] text-ink-muted">
                            S{issue.severity}
                          </span>
                        </div>
                        {result.engine === 'local' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleIgnoreIssue(issue.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-ink-secondary transition hover:border-accent/40 hover:text-ink"
                          >
                            {isIgnored && <RotateCcw className="h-2.5 w-2.5" />}
                            {isIgnored ? t.result.restoreIssue : t.result.ignoreIssue}
                          </button>
                        )}
                      </div>
                      {issue.quote && (
                        <blockquote
                          className={`mb-1 rounded-md bg-subtle/60 px-2.5 py-1.5 font-mono text-[11.5px] leading-relaxed text-ink ${
                            isIgnored ? 'line-through' : ''
                          }`}
                        >
                          {issue.quote}
                        </blockquote>
                      )}
                      <p className="text-xs leading-relaxed text-ink-secondary">{issue.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'diff' && (
          <div className="h-full min-h-[240px] animate-fade-in">
            <DiffViewer original={originalText} cleaned={effectiveCleaned} lang={displayLang} />
          </div>
        )}

        {activeTab === 'json' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyToClipboard(jsonString)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
              >
                <Copy className="h-3.5 w-3.5" />
                {t.result.copyJson}
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    `ai-slop-result-${Date.now()}.json`,
                    jsonString,
                    'application/json;charset=utf-8'
                  );
                  onNotify(t.toast.exported, 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    `ai-slop-report-${Date.now()}.md`,
                    mdReport,
                    'text/markdown;charset=utf-8'
                  );
                  onNotify(t.toast.exported, 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
              >
                <Download className="h-3.5 w-3.5" />
                {t.result.exportMd}
              </button>
            </div>
            <pre className="overflow-auto rounded-xl border border-line bg-elevated/60 p-4 font-mono text-[11.5px] leading-relaxed text-ink">
              {jsonString}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
};
