import {
  ApiConfig,
  CleanMode,
  CleanerResult,
  CustomRule,
  Language,
  ProviderPreset,
  Strictness,
} from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompts';
import { parseCleanerJson } from './jsonParser';
import {
  computeSlopScore,
  computeTextMetrics,
} from './metrics';
import { scanSlopRules } from './slopRules';

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'ollama',
    name: 'Ollama (Local Offline)',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    suggestedModels: ['qwen2.5:7b', 'qwen3:8b', 'llama3.2:latest', 'deepseek-r1:8b', 'gemma3:4b'],
    isLocal: true,
    keyRequired: false,
    docsUrl: 'https://ollama.com/',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (Local)',
    baseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    suggestedModels: ['local-model'],
    isLocal: true,
    keyRequired: false,
    docsUrl: 'https://lmstudio.ai/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    isLocal: false,
    keyRequired: true,
    docsUrl: 'https://platform.deepseek.com/',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    isLocal: false,
    keyRequired: true,
    docsUrl: 'https://platform.openai.com/',
  },
  {
    id: 'gemini',
    name: 'Gemini (OpenAI-compat)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    isLocal: false,
    keyRequired: true,
    docsUrl: 'https://aistudio.google.com/',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat-v3-0324:free',
    suggestedModels: ['deepseek/deepseek-chat-v3-0324:free', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku'],
    isLocal: false,
    keyRequired: true,
    docsUrl: 'https://openrouter.ai/',
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow (硅基流动)',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    suggestedModels: ['Qwen/Qwen2.5-7B-Instruct', 'deepseek-ai/DeepSeek-V3', 'Qwen/Qwen3-8B'],
    isLocal: false,
    keyRequired: true,
    docsUrl: 'https://cloud.siliconflow.cn/',
  },
  {
    id: 'custom',
    name: 'Custom Endpoint',
    baseUrl: 'http://localhost:8000/v1',
    defaultModel: '',
    suggestedModels: [],
    isLocal: false,
    keyRequired: false,
  },
];

/**
 * Detects whether the app is running inside the Tauri v2 desktop shell.
 * Inside Tauri, requests route through the native Rust proxy command to eliminate WebView CORS errors.
 */
export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__)
  );
}

export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function isLocalEndpoint(baseUrl: string): boolean {
  try {
    const u = new URL(baseUrl);
    return (
      u.hostname === 'localhost' ||
      u.hostname === '127.0.0.1' ||
      u.hostname === '[::1]' ||
      u.hostname.endsWith('.local')
    );
  } catch {
    return false;
  }
}

export function canUseLlmConfig(config: ApiConfig): boolean {
  if (!config.baseUrl.trim() || !config.model.trim()) return false;
  if (isLocalEndpoint(config.baseUrl)) return true;
  return config.apiKey.trim().length > 0;
}

interface ChatResponseBody {
  choices?: Array<{
    message?: {
      content?: string | Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string } | string;
}

function extractMessageContent(data: ChatResponseBody): string {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('');
  }
  return '';
}

async function postChatCompletion(
  config: ApiConfig,
  messages: Array<{ role: string; content: string }>,
  signal?: AbortSignal
): Promise<string> {
  const endpoint = `${normalizeBaseUrl(config.baseUrl)}/chat/completions`;
  const payload = {
    model: config.model.trim(),
    messages,
    temperature: config.temperature ?? 0.2,
    max_tokens: config.maxTokens ?? 2048,
  };

  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const rawText = await invoke<string>('llm_chat_completion', {
      endpoint,
      apiKey: config.apiKey.trim() || null,
      bodyJson: JSON.stringify(payload),
      timeoutSecs: 90,
    });
    const parsed = JSON.parse(rawText) as ChatResponseBody;
    const content = extractMessageContent(parsed);
    if (!content) throw new Error('Empty model response from endpoint.');
    return content;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const key = config.apiKey.trim();
  if (key) {
    headers.Authorization = `Bearer ${key}`;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal,
  });

  if (!resp.ok) {
    let detail = '';
    try {
      const errBody = await resp.text();
      detail = errBody.slice(0, 260);
    } catch {
      detail = resp.statusText;
    }
    throw new Error(`HTTP ${resp.status}: ${detail}`);
  }

  const data = (await resp.json()) as ChatResponseBody;
  const content = extractMessageContent(data);
  if (!content) {
    throw new Error('Model returned an empty response.');
  }
  return content;
}

export async function runLlmCleaner(
  text: string,
  lang: Language,
  mode: CleanMode,
  strictness: Strictness,
  config: ApiConfig,
  options?: { signal?: AbortSignal; customRules?: CustomRule[]; whitelist?: string[] }
): Promise<CleanerResult> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const systemPrompt = buildSystemPrompt(lang, mode, strictness);
  const userPrompt = buildUserPrompt(text, lang);

  const rawContent = await postChatCompletion(
    config,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    options?.signal
  );

  const result = parseCleanerJson(rawContent, lang);
  const metricsBefore = computeTextMetrics(text, lang);
  const metricsAfter = computeTextMetrics(result.cleaned_text || text, lang);

  // Compute category breakdown combining LLM issues so the radar/bars stay populated
  const localMatches = scanSlopRules(text, lang, {
    customRules: options?.customRules,
    whitelist: options?.whitelist,
  });
  const breakdownSource =
    result.issues.length > 0
      ? computeSlopScore([], result.issues, metricsBefore).breakdown
      : computeSlopScore(localMatches, [], metricsBefore).breakdown;

  // Match quotes back to character offsets in source for jump-to-highlight
  const locatedIssues = result.issues.map((issue) => {
    if (!issue.quote) return issue;
    const idx = text.indexOf(issue.quote);
    if (idx >= 0) {
      return { ...issue, start: idx, end: idx + issue.quote.length };
    }
    return issue;
  });

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    ...result,
    issues: locatedIssues,
    engine: 'llm',
    mode,
    strictness,
    language: lang,
    model: config.model.trim(),
    latencyMs: Math.max(1, Math.round(ended - started)),
    category_breakdown: breakdownSource,
    metrics_before: metricsBefore,
    metrics_after: metricsAfter,
  };
}

/**
 * Fetches installed Ollama models from /api/tags (via Rust proxy in Tauri or fetch in browser).
 */
export async function listOllamaModels(baseUrl = 'http://localhost:11434/v1'): Promise<string[]> {
  let origin = 'http://localhost:11434';
  try {
    const parsed = new URL(baseUrl);
    origin = parsed.origin;
  } catch {
    // keep default
  }
  const tagsUrl = `${origin}/api/tags`;

  let jsonText = '';
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    jsonText = await invoke<string>('ollama_list_models', { url: tagsUrl });
  } else {
    const resp = await fetch(tagsUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} at ${tagsUrl}`);
    jsonText = await resp.text();
  }

  const data = JSON.parse(jsonText) as { models?: Array<{ name?: string }> };
  return (data.models ?? []).map((m) => m.name ?? '').filter(Boolean);
}

/**
 * Probes connectivity & latency to the configured OpenAI-compatible endpoint.
 */
export async function testEndpointConnection(
  config: ApiConfig
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const reply = await postChatCompletion(config, [
      { role: 'system', content: 'Respond with exactly: OK' },
      { role: 'user', content: 'ping' },
    ]);
    const latencyMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    return {
      ok: true,
      latencyMs,
      message: reply.trim().slice(0, 60) || 'OK',
    };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      latencyMs,
      message: msg,
    };
  }
}
