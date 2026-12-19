import {
  CleanMode,
  CleanerResult,
  CustomRule,
  Language,
  RuleMatch,
  SlopIssue,
  Strictness,
} from './types';
import { scanSlopRules } from './slopRules';
import {
  computeSlopScore,
  computeTextMetrics,
  countConcreteSignals,
  detectRepetitions,
  detectStructuralTells,
  getWaterRatioLabel,
  splitSentences,
} from './metrics';

export interface LocalCleanOptions {
  mode: CleanMode;
  strictness: Strictness;
  customRules?: CustomRule[];
  whitelist?: string[];
  ignoredRuleIds?: Set<string>;
}

const STRICTNESS_RANK: Record<Strictness, number> = {
  gentle: 1,
  balanced: 2,
  ruthless: 3,
};

function shouldStrip(match: RuleMatch, strictness: Strictness): boolean {
  if (match.stripMode === 'keep_flag') return false;
  const required = match.stripAt ?? 'balanced';
  return STRICTNESS_RANK[strictness] >= STRICTNESS_RANK[required];
}

function capitalizeFirstEn(text: string): string {
  return text.replace(/(^|[.!?]\s+|\n+)([a-z])/g, (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);
}

function polishWhitespace(text: string, lang: Language): string {
  let out = text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n');

  if (lang === 'zh') {
    out = out
      .replace(/[，,]{2,}/g, '，')
      .replace(/^[，,、；;：:\s]+/gm, '')
      .replace(/([。！？])\s*[，,、；;]+/g, '$1')
      .replace(/，\s*。/g, '。')
      .replace(/^\s*[-*•]\s*$/gm, '');
  } else {
    out = out
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/[,;]{2,}/g, ',')
      .replace(/^[,;:\s]+/gm, '')
      .replace(/([.!?])\s*[,;]+/g, '$1')
      .replace(/^\s*[-*•]\s*$/gm, '');
    out = capitalizeFirstEn(out);
  }

  return out
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Strips slop spans according to strictness while preserving structure, numbers, and factual sentences.
 */
function applyRuleStripping(
  text: string,
  matches: RuleMatch[],
  strictness: Strictness,
  lang: Language
): string {
  // Identify sentences that should be removed completely (sycophantic openers/closers)
  const dropRanges: Array<{ start: number; end: number }> = [];
  const replacements: Array<{ start: number; end: number; replacement: string }> = [];

  for (const m of matches) {
    if (!shouldStrip(m, strictness)) continue;
    if (m.stripMode === 'sentence') {
      // Expand cautiously only to the surrounding punctuation/line boundary
      const sentEndChars = lang === 'zh' ? /[。！？\n]/ : /[.!?\n]/;
      let s = m.start;
      let e = m.end;
      while (s > 0 && !sentEndChars.test(text[s - 1])) s -= 1;
      // Do NOT expand past the end of the current sentence if the match already consumed terminal punctuation
      const trimmedEnd = text.slice(s, e).trimEnd();
      const alreadyEndsSentence =
        trimmedEnd.length > 0 && sentEndChars.test(trimmedEnd[trimmedEnd.length - 1]);
      if (!alreadyEndsSentence) {
        while (e < text.length && !sentEndChars.test(text[e])) e += 1;
        if (e < text.length && text[e] !== '\n') e += 1;
      }
      // Only remove the whole sentence if the match itself covers a large portion (>= 40%)
      // or the sentence has zero concrete numbers/metrics.
      const slice = text.slice(s, e);
      if (m.quote.length / Math.max(1, slice.trim().length) >= 0.35 || countConcreteSignals(slice) === 0) {
        dropRanges.push({ start: s, end: e });
      } else {
        replacements.push({ start: m.start, end: m.end, replacement: m.replacement ?? '' });
      }
    } else {
      replacements.push({ start: m.start, end: m.end, replacement: m.replacement ?? '' });
    }
  }

  // Merge operations back-to-front so indices stay stable
  const ops: Array<{ start: number; end: number; replacement: string }> = [
    ...dropRanges.map((r) => ({ ...r, replacement: '' })),
    ...replacements,
  ].sort((a, b) => a.start - b.start || b.end - a.end);

  const merged: Array<{ start: number; end: number; replacement: string }> = [];
  for (const op of ops) {
    const prev = merged[merged.length - 1];
    if (!prev || op.start >= prev.end) {
      merged.push(op);
    } else if (op.end > prev.end) {
      prev.end = op.end;
      prev.replacement = '';
    }
  }

  let result = text;
  for (let i = merged.length - 1; i >= 0; i--) {
    const op = merged[i];
    result = result.slice(0, op.start) + op.replacement + result.slice(op.end);
  }

  return polishWhitespace(result, lang);
}

/**
 * Removes repeated sentences flagged by the algorithmic Jaccard repetition detector.
 */
function stripRepeatedSentences(text: string, repIssues: SlopIssue[]): string {
  let out = text;
  const targets = repIssues
    .filter((i) => typeof i.start === 'number' && typeof i.end === 'number')
    .sort((a, b) => (b.start ?? 0) - (a.start ?? 0));

  for (const item of targets) {
    const start = item.start!;
    const end = item.end!;
    if (out.slice(start, end) === item.quote || out.slice(start, end).startsWith(item.quote)) {
      out = out.slice(0, start) + out.slice(end);
    }
  }
  return out;
}

function stripBoldLeadFormatting(text: string): string {
  return text.replace(/^\s*(?:[-*•]|\d+[.)、])\s+\*\*([^*]{1,40})\*\*\s*[:：]\s*/gm, '- $1: ');
}

function extractSkeleton(
  originalText: string,
  cleanedText: string,
  issues: SlopIssue[],
  lang: Language
): {
  core_conclusion: string;
  key_facts: string[];
  assumptions_or_gaps: string[];
  follow_up_questions: string[];
} {
  const sentences = splitSentences(cleanedText || originalText, lang);

  // Score sentences by concrete signal density + low slop density
  const scored = sentences.map((s, idx) => {
    const signals = countConcreteSignals(s);
    const hasActionVerb =
      lang === 'zh'
        ? /(?:完成|上线|修复|降低|提升|增长|延迟|风险|建议|决定|需要|计划|负责|导致)/.test(s)
        : /\b(?:shipped|launched|fixed|reduced|increased|blocked|recommend|decide|risk|plan|deadline|caused|requires|must|should)\b/i.test(s);
    const issuePenalty = issues.filter((i) => i.quote && s.includes(i.quote)).length * 2;
    const positionBonus = idx === 0 ? 1.5 : idx === sentences.length - 1 ? 0.5 : 0;
    return {
      text: s.replace(/^[-*•]\s*/, '').trim(),
      signals,
      score: signals * 3 + (hasActionVerb ? 2 : 0) + positionBonus - issuePenalty,
      idx,
    };
  });

  const bestConclusion =
    [...scored].sort((a, b) => b.score - a.score)[0]?.text ??
    (lang === 'zh' ? '原文未提供明确可执行的结论。' : 'No clear actionable conclusion detected.');

  const keyFacts = scored
    .filter((s) => s.signals > 0 && s.text !== bestConclusion)
    .sort((a, b) => b.signals - a.signals || a.idx - b.idx)
    .slice(0, 6)
    .map((s) => s.text);

  if (keyFacts.length === 0) {
    // Fallback to top non-empty claim sentences marked cautiously
    const fallback = scored
      .filter((s) => s.text !== bestConclusion && s.text.length >= 12)
      .slice(0, 3)
      .map((s) => s.text);
    if (fallback.length > 0) {
      keyFacts.push(...fallback);
    }
  }

  const gapSet = new Set<string>();
  const emptyIssues = issues.filter((i) => i.category === 'empty_claim' || i.category === 'hedging');

  for (const issue of emptyIssues.slice(0, 5)) {
    if (lang === 'zh') {
      gapSet.add(`「${issue.quote}」：${issue.reason}`);
    } else {
      gapSet.add(`"${issue.quote}": ${issue.reason}`);
    }
  }

  if (countConcreteSignals(originalText) === 0 && originalText.trim().length > 40) {
    gapSet.add(
      lang === 'zh'
        ? '全文未出现任何具体数字、百分比、日期或可验证来源，断言缺乏量化基线。'
        : 'No concrete numbers, percentages, dates, or external citations appear anywhere in the text.'
    );
  }

  const followUps: string[] = [];
  if (countConcreteSignals(originalText) === 0) {
    followUps.push(
      lang === 'zh'
        ? '能补充具体的对比基线、量化指标（如 %/金额/工时）或时间节点吗？'
        : 'What baseline numbers, measured deltas (%, cost, hours), or deadlines back these claims?'
    );
  }
  if (issues.some((i) => i.category === 'hedging')) {
    followUps.push(
      lang === 'zh'
        ? '在什么明确条件下应该选方案 A，什么条件下选方案 B？'
        : 'What explicit threshold or constraint decides between option A and option B?'
    );
  }
  if (issues.some((i) => i.category === 'empty_claim')) {
    followUps.push(
      lang === 'zh'
        ? '把黑话/大词换成具体的动作、负责人和验收标准分别是什么？'
        : 'Who owns the next concrete action, and what measurable criterion defines success?'
    );
  }

  return {
    core_conclusion: bestConclusion,
    key_facts: keyFacts,
    assumptions_or_gaps: Array.from(gapSet).slice(0, 6),
    follow_up_questions: followUps,
  };
}

function formatByMode(
  cleanedBase: string,
  skeleton: ReturnType<typeof extractSkeleton>,
  mode: CleanMode,
  lang: Language
): string {
  if (mode === 'skeleton') {
    const facts =
      skeleton.key_facts.length > 0
        ? skeleton.key_facts.map((f) => `- ${f}`).join('\n')
        : lang === 'zh'
          ? '- （未检测到可证伪的具体事实）'
          : '- (No verifiable concrete facts detected)';
    const gaps =
      skeleton.assumptions_or_gaps.length > 0
        ? skeleton.assumptions_or_gaps.map((g) => `- ${g}`).join('\n')
        : lang === 'zh'
          ? '- （暂未标记明显漏洞）'
          : '- (No major evidence gaps flagged)';

    return lang === 'zh'
      ? `## 核心结论\n${skeleton.core_conclusion}\n\n## 支撑事实\n${facts}\n\n## 隐含假设与缺口\n${gaps}`
      : `## Core Conclusion\n${skeleton.core_conclusion}\n\n## Verifiable Facts\n${facts}\n\n## Assumptions & Evidence Gaps\n${gaps}`;
  }

  if (mode === 'bullet_brief') {
    const bullets = [
      skeleton.core_conclusion,
      ...skeleton.key_facts.slice(0, 2),
      skeleton.assumptions_or_gaps[0]
        ? lang === 'zh'
          ? `风险/缺口：${skeleton.assumptions_or_gaps[0]}`
          : `Gap/Risk: ${skeleton.assumptions_or_gaps[0]}`
        : '',
    ].filter(Boolean);
    return bullets.map((b) => `- ${b}`).join('\n');
  }

  if (mode === 'humanize') {
    // Drop bold-label scaffolding and soften overly formal connectors
    let humanized = stripBoldLeadFormatting(cleanedBase);
    if (lang === 'zh') {
      humanized = humanized
        .replace(/进行(?:了)?(?:深入|全面|系统)?(?:分析|评估|梳理|优化)/g, '分析并优化')
        .replace(/能够有效地?/g, '能')
        .replace(/——/g, '，');
    } else {
      humanized = humanized
        .replace(/\bin order to\b/gi, 'to')
        .replace(/\bdue to the fact that\b/gi, 'because')
        .replace(/\bat this point in time\b/gi, 'now')
        .replace(/\butiliz(?:e|es|ed|ing)\b/gi, 'use')
        .replace(/\s*—\s*/g, ', ');
    }
    return polishWhitespace(humanized, lang);
  }

  return cleanedBase;
}

/**
 * Zero-API, 100% offline deterministic cleaning engine.
 * Runs in milliseconds without any network call or LLM key.
 */
export function runLocalCleaner(
  text: string,
  lang: Language,
  options: LocalCleanOptions
): CleanerResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { mode, strictness, customRules, whitelist, ignoredRuleIds } = options;

  const rawMatches = scanSlopRules(text, lang, { customRules, whitelist });
  const matches = ignoredRuleIds?.size
    ? rawMatches.filter((m) => !ignoredRuleIds?.has(m.id) && !ignoredRuleIds?.has(m.ruleId))
    : rawMatches;

  const metricsBefore = computeTextMetrics(text, lang);
  const repetitions = detectRepetitions(text, lang);
  const structuralTells = detectStructuralTells(metricsBefore, lang);
  const extraIssues = [...repetitions, ...structuralTells].filter(
    (item) => !ignoredRuleIds?.has(item.id)
  );

  const { score, breakdown } = computeSlopScore(matches, extraIssues, metricsBefore);

  const ruleIssues: SlopIssue[] = matches.map((m) => ({
    id: m.id,
    category: m.category,
    severity: m.severity,
    quote: m.quote,
    reason: m.reason,
    start: m.start,
    end: m.end,
    replacement: m.replacement,
    source: 'rule',
  }));

  const issues = [...ruleIssues, ...extraIssues].sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    return (a.start ?? Number.MAX_SAFE_INTEGER) - (b.start ?? Number.MAX_SAFE_INTEGER);
  });

  // Apply cleaning pipeline
  let cleanedBase = text;
  if (strictness !== 'gentle' && repetitions.length > 0) {
    const activeReps = repetitions.filter((r) => !ignoredRuleIds?.has(r.id));
    cleanedBase = stripRepeatedSentences(cleanedBase, activeReps);
    // Re-scan after removing repeated sentences so indices match accurately
    const rescan = scanSlopRules(cleanedBase, lang, { customRules, whitelist }).filter(
      (m) => !ignoredRuleIds?.has(m.id) && !ignoredRuleIds?.has(m.ruleId)
    );
    cleanedBase = applyRuleStripping(cleanedBase, rescan, strictness, lang);
  } else {
    cleanedBase = applyRuleStripping(cleanedBase, matches, strictness, lang);
  }

  const skeleton = extractSkeleton(text, cleanedBase, issues, lang);
  const cleanedText = formatByMode(cleanedBase, skeleton, mode, lang);
  const metricsAfter = computeTextMetrics(cleanedText, lang);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    slop_score: score,
    water_ratio_label: getWaterRatioLabel(score, lang),
    cleaned_text: cleanedText || text.trim(),
    skeleton: {
      core_conclusion: skeleton.core_conclusion,
      key_facts: skeleton.key_facts,
      assumptions_or_gaps: skeleton.assumptions_or_gaps,
    },
    issues,
    engine: 'local',
    mode,
    strictness,
    language: lang,
    latencyMs: Math.max(1, Math.round(ended - started)),
    category_breakdown: breakdown,
    metrics_before: metricsBefore,
    metrics_after: metricsAfter,
    follow_up_questions: skeleton.follow_up_questions,
  };
}
