import React, { useRef, useState } from 'react';
import {
  ClipboardPaste,
  Eraser,
  Eye,
  Loader2,
  PenLine,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  CleanMode,
  EngineMode,
  Language,
  RuleMatch,
  SLOP_CATEGORIES,
  SlopCategory,
  Strictness,
} from '../core/types';
import { useLanguage } from '../i18n';
import { countWordsSmart } from '../core/metrics';
import { SlopHighlight } from './SlopHighlight';
import { CATEGORY_STYLES, getScoreColor } from './categoryTheme';

interface InputPanelProps {
  text: string;
  viewMode: 'edit' | 'highlight';
  engineMode: EngineMode;
  cleanMode: CleanMode;
  strictness: Strictness;
  liveMatches: RuleMatch[];
  liveScore: number;
  isRunning: boolean;
  detectedLang: Language | null;
  activeRange: { start: number; end: number } | null;
  disabledCategories: Set<SlopCategory>;
  onChangeText: (value: string) => void;
  onChangeViewMode: (mode: 'edit' | 'highlight') => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onChangeCleanMode: (mode: CleanMode) => void;
  onChangeStrictness: (level: Strictness) => void;
  onToggleCategory: (cat: SlopCategory) => void;
  onResetCategories: () => void;
  onSelectMatch: (match: RuleMatch) => void;
  onPaste: () => void;
  onClear: () => void;
  onFileImport: (file: File) => void;
  onRun: () => void;
  onSwitchLanguage: (lang: Language) => void;
}

const MODES: CleanMode[] = ['trim', 'skeleton', 'humanize', 'bullet_brief'];
const STRICTNESS_LEVELS: Strictness[] = ['gentle', 'balanced', 'ruthless'];
const ENGINES: EngineMode[] = ['auto', 'local', 'llm'];

export const InputPanel: React.FC<InputPanelProps> = ({
  text,
  viewMode,
  engineMode,
  cleanMode,
  strictness,
  liveMatches,
  liveScore,
  isRunning,
  detectedLang,
  activeRange,
  disabledCategories,
  onChangeText,
  onChangeViewMode,
  onChangeEngineMode,
  onChangeCleanMode,
  onChangeStrictness,
  onToggleCategory,
  onResetCategories,
  onSelectMatch,
  onPaste,
  onClear,
  onFileImport,
  onRun,
  onSwitchLanguage,
}) => {
  const { lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const wordCount = countWordsSmart(text);
  const charCount = text.length;
  const scoreColor = getScoreColor(liveScore);
  const showMismatch = text.trim().length >= 24 && detectedLang !== null && detectedLang !== lang;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileImport(file);
  };

  return (
    <section
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-surface shadow-panel transition ${
        dragging ? 'border-accent ring-2 ring-accent/30' : 'border-line'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-canvas/80 backdrop-blur-sm">
          <div className="rounded-xl border border-accent bg-surface px-5 py-3 text-sm font-medium text-accent shadow-modal">
            {t.input.dropHint}
          </div>
        </div>
      )}

      {/* Panel top bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            {t.input.title}
          </h2>
          {text.trim() && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${scoreColor.bg}`}
              title={t.input.liveScore}
            >
              {liveScore}/100 · {liveMatches.length} {t.input.hits}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Edit / Highlight toggle */}
          <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onChangeViewMode('edit')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                viewMode === 'edit' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <PenLine className="h-3 w-3" />
              {t.input.editView}
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('highlight')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                viewMode === 'highlight'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Eye className="h-3 w-3" />
              {t.input.highlightView}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,.json,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileImport(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={t.input.uploadFile}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary transition hover:border-line-strong hover:text-ink"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onPaste}
            title={t.input.paste}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary transition hover:border-line-strong hover:text-ink"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
          </button>
          {text && (
            <button
              type="button"
              onClick={onClear}
              title={t.input.clear}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary transition hover:border-rose-500/40 hover:text-rose-500"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Language mismatch banner */}
      {showMismatch && detectedLang && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/10 px-3.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
          <span>{t.input.langMismatch}</span>
          <button
            type="button"
            onClick={() => onSwitchLanguage(detectedLang)}
            className="shrink-0 rounded-md border border-amber-500/40 bg-surface px-2 py-0.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-500/15 dark:text-amber-200"
          >
            {t.input.switchLang}
          </button>
        </div>
      )}

      {/* Highlight filter pills (visible when highlighting or when matches exist) */}
      {viewMode === 'highlight' && (
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-elevated/40 px-3.5 py-2 text-[10px]">
          <button
            type="button"
            onClick={onResetCategories}
            className={`rounded-full border px-2 py-0.5 font-medium transition ${
              disabledCategories.size === 0
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink-muted hover:text-ink'
            }`}
          >
            {t.input.allOn}
          </button>
          {SLOP_CATEGORIES.map((cat) => {
            const disabled = disabledCategories.has(cat);
            const count = liveMatches.filter((m) => m.category === cat).length;
            const style = CATEGORY_STYLES[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onToggleCategory(cat)}
                title={t.categories[cat].desc}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition ${
                  disabled
                    ? 'border-line bg-transparent text-ink-muted opacity-45'
                    : style.badge
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {t.categories[cat].short}
                {count > 0 && <span className="font-mono opacity-80">{count}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Editor / Highlight area */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {viewMode === 'edit' ? (
          <textarea
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={t.input.placeholder}
            spellCheck={false}
            className="h-full w-full resize-none bg-transparent p-4 font-sans text-[13.5px] leading-[1.78] text-ink placeholder:text-ink-muted focus:outline-none"
          />
        ) : (
          <SlopHighlight
            text={text}
            matches={liveMatches}
            activeRange={activeRange}
            disabledCategories={disabledCategories}
            onSelectMatch={onSelectMatch}
          />
        )}
      </div>

      {/* Controls footer */}
      <div className="shrink-0 space-y-2.5 border-t border-line bg-elevated/50 p-3">
        {/* Clean Mode pills */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {MODES.map((mode) => {
            const active = cleanMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeCleanMode(mode)}
                title={t.modes[mode].desc}
                className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                {t.modes[mode].label}
              </button>
            );
          })}
        </div>

        {/* Engine, Strictness & CTA row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Engine */}
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-[10px]">
              {ENGINES.map((eng) => (
                <button
                  key={eng}
                  type="button"
                  onClick={() => onChangeEngineMode(eng)}
                  title={t.engines[eng].desc}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    engineMode === eng
                      ? 'bg-accent text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.engines[eng].label}
                </button>
              ))}
            </div>

            {/* Strictness */}
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-[10px]">
              {STRICTNESS_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeStrictness(lvl)}
                  title={t.strictness[lvl].desc}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    strictness === lvl
                      ? 'bg-subtle text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.strictness[lvl].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono text-[10px] text-ink-muted xl:inline">
              {charCount} {t.input.chars} · {wordCount} {t.input.words}
            </span>
            <button
              type="button"
              onClick={onRun}
              disabled={isRunning || !text.trim()}
              title={t.input.shortcutHint}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              {isRunning ? t.input.running : t.input.runButton}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
