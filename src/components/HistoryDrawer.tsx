import React, { useMemo, useState } from 'react';
import { Pin, Search, Trash2, X } from 'lucide-react';
import { ActiveModule, HistoryEntry } from '../core/types';
import { useLanguage } from '../i18n';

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
  const [filterMod, setFilterMod] = useState<ActiveModule | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .filter((e) => (filterMod === 'all' ? true : e.module === filterMod))
      .filter(
        (e) =>
          !q ||
          e.title.toLowerCase().includes(q) ||
          e.inputText.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.timestamp - a.timestamp;
      });
  }, [entries, filterMod, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-line-strong bg-surface shadow-modal animate-slide-in-right">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-serif text-base font-semibold text-ink">{t.history.title}</h2>
            <p className="text-[11px] text-ink-muted">
              {entries.length} · {t.history.localOnly}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-[12px] text-ink-muted hover:text-accent"
              >
                {t.history.clearAll}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5 border-b border-line px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.history.search}
              className="h-8 w-full rounded-md border border-line bg-elevated pl-8 pr-3 text-[12px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5 text-[11px]">
            {(['all', 'cleaner', 'humanizer', 'grammar', 'promptlint'] as const).map((mod) => (
              <button
                key={mod}
                type="button"
                onClick={() => setFilterMod(mod)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  filterMod === mod
                    ? 'bg-ink text-canvas'
                    : 'text-ink-muted hover:bg-elevated hover:text-ink'
                }`}
              >
                {mod === 'all' ? t.history.all : t.nav[mod].short}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 divide-y divide-line overflow-auto">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-[12px] text-ink-muted">{t.history.empty}</div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.id}
                onClick={() => {
                  onLoad(entry);
                  onClose();
                }}
                className="cursor-pointer px-5 py-3.5 transition hover:bg-elevated/60"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {entry.pinned && <Pin className="h-3 w-3 shrink-0 text-accent" />}
                    <span className="text-[11px] font-medium text-accent">
                      {t.nav[entry.module].short}
                    </span>
                    <span className="truncate text-[13px] font-medium text-ink">
                      {entry.title}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-secondary">
                    {entry.primaryMetric}
                  </span>
                </div>
                <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-muted">
                  {entry.inputText}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="tabular-nums">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(entry.id);
                      }}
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
                      className="rounded p-1 hover:bg-subtle hover:text-accent"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
