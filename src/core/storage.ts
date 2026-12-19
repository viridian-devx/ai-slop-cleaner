import { ApiProfile, AppSettings, HistoryEntry, Theme } from './types';
import { PROVIDER_PRESETS } from './llm';

const KEYS = {
  lang: 'asc_lang_v2',
  theme: 'asc_theme_v2',
  settings: 'asc_settings_v2',
  history: 'asc_history_v2',
} as const;

export const MAX_HISTORY_ITEMS = 50;

export function getDefaultProfiles(): ApiProfile[] {
  const ollama = PROVIDER_PRESETS.find((p) => p.id === 'ollama')!;
  const deepseek = PROVIDER_PRESETS.find((p) => p.id === 'deepseek')!;
  return [
    {
      id: 'profile-ollama',
      name: 'Ollama Local',
      presetId: 'ollama',
      config: {
        baseUrl: ollama.baseUrl,
        apiKey: 'ollama',
        model: ollama.defaultModel,
        temperature: 0.2,
        maxTokens: 2048,
      },
    },
    {
      id: 'profile-deepseek',
      name: 'DeepSeek Cloud',
      presetId: 'deepseek',
      config: {
        baseUrl: deepseek.baseUrl,
        apiKey: '',
        model: deepseek.defaultModel,
        temperature: 0.2,
        maxTokens: 2048,
      },
    },
  ];
}

export function getDefaultSettings(): AppSettings {
  const profiles = getDefaultProfiles();
  return {
    profiles,
    activeProfileId: profiles[0].id,
    engineMode: 'auto',
    strictness: 'balanced',
    sessionOnlyKeys: false,
    customRules: [],
    whitelist: [],
  };
}

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const profiles =
      Array.isArray(parsed.profiles) && parsed.profiles.length > 0
        ? parsed.profiles
        : defaults.profiles;
    const activeProfileId = profiles.some((p) => p.id === parsed.activeProfileId)
      ? parsed.activeProfileId!
      : profiles[0].id;
    return {
      profiles,
      activeProfileId,
      engineMode: parsed.engineMode ?? 'auto',
      strictness: parsed.strictness ?? 'balanced',
      sessionOnlyKeys: Boolean(parsed.sessionOnlyKeys),
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
      whitelist: Array.isArray(parsed.whitelist) ? parsed.whitelist : [],
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    const toPersist: AppSettings = settings.sessionOnlyKeys
      ? {
          ...settings,
          profiles: settings.profiles.map((p) => ({
            ...p,
            config: { ...p.config, apiKey: p.presetId === 'ollama' || p.presetId === 'lmstudio' ? p.config.apiKey : '' },
          })),
        }
      : settings;
    localStorage.setItem(KEYS.settings, JSON.stringify(toPersist));
  } catch {
    // ignore
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    // Keep pinned entries first, then newest up to MAX_HISTORY_ITEMS
    const pinned = entries.filter((e) => e.pinned);
    const unpinned = entries.filter((e) => !e.pinned).slice(0, Math.max(0, MAX_HISTORY_ITEMS - pinned.length));
    localStorage.setItem(KEYS.history, JSON.stringify([...pinned, ...unpinned]));
  } catch {
    // ignore quota issues
  }
}
