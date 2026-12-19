import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, Play, Trash2, Upload, X } from 'lucide-react';
import { BatchItem, CleanMode, CustomRule, Language, Strictness } from '../core/types';
import { runLocalCleaner } from '../core/localCleaner';
import { computeCompressionPct } from '../core/diff';
import { downloadTextFile, generateBatchMarkdown } from '../core/export';
import { useLanguage } from '../i18n';
import { getScoreColor } from './categoryTheme';

interface BatchModalProps {
  open: boolean;
  mode: CleanMode;
  strictness: Strictness;
  customRules: CustomRule[];
  whitelist: string[];
  onClose: () => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const BatchModal: React.FC<BatchModalProps> = ({
  open,
  mode,
  strictness,
  customRules,
  whitelist,
  onClose,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [rawText, setRawText] = useState('');
  const [items, setItems] = useState<BatchItem[]>([]);
  const [running, setRunning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const parseFromTextarea = (): BatchItem[] => {
    const chunks = rawText
      .split(/\n\s*---\s*\n/)
      .map((c) => c.trim())
      .filter(Boolean);
    return chunks.map((chunk, i) => ({
      id: `batch-${Date.now()}-${i}`,
      label: chunk.slice(0, 32).replace(/\s+/g, ' '),
      input: chunk,
      status: 'pending',
    }));
  };

  const handleUploadMultiple = async (files: FileList) => {
    const loaded: BatchItem[] = [];
    for (const file of Array.from(files)) {
      const content = await file.text();
      if (content.trim()) {
        loaded.push({
          id: `file-${Date.now()}-${file.name}`,
          label: file.name,
          input: content.trim(),
          status: 'pending',
        });
      }
    }
    setItems((prev) => [...prev, ...loaded]);
  };

  const handleRunAll = async () => {
    const queue = items.length > 0 ? [...items] : parseFromTextarea();
    if (queue.length === 0) {
      onNotify(t.toast.noText, 'warning');
      return;
    }
    setItems(queue);
    setRunning(true);

    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      setItems((prev) =>
        prev.map((it) => (it.id === current.id ? { ...it, status: 'running' } : it))
      );
      await new Promise((r) => setTimeout(r, 10));
      try {
        const res = runLocalCleaner(current.input, lang as Language, {
          mode,
          strictness,
          customRules,
          whitelist,
        });
        setItems((prev) =>
          prev.map((it) =>
            it.id === current.id ? { ...it, status: 'done', result: res } : it
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === current.id
              ? { ...it, status: 'error', error: String(err) }
              : it
          )
        );
      }
    }
    setRunning(false);
  };

  const doneCount = items.filter((it) => it.status === 'done' && it.result).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-modal animate-fade-in">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">{t.batch.title}</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">{t.batch.desc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-auto p-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>{t.batch.delimiterNote}</span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept=".txt,.md,.markdown"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleUploadMultiple(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 font-medium text-ink-secondary hover:text-ink"
                >
                  <Upload className="h-3 w-3" />
                  {t.batch.uploadMultiple}
                </button>
              </div>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={t.batch.placeholder}
              rows={5}
              className="w-full resize-y rounded-xl border border-line bg-elevated/50 p-3 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent/60 focus:outline-none"
            />
          </div>

          {items.length > 0 && (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-line bg-elevated/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-ink">{item.label}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.status === 'running' && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                      )}
                      {item.status === 'done' && item.result && (
                        <>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${getScoreColor(item.result.slop_score).bg}`}
                          >
                            {t.batch.score}: {item.result.slop_score}
                          </span>
                          <span className="font-mono text-[10px] text-teal-600 dark:text-teal-300">
                            −{computeCompressionPct(item.input, item.result.cleaned_text)}%
                          </span>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        </>
                      )}
                      <span className="text-[10px] text-ink-muted">
                        {t.batch.status[item.status]}
                      </span>
                    </div>
                  </div>
                  {item.result && (
                    <p className="mt-2 line-clamp-2 rounded-lg bg-surface/80 p-2 text-[11px] text-ink-secondary">
                      {item.result.cleaned_text}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setItems([]);
              setRawText('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-rose-500"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.batch.clear}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={doneCount === 0}
              onClick={() => {
                downloadTextFile(
                  `ai-slop-batch-${Date.now()}.md`,
                  generateBatchMarkdown(items, lang),
                  'text/markdown;charset=utf-8'
                );
                onNotify(t.toast.exported, 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {t.batch.exportAll}
            </button>
            <button
              type="button"
              disabled={running}
              onClick={handleRunAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {t.batch.runAll}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
