import React, { useMemo, useState } from 'react';
import { Columns2, Rows3 } from 'lucide-react';
import { Language } from '../core/types';
import { computeDiffStats, computeDiffTokens } from '../core/diff';
import { useLanguage } from '../i18n';

interface DiffViewerProps {
  original: string;
  revised: string;
  lang: Language;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({ original, revised, lang }) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'inline' | 'split'>('inline');

  const tokens = useMemo(
    () => computeDiffTokens(original, revised, lang),
    [original, revised, lang]
  );
  const stats = useMemo(() => computeDiffStats(tokens), [tokens]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[12px] tabular-nums">
          <span className="text-rose-700 dark:text-rose-300">
            −{stats.removed} {t.common.removed}
          </span>
          <span className="text-sage">
            +{stats.added} {t.common.added}
          </span>
        </div>

        <div className="inline-flex rounded-md border border-line bg-elevated p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('inline')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
              viewMode === 'inline'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Rows3 className="h-3 w-3" />
            {t.common.diffInline}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
              viewMode === 'split'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Columns2 className="h-3 w-3" />
            {t.common.diffSplit}
          </button>
        </div>
      </div>

      {viewMode === 'inline' ? (
        <div className="prose-editor flex-1 overflow-auto whitespace-pre-wrap break-words text-ink">
          {tokens.map((tok, i) => {
            if (tok.removed) {
              return (
                <del
                  key={i}
                  className="rounded-sm bg-rose-500/15 px-0.5 text-rose-800 line-through decoration-rose-500/70 dark:bg-rose-400/20 dark:text-rose-200"
                >
                  {tok.value}
                </del>
              );
            }
            if (tok.added) {
              return (
                <ins
                  key={i}
                  className="rounded-sm bg-emerald-600/15 px-0.5 text-emerald-900 no-underline dark:bg-emerald-400/20 dark:text-emerald-200"
                >
                  {tok.value}
                </ins>
              );
            }
            return <React.Fragment key={i}>{tok.value}</React.Fragment>;
          })}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-auto md:grid-cols-2">
          <div className="flex flex-col border-t border-line pt-2.5">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-rose-700 dark:text-rose-300">
              {t.common.diffOriginal}
            </div>
            <div className="prose-editor flex-1 overflow-auto whitespace-pre-wrap break-words text-ink">
              {tokens
                .filter((tok) => !tok.added)
                .map((tok, i) =>
                  tok.removed ? (
                    <del
                      key={i}
                      className="rounded-sm bg-rose-500/15 px-0.5 text-rose-800 line-through dark:bg-rose-400/20 dark:text-rose-200"
                    >
                      {tok.value}
                    </del>
                  ) : (
                    <React.Fragment key={i}>{tok.value}</React.Fragment>
                  )
                )}
            </div>
          </div>

          <div className="flex flex-col border-t border-line pt-2.5 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-sage">
              {t.common.diffUpdated}
            </div>
            <div className="prose-editor flex-1 overflow-auto whitespace-pre-wrap break-words text-ink">
              {tokens
                .filter((tok) => !tok.removed)
                .map((tok, i) =>
                  tok.added ? (
                    <ins
                      key={i}
                      className="rounded-sm bg-emerald-600/15 px-0.5 text-emerald-900 no-underline dark:bg-emerald-400/20 dark:text-emerald-200"
                    >
                      {tok.value}
                    </ins>
                  ) : (
                    <React.Fragment key={i}>{tok.value}</React.Fragment>
                  )
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
