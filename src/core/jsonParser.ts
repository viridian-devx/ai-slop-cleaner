import {
  CleanerResult,
  GRAMMAR_CATEGORIES,
  GrammarCategory,
  GrammarIssue,
  GrammarResult,
  GrammarSeverity,
  Language,
  RewriteResult,
  SLOP_CATEGORIES,
  SlopCategory,
  SlopIssue,
  SlopSeverity,
} from './types';
import { getWaterRatioLabel } from './metrics';
import type {
  DiagnosisResult as PromptDiagnosisResult,
  IssueType as PromptIssueType,
  PromptIssue,
  RequirementAnalysis,
  RequirementMetric,
  SuspectedTypo,
} from './promptlint/types';

const VALID_SLOP_CATS = new Set<string>(SLOP_CATEGORIES);
const VALID_GRAMMAR_CATS = new Set<string>(GRAMMAR_CATEGORIES);
const VALID_GRAMMAR_SEVS = new Set<string>(['error', 'warning', 'style']);
const VALID_PROMPT_TYPES = new Set<string>([
  'vague_term',
  'redundant_fluff',
  'missing_constraint',
  'missing_format',
  'conflict',
]);

function stripThinkingTags(raw: string): string {
  // Handle closed <think>...</think> and leading unclosed <think>... without corrupting JSON content
  const closedStripped = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return closedStripped.replace(/^\s*<think>(?:(?!<\/think>)[\s\S])*$/i, '').trim();
}

function stripCodeFences(raw: string): string {
  const fenced = raw.match(/```(?:json|JSON)?\s*([\s\S]*?)\s*```/);
  if (fenced?.[1]) return fenced[1].trim();
  return raw.replace(/^```(?:json|JSON)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

function extractBalancedObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function repairTrailingCommas(s: string): string {
  return s.replace(/,\s*([}\]])/g, '$1');
}

function parseJsonObject(rawOutput: string, lang: Language): Record<string, unknown> {
  const withoutThink = stripThinkingTags(rawOutput);
  const withoutFences = stripCodeFences(withoutThink);
  const balanced = extractBalancedObject(withoutFences) ?? '';

  const candidates = [withoutFences, balanced, repairTrailingCommas(balanced)].filter(Boolean);
  let lastErr: unknown;

  for (const candidate of candidates) {
    try {
      const value = JSON.parse(candidate);
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return value as Record<string, unknown>;
      }
    } catch (err) {
      lastErr = err;
      try {
        const value = JSON.parse(repairTrailingCommas(candidate));
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          return value as Record<string, unknown>;
        }
      } catch (err2) {
        lastErr = err2;
      }
    }
  }

  const preview = withoutThink.slice(0, 200).replace(/\s+/g, ' ');
  throw new Error(
    lang === 'zh'
      ? `模型未返回合法 JSON（${lastErr instanceof Error ? lastErr.message : '解析失败'}）。片段：${preview}`
      : `Model did not return valid JSON (${lastErr instanceof Error ? lastErr.message : 'parse error'}). Snippet: ${preview}`
  );
}

function toStringArray(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (!Array.isArray(value)) return [];
  return value.map((v) => (typeof v === 'string' ? v.trim() : String(v ?? '').trim())).filter(Boolean);
}

export function parseCleanerJson(rawOutput: string, lang: Language): CleanerResult {
  const parsed = parseJsonObject(rawOutput, lang);
  const scoreRaw = Number(parsed.slop_score);
  const slop_score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : 50;
  const water_ratio_label =
    typeof parsed.water_ratio_label === 'string' && parsed.water_ratio_label.trim()
      ? parsed.water_ratio_label.trim()
      : getWaterRatioLabel(slop_score, lang);
  const cleaned_text = typeof parsed.cleaned_text === 'string' ? parsed.cleaned_text.trim() : '';

  const rawSkeleton =
    parsed.skeleton && typeof parsed.skeleton === 'object'
      ? (parsed.skeleton as Record<string, unknown>)
      : {};

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  const issues: SlopIssue[] = rawIssues
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it, idx) => {
      const cat = typeof it.category === 'string' && VALID_SLOP_CATS.has(it.category)
        ? (it.category as SlopCategory)
        : 'empty_claim';
      const sevNum = Number(it.severity);
      const severity: SlopSeverity = sevNum >= 3 ? 3 : sevNum <= 1 ? 1 : 2;
      return {
        id: typeof it.id === 'string' && it.id ? it.id : `llm-${idx}`,
        category: cat,
        severity,
        quote: typeof it.quote === 'string' ? it.quote.trim() : '',
        reason: typeof it.reason === 'string' ? it.reason.trim() : '',
        source: 'llm' as const,
      };
    })
    .filter((it) => it.quote.length > 0 || it.reason.length > 0);

  const followUps = toStringArray(parsed.follow_up_questions);

  return {
    slop_score,
    water_ratio_label,
    cleaned_text,
    skeleton: {
      core_conclusion:
        typeof rawSkeleton.core_conclusion === 'string' ? rawSkeleton.core_conclusion.trim() : '',
      key_facts: toStringArray(rawSkeleton.key_facts),
      assumptions_or_gaps: toStringArray(rawSkeleton.assumptions_or_gaps),
    },
    issues,
    follow_up_questions: followUps.length > 0 ? followUps : undefined,
    engine: 'llm',
    language: lang,
  };
}

export function parseHumanizerJson(rawOutput: string, lang: Language): RewriteResult {
  const parsed = parseJsonObject(rawOutput, lang);
  const rewritten_text = typeof parsed.rewritten_text === 'string' ? parsed.rewritten_text.trim() : '';
  if (!rewritten_text) {
    throw new Error(lang === 'zh' ? '模型未返回 rewritten_text 字段。' : 'Model response missing rewritten_text.');
  }
  return {
    rewritten_text,
    changes_summary: toStringArray(parsed.changes_summary),
    preserved_facts_note:
      typeof parsed.preserved_facts_note === 'string' ? parsed.preserved_facts_note.trim() : '',
    engine: 'llm',
    language: lang,
  };
}

export function parseGrammarJson(rawOutput: string, lang: Language, originalFallback: string): GrammarResult {
  const parsed = parseJsonObject(rawOutput, lang);
  const scoreRaw = Number(parsed.score);
  const score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : 85;
  const corrected_text =
    typeof parsed.corrected_text === 'string' && parsed.corrected_text.trim()
      ? parsed.corrected_text
      : originalFallback;

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  const issues: GrammarIssue[] = rawIssues
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it, idx) => {
      const severity: GrammarSeverity =
        typeof it.severity === 'string' && VALID_GRAMMAR_SEVS.has(it.severity)
          ? (it.severity as GrammarSeverity)
          : 'warning';
      const category: GrammarCategory =
        typeof it.category === 'string' && VALID_GRAMMAR_CATS.has(it.category)
          ? (it.category as GrammarCategory)
          : 'grammar_structure';
      return {
        id: `gl-${idx}`,
        severity,
        category,
        original: typeof it.original === 'string' ? it.original : '',
        corrected: typeof it.corrected === 'string' ? it.corrected : '',
        explanation: typeof it.explanation === 'string' ? it.explanation.trim() : '',
        source: 'llm' as const,
      };
    })
    .filter((it) => it.original.length > 0 || it.explanation.length > 0);

  return {
    score,
    summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
    corrected_text,
    issues,
    engine: 'llm',
    language: lang,
  };
}

export function parsePromptLintJson(rawOutput: string, lang: Language): PromptDiagnosisResult {
  const parsed = parseJsonObject(rawOutput, lang);
  let scoreRaw = Number(parsed.score);
  if (!Number.isFinite(scoreRaw) && typeof parsed.score === 'string') {
    const m = parsed.score.match(/(-?\d+(?:\.\d+)?)/);
    if (m) scoreRaw = Number(m[1]);
  }
  const score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : 60;
  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim()
      : lang === 'zh'
        ? '已完成提示词诊断与重构。'
        : 'Prompt diagnosis completed.';

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  const issues: PromptIssue[] = rawIssues
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it) => ({
      type:
        typeof it.type === 'string' && VALID_PROMPT_TYPES.has(it.type)
          ? (it.type as PromptIssueType)
          : 'vague_term',
      quote: typeof it.quote === 'string' && it.quote.trim() ? it.quote.trim() : null,
      reason: typeof it.reason === 'string' && it.reason.trim() ? it.reason.trim() : '',
      suggestion: typeof it.suggestion === 'string' && it.suggestion.trim() ? it.suggestion.trim() : '',
    }))
    .filter((it) => it.reason.length > 0 || it.suggestion.length > 0);

  const optimized_concise =
    typeof parsed.optimized_concise === 'string' ? parsed.optimized_concise.trim() : '';
  const rawStandard =
    typeof parsed.optimized_standard === 'string' ? parsed.optimized_standard.trim() : '';
  const rawStrict =
    typeof parsed.optimized_strict === 'string' ? parsed.optimized_strict.trim() : '';
  const optimized_standard = rawStandard || rawStrict;
  const optimized_detailed =
    typeof parsed.optimized_detailed === 'string' && parsed.optimized_detailed.trim()
      ? parsed.optimized_detailed.trim()
      : undefined;

  if (!optimized_concise || !optimized_standard) {
    throw new Error(
      lang === 'zh'
        ? '模型未返回 optimized_concise 或 optimized_standard/optimized_strict 字段。'
        : 'Model response missing optimized_concise or optimized_standard/optimized_strict.'
    );
  }

  const detected_inputs = toStringArray(parsed.detected_inputs);
  const detected_outputs = toStringArray(parsed.detected_outputs);
  const suggested_constraints = toStringArray(parsed.suggested_constraints).slice(0, 6);

  let requirements: RequirementAnalysis | undefined;
  if (parsed.requirements && typeof parsed.requirements === 'object' && !Array.isArray(parsed.requirements)) {
    const r = parsed.requirements as Record<string, unknown>;
    const taskType = typeof r.taskType === 'string' && r.taskType.trim()
      ? r.taskType.trim()
      : lang === 'zh'
        ? '通用任务'
        : 'General Task';
    const objective = typeof r.objective === 'string' ? r.objective.trim() : '';
    const steps = toStringArray(r.steps);
    const dimensions = toStringArray(r.dimensions);
    const openQuestions = toStringArray(r.openQuestions);
    const metrics: RequirementMetric[] = (Array.isArray(r.metrics) ? r.metrics : [])
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => ({
        name: typeof m.name === 'string' ? m.name.trim() : '',
        note: typeof m.note === 'string' ? m.note.trim() : '',
      }))
      .filter((m) => m.name.length > 0);
    const suspectedTypos: SuspectedTypo[] = (Array.isArray(r.suspectedTypos) ? r.suspectedTypos : [])
      .filter((tp): tp is Record<string, unknown> => Boolean(tp && typeof tp === 'object'))
      .map((tp) => ({
        quote: typeof tp.quote === 'string' ? tp.quote.trim() : '',
        suggestion: typeof tp.suggestion === 'string' ? tp.suggestion.trim() : '',
        reason: typeof tp.reason === 'string' ? tp.reason.trim() : '',
      }))
      .filter((tp) => tp.quote.length > 0 && tp.suggestion.length > 0);

    if (objective || steps.length || dimensions.length || metrics.length || suspectedTypos.length || openQuestions.length) {
      requirements = {
        taskType,
        objective,
        steps,
        dimensions,
        metrics,
        suspectedTypos,
        openQuestions,
      };
    }
  }

  return {
    score,
    summary,
    issues,
    optimized_concise,
    optimized_strict: optimized_standard,
    optimized_standard,
    ...(optimized_detailed ? { optimized_detailed } : {}),
    ...(detected_inputs.length > 0 ? { detected_inputs } : {}),
    ...(detected_outputs.length > 0 ? { detected_outputs } : {}),
    ...(suggested_constraints.length > 0 ? { suggested_constraints } : {}),
    ...(requirements ? { requirements } : {}),
  };
}
