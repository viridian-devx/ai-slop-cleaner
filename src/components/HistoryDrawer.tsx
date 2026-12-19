import React, { useMemo, useState } from 'react';
import { Pin, Search, Trash2, X } from 'lucide-react';
import { HistoryEntry } from '../core/types';
import { useLanguage } from '../i18n';
import { getScoreColor } from './categoryTheme';

interface HistoryDrawerProps {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
  onLoad: (entry: HistoryEntry) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  open,
  entries,
  onClose,
  onLoad,
  onTogglePin,
  onDelete,
  onClearAll,
}) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...entries].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.timestamp - a.timestamp;
    });
    if (!q) return sorted;
    return sorted.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.inputText.toLowerCase().includes(q)
    );
  }, [entries, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-line-strong bg-surface shadow-modal animate-slide-in-right">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">{t.history.title}</h2>
            <p className="text-[11px] text-ink-muted">
              {entries.length} {t.history.itemsCount}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-rose-500 transition hover:bg-rose-500/10"
              >
                {t.history.clearAll}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-line px-4 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.history.search}
              className="h-8 w-full rounded-lg border border-line bg-elevated pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-auto p-3">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-8 text-center text-xs text-ink-muted">
              {t.history.empty}
            </div>
          ) : (
            filtered.map((entry) => {
              const color = getScoreColor(entry.slopScore);
              return (
                <div
                  key={entry.id}
                  onClick={() => {
                    onLoad(entry);
                    onClose();
                  }}
                  className="cursor-pointer rounded-xl border border-line bg-elevated/50 p-3 transition hover:border-line-strong hover:bg-elevated"
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {entry.pinned && <Pin className="h-3 w-3 shrink-0 text-accent" />}
                      <span className="truncate text-xs font-semibold text-ink">
                        {entry.title}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${color.bg}`}
                    >
                      {entry.slopScore}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-ink-muted">
                    {entry.inputText}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-ink-muted">
                    <span className="font-mono">
                      {new Date(entry.timestamp).toLocaleString()} · −{entry.compressionPct}%
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(entry.id);
                        }}
                        title={entry.pinned ? t.history.unpin : t.history.pin}
                        className="rounded p-1 hover:bg-subtle hover:text-accent"
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(entry.id);
                        }}
                        title={t.history.delete}
                        className="rounded p-1 hover:bg-rose-500/15 hover:text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
