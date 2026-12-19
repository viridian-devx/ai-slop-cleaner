import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  History,
  Layers,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { BuiltinExample, CleanMode, Theme } from '../core/types';
import { useLanguage } from '../i18n';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  examples: BuiltinExample[];
  theme: Theme;
  onClose: () => void;
  onRunClean: () => void;
  onSelectMode: (mode: CleanMode) => void;
  onSelectExample: (example: BuiltinExample) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenBatch: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  examples,
  theme,
  onClose,
  onRunClean,
  onSelectMode,
  onSelectExample,
  onToggleTheme,
  onToggleLang,
  onOpenSettings,
  onOpenHistory,
  onOpenBatch,
}) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-run',
        group: t.palette.groupActions,
        label: t.input.runButton,
        hint: 'Ctrl+Enter',
        icon: <Wand2 className="h-3.5 w-3.5 text-accent" />,
        run: onRunClean,
      },
      {
        id: 'act-settings',
        group: t.palette.groupActions,
        label: t.header.settings,
        icon: <Settings className="h-3.5 w-3.5" />,
        run: onOpenSettings,
      },
      {
        id: 'act-history',
        group: t.palette.groupActions,
        label: t.header.history,
        icon: <History className="h-3.5 w-3.5" />,
        run: onOpenHistory,
      },
      {
        id: 'act-batch',
        group: t.palette.groupActions,
        label: t.header.batch,
        icon: <Layers className="h-3.5 w-3.5" />,
        run: onOpenBatch,
      },
      {
        id: 'act-theme',
        group: t.palette.groupActions,
        label: theme === 'dark' ? t.header.themeLight : t.header.themeDark,
        icon: theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />,
        run: onToggleTheme,
      },
      {
        id: 'act-lang',
        group: t.palette.groupActions,
        label: '中 / EN',
        icon: <Globe className="h-3.5 w-3.5" />,
        run: onToggleLang,
      },
    ];

    const modeItems: CommandItem[] = (['trim', 'skeleton', 'humanize', 'bullet_brief'] as CleanMode[]).map(
      (mode) => ({
        id: `mode-${mode}`,
        group: t.palette.groupModes,
        label: `${t.modes[mode].label} — ${t.modes[mode].desc}`,
        icon: <Wand2 className="h-3.5 w-3.5 text-ink-muted" />,
        run: () => onSelectMode(mode),
      })
    );

    const exampleItems: CommandItem[] = examples.map((ex) => ({
      id: `ex-${ex.id}`,
      group: t.palette.groupExamples,
      label: ex.title,
      hint: ex.tag,
      icon: <Sparkles className="h-3.5 w-3.5 text-accent" />,
      run: () => onSelectExample(ex),
    }));

    return [...actions, ...modeItems, ...exampleItems];
  }, [
    examples,
    onOpenBatch,
    onOpenHistory,
    onOpenSettings,
    onRunClean,
    onSelectExample,
    onSelectMode,
    onToggleLang,
    onToggleTheme,
    t,
    theme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-modal animate-fade-in">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.placeholder}
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
            Esc
          </kbd>
        </div>
        <div className="max-h-80 overflow-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-muted">{t.palette.noResults}</div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs text-ink transition hover:bg-elevated"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {cmd.icon}
                  <span className="truncate">{cmd.label}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                  {cmd.hint ?? cmd.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
