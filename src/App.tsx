import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveModule,
  AppSettings,
  CleanMode,
  CleanerExample,
  CleanerResult,
  EngineMode,
  GrammarExample,
  GrammarMode,
  GrammarResult,
  HistoryEntry,
  HumanizerExample,
  Intensity,
  Language,
  RewriteResult,
  RewriteStyle,
  Theme,
} from './core/types';
import {
  getCleanerExamples,
  getGrammarExamples,
  getHumanizerExamples,
} from './core/examples';
import { runLocalCleaner } from './core/localCleaner';
import { runLocalHumanizer } from './core/localHumanizer';
import { runLocalGrammar } from './core/localGrammar';
import { EXAMPLE_PROMPTS } from './core/promptlint/examples';
import { detectPromptLocale } from './core/promptlint/i18n';
import { runLocalDiagnosis } from './core/promptlint/localAnalyzer';
import type {
  AttachmentExecMode,
  ConstraintStrictness,
  DiagnosisResult as PromptDiagnosisResult,
  ExamplePrompt,
  PromptAttachment,
  Scenario as PromptScenario,
} from './core/promptlint/types';
import { detectLanguage } from './core/slopRules';
import {
  canUseLlmConfig,
  isLocalEndpoint,
  runCleanerLlm,
  runGrammarLlm,
  runHumanizerLlm,
  runPromptLintLlm,
} from './core/llm';
import {
  MAX_HISTORY_ITEMS,
  loadHistory,
  loadSettings,
  loadTheme,
  saveHistory,
  saveSettings,
  saveTheme,
} from './core/storage';
import { useLanguage } from './i18n';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { Toast, ToastMessage } from './components/Toast';

// Lazy-load heavy module workspaces & drawers so initial bundle stays well under 500 kB
const CleanerModule = lazy(() =>
  import('./components/modules/CleanerModule').then((m) => ({ default: m.CleanerModule }))
);
const HumanizerModule = lazy(() =>
  import('./components/modules/HumanizerModule').then((m) => ({ default: m.HumanizerModule }))
);
const GrammarModule = lazy(() =>
  import('./components/modules/GrammarModule').then((m) => ({ default: m.GrammarModule }))
);
const PromptLintModule = lazy(() =>
  import('./components/modules/PromptLintModule').then((m) => ({ default: m.PromptLintModule }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const HistoryDrawer = lazy(() =>
  import('./components/HistoryDrawer').then((m) => ({ default: m.HistoryDrawer }))
);

export { MAX_HISTORY_ITEMS };

function isLocalOfflineError(
  engineMode: EngineMode,
  baseUrl: string,
  err: unknown
): boolean {
  if (engineMode !== 'auto' || !isLocalEndpoint(baseUrl)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return /failed to fetch|networkerror|econnrefused|load failed|connection refused/i.test(msg);
}

function WorkspaceFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-canvas text-[12px] text-ink-muted">
      Loading workspace…
    </div>
  );
}

export default function App() {
  const { lang, setLang, toggleLang, t } = useLanguage();

  const [activeModule, setActiveModule] = useState<ActiveModule>('cleaner');
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadHistory().slice(0, MAX_HISTORY_ITEMS)
  );

  // Module 1: Cleaner state (default mode = 'article' so prose stays coherent!)
  const [clText, setClText] = useState('');
  const [clMode, setClMode] = useState<CleanMode>('article');
  const [clResult, setClResult] = useState<CleanerResult | null>(null);
  const [clEdited, setClEdited] = useState('');
  const [clIgnored, setClIgnored] = useState<Set<string>>(new Set());
  const [clRunning, setClRunning] = useState(false);
  const [clFallback, setClFallback] = useState<string | null>(null);

  // Module 2: Humanizer state
  const [hmText, setHmText] = useState('');
  const [hmStyle, setHmStyle] = useState<RewriteStyle>('academic');
  const [hmIntensity, setHmIntensity] = useState<Intensity>('balanced');
  const [hmResult, setHmResult] = useState<RewriteResult | null>(null);
  const [hmEdited, setHmEdited] = useState('');
  const [hmRunning, setHmRunning] = useState(false);
  const [hmFallback, setHmFallback] = useState<string | null>(null);

  // Module 3: Grammar state
  const [grText, setGrText] = useState('');
  const [grMode, setGrMode] = useState<GrammarMode>('strict');
  const [grResult, setGrResult] = useState<GrammarResult | null>(null);
  const [grEdited, setGrEdited] = useState('');
  const [grIgnored, setGrIgnored] = useState<Set<string>>(new Set());
  const [grRunning, setGrRunning] = useState(false);
  const [grFallback, setGrFallback] = useState<string | null>(null);

  // Module 4: Prompt Lint state (with dirty-safe bilingual demo sync!)
  const [plText, setPlText] = useState('');
  const [plScenario, setPlScenario] = useState<PromptScenario>('general');
  const [plResult, setPlResult] = useState<PromptDiagnosisResult | null>(null);
  const [plAnalyzed, setPlAnalyzed] = useState('');
  const [plEngine, setPlEngine] = useState<'local' | 'llm' | 'demo' | null>(null);
  const [plModel, setPlModel] = useState<string | undefined>(undefined);
  const [plRunning, setPlRunning] = useState(false);
  const [plFallback, setPlFallback] = useState<string | null>(null);
  const [plDemoId, setPlDemoId] = useState<string | null>(null);
  const [plDirty, setPlDirty] = useState(false);
  const [plAttachments, setPlAttachments] = useState<PromptAttachment[]>([]);
  const [plStrictness, setPlStrictness] = useState<ConstraintStrictness>('balanced');
  const [plExecMode, setPlExecMode] = useState<AttachmentExecMode>('confirm_first');
  const [plSendImages, setPlSendImages] = useState(true);
  const plStrictnessTouched = useRef(false);

  // Overlays
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  // Per-module AbortController & monotonic requestId guards against async race conditions
  const reqIdRef = useRef({ cleaner: 0, humanizer: 0, grammar: 0, promptlint: 0 });
  const abortRefs = useRef<Partial<Record<ActiveModule, AbortController>>>({});

  const beginRequest = (mod: ActiveModule) => {
    abortRefs.current[mod]?.abort();
    const controller = new AbortController();
    abortRefs.current[mod] = controller;
    reqIdRef.current[mod] += 1;
    return { id: reqIdRef.current[mod], signal: controller.signal };
  };

  useEffect(() => {
    return () => {
      Object.values(abortRefs.current).forEach((c) => c?.abort());
    };
  }, []);

  // Sync PromptLint demo language ONLY when user hasn't edited it
  useEffect(() => {
    if (!plDirty && plDemoId) {
      const ex = EXAMPLE_PROMPTS.find((e) => e.id === plDemoId);
      if (ex) {
        setPlText(ex.input[lang]);
        setPlAnalyzed(ex.input[lang]);
        setPlResult(ex.result[lang]);
      }
    }
  }, [lang, plDemoId, plDirty]);

  const activeProfile =
    settings.profiles.find((p) => p.id === settings.activeProfileId) ?? settings.profiles[0];
  const llmConfigured = canUseLlmConfig(activeProfile.config);

  const cleanerExamples = useMemo(() => getCleanerExamples(lang), [lang]);
  const humanizerExamples = useMemo(() => getHumanizerExamples(lang), [lang]);
  const grammarExamples = useMemo(() => getGrammarExamples(lang), [lang]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const pushHistory = useCallback((entry: HistoryEntry) => {
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
  }, []);

  const shouldTryLlm = settings.engineMode === 'llm' || (settings.engineMode === 'auto' && llmConfigured);

  // ---- Run Cleaner ----
  const runCleaner = useCallback(async () => {
    if (!clText.trim()) {
      notify(t.toast.noText, 'warning');
      return;
    }
    const { id, signal } = beginRequest('cleaner');
    setClRunning(true);
    setClFallback(null);
    setClIgnored(new Set());
    let finalRes: CleanerResult;

    if (shouldTryLlm) {
      try {
        finalRes = await runCleanerLlm(clText, lang, clMode, activeProfile.config, {
          customRules: settings.customRules,
          whitelist: settings.whitelist,
          signal,
        });
        if (reqIdRef.current.cleaner !== id) return;
        setClResult(finalRes);
        setClEdited(finalRes.cleaned_text);
        pushHistory({
          id: `h-${Date.now()}`,
          module: 'cleaner',
          timestamp: Date.now(),
          title: clText.trim().slice(0, 32).replace(/\s+/g, ' '),
          language: lang,
          engine: 'llm',
          primaryMetric: finalRes.slop_score,
          inputText: clText,
          cleanerResult: finalRes,
        });
        setClRunning(false);
        return;
      } catch (err) {
        if (signal.aborted || reqIdRef.current.cleaner !== id) return;
        if (isLocalOfflineError(settings.engineMode, activeProfile.config.baseUrl, err)) {
          notify(t.toast.ollamaOfflineFallback, 'info');
        } else {
          setClFallback(err instanceof Error ? err.message : String(err));
          notify(t.toast.llmFallback, 'warning');
        }
      }
    }

    if (reqIdRef.current.cleaner !== id) return;
    const effectiveLang = clText.trim().length >= 20 ? detectLanguage(clText) : lang;
    finalRes = runLocalCleaner(clText, effectiveLang, {
      mode: clMode,
      customRules: settings.customRules,
      whitelist: settings.whitelist,
    });
    setClResult(finalRes);
    setClEdited(finalRes.cleaned_text);
    pushHistory({
      id: `h-${Date.now()}`,
      module: 'cleaner',
      timestamp: Date.now(),
      title: clText.trim().slice(0, 32).replace(/\s+/g, ' '),
      language: lang,
      engine: 'local',
      primaryMetric: finalRes.slop_score,
      inputText: clText,
      cleanerResult: finalRes,
    });
    setClRunning(false);
  }, [activeProfile.config, clMode, clText, lang, notify, pushHistory, settings.customRules, settings.engineMode, settings.whitelist, shouldTryLlm, t.toast.llmFallback, t.toast.noText, t.toast.ollamaOfflineFallback]);

  // ---- Run Humanizer ----
  const runHumanizer = useCallback(async () => {
    if (!hmText.trim()) {
      notify(t.toast.noText, 'warning');
      return;
    }
    const { id, signal } = beginRequest('humanizer');
    setHmRunning(true);
    setHmFallback(null);
    let finalRes: RewriteResult;

    if (shouldTryLlm) {
      try {
        finalRes = await runHumanizerLlm(hmText, lang, hmStyle, hmIntensity, activeProfile.config, signal);
        if (reqIdRef.current.humanizer !== id) return;
        setHmResult(finalRes);
        setHmEdited(finalRes.rewritten_text);
        pushHistory({
          id: `h-${Date.now()}`,
          module: 'humanizer',
          timestamp: Date.now(),
          title: hmText.trim().slice(0, 32).replace(/\s+/g, ' '),
          language: lang,
          engine: 'llm',
          primaryMetric: finalRes.metrics_after?.ai_risk_score ?? 0,
          inputText: hmText,
          humanizerResult: finalRes,
        });
        setHmRunning(false);
        return;
      } catch (err) {
        if (signal.aborted || reqIdRef.current.humanizer !== id) return;
        if (isLocalOfflineError(settings.engineMode, activeProfile.config.baseUrl, err)) {
          notify(t.toast.ollamaOfflineFallback, 'info');
        } else {
          setHmFallback(err instanceof Error ? err.message : String(err));
          notify(t.toast.llmFallback, 'warning');
        }
      }
    }

    if (reqIdRef.current.humanizer !== id) return;
    const effectiveLang = hmText.trim().length >= 20 ? detectLanguage(hmText) : lang;
    finalRes = runLocalHumanizer(hmText, effectiveLang, hmStyle, hmIntensity);
    setHmResult(finalRes);
    setHmEdited(finalRes.rewritten_text);
    pushHistory({
      id: `h-${Date.now()}`,
      module: 'humanizer',
      timestamp: Date.now(),
      title: hmText.trim().slice(0, 32).replace(/\s+/g, ' '),
      language: lang,
      engine: 'local',
      primaryMetric: finalRes.metrics_after?.ai_risk_score ?? 0,
      inputText: hmText,
      humanizerResult: finalRes,
    });
    setHmRunning(false);
  }, [activeProfile.config, hmIntensity, hmStyle, hmText, lang, notify, pushHistory, settings.engineMode, shouldTryLlm, t.toast.llmFallback, t.toast.noText, t.toast.ollamaOfflineFallback]);

  // ---- Run Grammar ----
  const runGrammar = useCallback(async () => {
    if (!grText.trim()) {
      notify(t.toast.noText, 'warning');
      return;
    }
    const { id, signal } = beginRequest('grammar');
    setGrRunning(true);
    setGrFallback(null);
    setGrIgnored(new Set());
    let finalRes: GrammarResult;

    if (shouldTryLlm) {
      try {
        finalRes = await runGrammarLlm(grText, lang, grMode, activeProfile.config, signal);
        if (reqIdRef.current.grammar !== id) return;
        setGrResult(finalRes);
        setGrEdited(finalRes.corrected_text);
        pushHistory({
          id: `h-${Date.now()}`,
          module: 'grammar',
          timestamp: Date.now(),
          title: grText.trim().slice(0, 32).replace(/\s+/g, ' '),
          language: lang,
          engine: 'llm',
          primaryMetric: finalRes.score,
          inputText: grText,
          grammarResult: finalRes,
        });
        setGrRunning(false);
        return;
      } catch (err) {
        if (signal.aborted || reqIdRef.current.grammar !== id) return;
        if (isLocalOfflineError(settings.engineMode, activeProfile.config.baseUrl, err)) {
          notify(t.toast.ollamaOfflineFallback, 'info');
        } else {
          setGrFallback(err instanceof Error ? err.message : String(err));
          notify(t.toast.llmFallback, 'warning');
        }
      }
    }

    if (reqIdRef.current.grammar !== id) return;
    const effectiveLang = grText.trim().length >= 20 ? detectLanguage(grText) : lang;
    finalRes = runLocalGrammar(grText, effectiveLang, grMode);
    setGrResult(finalRes);
    setGrEdited(finalRes.corrected_text);
    pushHistory({
      id: `h-${Date.now()}`,
      module: 'grammar',
      timestamp: Date.now(),
      title: grText.trim().slice(0, 32).replace(/\s+/g, ' '),
      language: lang,
      engine: 'local',
      primaryMetric: finalRes.score,
      inputText: grText,
      grammarResult: finalRes,
    });
    setGrRunning(false);
  }, [activeProfile.config, grMode, grText, lang, notify, pushHistory, settings.engineMode, shouldTryLlm, t.toast.llmFallback, t.toast.noText, t.toast.ollamaOfflineFallback]);

  // ---- Run Prompt Lint ----
  const runPromptLint = useCallback(async () => {
    const trimmed = plText.trim();
    if (!trimmed && plAttachments.length === 0) {
      notify(t.toast.noText, 'warning');
      return;
    }
    const effectiveInput =
      trimmed ||
      (lang === 'zh'
        ? '请按附带文件的要求处理。'
        : 'Follow the instructions in the attached files.');
    const { id, signal } = beginRequest('promptlint');
    setPlRunning(true);
    setPlFallback(null);
    const effectiveLang = effectiveInput.length >= 16 ? detectPromptLocale(effectiveInput, lang) : lang;

    if (shouldTryLlm) {
      try {
        const resp = await runPromptLintLlm(
          effectiveInput,
          effectiveLang,
          plScenario,
          activeProfile.config,
          signal,
          {
            strictness: plStrictness,
            attachments: plAttachments,
            execMode: plExecMode,
            sendImages: plSendImages,
          }
        );
        if (reqIdRef.current.promptlint !== id) return;
        if (resp.visionFallback) {
          notify(t.toast.visionFallback, 'info');
        }
        setPlResult(resp.result);
        setPlAnalyzed(effectiveInput);
        setPlEngine('llm');
        setPlModel(resp.model);
        setPlDirty(true);
        pushHistory({
          id: `h-${Date.now()}`,
          module: 'promptlint',
          timestamp: Date.now(),
          title: effectiveInput.slice(0, 32).replace(/\s+/g, ' '),
          language: effectiveLang,
          engine: 'llm',
          primaryMetric: resp.result.score,
          inputText: effectiveInput,
          promptResult: resp.result,
          promptScenario: plScenario,
        });
        setPlRunning(false);
        return;
      } catch (err) {
        if (signal.aborted || reqIdRef.current.promptlint !== id) return;
        if (isLocalOfflineError(settings.engineMode, activeProfile.config.baseUrl, err)) {
          notify(t.toast.ollamaOfflineFallback, 'info');
        } else {
          setPlFallback(err instanceof Error ? err.message : String(err));
          notify(t.toast.llmFallback, 'warning');
        }
      }
    }

    if (reqIdRef.current.promptlint !== id) return;
    const localRes = runLocalDiagnosis(effectiveInput, plScenario, effectiveLang, {
      strictness: plStrictness,
      attachments: plAttachments,
      execMode: plExecMode,
    });
    setPlResult(localRes);
    setPlAnalyzed(effectiveInput);
    setPlEngine('local');
    setPlModel(undefined);
    setPlDirty(true);
    pushHistory({
      id: `h-${Date.now()}`,
      module: 'promptlint',
      timestamp: Date.now(),
      title: effectiveInput.slice(0, 32).replace(/\s+/g, ' '),
      language: effectiveLang,
      engine: 'local',
      primaryMetric: localRes.score,
      inputText: effectiveInput,
      promptResult: localRes,
      promptScenario: plScenario,
    });
    setPlRunning(false);
  }, [activeProfile.config, lang, notify, plAttachments, plExecMode, plScenario, plSendImages, plStrictness, plText, pushHistory, settings.engineMode, shouldTryLlm, t.toast.llmFallback, t.toast.noText, t.toast.ollamaOfflineFallback, t.toast.visionFallback]);

  // Global keyboard shortcuts (scoped strictly to the active module)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (settingsOpen || paletteOpen) return;
        e.preventDefault();
        if (activeModule === 'cleaner') void runCleaner();
        else if (activeModule === 'humanizer') void runHumanizer();
        else if (activeModule === 'grammar') void runGrammar();
        else void runPromptLint();
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSettingsOpen(false);
        setHistoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModule, paletteOpen, runCleaner, runGrammar, runHumanizer, runPromptLint, settingsOpen]);

  // Cross-module pipeline handoffs (clearing stale old results in target module)
  const sendToCleaner = (value: string) => {
    setClText(value);
    setClResult(null);
    setClEdited('');
    setClIgnored(new Set());
    setActiveModule('cleaner');
    notify(t.toast.handedOff, 'info');
  };
  const sendToHumanizer = (value: string) => {
    setHmText(value);
    setHmResult(null);
    setHmEdited('');
    setActiveModule('humanizer');
    notify(t.toast.handedOff, 'info');
  };
  const sendToGrammar = (value: string) => {
    setGrText(value);
    setGrResult(null);
    setGrEdited('');
    setGrIgnored(new Set());
    setActiveModule('grammar');
    notify(t.toast.handedOff, 'info');
  };
  const sendToPromptLint = (value: string) => {
    setPlText(value);
    setPlAnalyzed('');
    setPlResult(null);
    setPlEngine(null);
    setPlModel(undefined);
    setPlFallback(null);
    setPlDemoId(null);
    setPlDirty(true);
    setActiveModule('promptlint');
    notify(t.toast.handedOff, 'info');
  };

  const handleEngineChange = (engineMode: EngineMode) => {
    setSettings((prev) => ({ ...prev, engineMode }));
  };

  const toggleCleanerIgnore = (issueId: string) => {
    if (!clResult || clResult.engine !== 'local') return;
    const next = new Set(clIgnored);
    if (next.has(issueId)) next.delete(issueId);
    else next.add(issueId);
    setClIgnored(next);
    const effectiveLang = clText.trim().length >= 20 ? detectLanguage(clText) : lang;
    const updated = runLocalCleaner(clText, effectiveLang, {
      mode: clMode,
      customRules: settings.customRules,
      whitelist: settings.whitelist,
      ignoredRuleIds: next,
    });
    setClResult({ ...updated, issues: clResult.issues });
    setClEdited(updated.cleaned_text);
  };

  const toggleGrammarIgnore = (issueId: string) => {
    setGrIgnored((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-ink">
      <Sidebar
        activeModule={activeModule}
        theme={theme}
        llmConfigured={llmConfigured}
        historyCount={history.length}
        onSelectModule={setActiveModule}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="min-w-0 flex-1 overflow-hidden">
        <Suspense fallback={<WorkspaceFallback />}>
          {activeModule === 'cleaner' && (
            <CleanerModule
              text={clText}
              mode={clMode}
              engineMode={settings.engineMode}
              result={clResult}
              editedOutput={clEdited}
              ignoredIds={clIgnored}
              isRunning={clRunning}
              fallbackError={clFallback}
              examples={cleanerExamples}
              customRules={settings.customRules}
              whitelist={settings.whitelist}
              onChangeText={setClText}
              onChangeMode={setClMode}
              onChangeEngine={handleEngineChange}
              onChangeEdited={setClEdited}
              onToggleIgnore={toggleCleanerIgnore}
              onSelectExample={(ex: CleanerExample) => {
                setClText(ex.input);
                setClMode(ex.mode);
                setClResult(ex.result);
                setClEdited(ex.result.cleaned_text);
                setClIgnored(new Set());
                setClFallback(null);
              }}
              onRun={() => void runCleaner()}
              onClear={() => {
                setClText('');
                setClResult(null);
                setClEdited('');
                setClFallback(null);
                setClIgnored(new Set());
              }}
              onSendToHumanizer={sendToHumanizer}
              onSendToGrammar={sendToGrammar}
              onSendToPromptLint={sendToPromptLint}
              onSwitchLanguage={(next: Language) => setLang(next)}
              onOpenSettings={() => setSettingsOpen(true)}
              onNotify={notify}
            />
          )}

          {activeModule === 'humanizer' && (
            <HumanizerModule
              text={hmText}
              style={hmStyle}
              intensity={hmIntensity}
              engineMode={settings.engineMode}
              result={hmResult}
              editedOutput={hmEdited}
              isRunning={hmRunning}
              fallbackError={hmFallback}
              examples={humanizerExamples}
              onChangeText={setHmText}
              onChangeStyle={setHmStyle}
              onChangeIntensity={setHmIntensity}
              onChangeEngine={handleEngineChange}
              onChangeEdited={setHmEdited}
              onSelectExample={(ex: HumanizerExample) => {
                setHmText(ex.input);
                setHmStyle(ex.style);
                setHmResult(ex.result);
                setHmEdited(ex.result.rewritten_text);
                setHmFallback(null);
              }}
              onRun={() => void runHumanizer()}
              onClear={() => {
                setHmText('');
                setHmResult(null);
                setHmEdited('');
                setHmFallback(null);
              }}
              onSendToGrammar={sendToGrammar}
              onSendToCleaner={sendToCleaner}
              onSwitchLanguage={(next: Language) => setLang(next)}
              onNotify={notify}
            />
          )}

          {activeModule === 'grammar' && (
            <GrammarModule
              text={grText}
              mode={grMode}
              engineMode={settings.engineMode}
              result={grResult}
              editedOutput={grEdited}
              ignoredIds={grIgnored}
              isRunning={grRunning}
              fallbackError={grFallback}
              examples={grammarExamples}
              onChangeText={setGrText}
              onChangeMode={setGrMode}
              onChangeEngine={handleEngineChange}
              onChangeEdited={setGrEdited}
              onToggleIgnore={toggleGrammarIgnore}
              onSelectExample={(ex: GrammarExample) => {
                setGrText(ex.input);
                setGrMode(ex.mode);
                setGrResult(ex.result);
                setGrEdited(ex.result.corrected_text);
                setGrIgnored(new Set());
                setGrFallback(null);
              }}
              onRun={() => void runGrammar()}
              onClear={() => {
                setGrText('');
                setGrResult(null);
                setGrEdited('');
                setGrFallback(null);
                setGrIgnored(new Set());
              }}
              onSendToHumanizer={sendToHumanizer}
              onSendToCleaner={sendToCleaner}
              onSwitchLanguage={(next: Language) => setLang(next)}
              onNotify={notify}
            />
          )}

          {activeModule === 'promptlint' && (
            <PromptLintModule
              text={plText}
              scenario={plScenario}
              engineMode={settings.engineMode}
              result={plResult}
              analyzedInput={plAnalyzed}
              engineLabel={plEngine}
              modelName={plModel}
              isRunning={plRunning}
              fallbackError={plFallback}
              examples={EXAMPLE_PROMPTS}
              attachments={plAttachments}
              strictness={plStrictness}
              execMode={plExecMode}
              sendImages={plSendImages}
              onChangeAttachments={(next) => {
                setPlAttachments(next);
                if (next.length > 0 && !plStrictnessTouched.current) {
                  // Default to relaxed guards when files carry the specs so short prompts aren't over-constrained
                  setPlStrictness('relaxed');
                }
              }}
              onChangeStrictness={(next) => {
                plStrictnessTouched.current = true;
                setPlStrictness(next);
              }}
              onChangeExecMode={setPlExecMode}
              onChangeSendImages={setPlSendImages}
              onChangeText={(next) => {
                setPlText(next);
                setPlDirty(true);
              }}
              onChangeScenario={setPlScenario}
              onChangeEngine={handleEngineChange}
              onApplyLocalUpdate={(nextText, nextResult, prevInput) => {
                setPlText(nextText);
                setPlAnalyzed(prevInput);
                setPlResult(nextResult);
                setPlEngine('local');
                setPlModel(undefined);
                setPlDirty(true);
              }}
              onSelectExample={(ex: ExamplePrompt) => {
                setPlText(ex.input[lang]);
                setPlAnalyzed(ex.input[lang]);
                setPlScenario(ex.scenario);
                setPlResult(ex.result[lang]);
                setPlEngine('demo');
                setPlModel(undefined);
                setPlFallback(null);
                setPlDemoId(ex.id);
                setPlDirty(false);
                setPlAttachments([]);
              }}
              onRun={() => void runPromptLint()}
              onClear={() => {
                setPlText('');
                setPlAnalyzed('');
                setPlResult(null);
                setPlEngine(null);
                setPlModel(undefined);
                setPlFallback(null);
                setPlDemoId(null);
                setPlDirty(false);
                setPlAttachments([]);
              }}
              onSendToCleaner={sendToCleaner}
              onSwitchLanguage={(next: Language) => setLang(next)}
              onNotify={notify}
            />
          )}
        </Suspense>
      </main>

      {settingsOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {historyOpen && (
        <Suspense fallback={null}>
          <HistoryDrawer
            open={historyOpen}
            entries={history}
            onClose={() => setHistoryOpen(false)}
            onLoad={(entry) => {
              setActiveModule(entry.module);
              if (entry.module === 'cleaner' && entry.cleanerResult) {
                setClText(entry.inputText);
                setClResult(entry.cleanerResult);
                setClEdited(entry.cleanerResult.cleaned_text);
              } else if (entry.module === 'humanizer' && entry.humanizerResult) {
                setHmText(entry.inputText);
                setHmResult(entry.humanizerResult);
                setHmEdited(entry.humanizerResult.rewritten_text);
              } else if (entry.module === 'grammar' && entry.grammarResult) {
                setGrText(entry.inputText);
                setGrResult(entry.grammarResult);
                setGrEdited(entry.grammarResult.corrected_text);
              } else if (entry.module === 'promptlint' && entry.promptResult) {
                setPlText(entry.inputText);
                setPlAnalyzed(entry.inputText);
                setPlScenario(entry.promptScenario ?? 'general');
                setPlResult(entry.promptResult);
                setPlEngine(entry.engine);
                setPlModel(undefined);
                setPlDemoId(null);
                setPlDirty(true);
              }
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
        </Suspense>
      )}

      <CommandPalette
        open={paletteOpen}
        theme={theme}
        onClose={() => setPaletteOpen(false)}
        onSelectModule={setActiveModule}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onToggleLang={toggleLang}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
      />

      <Toast toast={toast} />
    </div>
  );
}
