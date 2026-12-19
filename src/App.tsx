import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  BuiltinExample,
  CleanMode,
  CleanerResult,
  EngineMode,
  HistoryEntry,
  Language,
  RuleMatch,
  SlopCategory,
  SlopIssue,
  Strictness,
  Theme,
} from './core/types';
import { getExamplesByLang } from './core/examples';
import { detectLanguage, scanSlopRules } from './core/slopRules';
import {
  computeSlopScore,
  computeTextMetrics,
  detectRepetitions,
  detectStructuralTells,
} from './core/metrics';
import { runLocalCleaner } from './core/localCleaner';
import { canUseLlmConfig, runLlmCleaner } from './core/llm';
import { computeCompressionPct } from './core/diff';
import {
  loadHistory,
  loadSettings,
  loadTheme,
  saveHistory,
  saveSettings,
  saveTheme,
} from './core/storage';
import { useLanguage } from './i18n';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { ResultPanel } from './components/ResultPanel';
import { SettingsModal } from './components/SettingsModal';
import { HistoryDrawer } from './components/HistoryDrawer';
import { BatchModal } from './components/BatchModal';
import { CommandPalette } from './components/CommandPalette';
import { Toast, ToastMessage } from './components/Toast';

export default function App() {
  const { lang, setLang, toggleLang, t } = useLanguage();

  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);

  const [inputText, setInputText] = useState('');
  const [inputViewMode, setInputViewMode] = useState<'edit' | 'highlight'>('edit');
  const [cleanMode, setCleanMode] = useState<CleanMode>('trim');
  const [activeExampleId, setActiveExampleId] = useState<string | null>(null);
  const [result, setResult] = useState<CleanerResult | null>(null);
  const [editedCleaned, setEditedCleaned] = useState('');
  const [ignoredIssueIds, setIgnoredIssueIds] = useState<Set<string>>(new Set());
  const [disabledCategories, setDisabledCategories] = useState<Set<SlopCategory>>(new Set());
  const [activeRange, setActiveRange] = useState<{ start: number; end: number } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [fallbackError, setFallbackError] = useState<string | null>(null);

  // Overlays
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const examples = useMemo(() => getExamplesByLang(lang), [lang]);
  const activeProfile =
    settings.profiles.find((p) => p.id === settings.activeProfileId) ?? settings.profiles[0];
  const llmConfigured = canUseLlmConfig(activeProfile.config);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Theme class sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist settings & history
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Live local pre-check scan (sub-millisecond)
  const liveAnalysis = useMemo(() => {
    const matches = scanSlopRules(inputText, lang, {
      customRules: settings.customRules,
      whitelist: settings.whitelist,
    });
    const metrics = computeTextMetrics(inputText, lang);
    const extra = [...detectRepetitions(inputText, lang), ...detectStructuralTells(metrics, lang)];
    const { score } = computeSlopScore(matches, extra, metrics);
    const detected = inputText.trim().length >= 24 ? detectLanguage(inputText) : null;
    return { matches, score, detected };
  }, [inputText, lang, settings.customRules, settings.whitelist]);

  const pushHistory = useCallback(
    (source: string, res: CleanerResult) => {
      const title = source.trim().slice(0, 36).replace(/\s+/g, ' ') || 'Untitled';
      const entry: HistoryEntry = {
        id: `h-${Date.now()}`,
        timestamp: Date.now(),
        title,
        language: res.language ?? lang,
        mode: res.mode ?? cleanMode,
        engine: res.engine ?? 'local',
        slopScore: res.slop_score,
        compressionPct: computeCompressionPct(source, res.cleaned_text),
        inputText: source,
        result: res,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 50));
    },
    [cleanMode, lang]
  );

  const handleRunClean = useCallback(async () => {
    if (!inputText.trim()) {
      notify(t.toast.noText, 'warning');
      return;
    }

    setIsRunning(true);
    setFallbackError(null);
    setIgnoredIssueIds(new Set());
    setActiveExampleId(null);

    const shouldTryLlm =
      settings.engineMode === 'llm' || (settings.engineMode === 'auto' && llmConfigured);

    if (shouldTryLlm) {
      try {
        const res = await runLlmCleaner(
          inputText,
          lang,
          cleanMode,
          settings.strictness,
          activeProfile.config,
          { customRules: settings.customRules, whitelist: settings.whitelist }
        );
        setResult(res);
        setEditedCleaned(res.cleaned_text);
        pushHistory(inputText, res);
        setIsRunning(false);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setFallbackError(msg);
        notify(t.toast.llmFallback, 'warning');
      }
    }

    // Instant deterministic offline local cleaner
    const localRes = runLocalCleaner(inputText, lang, {
      mode: cleanMode,
      strictness: settings.strictness,
      customRules: settings.customRules,
      whitelist: settings.whitelist,
    });
    setResult(localRes);
    setEditedCleaned(localRes.cleaned_text);
    pushHistory(inputText, localRes);
    setIsRunning(false);
  }, [
    activeProfile.config,
    cleanMode,
    inputText,
    lang,
    llmConfigured,
    notify,
    pushHistory,
    settings.customRules,
    settings.engineMode,
    settings.strictness,
    settings.whitelist,
    t.toast.llmFallback,
    t.toast.noText,
  ]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (!settingsOpen && !batchOpen && !paletteOpen) {
          e.preventDefault();
          void handleRunClean();
        }
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSettingsOpen(false);
        setHistoryOpen(false);
        setBatchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [batchOpen, handleRunClean, paletteOpen, settingsOpen]);

  const handleSelectExample = (example: BuiltinExample) => {
    setActiveExampleId(example.id);
    setInputText(example.input);
    setResult(example.result);
    setEditedCleaned(example.result.cleaned_text);
    setIgnoredIssueIds(new Set());
    setFallbackError(null);
    setActiveRange(null);
    setInputViewMode('highlight');
  };

  const handleToggleIgnoreIssue = (issueId: string) => {
    if (!result || result.engine !== 'local') return;
    const nextIgnored = new Set(ignoredIssueIds);
    if (nextIgnored.has(issueId)) nextIgnored.delete(issueId);
    else nextIgnored.add(issueId);
    setIgnoredIssueIds(nextIgnored);

    // Re-score & re-clean immediately in local mode
    const res = runLocalCleaner(inputText, lang, {
      mode: cleanMode,
      strictness: settings.strictness,
      customRules: settings.customRules,
      whitelist: settings.whitelist,
      ignoredRuleIds: nextIgnored,
    });
    // Preserve full original issue list so user can restore ignored items cleanly
    setResult({ ...res, issues: result.issues });
    setEditedCleaned(res.cleaned_text);
  };

  const handleJumpToIssue = (issue: SlopIssue) => {
    setInputViewMode('highlight');
    if (typeof issue.start === 'number' && typeof issue.end === 'number') {
      setActiveRange({ start: issue.start, end: issue.end });
      window.setTimeout(() => setActiveRange(null), 2200);
    }
  };

  const handleSelectMatch = (match: RuleMatch) => {
    setActiveRange({ start: match.start, end: match.end });
    window.setTimeout(() => setActiveRange(null), 1500);
  };

  const handleToggleCategory = (cat: SlopCategory) => {
    setDisabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputText(text);
        setActiveExampleId(null);
        setInputViewMode('edit');
      }
    } catch {
      notify(t.toast.pasteFailed, 'warning');
    }
  };

  const handleFileImport = async (file: File) => {
    const content = await file.text();
    setInputText(content);
    setActiveExampleId(null);
    setInputViewMode('highlight');
    notify(`${t.toast.fileLoaded}: ${file.name}`, 'info');
  };

  const handleClear = () => {
    setInputText('');
    setResult(null);
    setEditedCleaned('');
    setActiveExampleId(null);
    setFallbackError(null);
    setIgnoredIssueIds(new Set());
    setActiveRange(null);
  };

  const handleReclean = () => {
    if (!editedCleaned.trim()) return;
    setInputText(editedCleaned);
    setActiveExampleId(null);
    setInputViewMode('highlight');
    notify(t.toast.recleanLoaded, 'info');
  };

  const handleSwitchLanguage = (nextLang: Language) => {
    setLang(nextLang);
    if (activeExampleId) {
      // Refresh demo example cleanly if currently viewing one
      setActiveExampleId(null);
    }
  };

  const handleEngineModeChange = (engineMode: EngineMode) => {
    setSettings((prev) => ({ ...prev, engineMode }));
  };

  const handleStrictnessChange = (strictness: Strictness) => {
    setSettings((prev) => ({ ...prev, strictness }));
  };

  return (
    <div className="flex h-full min-h-screen flex-col bg-canvas text-ink md:h-screen md:overflow-hidden">
      <Header
        examples={examples}
        activeExampleId={activeExampleId}
        theme={theme}
        llmConfigured={llmConfigured}
        historyCount={history.length}
        onSelectExample={handleSelectExample}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenBatch={() => setBatchOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 p-3 sm:p-4 md:grid-cols-2 md:overflow-hidden">
        <InputPanel
          text={inputText}
          viewMode={inputViewMode}
          engineMode={settings.engineMode}
          cleanMode={cleanMode}
          strictness={settings.strictness}
          liveMatches={liveAnalysis.matches}
          liveScore={liveAnalysis.score}
          isRunning={isRunning}
          detectedLang={liveAnalysis.detected}
          activeRange={activeRange}
          disabledCategories={disabledCategories}
          onChangeText={(val) => {
            setInputText(val);
            setActiveExampleId(null);
          }}
          onChangeViewMode={setInputViewMode}
          onChangeEngineMode={handleEngineModeChange}
          onChangeCleanMode={setCleanMode}
          onChangeStrictness={handleStrictnessChange}
          onToggleCategory={handleToggleCategory}
          onResetCategories={() => setDisabledCategories(new Set())}
          onSelectMatch={handleSelectMatch}
          onPaste={() => void handlePaste()}
          onClear={handleClear}
          onFileImport={(file) => void handleFileImport(file)}
          onRun={() => void handleRunClean()}
          onSwitchLanguage={handleSwitchLanguage}
        />

        <ResultPanel
          originalText={inputText}
          result={result}
          editedCleaned={editedCleaned}
          ignoredIssueIds={ignoredIssueIds}
          fallbackError={fallbackError}
          onEditCleaned={setEditedCleaned}
          onToggleIgnoreIssue={handleToggleIgnoreIssue}
          onJumpToIssue={handleJumpToIssue}
          onReclean={handleReclean}
          onLoadDemo={() => {
            if (examples[0]) handleSelectExample(examples[0]);
          }}
          onNotify={notify}
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={(next) => {
          setSettings(next);
          notify(t.toast.saved, 'success');
        }}
        onClose={() => setSettingsOpen(false)}
        onNotify={notify}
      />

      <HistoryDrawer
        open={historyOpen}
        entries={history}
        onClose={() => setHistoryOpen(false)}
        onLoad={(entry) => {
          setInputText(entry.inputText);
          setResult(entry.result);
          setEditedCleaned(entry.result.cleaned_text);
          setCleanMode(entry.mode);
          setActiveExampleId(null);
        }}
        onTogglePin={(id) =>
          setHistory((prev) => prev.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)))
        }
        onDelete={(id) => setHistory((prev) => prev.filter((e) => e.id !== id))}
        onClearAll={() => {
          setHistory([]);
          notify(t.toast.cleared, 'info');
        }}
      />

      <BatchModal
        open={batchOpen}
        mode={cleanMode}
        strictness={settings.strictness}
        customRules={settings.customRules}
        whitelist={settings.whitelist}
        onClose={() => setBatchOpen(false)}
        onNotify={notify}
      />

      <CommandPalette
        open={paletteOpen}
        examples={examples}
        theme={theme}
        onClose={() => setPaletteOpen(false)}
        onRunClean={() => void handleRunClean()}
        onSelectMode={(mode) => setCleanMode(mode)}
        onSelectExample={handleSelectExample}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onToggleLang={toggleLang}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenBatch={() => setBatchOpen(true)}
      />

      <Toast toast={toast} />
    </div>
  );
}
