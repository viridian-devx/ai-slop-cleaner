import {
  CleanerResult,
  Language,
  SLOP_CATEGORIES,
  SlopCategory,
  SlopIssue,
  SlopSeverity,
} from './types';
import { getWaterRatioLabel } from './metrics';

const VALID_CATEGORIES = new Set<string>(SLOP_CATEGORIES);

function stripThinkingTags(raw: string): string {
  // Handle reasoning models (DeepSeek-R1, Qwen3, etc.) that emit <think>...</think>
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function stripCodeFences(raw: string): string {
  const fenced = raw.match(/```(?:json|JSON)?\s*([\s\S]*?)\s*```/);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  return raw.replace(/^```(?:json|JSON)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

/**
 * Finds the first balanced JSON object {...} while respecting string literals and escapes.
 */
function extractBalancedObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

function repairTrailingCommas(jsonStr: string): string {
  return jsonStr.replace(/,\s*([}\]])/g, '$1');
}

function normalizeCategory(value: unknown): SlopCategory {
  if (typeof value === 'string' && VALID_CATEGORIES.has(value)) {
    return value as SlopCategory;
  }
  return 'empty_claim';
}

function normalizeSeverity(value: unknown): SlopSeverity {
  if (value === 1 || value === 2 || value === 3) return value;
  if (typeof value === 'number') {
    if (value >= 3) return 3;
    if (value <= 1) return 1;
    return 2;
  }
  return 2;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter(Boolean);
}

/**
 * Fault-tolerant JSON parser for LLM responses.
 * Handles <think> blocks, markdown fences, leading/trailing chatter, and trailing commas,
 * then strictly normalizes and clamps fields into CleanerResult.
 */
export function parseCleanerJson(rawOutput: string, lang: Language): CleanerResult {
  const withoutThink = stripThinkingTags(rawOutput);
  const withoutFences = stripCodeFences(withoutThink);

  const candidates = [
    withoutFences,
    extractBalancedObject(withoutFences) ?? '',
    repairTrailingCommas(extractBalancedObject(withoutFences) ?? ''),
  ].filter(Boolean);

  let parsed: Record<string, unknown> | null = null;
  let lastError: unknown;

  for (const candidate of candidates) {
    try {
      const value = JSON.parse(candidate);
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        parsed = value as Record<string, unknown>;
        break;
      }
    } catch (err) {
      lastError = err;
      try {
        const value = JSON.parse(repairTrailingCommas(candidate));
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          parsed = value as Record<string, unknown>;
          break;
        }
      } catch (err2) {
        lastError = err2;
      }
    }
  }

  if (!parsed) {
    const preview = withoutThink.slice(0, 220).replace(/\s+/g, ' ');
    throw new Error(
      lang === 'zh'
        ? `模型未返回合法 JSON（${lastError instanceof Error ? lastError.message : '解析失败'}）。响应片段：${preview}`
        : `Model did not return valid JSON (${lastError instanceof Error ? lastError.message : 'parse error'}). Snippet: ${preview}`
    );
  }

  const scoreRaw = Number(parsed.slop_score);
  const slop_score = Number.isFinite(scoreRaw)
    ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
    : 50;

  const water_ratio_label =
    typeof parsed.water_ratio_label === 'string' && parsed.water_ratio_label.trim()
      ? parsed.water_ratio_label.trim()
      : getWaterRatioLabel(slop_score, lang);

  const cleaned_text =
    typeof parsed.cleaned_text === 'string' ? parsed.cleaned_text.trim() : '';

  const rawSkeleton =
    parsed.skeleton && typeof parsed.skeleton === 'object'
      ? (parsed.skeleton as Record<string, unknown>)
      : {};

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  const issues: SlopIssue[] = rawIssues
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it, idx) => ({
      id: typeof it.id === 'string' && it.id ? it.id : `llm-${idx}`,
      category: normalizeCategory(it.category),
      severity: normalizeSeverity(it.severity),
      quote: typeof it.quote === 'string' ? it.quote.trim() : '',
      reason: typeof it.reason === 'string' ? it.reason.trim() : '',
      source: 'llm' as const,
    }))
    .filter((it) => it.quote.length > 0 || it.reason.length > 0);

  const follow_up_questions = toStringArray(parsed.follow_up_questions);

  return {
    slop_score,
    water_ratio_label,
    cleaned_text,
    skeleton: {
      core_conclusion:
        typeof rawSkeleton.core_conclusion === 'string'
          ? rawSkeleton.core_conclusion.trim()
          : '',
      key_facts: toStringArray(rawSkeleton.key_facts),
      assumptions_or_gaps: toStringArray(rawSkeleton.assumptions_or_gaps),
    },
    issues,
    follow_up_questions: follow_up_questions.length > 0 ? follow_up_questions : undefined,
    engine: 'llm',
    language: lang,
  };
}
