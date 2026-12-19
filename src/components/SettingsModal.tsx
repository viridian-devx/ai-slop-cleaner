import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApiProfile,
  AppSettings,
  CustomRule,
  Language,
  ProviderPresetId,
  SLOP_CATEGORIES,
  SlopCategory,
  SlopSeverity,
} from '../core/types';
import {
  PROVIDER_PRESETS,
  isTauriRuntime,
  listOllamaModels,
  testEndpointConnection,
} from '../core/llm';
import { downloadTextFile } from '../core/export';
import { useLanguage } from '../i18n';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'success' | 'warning' | 'info') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
  onNotify,
}) => {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'provider' | 'rules' | 'about'>('provider');
  const [draft, setDraft] = useState<AppSettings>(() => JSON.parse(JSON.stringify(settings)));
  const [showKey, setShowKey] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; latencyMs: number; message: string } | null>(null);

  // Custom rule form state
  const [rulePattern, setRulePattern] = useState('');
  const [ruleReason, setRuleReason] = useState('');
  const [ruleReplacement, setRuleReplacement] = useState('');
  const [ruleCategory, setRuleCategory] = useState<SlopCategory>('empty_claim');
  const [ruleLang, setRuleLang] = useState<Language | 'both'>(lang);
  const [ruleSeverity, setRuleSeverity] = useState<SlopSeverity>(2);
  const [ruleIsRegex, setRuleIsRegex] = useState(false);
  const [whitelistInput, setWhitelistInput] = useState('');
  const importRulesRef = useRef<HTMLInputElement>(null);

  // Sync draft when modal re-opens
  React.useEffect(() => {
    if (open) {
      setDraft(JSON.parse(JSON.stringify(settings)));
      setTestResult(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const activeProfile: ApiProfile =
    draft.profiles.find((p) => p.id === draft.activeProfileId) ?? draft.profiles[0];

  const updateActiveProfile = (patch: Partial<ApiProfile> & { configPatch?: Partial<ApiProfile['config']> }) => {
    setDraft((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              ...patch,
              config: { ...p.config, ...(patch.configPatch ?? {}) },
            }
          : p
      ),
    }));
  };

  const applyPreset = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateActiveProfile({
      presetId: preset.id,
      configPatch: {
        baseUrl: preset.baseUrl,
        model: preset.defaultModel || activeProfile.config.model,
        apiKey: preset.isLocal ? activeProfile.config.apiKey || 'ollama' : activeProfile.config.apiKey,
      },
    });
    setTestResult(null);
  };

  const handleAddProfile = () => {
    const id = `profile-${Date.now()}`;
    const newProfile: ApiProfile = {
      id,
      name: `Profile ${draft.profiles.length + 1}`,
      presetId: 'custom',
      config: {
        baseUrl: 'http://localhost:11434/v1',
        apiKey: '',
        model: 'qwen2.5:7b',
        temperature: 0.2,
        maxTokens: 2048,
      },
    };
    setDraft((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
      activeProfileId: id,
    }));
  };

  const handleDeleteProfile = () => {
    if (draft.profiles.length <= 1) return;
    const remaining = draft.profiles.filter((p) => p.id !== activeProfile.id);
    setDraft((prev) => ({
      ...prev,
      profiles: remaining,
      activeProfileId: remaining[0].id,
    }));
  };

  const handleDetectOllama = async () => {
    setDetecting(true);
    try {
      const models = await listOllamaModels(activeProfile.config.baseUrl);
      setOllamaModels(models);
      if (models.length > 0 && !models.includes(activeProfile.config.model)) {
        updateActiveProfile({ configPatch: { model: models[0] } });
      }
      onNotify(`${t.settings.modelsFound}: ${models.length}`, 'info');
    } catch (err) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setDetecting(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testEndpointConnection(activeProfile.config);
    setTestResult(res);
    setTesting(false);
  };

  const handleAddRule = () => {
    if (!rulePattern.trim()) return;
    const newRule: CustomRule = {
      id: `cr-${Date.now()}`,
      lang: ruleLang,
      category: ruleCategory,
      pattern: rulePattern.trim(),
      isRegex: ruleIsRegex,
      severity: ruleSeverity,
      reason: ruleReason.trim() || (lang === 'zh' ? '自定义规则' : 'Custom rule'),
      replacement: ruleReplacement === '' ? undefined : ruleReplacement,
      enabled: true,
    };
    setDraft((prev) => ({ ...prev, customRules: [newRule, ...prev.customRules] }));
    setRulePattern('');
    setRuleReason('');
    setRuleReplacement('');
  };

  const handleImportRules = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { customRules?: CustomRule[]; whitelist?: string[] };
      if (!Array.isArray(parsed.customRules) && !Array.isArray(parsed.whitelist)) {
        throw new Error('Missing customRules or whitelist');
      }
      setDraft((prev) => ({
        ...prev,
        customRules: [
          ...(Array.isArray(parsed.customRules) ? parsed.customRules : []),
          ...prev.customRules,
        ],
        whitelist: Array.from(
          new Set([...(Array.isArray(parsed.whitelist) ? parsed.whitelist : []), ...prev.whitelist])
        ),
      }));
      onNotify(t.toast.rulesImported, 'success');
    } catch {
      onNotify(t.toast.rulesImportFailed, 'warning');
    }
  };

  const handleAddWhitelist = () => {
    const val = whitelistInput.trim();
    if (!val) return;
    setDraft((prev) => ({
      ...prev,
      whitelist: Array.from(new Set([...prev.whitelist, val])),
    }));
    setWhitelistInput('');
  };

  const currentPreset = PROVIDER_PRESETS.find((p) => p.id === activeProfile.presetId);
  const tauriMode = isTauriRuntime();

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-modal animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">{t.settings.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-1 border-b border-line bg-elevated/40 px-4 py-2 text-xs">
          {(
            [
              ['provider', t.settings.tabProvider],
              ['rules', t.settings.tabRules],
              ['about', t.settings.tabAbout],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                tab === id
                  ? 'bg-surface text-ink shadow-sm ring-1 ring-line-strong'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-auto p-5 text-xs">
          {tab === 'provider' && (
            <>
              {/* Runtime transport indicator */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-2">
                <span className="flex items-center gap-2 font-medium text-teal-700 dark:text-teal-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  {tauriMode ? t.settings.tauriCorsBadge : t.settings.webCorsBadge}
                </span>
              </div>

              {/* Profiles bar */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  {t.settings.profilesLabel}
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {draft.profiles.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, activeProfileId: prof.id }));
                        setTestResult(null);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                        prof.id === activeProfile.id
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-elevated text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {prof.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddProfile}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line-strong px-2.5 py-1.5 text-ink-muted hover:text-ink"
                  >
                    <Plus className="h-3 w-3" />
                    {t.settings.addProfile}
                  </button>
                  {draft.profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDeleteProfile}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1.5 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t.settings.deleteProfile}
                    </button>
                  )}
                </div>
              </div>

              {/* Profile Name & Presets */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  {t.settings.presetLabel}
                </label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {PROVIDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                        activeProfile.presetId === preset.id
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-elevated text-ink-secondary hover:text-ink'
                      }`}
                    >
                      <span className="block truncate">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Inputs */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {t.settings.baseUrlLabel}
                  </label>
                  <input
                    value={activeProfile.config.baseUrl}
                    onChange={(e) => updateActiveProfile({ configPatch: { baseUrl: e.target.value } })}
                    placeholder="http://localhost:11434/v1"
                    className="h-9 w-full rounded-lg border border-line bg-elevated px-3 font-mono text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {t.settings.apiKeyLabel}
                  </label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={activeProfile.config.apiKey}
                      onChange={(e) =>
                        updateActiveProfile({ configPatch: { apiKey: e.target.value } })
                      }
                      placeholder={t.settings.apiKeyOptional}
                      className="h-9 w-full rounded-lg border border-line bg-elevated pl-3 pr-9 font-mono text-xs text-ink focus:border-accent/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {t.settings.modelLabel}
                  </label>
                  <input
                    list="preset-models-list"
                    value={activeProfile.config.model}
                    onChange={(e) => updateActiveProfile({ configPatch: { model: e.target.value } })}
                    placeholder="qwen2.5:7b"
                    className="h-9 w-full rounded-lg border border-line bg-elevated px-3 font-mono text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                  <datalist id="preset-models-list">
                    {Array.from(
                      new Set([...(ollamaModels ?? []), ...(currentPreset?.suggestedModels ?? [])])
                    ).map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {t.settings.tempLabel}: {activeProfile.config.temperature ?? 0.2}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={activeProfile.config.temperature ?? 0.2}
                    onChange={(e) =>
                      updateActiveProfile({
                        configPatch: { temperature: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-teal-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {t.settings.maxTokensLabel}
                  </label>
                  <input
                    type="number"
                    min={256}
                    max={8192}
                    step={256}
                    value={activeProfile.config.maxTokens ?? 2048}
                    onChange={(e) =>
                      updateActiveProfile({
                        configPatch: { maxTokens: Number(e.target.value) || 2048 },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-elevated px-3 font-mono text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                </div>
              </div>

              {/* Actions: Detect Ollama & Test Connection */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDetectOllama}
                  disabled={detecting}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 font-medium text-ink hover:bg-subtle disabled:opacity-50"
                >
                  {detecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  {detecting ? t.settings.detecting : t.settings.detectModels}
                </button>
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 font-semibold text-accent hover:bg-accent hover:text-white disabled:opacity-50"
                >
                  {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5" />}
                  {testing ? t.settings.testing : t.settings.testConnection}
                </button>
              </div>

              {ollamaModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-ink-muted">{t.settings.modelsFound}:</span>
                  {ollamaModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateActiveProfile({ configPatch: { model: m } })}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                        activeProfile.config.model === m
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-elevated text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {testResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                    testResult.ok
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0 break-words">
                    {testResult.ok
                      ? `OK (${testResult.latencyMs}ms) — ${testResult.message}`
                      : testResult.message}
                  </div>
                </div>
              )}

              {/* Session-only key toggle */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-elevated/50 p-3">
                <input
                  type="checkbox"
                  checked={draft.sessionOnlyKeys}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, sessionOnlyKeys: e.target.checked }))
                  }
                  className="mt-0.5 accent-teal-500"
                />
                <div>
                  <div className="font-medium text-ink">{t.settings.sessionOnlyLabel}</div>
                  <div className="text-[11px] text-ink-muted">{t.settings.sessionOnlyDesc}</div>
                </div>
              </label>

              {/* Ollama Guide */}
              <div className="rounded-xl border border-line bg-elevated/40 p-3.5 text-[11px] leading-relaxed text-ink-secondary">
                <div className="mb-1 font-semibold text-ink">{t.settings.ollamaTipTitle}</div>
                <p>{t.settings.ollamaTipBody}</p>
              </div>
            </>
          )}

          {tab === 'rules' && (
            <div className="space-y-5">
              {/* Custom rules */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-ink">{t.settings.customRulesTitle}</h3>
                    <p className="text-[11px] text-ink-muted">{t.settings.customRulesDesc}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={importRulesRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportRules(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => importRulesRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] text-ink-secondary hover:text-ink"
                    >
                      <Upload className="h-3 w-3" />
                      {t.settings.importRules}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadTextFile(
                          'ai-slop-custom-rules.json',
                          JSON.stringify(
                            { customRules: draft.customRules, whitelist: draft.whitelist },
                            null,
                            2
                          ),
                          'application/json;charset=utf-8'
                        );
                        onNotify(t.toast.exported, 'success');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] text-ink-secondary hover:text-ink"
                    >
                      <Download className="h-3 w-3" />
                      {t.settings.exportRules}
                    </button>
                  </div>
                </div>

                {/* Add rule form */}
                <div className="grid gap-2 rounded-xl border border-line bg-elevated/50 p-3 sm:grid-cols-2">
                  <input
                    value={rulePattern}
                    onChange={(e) => setRulePattern(e.target.value)}
                    placeholder={t.settings.patternPlaceholder}
                    className="h-8 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                  <input
                    value={ruleReason}
                    onChange={(e) => setRuleReason(e.target.value)}
                    placeholder={t.settings.reasonPlaceholder}
                    className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                  <input
                    value={ruleReplacement}
                    onChange={(e) => setRuleReplacement(e.target.value)}
                    placeholder={t.settings.replacementPlaceholder}
                    className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={ruleCategory}
                      onChange={(e) => setRuleCategory(e.target.value as SlopCategory)}
                      className="h-8 flex-1 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink"
                    >
                      {SLOP_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {t.categories[c].short}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ruleLang}
                      onChange={(e) => setRuleLang(e.target.value as Language | 'both')}
                      className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink"
                    >
                      <option value="both">EN/ZH</option>
                      <option value="zh">ZH</option>
                      <option value="en">EN</option>
                    </select>
                    <select
                      value={ruleSeverity}
                      onChange={(e) => setRuleSeverity(Number(e.target.value) as SlopSeverity)}
                      className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink"
                    >
                      <option value={1}>S1</option>
                      <option value={2}>S2</option>
                      <option value={3}>S3</option>
                    </select>
                    <label className="flex items-center gap-1 text-[11px] text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={ruleIsRegex}
                        onChange={(e) => setRuleIsRegex(e.target.checked)}
                        className="accent-teal-500"
                      />
                      {t.settings.regexToggle}
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddRule}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.settings.addRule}
                    </button>
                  </div>
                </div>

                {/* Rule list */}
                {draft.customRules.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line p-4 text-center text-[11px] text-ink-muted">
                    {t.settings.noCustomRules}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {draft.customRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line bg-elevated/40 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={() =>
                              setDraft((prev) => ({
                                ...prev,
                                customRules: prev.customRules.map((r) =>
                                  r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                                ),
                              }))
                            }
                            className="accent-teal-500"
                          />
                          <code className="truncate rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink">
                            {rule.pattern}
                          </code>
                          <span className="hidden truncate text-[11px] text-ink-muted sm:inline">
                            {rule.reason}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              customRules: prev.customRules.filter((r) => r.id !== rule.id),
                            }))
                          }
                          className="rounded p-1 text-ink-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Whitelist */}
              <div className="space-y-2.5 border-t border-line pt-4">
                <div>
                  <h3 className="font-semibold text-ink">{t.settings.whitelistTitle}</h3>
                  <p className="text-[11px] text-ink-muted">{t.settings.whitelistDesc}</p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={whitelistInput}
                    onChange={(e) => setWhitelistInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddWhitelist()}
                    placeholder={t.settings.whitelistPlaceholder}
                    className="h-8 flex-1 rounded-lg border border-line bg-elevated px-3 text-xs text-ink focus:border-accent/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddWhitelist}
                    className="rounded-lg border border-line bg-elevated px-3 text-xs font-medium text-ink hover:bg-subtle"
                  >
                    {t.settings.addWhitelist}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draft.whitelist.map((term) => (
                    <span
                      key={term}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2.5 py-0.5 text-[11px] text-ink"
                    >
                      {term}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            whitelist: prev.whitelist.filter((w) => w !== term),
                          }))
                        }
                        className="text-ink-muted hover:text-rose-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-elevated/50 p-4">
                <h3 className="text-sm font-semibold text-ink">{t.settings.aboutTitle}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {t.settings.aboutBody}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-elevated/50 p-4">
                <h4 className="mb-2 text-xs font-semibold text-ink">{t.settings.shortcutsTitle}</h4>
                <div className="grid gap-1.5 text-xs text-ink-secondary sm:grid-cols-2">
                  {[
                    ['Ctrl / Cmd + Enter', t.input.runButton],
                    ['Ctrl / Cmd + K', t.header.commandHint],
                    ['Esc', t.settings.cancel],
                  ].map(([k, desc]) => (
                    <div key={k} className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5">
                      <span>{desc}</span>
                      <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink">
                        {k}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-line bg-elevated/40 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
          >
            {t.settings.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-accent-hover"
          >
            {t.settings.save}
          </button>
        </div>
      </div>
    </div>
  );
};
