import React, { useMemo, useState } from 'react';
import { Columns2, Rows3 } from 'lucide-react';
import { Language } from '../core/types';
import { computeDiffStats, computeDiffTokens } from '../core/diff';
import { useLanguage } from '../i18n';

interface DiffViewerProps {
  original: string;
  cleaned: string;
  lang: Language;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({ original, cleaned, lang }) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'inline' | 'split'>('inline');

  const tokens = useMemo(
    () => computeDiffTokens(original, cleaned, lang),
    [original, cleaned, lang]
  );
  const stats = useMemo(() => computeDiffStats(tokens), [tokens]);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-rose-600 dark:text-rose-300">
            −{stats.removed} {t.result.diffRemoved}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-emerald-700 dark:text-emerald-300">
            +{stats.added} {t.result.diffAdded}
          </span>
        </div>

        <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('inline')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              viewMode === 'inline'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Rows3 className="h-3.5 w-3.5" />
            {t.result.diffInline}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              viewMode === 'split'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {t.result.diffSplit}
          </button>
        </div>
      </div>

      {viewMode === 'inline' ? (
        <div className="flex-1 overflow-auto rounded-xl border border-line bg-elevated/50 p-4 font-sans text-[13.5px] leading-[1.85] text-ink whitespace-pre-wrap break-words">
          {tokens.map((tok, i) => {
            if (tok.removed) {
              return (
                <del
                  key={i}
                  className="rounded bg-rose-500/20 px-0.5 text-rose-700 line-through decoration-rose-500/70 dark:bg-rose-500/25 dark:text-rose-200"
                >
                  {tok.value}
                </del>
              );
            }
            if (tok.added) {
              return (
                <ins
                  key={i}
                  className="rounded bg-emerald-500/20 px-0.5 text-emerald-800 no-underline dark:bg-emerald-500/25 dark:text-emerald-200"
                >
                  {tok.value}
                </ins>
              );
            }
            return <React.Fragment key={i}>{tok.value}</React.Fragment>;
          })}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-auto md:grid-cols-2">
          <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-elevated/50">
            <div className="border-b border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-300">
              {t.result.diffOriginal}
            </div>
            <div className="flex-1 overflow-auto whitespace-pre-wrap break-words p-3.5 text-[13px] leading-[1.75] text-ink">
              {tokens
                .filter((tok) => !tok.added)
                .map((tok, i) =>
                  tok.removed ? (
                    <del
                      key={i}
                      className="rounded bg-rose-500/20 px-0.5 text-rose-700 line-through dark:bg-rose-500/25 dark:text-rose-200"
                    >
                      {tok.value}
                    </del>
                  ) : (
                    <React.Fragment key={i}>{tok.value}</React.Fragment>
                  )
                )}
            </div>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-elevated/50">
            <div className="border-b border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              {t.result.diffCleaned}
            </div>
            <div className="flex-1 overflow-auto whitespace-pre-wrap break-words p-3.5 text-[13px] leading-[1.75] text-ink">
              {tokens
                .filter((tok) => !tok.removed)
                .map((tok, i) =>
                  tok.added ? (
                    <ins
                      key={i}
                      className="rounded bg-emerald-500/20 px-0.5 text-emerald-800 no-underline dark:bg-emerald-500/25 dark:text-emerald-200"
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
