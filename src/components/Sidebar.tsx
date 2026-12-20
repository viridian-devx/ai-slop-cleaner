import React from 'react';
import {
  CheckCheck,
  Command,
  History,
  Moon,
  PenTool,
  Settings,
  Sun,
  TerminalSquare,
  Waves,
} from 'lucide-react';
import { ActiveModule, Theme } from '../core/types';
import { useLanguage } from '../i18n';

interface SidebarProps {
  activeModule: ActiveModule;
  theme: Theme;
  llmConfigured: boolean;
  historyCount: number;
  onSelectModule: (mod: ActiveModule) => void;
  onToggleTheme: () => void;
  onOpenHistory: () => void;
  onOpenPalette: () => void;
  onOpenSettings: () => void;
}

const HUMAN_MODULES: Array<{ id: ActiveModule; icon: React.FC<{ className?: string }> }> = [
  { id: 'cleaner', icon: PenTool },
  { id: 'humanizer', icon: Waves },
  { id: 'grammar', icon: CheckCheck },
];

const MODEL_MODULES: Array<{ id: ActiveModule; icon: React.FC<{ className?: string }> }> = [
  { id: 'promptlint', icon: TerminalSquare },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  theme,
  llmConfigured,
  historyCount,
  onSelectModule,
  onToggleTheme,
  onOpenHistory,
  onOpenPalette,
  onOpenSettings,
}) => {
  const { lang, toggleLang, t } = useLanguage();

  return (
    <aside className="flex w-[62px] shrink-0 flex-col justify-between border-r border-line bg-rail px-2 py-4 lg:w-[228px] lg:px-3.5">
      {/* Top: Brand + Module Nav */}
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-1">
          <img
            src="/logo.svg"
            alt="AntiSlop Studio"
            className="h-7 w-7 shrink-0 rounded-md"
          />
          <div className="hidden min-w-0 lg:block">
            <div className="truncate font-serif text-[15px] font-semibold tracking-tight text-ink">
              {t.studioName}
            </div>
            <div className="truncate text-[11px] text-ink-muted">{t.studioSub}</div>
          </div>
        </div>

        <nav className="space-y-4">
          <div className="space-y-1">
            <div className="mb-1.5 hidden px-2 text-[10px] font-medium uppercase tracking-[0.11em] text-ink-muted lg:block">
              {t.sidebar.groupHuman}
            </div>
            {HUMAN_MODULES.map(({ id, icon: Icon }) => {
              const active = activeModule === id;
              const meta = t.nav[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectModule(id)}
                  title={meta.label}
                  className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition ${
                    active
                      ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                      : 'text-ink-secondary hover:bg-canvas/70 hover:text-ink'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-accent" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-accent' : 'text-ink-muted group-hover:text-ink-secondary'
                    }`}
                  />
                  <div className="hidden min-w-0 lg:block">
                    <div className="truncate text-[13px] font-medium leading-tight">
                      {meta.label}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {meta.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-line pt-3">
            <div className="mb-1.5 hidden px-2 text-[10px] font-medium uppercase tracking-[0.11em] text-[#2D5D8F] dark:text-[#6CA6DF] lg:block">
              {t.sidebar.groupModel}
            </div>
            {MODEL_MODULES.map(({ id, icon: Icon }) => {
              const active = activeModule === id;
              const meta = t.nav[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectModule(id)}
                  title={meta.label}
                  className={`group relative flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition ${
                    active
                      ? 'bg-surface text-ink shadow-sm ring-1 ring-[#2D5D8F]/30 dark:ring-[#6CA6DF]/35'
                      : 'text-ink-secondary hover:bg-canvas/70 hover:text-ink'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#2D5D8F] dark:bg-[#6CA6DF]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[#2D5D8F] dark:text-[#6CA6DF]'
                        : 'text-ink-muted group-hover:text-[#2D5D8F] dark:group-hover:text-[#6CA6DF]'
                    }`}
                  />
                  <div className="hidden min-w-0 lg:block">
                    <div className="truncate text-[13px] font-medium leading-tight">
                      {meta.label}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {meta.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Bottom: Utilities */}
      <div className="space-y-1 border-t border-line pt-3">
        <div
          className="mb-2 hidden items-center gap-2 px-2.5 text-[11px] text-ink-muted lg:flex"
          title={llmConfigured ? t.sidebar.llmMode : t.sidebar.localMode}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              llmConfigured ? 'bg-sage' : 'bg-ink-muted'
            }`}
          />
          <span className="truncate">
            {llmConfigured ? t.sidebar.llmMode : t.sidebar.localMode}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenHistory}
          title={t.sidebar.history}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12px] text-ink-secondary transition hover:bg-canvas/70 hover:text-ink"
        >
          <span className="flex items-center gap-2.5">
            <History className="h-4 w-4 shrink-0 text-ink-muted" />
            <span className="hidden lg:inline">{t.sidebar.history}</span>
          </span>
          {historyCount > 0 && (
            <span className="hidden font-mono text-[10px] tabular-nums text-ink-muted lg:inline">
              {historyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          title={`${t.sidebar.commands} (Ctrl+K)`}
          className="hidden w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12px] text-ink-secondary transition hover:bg-canvas/70 hover:text-ink lg:flex"
        >
          <span className="flex items-center gap-2.5">
            <Command className="h-4 w-4 shrink-0 text-ink-muted" />
            <span>{t.sidebar.commands}</span>
          </span>
          <kbd className="font-mono text-[10px] text-ink-muted">⌘K</kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title={t.sidebar.settings}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] text-ink-secondary transition hover:bg-canvas/70 hover:text-ink"
        >
          <Settings className="h-4 w-4 shrink-0 text-ink-muted" />
          <span className="hidden lg:inline">{t.sidebar.settings}</span>
        </button>

        <div className="flex flex-col gap-1.5 pt-2 lg:flex-row lg:items-center">
          {/* Language switcher */}
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language"
            className="flex flex-1 flex-col items-stretch justify-center rounded-md border border-line bg-surface p-0.5 text-[11px] font-medium transition hover:border-line-strong lg:flex-row lg:items-center"
          >
            <span
              className={`rounded px-1.5 py-0.5 text-center lg:flex-1 lg:py-1 ${
                lang === 'zh' ? 'bg-ink text-canvas' : 'text-ink-muted'
              }`}
            >
              中
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-center lg:flex-1 lg:py-1 ${
                lang === 'en' ? 'bg-ink text-canvas' : 'text-ink-muted'
              }`}
            >
              EN
            </span>
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'light' ? t.sidebar.themeDark : t.sidebar.themeLight}
            className="flex h-8 w-full items-center justify-center rounded-md border border-line bg-surface text-ink-secondary transition hover:border-line-strong hover:text-ink lg:w-8 lg:shrink-0"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
