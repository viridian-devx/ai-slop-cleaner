import {
  ApiConfig,
  CleanMode,
  CleanerResult,
  CustomRule,
  GrammarMode,
  GrammarResult,
  Intensity,
  Language,
  ProviderPreset,
  RewriteResult,
  RewriteStyle,
} from './types';
import {
  buildCleanerSystemPrompt,
  buildGrammarSystemPrompt,
  buildHumanizerSystemPrompt,
  buildUserPrompt,
} from './prompts';
import { parseCleanerJson, parseGrammarJson, parseHumanizerJson, parsePromptLintJson } from './jsonParser';
import {
  buildSystemPrompt as buildPromptLintSystemPrompt,
  buildUserPrompt as buildPromptLintUserPrompt,
} from './promptlint/prompts';
import type {
  AttachmentExecMode,
  ConstraintStrictness,
  DiagnosisResult as PromptDiagnosisResult,
  PromptAttachment,
  Scenario as PromptScenario,
} from './promptlint/types';
import { computeSlopScore, computeTextMetrics } from './metrics';
import { analyzeTextLocal } from './analyzer';
import { scanSlopRules } from './slopRules';
import { ensureProseParagraphs } from './localCleaner';

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    suggestedModels: ['qwen2.5:7b', 'qwen3:8b', 'llama3.2:latest', 'deepseek-r1:8b', 'gemma3:4b'],
    isLocal: true,
    keyRequired: false,
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    baseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    suggestedModels: ['local-model'],
    isLocal: true,
    keyRequired: false,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    isLocal: false,
    keyRequired: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    isLocal: false,
    keyRequired: true,
  },
  {
    id: 'gemini',
    name: 'Gemini API',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    isLocal: false,
    keyRequired: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat-v3-0324:free',
    suggestedModels: ['deepseek/deepseek-chat-v3-0324:free', 'openai/gpt-4o-mini'],
    isLocal: false,
    keyRequired: true,
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    suggestedModels: ['Qwen/Qwen2.5-7B-Instruct', 'deepseek-ai/DeepSeek-V3'],
    isLocal: false,
    keyRequired: true,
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
  choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
}

function extractMessageContent(data: ChatResponseBody): string {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
  }
  return '';
}

type ChatMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >;

async function postChatCompletion(
  config: ApiConfig,
  messages: Array<{ role: string; content: ChatMessageContent }>,
  temperatureOverride?: number,
  signal?: AbortSignal
): Promise<string> {
  const endpoint = `${normalizeBaseUrl(config.baseUrl)}/chat/completions`;
  const payload = {
    model: config.model.trim(),
    messages,
    temperature: temperatureOverride ?? config.temperature ?? 0.25,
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

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const key = config.apiKey.trim();
  if (key) headers.Authorization = `Bearer ${key}`;

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal,
  });

  if (!resp.ok) {
    let detail = resp.statusText;
    try {
      detail = (await resp.text()).slice(0, 260);
    } catch {
      // ignore
    }
    if (resp.status === 401 || resp.status === 403) {
      throw new Error(`HTTP ${resp.status} (Auth failed — verify API Key): ${detail}`);
    }
    if (resp.status === 429) {
      throw new Error(`HTTP 429 (Rate limit exceeded — retry later): ${detail}`);
    }
    throw new Error(`HTTP ${resp.status}: ${detail}`);
  }

  const data = (await resp.json()) as ChatResponseBody;
  const content = extractMessageContent(data);
  if (!content) throw new Error('Model returned an empty response.');
  return content;
}

export async function runCleanerLlm(
  text: string,
  lang: Language,
  mode: CleanMode,
  config: ApiConfig,
  options?: { customRules?: CustomRule[]; whitelist?: string[]; signal?: AbortSignal }
): Promise<CleanerResult> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rawContent = await postChatCompletion(
    config,
    [
      { role: 'system', content: buildCleanerSystemPrompt(lang, mode) },
      { role: 'user', content: buildUserPrompt(text, lang) },
    ],
    undefined,
    options?.signal
  );

  const parsed = parseCleanerJson(rawContent, lang);
  // Deterministic guardrail: prevent LLM from slipping bullet lists into article modes!
  const cleanedText =
    mode === 'skeleton'
      ? parsed.cleaned_text
      : ensureProseParagraphs(parsed.cleaned_text || text, lang);

  const metricsBefore = computeTextMetrics(text, lang);
  const metricsAfter = computeTextMetrics(cleanedText, lang);
  const localMatches = scanSlopRules(text, lang, {
    customRules: options?.customRules,
    whitelist: options?.whitelist,
  });
  const breakdown =
    parsed.issues.length > 0
      ? computeSlopScore([], parsed.issues, metricsBefore).breakdown
      : computeSlopScore(localMatches, [], metricsBefore).breakdown;

  const locatedIssues = parsed.issues.map((issue) => {
    if (!issue.quote) return issue;
    const idx = text.indexOf(issue.quote);
    return idx >= 0 ? { ...issue, start: idx, end: idx + issue.quote.length } : issue;
  });

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    ...parsed,
    cleaned_text: cleanedText,
    issues: locatedIssues,
    engine: 'llm',
    mode,
    language: lang,
    model: config.model.trim(),
    latencyMs: Math.max(1, Math.round(ended - started)),
    category_breakdown: breakdown,
    metrics_before: metricsBefore,
    metrics_after: metricsAfter,
  };
}

export async function runHumanizerLlm(
  text: string,
  lang: Language,
  style: RewriteStyle,
  intensity: Intensity,
  config: ApiConfig,
  signal?: AbortSignal
): Promise<RewriteResult> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // Slightly warmer temperature helps break repetitive phrasing
  const temp = intensity === 'deep' ? 0.65 : intensity === 'balanced' ? 0.45 : 0.25;
  const rawContent = await postChatCompletion(
    config,
    [
      { role: 'system', content: buildHumanizerSystemPrompt(lang, style, intensity) },
      { role: 'user', content: buildUserPrompt(text, lang) },
    ],
    temp,
    signal
  );

  const parsed = parseHumanizerJson(rawContent, lang);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    ...parsed,
    engine: 'llm',
    style,
    intensity,
    language: lang,
    model: config.model.trim(),
    latencyMs: Math.max(1, Math.round(ended - started)),
    metrics_before: analyzeTextLocal(text, lang),
    metrics_after: analyzeTextLocal(parsed.rewritten_text, lang),
  };
}

export async function runGrammarLlm(
  text: string,
  lang: Language,
  mode: GrammarMode,
  config: ApiConfig,
  signal?: AbortSignal
): Promise<GrammarResult> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rawContent = await postChatCompletion(
    config,
    [
      { role: 'system', content: buildGrammarSystemPrompt(lang, mode) },
      { role: 'user', content: buildUserPrompt(text, lang) },
    ],
    0.1,
    signal
  );

  const parsed = parseGrammarJson(rawContent, lang, text);
  const located = parsed.issues
    .filter((i) => (mode === 'strict' ? i.severity !== 'style' : true))
    .map((issue) => {
      if (!issue.original) return issue;
      const idx = text.indexOf(issue.original);
      return idx >= 0 ? { ...issue, start: idx, end: idx + issue.original.length } : issue;
    });

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    ...parsed,
    issues: located,
    engine: 'llm',
    mode,
    language: lang,
    model: config.model.trim(),
    latencyMs: Math.max(1, Math.round(ended - started)),
  };
}

export async function runPromptLintLlm(
  text: string,
  lang: Language,
  scenario: PromptScenario,
  config: ApiConfig,
  signal?: AbortSignal,
  options?: {
    strictness?: ConstraintStrictness;
    attachments?: PromptAttachment[];
    execMode?: AttachmentExecMode;
    sendImages?: boolean;
  }
): Promise<{ result: PromptDiagnosisResult; latencyMs: number; model: string; visionFallback?: boolean }> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const promptOpts = {
    strictness: options?.strictness,
    attachments: options?.attachments,
    execMode: options?.execMode,
  };
  const systemText = buildPromptLintSystemPrompt(scenario, lang, promptOpts);
  const userText = buildPromptLintUserPrompt(text, scenario, lang, promptOpts);
  const imageAtts =
    options?.sendImages !== false
      ? (options?.attachments ?? []).filter((a) => a.kind === 'image' && Boolean(a.previewDataUrl))
      : [];

  let rawContent: string;
  let visionFallback = false;

  if (imageAtts.length > 0) {
    const multimodalContent: ChatMessageContent = [
      { type: 'text', text: userText },
      ...imageAtts.slice(0, 6).map((img) => ({
        type: 'image_url' as const,
        image_url: { url: img.previewDataUrl! },
      })),
    ];
    try {
      rawContent = await postChatCompletion(
        config,
        [
          { role: 'system', content: systemText },
          { role: 'user', content: multimodalContent },
        ],
        0.2,
        signal
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        !signal?.aborted &&
        /HTTP 4(?:00|15|22)|image|vision|multimodal|content.*array|expected string|unsupported/i.test(msg)
      ) {
        visionFallback = true;
        rawContent = await postChatCompletion(
          config,
          [
            { role: 'system', content: systemText },
            { role: 'user', content: userText },
          ],
          0.2,
          signal
        );
      } else {
        throw err;
      }
    }
  } else {
    rawContent = await postChatCompletion(
      config,
      [
        { role: 'system', content: systemText },
        { role: 'user', content: userText },
      ],
      0.2,
      signal
    );
  }

  const result = parsePromptLintJson(rawContent, lang);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    result: {
      ...result,
      constraint_strictness: options?.strictness ?? result.constraint_strictness,
      ...(options?.attachments?.length
        ? { attachment_exec_mode: options?.execMode ?? 'confirm_first' }
        : {}),
    },
    latencyMs: Math.max(1, Math.round(ended - started)),
    model: config.model.trim(),
    ...(visionFallback ? { visionFallback: true } : {}),
  };
}

export async function listOllamaModels(baseUrl = 'http://localhost:11434/v1'): Promise<string[]> {
  let origin = 'http://localhost:11434';
  try {
    origin = new URL(baseUrl).origin;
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

export async function testEndpointConnection(
  config: ApiConfig
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const reply = await postChatCompletion(config, [
      { role: 'system', content: 'Respond with exactly: OK' },
      { role: 'user', content: 'ping' },
    ], 0);
    const latencyMs = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started)
    );
    return { ok: true, latencyMs, message: reply.trim().slice(0, 60) || 'OK' };
  } catch (err) {
    const latencyMs = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started)
    );
    return { ok: false, latencyMs, message: err instanceof Error ? err.message : String(err) };
  }
}
