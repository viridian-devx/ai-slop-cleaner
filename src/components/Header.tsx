import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Command,
  History,
  Layers,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BuiltinExample, Theme } from '../core/types';
import { useLanguage } from '../i18n';

interface HeaderProps {
  examples: BuiltinExample[];
  activeExampleId: string | null;
  theme: Theme;
  llmConfigured: boolean;
  historyCount: number;
  onSelectExample: (example: BuiltinExample) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenBatch: () => void;
  onOpenPalette: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  examples,
  activeExampleId,
  theme,
  llmConfigured,
  historyCount,
  onSelectExample,
  onToggleTheme,
  onOpenSettings,
  onOpenHistory,
  onOpenBatch,
  onOpenPalette,
}) => {
  const { lang, toggleLang, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface/90 px-3 backdrop-blur-md sm:px-4">
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2.5">
        <img src="/logo.svg" alt="AI Slop Cleaner" className="h-7 w-7 shrink-0 rounded-lg" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-ink">
              {t.appName}
            </h1>
            <span
              className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium md:inline-flex ${
                llmConfigured
                  ? 'border-teal-500/35 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                  : 'border-line-strong bg-elevated text-ink-secondary'
              }`}
              title={llmConfigured ? t.header.llmReady : t.header.noKeyHint}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  llmConfigured ? 'bg-teal-500' : 'bg-amber-500'
                }`}
              />
              {llmConfigured ? t.header.llmReady : t.header.localReady}
            </span>
          </div>
          <p className="hidden truncate text-[11px] text-ink-muted lg:block">{t.tagline}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Examples Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-subtle"
          >
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">{t.header.examples}</span>
            <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-xl border border-line-strong bg-surface p-1.5 shadow-modal animate-fade-in">
              {examples.map((ex) => {
                const isActive = ex.id === activeExampleId;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelectExample(ex);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full flex-col items-start rounded-lg px-2.5 py-2 text-left transition ${
                      isActive ? 'bg-accent-soft' : 'hover:bg-elevated'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-ink">{ex.title}</span>
                      <span className="shrink-0 rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                        {ex.result.slop_score}
                      </span>
                    </div>
                    <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">
                      {ex.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Batch */}
        <button
          type="button"
          onClick={onOpenBatch}
          title={t.header.batch}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
        >
          <Layers className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{t.header.batch}</span>
        </button>

        {/* History */}
        <button
          type="button"
          onClick={onOpenHistory}
          title={t.header.history}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
        >
          <History className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{t.header.history}</span>
          {historyCount > 0 && (
            <span className="rounded-full bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink">
              {historyCount}
            </span>
          )}
        </button>

        {/* Command Palette */}
        <button
          type="button"
          onClick={onOpenPalette}
          title={`${t.header.commandHint} (Ctrl+K)`}
          className="hidden h-8 items-center gap-1 rounded-lg border border-line bg-elevated px-2 text-xs text-ink-muted transition hover:border-line-strong hover:text-ink lg:inline-flex"
        >
          <Command className="h-3.5 w-3.5" />
          <span className="font-mono text-[10px]">K</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-line" />

        {/* Language Toggle */}
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-line bg-elevated text-[11px] font-semibold transition hover:border-line-strong"
          aria-label="Toggle language"
        >
          <span
            className={`flex h-full items-center px-2 ${
              lang === 'zh' ? 'bg-accent text-white' : 'text-ink-muted'
            }`}
          >
            中
          </span>
          <span
            className={`flex h-full items-center px-2 ${
              lang === 'en' ? 'bg-accent text-white' : 'text-ink-muted'
            }`}
          >
            EN
          </span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? t.header.themeLight : t.header.themeDark}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary transition hover:border-line-strong hover:text-ink"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          title={t.header.settings}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-subtle"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.header.settings}</span>
        </button>
      </div>
    </header>
  );
};
