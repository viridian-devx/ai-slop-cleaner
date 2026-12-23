import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  ListChecks,
  Loader2,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Target,
  TriangleAlert,
  Upload,
  Wand2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { computeCompressionPct } from '../../core/diff';
import { downloadTextFile, generatePromptLintMarkdown } from '../../core/export';
import { detectCrossIntent } from '../../core/intentDetector';
import {
  buildExecutabilityChecklist,
  countConflictHints,
  countSyntaxWarnings,
  extractConflictPairs,
} from '../../core/promptlint/diagnostics';
import {
  ATTACHMENT_ROLE_LABELS,
  MAX_ATTACHMENTS,
  SUPPORTED_ATTACHMENT_ACCEPT,
  buildAttachmentManifestLines,
  formatFileSize,
  parseAttachmentFile,
} from '../../core/promptlint/fileExtract';
import {
  CONSTRAINT_CHIPS,
  applyHintFix,
  applyIssueFix,
  buildMetaPromptBundle,
  canFixIssue,
  fixAllHints,
  getFixLabel,
  toggleConstraintChip,
} from '../../core/promptlint/fixer';
import { ISSUE_LABELS, SCENARIO_LABELS, detectPromptLocale } from '../../core/promptlint/i18n';
import { extractPromptSlots } from '../../core/promptlint/intent';
import { detectIoProfile } from '../../core/promptlint/ioCatalog';
import { buildThreeTierOutputs, runLocalDiagnosis } from '../../core/promptlint/localAnalyzer';
import { runLocalLint } from '../../core/promptlint/rules';
import { estimateTokens, extractPlaceholders } from '../../core/promptlint/tokens';
import type {
  AttachmentExecMode,
  AttachmentRole,
  ConstraintStrictness,
  DiagnosisResult,
  ExamplePrompt,
  IssueType,
  LocalHint,
  PromptAttachment,
  PromptIssue,
  Scenario,
} from '../../core/promptlint/types';
import type { EngineMode, Language } from '../../core/types';
import { useLanguage } from '../../i18n';
import { DiffViewer } from '../DiffViewer';

type TabId = 'concise' | 'standard' | 'detailed' | 'requirements' | 'issues' | 'diff';
const SCENARIOS: Scenario[] = ['general', 'coding', 'agent', 'analysis', 'writing', 'academic'];

function formatDeltaPct(original: string, target: string): string {
  const cut = computeCompressionPct(original, target);
  if (cut > 0) return `−${cut}%`;
  const origLen = Math.max(1, original.trim().length);
  const delta = Math.round(((target.trim().length - original.trim().length) / origLen) * 100);
  return delta > 0 ? `+${delta}%` : '0%';
}

const ISSUE_TONE: Record<IssueType, { dot: string; badge: string }> = {
  conflict: {
    dot: 'bg-rose-600 dark:bg-rose-400',
    badge: 'border-rose-500/25 bg-rose-500/10 text-rose-800 dark:text-rose-200',
  },
  vague_term: {
    dot: 'bg-amber-600 dark:bg-amber-400',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200',
  },
  redundant_fluff: {
    dot: 'bg-accent',
    badge: 'border-accent/25 bg-accent-soft text-accent',
  },
  missing_constraint: {
    dot: 'bg-orange-600 dark:bg-orange-400',
    badge: 'border-orange-500/25 bg-orange-500/10 text-orange-800 dark:text-orange-200',
  },
  missing_format: {
    dot: 'bg-sky-600 dark:bg-sky-400',
    badge: 'border-sky-500/25 bg-sky-500/10 text-sky-800 dark:text-sky-200',
  },
};

function getClarityTone(score: number): string {
  if (score >= 78) return 'text-sage';
  if (score >= 52) return 'text-amber-700 dark:text-amber-300';
  return 'text-rose-700 dark:text-rose-300';
}

interface PromptLintModuleProps {
  text: string;
  scenario: Scenario;
  engineMode: EngineMode;
  result: DiagnosisResult | null;
  analyzedInput: string;
  engineLabel: 'local' | 'llm' | 'demo' | null;
  modelName?: string;
  isRunning: boolean;
  fallbackError: string | null;
  examples: ExamplePrompt[];
  attachments: PromptAttachment[];
  strictness: ConstraintStrictness;
  execMode: AttachmentExecMode;
  sendImages: boolean;
  onChangeAttachments: (next: PromptAttachment[]) => void;
  onChangeStrictness: (next: ConstraintStrictness) => void;
  onChangeExecMode: (next: AttachmentExecMode) => void;
  onChangeSendImages: (next: boolean) => void;
  onChangeText: (v: string) => void;
  onChangeScenario: (s: Scenario) => void;
  onChangeEngine: (e: EngineMode) => void;
  onApplyLocalUpdate: (nextText: string, nextResult: DiagnosisResult, prevInput: string) => void;
  onSelectExample: (ex: ExamplePrompt) => void;
  onRun: () => void;
  onClear: () => void;
  onSendToCleaner: (text: string) => void;
  onSwitchLanguage: (lang: Language) => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const PromptLintModule: React.FC<PromptLintModuleProps> = ({
  text,
  scenario,
  engineMode,
  result,
  analyzedInput,
  engineLabel,
  modelName,
  isRunning,
  fallbackError,
  examples,
  attachments,
  strictness,
  execMode,
  sendImages,
  onChangeAttachments,
  onChangeStrictness,
  onChangeExecMode,
  onChangeSendImages,
  onChangeText,
  onChangeScenario,
  onChangeEngine,
  onApplyLocalUpdate,
  onSelectExample,
  onRun,
  onClear,
  onSendToCleaner,
  onSwitchLanguage,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<TabId>('concise');
  const [diffTarget, setDiffTarget] = useState<'concise' | 'standard' | 'detailed'>('concise');
  const [filterType, setFilterType] = useState<'all' | IssueType>('all');
  const [guardsOpen, setGuardsOpen] = useState(false);
  const [dismissedIntent, setDismissedIntent] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [attLoading, setAttLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const hasAttachments = attachments.length > 0;
  const hasImageAttachments = attachments.some((a) => a.kind === 'image');

  const liveHints = useMemo(
    () => runLocalLint(text, scenario, lang, { hasAttachments, strictness }),
    [text, scenario, lang, hasAttachments, strictness]
  );
  const liveTokens = useMemo(() => estimateTokens(text), [text]);
  const detectedLang = useMemo(
    () => (text.trim().length >= 16 ? detectPromptLocale(text, lang) : null),
    [text, lang]
  );
  const showMismatch = text.trim().length >= 24 && detectedLang !== null && detectedLang !== lang;
  const crossIntent = useMemo(() => {
    if (hasAttachments) return null;
    const det = detectCrossIntent(text, 'promptlint');
    if (!det || dismissedIntent === text.slice(0, 60)) return null;
    return det;
  }, [text, dismissedIntent, hasAttachments]);
  const conflictCount = useMemo(() => countConflictHints(liveHints), [liveHints]);
  const syntaxWarnCount = useMemo(() => countSyntaxWarnings(text), [text]);
  const liveIo = useMemo(() => {
    if (!text.trim() && !hasAttachments) return null;
    const plLocale = detectPromptLocale(text, lang);
    const slots = extractPromptSlots(text, text, scenario, plLocale);
    return detectIoProfile(text, scenario, slots.intent, plLocale, { hasAttachments });
  }, [text, scenario, lang, hasAttachments]);
  const resolvedTiers = useMemo(() => {
    if (!result) return null;
    const needsFallback =
      !result.optimized_standard ||
      !result.optimized_detailed ||
      !result.detected_inputs ||
      !result.detected_outputs ||
      !result.requirements ||
      !result.suggested_constraints;
    const built = needsFallback
      ? buildThreeTierOutputs(analyzedInput || text, scenario, lang, result.optimized_concise, {
          strictness,
          attachments,
          execMode,
        })
      : null;
    return {
      concise: result.optimized_concise,
      standard: result.optimized_standard ?? built?.standard ?? result.optimized_strict,
      detailed: result.optimized_detailed ?? built?.detailed ?? result.optimized_strict,
      inputs: result.detected_inputs ?? built?.detectedInputs ?? [],
      outputs: result.detected_outputs ?? built?.detectedOutputs ?? [],
      requirements: result.requirements ?? built?.requirements ?? null,
      suggestedConstraints: result.suggested_constraints ?? built?.suggestedConstraints ?? [],
    };
  }, [result, analyzedInput, text, scenario, lang, strictness, attachments, execMode]);
  const checklist = useMemo(
    () => (result ? buildExecutabilityChecklist(analyzedInput, result.issues, lang) : []),
    [result, analyzedInput, lang]
  );
  const conflictPairs = useMemo(
    () => (result ? extractConflictPairs(result.issues) : []),
    [result]
  );

  const fixableHintsCount = useMemo(
    () => liveHints.filter((h) => Boolean(getFixLabel(h.ruleId, h.type, lang))).length,
    [liveHints, lang]
  );
  const fixableIssuesCount = useMemo(
    () => (result ? result.issues.filter((i) => canFixIssue(i)).length : 0),
    [result]
  );

  const currentOutput = useMemo(() => {
    if (!resolvedTiers) return '';
    if (tab === 'standard') return resolvedTiers.standard;
    if (tab === 'detailed') return resolvedTiers.detailed;
    if (tab === 'requirements' && resolvedTiers.requirements) {
      const r = resolvedTiers.requirements;
      const lines = [
        `# ${t.promptlint.reqTitle}`,
        `- ${t.promptlint.reqTaskType}: ${r.taskType}`,
        `- ${t.promptlint.reqObjective}: ${r.objective}`,
      ];
      if (r.dimensions.length) lines.push(`- ${t.promptlint.reqDimensions}: ${r.dimensions.join(lang === 'zh' ? '、' : ', ')}`);
      if (r.steps.length) lines.push('', `## ${t.promptlint.reqSteps}`, ...r.steps.map((s, i) => `${i + 1}. ${s}`));
      if (r.metrics.length) lines.push('', `## ${t.promptlint.reqMetrics}`, ...r.metrics.map((m) => `- ${m.name}: ${m.note}`));
      if (r.suspectedTypos.length) lines.push('', `## ${t.promptlint.reqTyposTitle}`, ...r.suspectedTypos.map((tp) => `- ${tp.quote} → ${tp.suggestion} (${tp.reason})`));
      if (r.openQuestions.length) lines.push('', `## ${t.promptlint.reqQuestionsTitle}`, ...r.openQuestions.map((q) => `- [ ] ${q}`));
      return lines.join('\n');
    }
    if (tab === 'diff') return resolvedTiers[diffTarget];
    return resolvedTiers.concise;
  }, [resolvedTiers, tab, diffTarget, lang, t.promptlint]);

  const missingPlaceholders = useMemo(() => {
    if (!resolvedTiers || !analyzedInput || tab === 'requirements' || tab === 'issues') return [];
    const expected = extractPlaceholders(analyzedInput);
    if (expected.length === 0) return [];
    const target =
      tab === 'standard'
        ? resolvedTiers.standard
        : tab === 'detailed'
          ? resolvedTiers.detailed
          : tab === 'diff'
            ? resolvedTiers[diffTarget]
            : resolvedTiers.concise;
    return expected.filter((p) => !target.includes(p));
  }, [resolvedTiers, analyzedInput, tab, diffTarget]);

  const typeCounts = useMemo(() => {
    const map: Partial<Record<IssueType, number>> = {};
    if (!result) return map;
    for (const issue of result.issues) map[issue.type] = (map[issue.type] ?? 0) + 1;
    return map;
  }, [result]);

  const displayIssues = useMemo(() => {
    if (!result) return [];
    if (filterType === 'all' || !typeCounts[filterType]) return result.issues;
    return result.issues.filter((i) => i.type === filterType);
  }, [result, filterType, typeCounts]);

  const conciseDelta = resolvedTiers ? formatDeltaPct(analyzedInput, resolvedTiers.concise) : '0%';
  const standardDelta = resolvedTiers ? formatDeltaPct(analyzedInput, resolvedTiers.standard) : '0%';
  const detailedDelta = resolvedTiers ? formatDeltaPct(analyzedInput, resolvedTiers.detailed) : '0%';

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) onChangeText(clip);
    } catch {
      onNotify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleAttachFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    const remaining = MAX_ATTACHMENTS - attachments.length;
    if (remaining <= 0) {
      onNotify(t.promptlint.attachLimit, 'warning');
      return;
    }
    const batch = arr.slice(0, remaining);
    if (arr.length > remaining) onNotify(t.promptlint.attachLimit, 'warning');

    setAttLoading(true);
    try {
      const parsed = await Promise.all(batch.map((f) => parseAttachmentFile(f, lang)));
      onChangeAttachments([...attachments, ...parsed]);
      const errCount = parsed.filter((p) => p.status === 'error').length;
      const scanCount = parsed.filter((p) => p.status === 'scanned_pdf').length;
      const summary = parsed.map((p) => p.name).join(', ');
      if (errCount > 0) {
        onNotify(`${t.toast.fileLoaded}: ${summary} (${errCount} ${t.promptlint.attachError})`, 'warning');
      } else if (scanCount > 0) {
        onNotify(`${t.toast.fileLoaded}: ${summary} (${t.promptlint.attachScanned})`, 'info');
      } else {
        onNotify(`${t.toast.fileLoaded}: ${summary}`, 'success');
      }
    } finally {
      setAttLoading(false);
    }
  };

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
          imageFiles.push(
            new File([f], `screenshot-${Date.now().toString().slice(-4)}.${ext}`, { type: f.type }),
          );
        }
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      void handleAttachFiles(imageFiles);
      onNotify(t.promptlint.attachPastedImage, 'info');
    }
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify(t.toast.copied, 'success');
    } catch {
      onNotify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleCopyWebAi = async () => {
    const trimmed = text.trim();
    if (!trimmed && !hasAttachments) {
      onNotify(t.toast.noText, 'warning');
      return;
    }
    const baseText =
      trimmed ||
      (lang === 'zh'
        ? '请按附带文件的要求处理。'
        : 'Follow the instructions in the attached files.');
    const attLines = hasAttachments
      ? `\n\n${lang === 'zh' ? '附带文件清单：' : 'Attached files:'}\n${buildAttachmentManifestLines(attachments, lang).join('\n')}`
      : '';
    const bundle = buildMetaPromptBundle(`${baseText}${attLines}`, scenario, lang);
    try {
      await navigator.clipboard.writeText(bundle);
      onNotify(t.promptlint.webAiCopied, 'success');
    } catch {
      onNotify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleFixAll = () => {
    const before = text.trim();
    if (!before) return;
    const { text: fixed, appliedCount } = fixAllHints(before, scenario, lang);
    if (appliedCount === 0 || fixed === before) {
      onNotify(t.promptlint.noFixable, 'info');
      return;
    }
    const nextRes = runLocalDiagnosis(fixed, scenario, lang, { strictness, attachments, execMode });
    onApplyLocalUpdate(fixed, nextRes, before);
    setTab('diff');
    setDiffTarget('concise');
    onNotify(t.promptlint.allFixed, 'success');
  };

  const handleFixHint = (hint: LocalHint) => {
    const el = textareaRef.current;
    if (el && typeof hint.start === 'number' && typeof hint.end === 'number') {
      el.focus();
      el.setSelectionRange(hint.start, hint.end);
    }
    if (!getFixLabel(hint.ruleId, hint.type, lang)) return;
    const before = text;
    const next = applyHintFix(before, scenario, hint, lang);
    if (next === before) return;
    const nextRes = runLocalDiagnosis(next, scenario, lang, { strictness, attachments, execMode });
    onApplyLocalUpdate(next, nextRes, before);
  };

  const handleFixIssue = (issue: PromptIssue) => {
    const before = text;
    const next = applyIssueFix(before, scenario, issue, lang);
    if (next === before) {
      onNotify(t.promptlint.manualHint, 'info');
      return;
    }
    const nextRes = runLocalDiagnosis(next, scenario, lang, { strictness, attachments, execMode });
    onApplyLocalUpdate(next, nextRes, before);
  };

  const handleAppendConstraint = (constraint: string) => {
    const clean = constraint.trim();
    if (!clean || text.includes(clean)) return;
    const next = text.trim() ? `${text.trim()}\n- ${clean}` : `- ${clean}`;
    onChangeText(next);
    onNotify(t.promptlint.suggestedAdded, 'info');
  };

  const handleToggleChip = (chipId: string) => {
    const chip = CONSTRAINT_CHIPS.find((c) => c.id === chipId);
    if (!chip) return;
    const next = toggleConstraintChip(text, chip, lang);
    onChangeText(next);
  };

  const handleExport = () => {
    if (!result || !resolvedTiers) return;
    const enriched: DiagnosisResult = {
      ...result,
      optimized_concise: resolvedTiers.concise,
      optimized_strict: resolvedTiers.standard,
      optimized_standard: resolvedTiers.standard,
      optimized_detailed: resolvedTiers.detailed,
      detected_inputs: resolvedTiers.inputs,
      detected_outputs: resolvedTiers.outputs,
      requirements: resolvedTiers.requirements ?? undefined,
      suggested_constraints: resolvedTiers.suggestedConstraints,
    };
    const md = generatePromptLintMarkdown(analyzedInput, scenario, enriched, lang);
    downloadTextFile(`promptlint-${Date.now()}.md`, md, 'text/markdown;charset=utf-8');
    onNotify(t.toast.exported, 'success');
  };

  return (
    <div data-tool="promptlint" className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-mono text-[18px] font-semibold leading-tight tracking-tight text-ink">
              {t.promptlint.title}
            </h1>
            <span className="rounded border pl-accent-border pl-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium pl-accent-text">
              {t.sidebar.groupModel}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[12px] text-ink-muted">{t.promptlint.boundaryHint}</p>
        </div>

        <div className="flex items-center gap-2">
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
                className="absolute right-0 z-30 mt-1.5 w-72 rounded-lg border border-line-strong bg-surface p-1 shadow-float animate-fade-in"
                onMouseLeave={() => setMenuOpen(false)}
              >
                {examples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelectExample(ex);
                      setTab('concise');
                      setFilterType('all');
                      setMenuOpen(false);
                    }}
                    className="block w-full rounded-md px-3 py-2 text-left transition hover:bg-elevated"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-ink">{ex.title[lang]}</span>
                      <span className="font-mono text-[10px] text-accent">
                        {ex.result[lang].score}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">
                      {ex.tag[lang]} · {SCENARIO_LABELS[lang][ex.scenario].label}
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
        {/* LEFT: Prompt editor */}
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
            if (e.dataTransfer.files?.length) void handleAttachFiles(e.dataTransfer.files);
          }}
        >
          {dragging && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-surface/85 text-[13px] font-medium text-accent">
              {t.common.dropHint}
            </div>
          )}

          {/* Left toolbar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-6 py-2.5 text-[12px]">
            <div className="flex flex-wrap items-center gap-1">
              {SCENARIOS.map((sc) => {
                const active = scenario === sc;
                return (
                  <button
                    key={sc}
                    type="button"
                    title={SCENARIO_LABELS[lang][sc].description}
                    onClick={() => onChangeScenario(sc)}
                    className={`rounded px-2 py-1 text-[11px] font-mono font-medium transition ${
                      active
                        ? 'pl-accent-soft pl-accent-text ring-1 ring-inset ring-[#2D5D8F]/25 dark:ring-[#6CA6DF]/30'
                        : 'text-ink-muted hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    {SCENARIO_LABELS[lang][sc].shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={SUPPORTED_ATTACHMENT_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleAttachFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title={t.promptlint.attachHint}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-elevated hover:text-ink"
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{t.promptlint.attachBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title={t.common.importFile}
                className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink lg:hidden"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handlePaste()}
                title={t.common.paste}
                className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClear}
                disabled={!text && !hasAttachments}
                title={t.common.clear}
                className="rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink disabled:opacity-35"
              >
                <Eraser className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showMismatch && (
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-elevated px-6 py-1.5 text-[11px] text-ink-secondary">
              <span>{t.common.langMismatch}</span>
              <button
                type="button"
                onClick={() => detectedLang && onSwitchLanguage(detectedLang)}
                className="font-medium text-accent hover:underline"
              >
                {t.common.switchLang}
              </button>
            </div>
          )}

          {crossIntent && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-accent/20 bg-accent-soft px-6 py-2 text-[11.5px] text-accent">
              <span>{t.promptlint.looksLikeProse}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSendToCleaner(text)}
                  className="shrink-0 rounded-md border border-accent/35 bg-surface px-2.5 py-0.5 font-medium transition hover:bg-accent hover:text-white"
                >
                  {t.promptlint.switchToCleaner}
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

          {/* Multi-file Attachment Tray (PDF / Word .docx / Screenshots / Text) */}
          {(hasAttachments || attLoading) && (
            <div className="shrink-0 space-y-2 border-b border-line bg-elevated/35 px-6 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className={`flex max-w-full items-center gap-1.5 rounded-md border bg-surface px-2 py-1 text-[11px] ${
                      att.status === 'error'
                        ? 'border-rose-500/35'
                        : att.status === 'scanned_pdf'
                          ? 'border-amber-500/40'
                          : 'border-line'
                    }`}
                  >
                    {att.kind === 'image' && att.previewDataUrl ? (
                      <img
                        src={att.previewDataUrl}
                        alt={att.name}
                        className="h-5 w-5 shrink-0 rounded object-cover"
                      />
                    ) : att.kind === 'image' ? (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 pl-accent-text" />
                    )}
                    <span title={att.error ?? att.name} className="max-w-[130px] truncate font-medium text-ink">
                      {att.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                      {att.status === 'ready'
                        ? `${att.pageCount ? `${att.pageCount}p · ` : ''}${att.charCount} ${t.common.chars}${att.truncated ? ` (${t.promptlint.attachTruncated})` : ''}`
                        : att.status === 'scanned_pdf'
                          ? t.promptlint.attachScanned
                          : att.status === 'image_only'
                            ? formatFileSize(att.sizeBytes)
                            : t.promptlint.attachError}
                    </span>
                    <select
                      value={att.role}
                      aria-label={`${att.name} role`}
                      onChange={(e) => {
                        const nextRole = e.target.value as AttachmentRole;
                        onChangeAttachments(
                          attachments.map((a) => (a.id === att.id ? { ...a, role: nextRole } : a))
                        );
                      }}
                      className="rounded border border-line bg-canvas px-1 py-0.5 text-[10px] text-ink-secondary focus:border-accent focus:outline-none"
                    >
                      {(Object.keys(ATTACHMENT_ROLE_LABELS[lang]) as AttachmentRole[]).map((role) => (
                        <option key={role} value={role}>
                          {ATTACHMENT_ROLE_LABELS[lang][role]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onChangeAttachments(attachments.filter((a) => a.id !== att.id))}
                      aria-label={`Remove ${att.name}`}
                      className="rounded p-0.5 text-ink-muted hover:bg-elevated hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {attLoading && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {t.promptlint.attachParsing}
                  </span>
                )}
              </div>

              {hasAttachments && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-ink-muted">{t.promptlint.attachExecLabel}:</span>
                    <button
                      type="button"
                      onClick={() => onChangeExecMode('confirm_first')}
                      className={`rounded border px-2 py-0.5 font-medium transition ${
                        execMode === 'confirm_first'
                          ? 'pl-accent-border pl-accent-soft pl-accent-text'
                          : 'border-line bg-surface text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t.promptlint.attachExecConfirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeExecMode('direct')}
                      className={`rounded border px-2 py-0.5 font-medium transition ${
                        execMode === 'direct'
                          ? 'pl-accent-border pl-accent-soft pl-accent-text'
                          : 'border-line bg-surface text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t.promptlint.attachExecDirect}
                    </button>
                  </div>

                  {hasImageAttachments && (
                    <label
                      title={t.promptlint.attachVisionNote}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-ink-secondary"
                    >
                      <input
                        type="checkbox"
                        checked={sendImages}
                        onChange={(e) => onChangeSendImages(e.target.checked)}
                        className="h-3 w-3 rounded border-line"
                      />
                      <span>{t.promptlint.attachSendImages}</span>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Monospace prompt input inside warm paper surface */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            onPaste={handleTextareaPaste}
            spellCheck={false}
            placeholder={`${t.promptlint.placeholder}\n${t.promptlint.attachHint}`}
            className="min-h-0 flex-1 resize-none bg-transparent px-6 py-5 font-mono text-[13px] leading-[1.78] text-ink placeholder:text-ink-muted/70 focus:outline-none"
          />

          {/* Live lint chips */}
          {text.trim() && liveHints.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line bg-elevated/40 px-6 py-2">
              {liveHints.slice(0, 6).map((hint) => {
                const tone = ISSUE_TONE[hint.type];
                return (
                  <button
                    key={hint.id}
                    type="button"
                    onClick={() => handleFixHint(hint)}
                    title={`${hint.reason}\n${hint.suggestion}`}
                    className={`inline-flex max-w-[180px] items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80 ${tone.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
                    <span className="truncate">{hint.label}</span>
                  </button>
                );
              })}
              {liveHints.length > 6 && (
                <span className="font-mono text-[11px] text-ink-muted">+{liveHints.length - 6}</span>
              )}
              {fixableHintsCount > 0 && (
                <button
                  type="button"
                  onClick={handleFixAll}
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink transition hover:border-line-strong"
                >
                  <Wand2 className="h-3 w-3 text-accent" />
                  {t.promptlint.fixAll} ({fixableHintsCount})
                </button>
              )}
            </div>
          )}

          {/* Collapsible guardrail blocks */}
          <div className="shrink-0 border-t border-line bg-elevated/25 px-6 py-2">
            <button
              type="button"
              onClick={() => setGuardsOpen((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-medium text-ink-secondary hover:text-ink"
            >
              <span>{t.promptlint.guardrails}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-ink-muted transition ${guardsOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {guardsOpen && (
              <div className="mt-2 flex flex-wrap gap-1.5 pb-1 animate-fade-in">
                {CONSTRAINT_CHIPS.map((chip) => {
                  const active = chip.detect.test(text);
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleToggleChip(chip.id)}
                      title={chip.snippet[lang]}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-sage/40 bg-sage-soft text-sage'
                          : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {chip.label[lang]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Left footer actions */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-6 py-3">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] tabular-nums text-ink-muted">
              <span>
                {text.length} {t.common.chars}
              </span>
              <span>
                ~{liveTokens} {t.promptlint.tokens}
              </span>
              {conflictCount > 0 && (
                <span className="font-medium text-rose-700 dark:text-rose-300">
                  ⚡ {conflictCount} {t.promptlint.conflictsCount}
                </span>
              )}
              {syntaxWarnCount > 0 && (
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  ⚠ {syntaxWarnCount} {t.promptlint.syntaxWarnCount}
                </span>
              )}
              {liveIo && (
                <span className="hidden rounded border border-line bg-elevated/60 px-1.5 py-0.5 text-[10px] text-ink-secondary sm:inline">
                  {t.promptlint.ioInputLabel}:{hasAttachments ? attachments.length : liveIo.inputs.length} → {t.promptlint.ioOutputLabel}:{liveIo.outputs.length || 1}
                </span>
              )}
              {/* Constraint Restraint dial: Relaxed / Balanced / Strict */}
              <div className="inline-flex items-center rounded border border-line bg-canvas p-0.5 text-[10px]">
                {(
                  [
                    { id: 'relaxed', label: t.promptlint.strictnessRelaxed, tip: t.promptlint.strictnessRelaxedTip },
                    { id: 'balanced', label: t.promptlint.strictnessBalanced, tip: t.promptlint.strictnessBalancedTip },
                    { id: 'strict', label: t.promptlint.strictnessStrict, tip: t.promptlint.strictnessStrictTip },
                  ] as Array<{ id: ConstraintStrictness; label: string; tip: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.tip}
                    onClick={() => onChangeStrictness(item.id)}
                    className={`rounded px-1.5 py-0.5 font-sans font-medium transition ${
                      strictness === item.id
                        ? 'pl-accent-soft pl-accent-text'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyWebAi()}
                disabled={!text.trim() && !hasAttachments}
                className="inline-flex h-8 items-center gap-1.5 rounded border border-line bg-canvas px-3 text-[12px] font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.promptlint.copyWebAi}</span>
              </button>
              <button
                type="button"
                onClick={onRun}
                disabled={isRunning}
                className="tool-btn-primary inline-flex h-8 items-center gap-1.5 rounded px-4 text-[12px] font-medium transition disabled:opacity-60"
              >
                {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isRunning ? t.common.running : t.promptlint.run}</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Diagnostic report & output (blueprint compiler pane) */}
        <section className="pl-blueprint-bg flex min-h-0 flex-col bg-canvas">
          {fallbackError && (
            <div className="flex shrink-0 items-center gap-2 border-b border-line bg-amber-500/10 px-6 py-2 text-[11px] text-amber-800 dark:text-amber-200">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {t.common.fallbackNotice} {fallbackError}
              </span>
            </div>
          )}

          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <div className="max-w-sm space-y-3">
                <h2 className="font-serif text-[18px] font-semibold text-ink">
                  {t.promptlint.emptyTitle}
                </h2>
                <p className="text-[13px] leading-relaxed text-ink-secondary">
                  {t.promptlint.emptyDesc}
                </p>
                {examples[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectExample(examples[0]);
                      setTab('concise');
                    }}
                    className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-[12px] font-medium text-ink transition hover:bg-elevated"
                  >
                    {t.promptlint.tryDemo}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Metrics strip: Executability Score + 4-item Micro Checklist */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap">
                    <span className={`font-mono text-[24px] font-semibold leading-none tabular-nums ${getClarityTone(result.score)}`}>
                      {result.score}
                    </span>
                    <span className="font-mono text-[10.5px] text-ink-muted whitespace-nowrap">
                      /100 {t.promptlint.executability}
                    </span>
                  </div>
                  <div className="hidden h-6 w-px shrink-0 bg-line sm:block" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {engineLabel && (
                        <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                          {t.common.engineBadge[engineLabel]}
                          {engineLabel === 'llm' && modelName ? ` · ${modelName}` : ''}
                        </span>
                      )}
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                        {analyzedInput.trim().length} → {resolvedTiers ? resolvedTiers.concise.trim().length : result.optimized_concise.trim().length} ({conciseDelta})
                      </span>
                    </div>
                    <p
                      title={result.summary}
                      className="mt-0.5 truncate text-[12px] text-ink-secondary"
                    >
                      {result.summary}
                    </p>
                  </div>
                </div>

                {fixableIssuesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleFixAll}
                    title={engineLabel === 'llm' ? t.promptlint.fixAutoLocalTip : undefined}
                    className="pl-accent-border pl-accent-soft pl-accent-text inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2.5 text-[11px] font-medium transition hover:opacity-85"
                  >
                    <Wand2 className="h-3 w-3" />
                    {engineLabel === 'llm' ? t.promptlint.fixAutoLocal : t.promptlint.fixAll} ({fixableIssuesCount})
                  </button>
                )}
              </div>

              {/* 4-item Executability Checklist + Detected I/O Strip */}
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-elevated/45 px-6 py-2">
                {checklist.map((item) => (
                  <span
                    key={item.id}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium ${
                      item.passed
                        ? 'border-sage/30 bg-sage-soft text-sage'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {item.passed ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                    ) : (
                      <XCircle className="h-3 w-3 shrink-0" />
                    )}
                    {item.label}
                  </span>
                ))}
              </div>
              {resolvedTiers && (resolvedTiers.inputs.length > 0 || resolvedTiers.outputs.length > 0) && (
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-surface/60 px-6 py-1.5 font-mono text-[10.5px] text-ink-secondary">
                  <span className="text-ink-muted">{t.promptlint.ioDetectedLabel}:</span>
                  <span className="rounded border border-line bg-elevated/60 px-1.5 py-0.5">
                    {t.promptlint.ioInputLabel}:{' '}
                    {resolvedTiers.inputs.length > 0
                      ? resolvedTiers.inputs.slice(0, 3).join(' · ')
                      : t.promptlint.ioGenericInput}
                    {resolvedTiers.inputs.length > 3 ? ` +${resolvedTiers.inputs.length - 3}` : ''}
                  </span>
                  <span className="text-ink-muted">→</span>
                  <span className="rounded border pl-accent-border pl-accent-soft pl-accent-text px-1.5 py-0.5">
                    {t.promptlint.ioOutputLabel}:{' '}
                    {resolvedTiers.outputs.slice(0, 3).join(' · ')}
                    {resolvedTiers.outputs.length > 3 ? ` +${resolvedTiers.outputs.length - 3}` : ''}
                  </span>
                </div>
              )}

              {/* Tabs: Concise / Standard / Detailed / Requirements / Issues / Diff */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-6">
                <div className="flex flex-wrap gap-x-3 gap-y-0 text-[12px] lg:gap-x-3.5">
                  {(
                    [
                      { id: 'concise', label: t.promptlint.tabs.concise },
                      { id: 'standard', label: t.promptlint.tabs.standard },
                      { id: 'detailed', label: t.promptlint.tabs.detailed },
                      { id: 'requirements', label: t.promptlint.tabs.requirements },
                      { id: 'issues', label: `${t.promptlint.tabs.issues} (${result.issues.length})` },
                      { id: 'diff', label: t.promptlint.tabs.diff },
                    ] as Array<{ id: TabId; label: string }>
                  ).map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`relative whitespace-nowrap py-2.5 font-medium transition ${
                          active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {item.label}
                        {active && (
                          <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#2D5D8F] dark:bg-[#6CA6DF]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeText(currentOutput || result.optimized_concise);
                      onNotify(t.promptlint.appliedBack, 'info');
                    }}
                    title={t.promptlint.applyBack}
                    className="inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] text-ink-secondary hover:bg-elevated hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">{t.promptlint.applyBack}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    title={t.common.exportMd}
                    className="inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] text-ink-secondary hover:bg-elevated hover:text-ink"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(currentOutput || result.optimized_concise)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-canvas px-2.5 text-[11px] font-medium text-ink transition hover:border-line-strong"
                  >
                    <Copy className="h-3 w-3" />
                    {t.common.copy}
                  </button>
                </div>
              </div>

              {/* Tab body */}
              <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
                {missingPlaceholders.length > 0 && (
                  <div className="mb-4 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800 dark:text-amber-200">
                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t.promptlint.placeholderWarn}{' '}
                      <code className="font-mono font-semibold">{missingPlaceholders.join(', ')}</code>
                    </span>
                  </div>
                )}

                {(tab === 'concise' || tab === 'standard' || tab === 'detailed') && resolvedTiers && (
                  <div className="flex h-full flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
                      <p>
                        {tab === 'concise'
                          ? t.promptlint.conciseNote
                          : tab === 'standard'
                            ? t.promptlint.standardNote
                            : t.promptlint.detailedNote}
                      </p>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums">
                        {resolvedTiers[tab].trim().length} {t.common.chars} (
                        {tab === 'concise'
                          ? conciseDelta
                          : tab === 'standard'
                            ? standardDelta
                            : detailedDelta}
                        )
                      </span>
                    </div>
                    <div className="flex-1 rounded-lg border border-line bg-surface p-5 font-mono text-[13px] leading-[1.82] text-ink whitespace-pre-wrap break-words">
                      {resolvedTiers[tab]}
                    </div>
                    {resolvedTiers.suggestedConstraints.length > 0 && (
                      <div className="rounded-lg border border-dashed border-line-strong bg-elevated/35 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-ink-secondary">
                            {t.promptlint.suggestedTitle}
                          </span>
                          <span className="text-ink-muted">{t.promptlint.suggestedHint}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {resolvedTiers.suggestedConstraints.map((sc) => {
                            const alreadyIn = text.includes(sc);
                            return (
                              <button
                                key={sc}
                                type="button"
                                disabled={alreadyIn}
                                onClick={() => handleAppendConstraint(sc)}
                                className={`inline-flex max-w-full items-center gap-1 rounded border px-2 py-1 text-left text-[11px] transition ${
                                  alreadyIn
                                    ? 'border-sage/35 bg-sage-soft text-sage'
                                    : 'border-line bg-surface text-ink-secondary hover:border-accent hover:text-ink'
                                }`}
                              >
                                <Plus className="h-3 w-3 shrink-0" />
                                <span className="truncate">{sc}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'requirements' && (
                  <div className="space-y-4">
                    {!resolvedTiers?.requirements ? (
                      <div className="rounded-lg border border-line bg-surface px-6 py-10 text-center text-[12.5px] text-ink-muted">
                        {t.promptlint.reqEmpty}
                      </div>
                    ) : (
                      <>
                        {/* Objective + Task Type */}
                        <div className="rounded-lg border border-line bg-surface p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Target className="h-3.5 w-3.5 shrink-0 pl-accent-text" />
                            <span className="font-mono text-[10.5px] uppercase tracking-wider text-ink-muted">
                              {t.promptlint.reqTaskType}
                            </span>
                            <span className="rounded border pl-accent-border pl-accent-soft px-2 py-0.5 font-mono text-[11px] font-medium pl-accent-text">
                              {resolvedTiers.requirements.taskType}
                            </span>
                          </div>
                          <p className="mt-2.5 text-[13px] font-medium leading-relaxed text-ink">
                            {resolvedTiers.requirements.objective}
                          </p>
                        </div>

                        {/* Suspected ASR typos / slips (non-destructive warning) */}
                        {resolvedTiers.requirements.suspectedTypos.length > 0 && (
                          <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.08] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-800 dark:text-amber-200">
                                <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                                <span>{t.promptlint.reqTyposTitle}</span>
                              </div>
                              <span className="text-[11px] text-amber-700/90 dark:text-amber-300/90">
                                {t.promptlint.reqTyposNote}
                              </span>
                            </div>
                            <div className="mt-2.5 space-y-2">
                              {resolvedTiers.requirements.suspectedTypos.map((tp, idx) => (
                                <div
                                  key={`${tp.quote}-${idx}`}
                                  className="rounded-md border border-amber-500/20 bg-surface/85 px-3 py-2 text-[12px]"
                                >
                                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-900 dark:text-amber-200">
                                      {tp.quote}
                                    </span>
                                    <span className="text-ink-muted">→</span>
                                    <span className="rounded bg-sage-soft px-1.5 py-0.5 font-medium text-sage">
                                      {tp.suggestion}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11.5px] text-ink-secondary">{tp.reason}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Steps + Dimensions */}
                        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                          <div className="rounded-lg border border-line bg-surface p-4">
                            <div className="mb-2.5 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                              <ListChecks className="h-3.5 w-3.5 text-ink-muted" />
                              <span>{t.promptlint.reqSteps}</span>
                            </div>
                            <ol className="space-y-1.5 text-[12.5px] leading-relaxed text-ink-secondary">
                              {resolvedTiers.requirements.steps.map((step, idx) => (
                                <li key={`${idx}-${step.slice(0, 12)}`} className="flex gap-2">
                                  <span className="mt-0.5 font-mono text-[10.5px] font-semibold pl-accent-text">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="min-w-0 break-words">{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          <div className="space-y-3">
                            {resolvedTiers.requirements.dimensions.length > 0 && (
                              <div className="rounded-lg border border-line bg-surface p-4">
                                <div className="mb-2 text-[12px] font-semibold text-ink">
                                  {t.promptlint.reqDimensions}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {resolvedTiers.requirements.dimensions.map((dim) => (
                                    <span
                                      key={dim}
                                      className="rounded border border-line bg-elevated/70 px-2 py-0.5 font-mono text-[11px] text-ink-secondary"
                                    >
                                      {dim}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {resolvedTiers.requirements.metrics.length > 0 && (
                              <div className="rounded-lg border border-line bg-surface p-4">
                                <div className="mb-2 text-[12px] font-semibold text-ink">
                                  {t.promptlint.reqMetrics}
                                </div>
                                <ul className="space-y-2">
                                  {resolvedTiers.requirements.metrics.map((metric) => (
                                    <li key={metric.name} className="text-[12px]">
                                      <div className="font-mono font-medium text-ink">{metric.name}</div>
                                      <p className="mt-0.5 text-[11.5px] text-ink-muted">{metric.note}</p>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Open Questions + Copy Questions */}
                        {resolvedTiers.requirements.openQuestions.length > 0 && (
                          <div className="rounded-lg border border-line bg-surface p-4">
                            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                                <HelpCircle className="h-3.5 w-3.5 pl-accent-text" />
                                <span>
                                  {t.promptlint.reqQuestionsTitle} ({resolvedTiers.requirements.openQuestions.length})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const textToCopy = resolvedTiers.requirements!.openQuestions
                                    .map((q, idx) => `${idx + 1}. ${q}`)
                                    .join('\n');
                                  void navigator.clipboard
                                    .writeText(textToCopy)
                                    .then(() => onNotify(t.promptlint.reqQuestionsCopied, 'success'))
                                    .catch(() => onNotify(t.toast.pasteFailed, 'warning'));
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded border border-line bg-canvas px-2.5 text-[11px] font-medium text-ink transition hover:border-line-strong"
                              >
                                <Copy className="h-3 w-3" />
                                {t.promptlint.reqCopyQuestions}
                              </button>
                            </div>
                            <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-ink-secondary">
                              {resolvedTiers.requirements.openQuestions.map((q, idx) => (
                                <li key={`${idx}-${q.slice(0, 12)}`} className="flex gap-2">
                                  <span className="mt-0.5 font-mono text-[10.5px] text-ink-muted">
                                    ?
                                  </span>
                                  <span className="min-w-0 break-words">{q}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {tab === 'issues' && (
                  <div className="space-y-3">
                    {/* Visual Conflict Pair Cards (signature PromptLint diagnostic) */}
                    {conflictPairs.length > 0 && (
                      <div className="space-y-2 pb-1">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          {t.promptlint.conflictCardTitle} ({conflictPairs.length})
                        </div>
                        {conflictPairs.map((pair) => (
                          <div
                            key={pair.id}
                            className="rounded-md border border-rose-500/30 bg-rose-500/[0.06] p-3"
                          >
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
                              <span className="rounded border border-rose-500/30 bg-surface px-2 py-0.5 font-medium text-rose-800 dark:text-rose-200">
                                {pair.left}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                <Zap className="h-3 w-3" />
                                {t.promptlint.conflictLabel}
                              </span>
                              <span className="rounded border border-rose-500/30 bg-surface px-2 py-0.5 font-medium text-rose-800 dark:text-rose-200">
                                {pair.right}
                              </span>
                            </div>
                            <p className="mt-2 text-[12px] font-medium text-ink">{pair.reason}</p>
                            <p className="mt-0.5 text-[11.5px] text-ink-muted">{pair.suggestion}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {result.issues.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pb-1">
                        <button
                          type="button"
                          onClick={() => setFilterType('all')}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                            filterType === 'all'
                              ? 'bg-ink text-canvas'
                              : 'bg-surface text-ink-secondary hover:bg-elevated'
                          }`}
                        >
                          {t.cleaner.allOn} ({result.issues.length})
                        </button>
                        {(Object.keys(typeCounts) as IssueType[]).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setFilterType(filterType === type ? 'all' : type)}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                              filterType === type
                                ? 'bg-ink text-canvas'
                                : 'bg-surface text-ink-secondary hover:bg-elevated'
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${ISSUE_TONE[type].dot}`} />
                            {ISSUE_LABELS[lang][type].label} ({typeCounts[type]})
                          </button>
                        ))}
                      </div>
                    )}

                    {displayIssues.length === 0 ? (
                      <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
                        <h3 className="font-serif text-[15px] font-semibold text-ink">
                          {t.promptlint.noIssuesTitle}
                        </h3>
                        <p className="mt-1 text-[12px] text-ink-muted">
                          {t.promptlint.noIssuesDesc}
                        </p>
                      </div>
                    ) : (
                      displayIssues.map((issue, idx) => {
                        const tone = ISSUE_TONE[issue.type];
                        const fixable = canFixIssue(issue);
                        return (
                          <article
                            key={`${issue.type}-${idx}`}
                            className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface p-4"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${tone.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                                  {ISSUE_LABELS[lang][issue.type].label}
                                </span>
                                {issue.quote ? (
                                  <code className="max-w-full truncate rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink">
                                    “{issue.quote}”
                                  </code>
                                ) : (
                                  <span className="font-mono text-[11px] text-ink-muted">
                                    {t.promptlint.globalLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[13px] font-medium text-ink">{issue.reason}</p>
                              <p className="text-[12px] text-ink-muted">{issue.suggestion}</p>
                            </div>
                            {fixable && (
                              <button
                                type="button"
                                onClick={() => handleFixIssue(issue)}
                                className="shrink-0 rounded-md border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-accent hover:text-accent"
                              >
                                {t.promptlint.fixOne}
                              </button>
                            )}
                          </article>
                        );
                      })
                    )}
                  </div>
                )}

                {tab === 'diff' && resolvedTiers && (
                  <div className="flex h-full flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDiffTarget('concise')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          diffTarget === 'concise'
                            ? 'bg-ink text-canvas'
                            : 'bg-surface text-ink-secondary hover:bg-elevated'
                        }`}
                      >
                        {t.promptlint.diffConcise} ({conciseDelta})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiffTarget('standard')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          diffTarget === 'standard'
                            ? 'bg-ink text-canvas'
                            : 'bg-surface text-ink-secondary hover:bg-elevated'
                        }`}
                      >
                        {t.promptlint.diffStandard} ({standardDelta})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiffTarget('detailed')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          diffTarget === 'detailed'
                            ? 'bg-ink text-canvas'
                            : 'bg-surface text-ink-secondary hover:bg-elevated'
                        }`}
                      >
                        {t.promptlint.diffDetailed} ({detailedDelta})
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 rounded-lg border border-line bg-surface p-5">
                      <DiffViewer
                        original={analyzedInput}
                        revised={resolvedTiers[diffTarget]}
                        lang={lang}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
