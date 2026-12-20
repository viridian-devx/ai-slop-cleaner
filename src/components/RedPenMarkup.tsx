import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { RedPenEdit } from '../core/redPen';
import type { Language } from '../core/types';

interface RedPenMarkupProps {
  original: string;
  edits: RedPenEdit[];
  rejectedIds: Set<string>;
  lang: Language;
  onToggleReject: (editId: string) => void;
  onResetAll: () => void;
}

/**
 * Interactive Editorial Red-Pen Markup View (offset-driven, XSS-safe pure React JSX).
 * - Click red strikethrough (`delete`) or sage edit (`replace`) to toggle Keep Original / Re-cut.
 * - Click amber wavy underline (`warn`) to inspect editorial note without altering prose.
 */
export const RedPenMarkup: React.FC<RedPenMarkupProps> = ({
  original,
  edits,
  rejectedIds,
  lang,
  onToggleReject,
  onResetAll,
}) => {
  const [activeWarn, setActiveWarn] = useState<RedPenEdit | null>(null);

  const keptCount = edits.filter((e) => e.kind !== 'warn' && rejectedIds.has(e.id)).length;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const edit of edits) {
    if (edit.start < cursor) continue;
    if (edit.start > cursor) {
      nodes.push(
        <React.Fragment key={`txt-${cursor}`}>
          {original.slice(cursor, edit.start)}
        </React.Fragment>
      );
    }

    if (edit.kind === 'warn') {
      nodes.push(
        <span
          key={edit.id}
          role="button"
          tabIndex={0}
          title={edit.reason}
          onClick={() => setActiveWarn((prev) => (prev?.id === edit.id ? null : edit))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveWarn((prev) => (prev?.id === edit.id ? null : edit));
            }
          }}
          className="redpen-flag"
        >
          {edit.original}
        </span>
      );
    } else {
      const rejected = rejectedIds.has(edit.id);
      if (edit.kind === 'delete') {
        nodes.push(
          <button
            key={edit.id}
            type="button"
            title={
              rejected
                ? lang === 'zh'
                  ? '已保留原文 · 点击重新划删'
                  : 'Kept original · click to cut again'
                : `${edit.reason}\n${lang === 'zh' ? '点击保留原文' : 'Click to restore'}`
            }
            onClick={() => onToggleReject(edit.id)}
            className={`inline cursor-pointer rounded-sm border-0 p-0 text-left font-inherit transition ${
              rejected
                ? 'bg-sage-soft/70 text-ink underline decoration-sage/60 decoration-dashed underline-offset-2'
                : 'redpen-cut hover:opacity-80'
            }`}
          >
            {edit.original}
          </button>
        );
      } else {
        // replace (original -> replacement)
        nodes.push(
          <button
            key={edit.id}
            type="button"
            title={
              rejected
                ? lang === 'zh'
                  ? '已保留原词 · 点击恢复替换'
                  : 'Kept original · click to re-apply edit'
                : `${edit.reason}\n${lang === 'zh' ? '点击恢复原文' : 'Click to restore original'}`
            }
            onClick={() => onToggleReject(edit.id)}
            className="inline cursor-pointer rounded-sm border-0 bg-transparent p-0 text-left font-inherit transition hover:opacity-80"
          >
            {rejected ? (
              <span className="rounded-sm bg-sage-soft/70 px-0.5 text-ink underline decoration-sage/60 decoration-dashed underline-offset-2">
                {edit.original}
              </span>
            ) : (
              <>
                {edit.original && <span className="redpen-cut mr-0.5">{edit.original}</span>}
                <span className="rounded-sm bg-sage-soft px-0.5 text-sage">
                  {edit.replacement}
                </span>
              </>
            )}
          </button>
        );
      }
    }

    cursor = edit.end;
  }

  if (cursor < original.length) {
    nodes.push(<React.Fragment key="txt-end">{original.slice(cursor)}</React.Fragment>);
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="redpen-cut px-1 text-[10px]">
            {lang === 'zh' ? '点击红字可恢复' : 'Click red text to restore'}
          </span>
          <span className="redpen-flag px-1 text-[10px]">
            {lang === 'zh' ? '波浪线仅批注' : 'Wavy = note only'}
          </span>
          <span className="rounded bg-sage-soft px-1 text-[10px] text-sage">
            {lang === 'zh' ? '替换词' : 'Plain edit'}
          </span>
        </div>

        {keptCount > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium text-sage">
              {lang === 'zh' ? `已手动保留 ${keptCount} 处` : `Restored ${keptCount}`}
            </span>
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-[10.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
              {lang === 'zh' ? '全部重置' : 'Reset all'}
            </button>
          </div>
        )}
      </div>

      {activeWarn && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[12px] text-amber-900 dark:text-amber-200 animate-fade-in">
          <div className="min-w-0">
            <span className="mr-2 font-mono text-[11px] font-semibold">
              &ldquo;{activeWarn.original}&rdquo;
            </span>
            <span>{activeWarn.reason}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveWarn(null)}
            className="shrink-0 text-[11px] font-medium opacity-75 hover:opacity-100"
          >
            {lang === 'zh' ? '收起' : 'Close'}
          </button>
        </div>
      )}

      <article className="flex-1 overflow-auto rounded-xl border border-line bg-surface p-6 font-sans text-[15px] leading-[1.95] text-ink whitespace-pre-wrap break-words shadow-sm">
        {nodes}
      </article>
    </div>
  );
};
