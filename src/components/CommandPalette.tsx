import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCheck,
  Globe,
  History,
  Moon,
  Scissors,
  Search,
  Settings,
  Sun,
  TerminalSquare,
  Waves,
} from 'lucide-react';
import { ActiveModule, Theme } from '../core/types';
import { useLanguage } from '../i18n';

interface CommandPaletteProps {
  open: boolean;
  theme: Theme;
  onClose: () => void;
  onSelectModule: (mod: ActiveModule) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  theme,
  onClose,
  onSelectModule,
  onToggleTheme,
  onToggleLang,
  onOpenSettings,
  onOpenHistory,
}) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => ref.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo(
    () => [
      { id: 'm-clean', group: t.palette.modules, label: t.nav.cleaner.label, desc: t.nav.cleaner.desc, icon: Scissors, run: () => onSelectModule('cleaner') },
      { id: 'm-human', group: t.palette.modules, label: t.nav.humanizer.label, desc: t.nav.humanizer.desc, icon: Waves, run: () => onSelectModule('humanizer') },
      { id: 'm-gram', group: t.palette.modules, label: t.nav.grammar.label, desc: t.nav.grammar.desc, icon: CheckCheck, run: () => onSelectModule('grammar') },
      { id: 'm-prompt', group: t.palette.modules, label: t.nav.promptlint.label, desc: t.nav.promptlint.desc, icon: TerminalSquare, run: () => onSelectModule('promptlint') },
      { id: 'a-hist', group: t.palette.actions, label: t.sidebar.history, desc: '', icon: History, run: onOpenHistory },
      { id: 'a-set', group: t.palette.actions, label: t.sidebar.settings, desc: '', icon: Settings, run: onOpenSettings },
      { id: 'a-lang', group: t.palette.actions, label: '中 / EN', desc: '', icon: Globe, run: onToggleLang },
      { id: 'a-theme', group: t.palette.actions, label: theme === 'light' ? t.sidebar.themeDark : t.sidebar.themeLight, desc: '', icon: theme === 'light' ? Moon : Sun, run: onToggleTheme },
    ],
    [onOpenHistory, onOpenSettings, onSelectModule, onToggleLang, onToggleTheme, t, theme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.desc.toLowerCase().includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-24 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-line-strong bg-surface shadow-modal animate-fade-in">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            ref={ref}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.placeholder}
            className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="font-mono text-[10px] text-ink-muted">Esc</kbd>
        </div>
        <div className="max-h-72 overflow-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-ink-muted">{t.palette.empty}</div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13px] text-ink transition hover:bg-elevated"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-ink-muted" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[11px] text-ink-muted">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
