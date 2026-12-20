import {
  CleanMode,
  CleanerResult,
  CustomRule,
  Language,
  RuleMatch,
  SlopIssue,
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
import {
  hasProtectedToken,
  maskProtectedRegions,
  sanitizeInvisibleChars,
} from './protect';

export interface LocalCleanOptions {
  mode: CleanMode;
  customRules?: CustomRule[];
  whitelist?: string[];
  ignoredRuleIds?: Set<string>;
}

const STRICTNESS_FOR_MODE: Record<CleanMode, 'gentle' | 'balanced' | 'ruthless'> = {
  article: 'balanced',
  concise_article: 'ruthless',
  skeleton: 'ruthless',
};

const STRICTNESS_RANK = { gentle: 1, balanced: 2, ruthless: 3 };

function shouldStrip(match: RuleMatch, strictness: 'gentle' | 'balanced' | 'ruthless'): boolean {
  if (match.stripMode === 'keep_flag') return false;
  const required = match.stripAt ?? 'balanced';
  return STRICTNESS_RANK[strictness] >= STRICTNESS_RANK[required];
}

function capitalizeFirstEn(text: string): string {
  return text.replace(
    /(^|[.!?]\s+|\n+)([a-z])/g,
    (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`
  );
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
      .replace(/[，,、；;]+\s*([。！？])/g, '$1')
      .replace(/^\s*[-*•]\s*$/gm, '');
  } else {
    out = out
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/[,;]{2,}/g, ',')
      .replace(/^[,;:\s]+/gm, '')
      .replace(/([.!?])\s*[,;]+/g, '$1')
      .replace(/[,;]\s*([.!?])/g, '$1')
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
 * Guarantees that `article` and `concise_article` modes read like genuine prose paragraphs
 * instead of bulleted outlines or Markdown headings, while leaving protected code blocks,
 * math blocks, and Markdown tables untouched.
 */
export function ensureProseParagraphs(text: string, lang: Language): string {
  const { masked, restore } = maskProtectedRegions(text);
  const lines = masked.split('\n');
  const blocks: string[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = () => {
    if (bulletBuffer.length === 0) return;
    const joined =
      lang === 'zh'
        ? bulletBuffer.reduce((acc, cur) => {
            if (!acc) return cur;
            const endsPunct = /[。！？；：.,!?;:]$/.test(acc);
            return endsPunct ? `${acc}${cur}` : `${acc}，${cur}`;
          }, '')
        : bulletBuffer.reduce((acc, cur) => {
            if (!acc) return cur;
            const endsPunct = /[.!?;:]$/.test(acc);
            return endsPunct ? `${acc} ${cur}` : `${acc}. ${cur}`;
          }, '');
    blocks.push(joined);
    bulletBuffer = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }
    // Preserve Markdown table lines and standalone protected blocks verbatim
    if (/^\|.*\|$/.test(trimmed) || (hasProtectedToken(trimmed) && /^\uE000AS_PROT_\d+\uE001$/.test(trimmed))) {
      flushBullets();
      blocks.push(rawLine);
      continue;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      flushBullets();
      continue;
    }
    const bulletMatch = trimmed.match(/^(?:[-*•]|\d+[.)、])\s+(.*)$/);
    if (bulletMatch) {
      const cleanedItem = bulletMatch[1]
        .replace(/^\*\*([^*]+)\*\*\s*[:：]\s*/, '$1 — ')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .trim();
      if (cleanedItem) bulletBuffer.push(cleanedItem);
    } else {
      flushBullets();
      blocks.push(trimmed.replace(/\*\*([^*]+)\*\*/g, '$1'));
    }
  }
  flushBullets();

  return restore(polishWhitespace(blocks.join('\n\n'), lang));
}

function applyRuleStripping(
  text: string,
  matches: RuleMatch[],
  strictness: 'gentle' | 'balanced' | 'ruthless',
  lang: Language
): string {
  const dropRanges: Array<{ start: number; end: number }> = [];
  const replacements: Array<{ start: number; end: number; replacement: string }> = [];

  for (const m of matches) {
    if (!shouldStrip(m, strictness)) continue;
    if (m.stripMode === 'sentence') {
      const sentEndChars = lang === 'zh' ? /[。！？\n]/ : /[.!?\n]/;
      const sentBoundary = lang === 'zh' ? /[。！？\n|]/ : /[.!?\n|]/;
      let s = m.start;
      let e = m.end;
      while (s > 0 && !sentBoundary.test(text[s - 1])) s -= 1;
      const trimmedEnd = text.slice(s, e).trimEnd();
      const alreadyEndsSentence =
        trimmedEnd.length > 0 && sentEndChars.test(trimmedEnd[trimmedEnd.length - 1]);
      if (!alreadyEndsSentence) {
        while (e < text.length && !sentEndChars.test(text[e])) e += 1;
        if (e < text.length && text[e] !== '\n') e += 1;
      }
      const slice = text.slice(s, e);
      if (hasProtectedToken(slice) || slice.includes('|')) {
        replacements.push({ start: m.start, end: m.end, replacement: m.replacement ?? '' });
      } else if (
        m.quote.length / Math.max(1, slice.trim().length) >= 0.35 ||
        countConcreteSignals(slice) === 0
      ) {
        dropRanges.push({ start: s, end: e });
      } else {
        replacements.push({ start: m.start, end: m.end, replacement: m.replacement ?? '' });
      }
    } else {
      replacements.push({ start: m.start, end: m.end, replacement: m.replacement ?? '' });
    }
  }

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

function stripRepeatedSentences(text: string, repIssues: SlopIssue[]): string {
  let out = text;
  const targets = repIssues
    .filter((i) => typeof i.start === 'number' && typeof i.end === 'number')
    .sort((a, b) => (b.start ?? 0) - (a.start ?? 0));

  for (const item of targets) {
    const start = item.start!;
    const end = item.end!;
    const slice = out.slice(start, end);
    if (!hasProtectedToken(slice) && (slice === item.quote || slice.startsWith(item.quote))) {
      out = out.slice(0, start) + out.slice(end);
    }
  }
  return out;
}

function tightenParagraphsForConciseMode(text: string, lang: Language): string {
  const paras = text.split(/\n{2,}/);
  const keptParas: string[] = [];

  for (const para of paras) {
    if (hasProtectedToken(para) && /^\uE000AS_PROT_\d+\uE001$/.test(para.trim())) {
      keptParas.push(para);
      continue;
    }
    const sents = splitSentences(para, lang);
    if (sents.length <= 1) {
      keptParas.push(para);
      continue;
    }
    const kept = sents.filter((s) => {
      if (hasProtectedToken(s) || countConcreteSignals(s) > 0) return true;
      const fluffHits = scanSlopRules(s, lang).filter(
        (m) => m.category === 'empty_claim' || m.category === 'opening_closing_fluff'
      ).length;
      return fluffHits < 2;
    });
    if (kept.length > 0) {
      keptParas.push(kept.join(lang === 'zh' ? '' : ' '));
    }
  }

  return polishWhitespace(keptParas.join('\n\n') || text, lang);
}

function extractSkeleton(
  originalText: string,
  cleanedText: string,
  issues: SlopIssue[],
  lang: Language
) {
  const sentences = splitSentences(cleanedText || originalText, lang);

  const scored = sentences.map((s, idx) => {
    const signals = countConcreteSignals(s);
    const hasActionVerb =
      lang === 'zh'
        ? /(?:完成|上线|修复|降低|提升|增长|延迟|风险|建议|决定|需要|计划|负责|导致)/.test(s)
        : /\b(?:shipped|launched|fixed|reduced|increased|blocked|recommend|decide|risk|plan|deadline|caused|requires|must|should)\b/i.test(
            s
          );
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
    const fallback = scored
      .filter((s) => s.text !== bestConclusion && s.text.length >= 12)
      .slice(0, 3)
      .map((s) => s.text);
    keyFacts.push(...fallback);
  }

  const gapSet = new Set<string>();
  const emptyIssues = issues.filter(
    (i) => i.category === 'empty_claim' || i.category === 'hedging'
  );
  for (const issue of emptyIssues.slice(0, 5)) {
    gapSet.add(
      lang === 'zh'
        ? `「${issue.quote}」：${issue.reason}`
        : `"${issue.quote}": ${issue.reason}`
    );
  }

  if (countConcreteSignals(originalText) === 0 && originalText.trim().length > 40) {
    gapSet.add(
      lang === 'zh'
        ? '全文未出现具体数字、百分比、日期或可验证来源。'
        : 'No concrete numbers, percentages, dates, or external citations appear in the text.'
    );
  }

  const followUps: string[] = [];
  if (countConcreteSignals(originalText) === 0) {
    followUps.push(
      lang === 'zh'
        ? '能否补充对比基线、量化指标或具体时间节点？'
        : 'What baseline numbers, measured deltas, or deadlines support these claims?'
    );
  }
  if (issues.some((i) => i.category === 'hedging')) {
    followUps.push(
      lang === 'zh'
        ? '在什么具体阈值或条件下会选择方案 A 而非方案 B？'
        : 'What explicit threshold decides between option A and option B?'
    );
  }

  return {
    core_conclusion: bestConclusion,
    key_facts: keyFacts,
    assumptions_or_gaps: Array.from(gapSet).slice(0, 6),
    follow_up_questions: followUps,
  };
}

/**
 * Zero-API, 100% offline deterministic Cleaner engine.
 * Protects fenced code blocks, inline code, URLs, emails, and LaTeX math from corruption.
 */
export function runLocalCleaner(
  rawText: string,
  lang: Language,
  options: LocalCleanOptions
): CleanerResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const text = sanitizeInvisibleChars(rawText);
  const { mode, customRules, whitelist, ignoredRuleIds } = options;
  const strictness = STRICTNESS_FOR_MODE[mode];

  if (!text.trim()) {
    const emptyMetrics = computeTextMetrics('', lang);
    return {
      slop_score: 0,
      water_ratio_label: getWaterRatioLabel(0, lang),
      cleaned_text: '',
      skeleton: {
        core_conclusion: '',
        key_facts: [],
        assumptions_or_gaps: [],
      },
      issues: [],
      engine: 'local',
      mode,
      language: lang,
      latencyMs: 1,
      metrics_before: emptyMetrics,
      metrics_after: emptyMetrics,
    };
  }

  // Mask code, URLs, emails, and math before scanning and stripping!
  const { masked, restore } = maskProtectedRegions(text);

  const rawMatches = scanSlopRules(masked, lang, { customRules, whitelist });
  const matches = ignoredRuleIds?.size
    ? rawMatches.filter((m) => !ignoredRuleIds?.has(m.id) && !ignoredRuleIds?.has(m.ruleId))
    : rawMatches;

  const metricsBefore = computeTextMetrics(text, lang);
  const repetitions = detectRepetitions(masked, lang);
  const structuralTells = detectStructuralTells(metricsBefore, lang);
  const extraIssues = [...repetitions, ...structuralTells].filter(
    (item) => !ignoredRuleIds?.has(item.id)
  );

  const { score, breakdown } = computeSlopScore(matches, extraIssues, metricsBefore);

  // Locate unmasked quote strings back cleanly for UI jump-to-highlight
  const ruleIssues: SlopIssue[] = matches.map((m) => {
    const quote = restore(m.quote);
    const realStart = text.indexOf(quote);
    return {
      id: m.id,
      category: m.category,
      severity: m.severity,
      quote,
      reason: m.reason,
      start: realStart >= 0 ? realStart : undefined,
      end: realStart >= 0 ? realStart + quote.length : undefined,
      replacement: m.replacement,
      source: 'rule',
    };
  });

  const extraCleanIssues: SlopIssue[] = extraIssues.map((it) => {
    const quote = restore(it.quote);
    const realStart = quote ? text.indexOf(quote) : -1;
    return {
      ...it,
      quote,
      start: realStart >= 0 ? realStart : undefined,
      end: realStart >= 0 ? realStart + quote.length : undefined,
    };
  });

  const issues = [...ruleIssues, ...extraCleanIssues].sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    return (a.start ?? Number.MAX_SAFE_INTEGER) - (b.start ?? Number.MAX_SAFE_INTEGER);
  });

  let cleanedMasked = masked;
  if (repetitions.length > 0) {
    const activeReps = repetitions.filter((r) => !ignoredRuleIds?.has(r.id));
    cleanedMasked = stripRepeatedSentences(cleanedMasked, activeReps);
    const rescan = scanSlopRules(cleanedMasked, lang, { customRules, whitelist }).filter(
      (m) => !ignoredRuleIds?.has(m.id) && !ignoredRuleIds?.has(m.ruleId)
    );
    cleanedMasked = applyRuleStripping(cleanedMasked, rescan, strictness, lang);
  } else {
    cleanedMasked = applyRuleStripping(cleanedMasked, matches, strictness, lang);
  }

  if (mode === 'concise_article') {
    cleanedMasked = tightenParagraphsForConciseMode(cleanedMasked, lang);
  }

  const strippedAllFluff = cleanedMasked.trim().length === 0 && matches.length > 0;
  const cleanedUnmasked = restore(cleanedMasked).trim();
  const skeleton = extractSkeleton(
    text,
    strippedAllFluff ? '' : cleanedUnmasked,
    issues,
    lang
  );

  let cleanedText: string;
  const trimmedInput = text.trim();
  const alreadySkeletonZh =
    mode === 'skeleton' &&
    (trimmedInput === '（剥离客套与空话后，原文无剩余实质内容。）' ||
      /^## 核心结论\n[\s\S]*\n\n## 支撑事实\n[\s\S]*\n\n## 隐含假设与缺口\n/.test(trimmedInput));
  const alreadySkeletonEn =
    mode === 'skeleton' &&
    (trimmedInput === '(No substantive content remained after stripping boilerplate.)' ||
      /^## Core Conclusion\n[\s\S]*\n\n## Verifiable Facts\n[\s\S]*\n\n## Assumptions & Evidence Gaps\n/.test(trimmedInput));

  if (alreadySkeletonZh || alreadySkeletonEn) {
    cleanedText = trimmedInput;
  } else if (strippedAllFluff) {
    cleanedText =
      lang === 'zh'
        ? '（剥离客套与空话后，原文无剩余实质内容。）'
        : '(No substantive content remained after stripping boilerplate.)';
  } else if (mode === 'skeleton') {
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
    cleanedText =
      lang === 'zh'
        ? `## 核心结论\n${skeleton.core_conclusion}\n\n## 支撑事实\n${facts}\n\n## 隐含假设与缺口\n${gaps}`
        : `## Core Conclusion\n${skeleton.core_conclusion}\n\n## Verifiable Facts\n${facts}\n\n## Assumptions & Evidence Gaps\n${gaps}`;
  } else {
    cleanedText = ensureProseParagraphs(cleanedUnmasked || text.trim(), lang);
  }

  const metricsAfter = computeTextMetrics(cleanedText, lang);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    slop_score: score,
    water_ratio_label: getWaterRatioLabel(score, lang, metricsBefore.concreteFactCount, metricsBefore.words),
    cleaned_text: cleanedText,
    skeleton: {
      core_conclusion: strippedAllFluff
        ? lang === 'zh'
          ? '原文全部由客套语或空洞表述构成，无有效结论。'
          : 'The source consists solely of pleasantries or boilerplate.'
        : skeleton.core_conclusion,
      key_facts: skeleton.key_facts,
      assumptions_or_gaps: skeleton.assumptions_or_gaps,
    },
    issues,
    engine: 'local',
    mode,
    language: lang,
    latencyMs: Math.max(1, Math.round(ended - started)),
    category_breakdown: breakdown,
    metrics_before: metricsBefore,
    metrics_after: metricsAfter,
    follow_up_questions: skeleton.follow_up_questions,
  };
}
