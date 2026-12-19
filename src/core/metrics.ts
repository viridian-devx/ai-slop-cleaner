import {
  CategoryBreakdown,
  Language,
  RuleMatch,
  SLOP_CATEGORIES,
  SlopIssue,
  TextMetrics,
} from './types';

const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const EMOJI_REGEX = /[\p{Extended_Pictographic}]/gu;

/**
 * Counts CJK characters as 1 word-equivalent each, and Latin/numeric tokens as 1 word each.
 */
export function countWordsSmart(text: string): number {
  const cjkMatches = text.match(CJK_REGEX);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const withoutCjk = text.replace(CJK_REGEX, ' ');
  const latinTokens = withoutCjk.match(/[a-zA-Z0-9]+(?:['’.-][a-zA-Z0-9]+)*/g);
  const latinCount = latinTokens ? latinTokens.length : 0;
  return cjkCount + latinCount;
}

export function splitSentences(text: string, lang: Language): string[] {
  const cleaned = text
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '');

  const raw =
    lang === 'zh'
      ? cleaned.split(/(?<=[。！？；\n])|(?:\n+)/)
      : cleaned.split(/(?<=[.!?])\s+|\n+/);

  return raw
    .map((s) => s.trim())
    .filter((s) => countWordsSmart(s) >= 2);
}

/**
 * Counts concrete, verifiable signals: numbers, percentages, currencies, dates, versions, URLs, proper acronyms.
 */
export function countConcreteSignals(text: string): number {
  const patterns = [
    /\b\d+(?:\.\d+)?%/g, // percentages
    /[$€£¥￥]\s?\d+(?:,\d{3})*(?:\.\d+)?(?:[kKmMbB]|万|亿)?/g, // currency
    /\b\d{4}[-/年]\d{1,2}(?:[-/月]\d{1,2}日?)?/g, // dates
    /\bv?\d+\.\d+(?:\.\d+)?\b/g, // versions / decimals
    /\b\d+(?:,\d{3})+\b/g, // large integers
    /\b\d+\s?(?:ms|s|sec|min|h|hrs?|days?|weeks?|months?|years?|KB|MB|GB|TB|倍|人|家|次|个|天|小时|分钟|周|月|年|元|美元|万|亿|条|项)\b/gi,
    /https?:\/\/[^\s)]+/g, // citations / links
  ];
  let total = 0;
  for (const p of patterns) {
    const m = text.match(p);
    if (m) total += m.length;
  }
  return total;
}

export function computeTextMetrics(text: string, lang: Language): TextMetrics {
  const trimmed = text.trim();
  const chars = trimmed.length;
  const charsNoSpace = trimmed.replace(/\s+/g, '').length;
  const words = countWordsSmart(trimmed);
  const sentences = splitSentences(trimmed, lang);
  const paragraphs = trimmed
    ? trimmed
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;

  const lengths = sentences.map((s) => countWordsSmart(s));
  const avg =
    lengths.length > 0
      ? lengths.reduce((sum, n) => sum + n, 0) / lengths.length
      : 0;
  const variance =
    lengths.length > 1
      ? lengths.reduce((sum, n) => sum + (n - avg) ** 2, 0) / lengths.length
      : 0;
  const std = Math.sqrt(variance);
  const burstinessCV = avg > 0 ? Number((std / avg).toFixed(2)) : 0;

  const concreteFactCount = countConcreteSignals(trimmed);
  const infoDensity =
    words > 0
      ? Math.min(100, Math.round((concreteFactCount / Math.max(words, 12)) * 1000) / 10)
      : 0;

  const emDashCount = (trimmed.match(/—/g) ?? []).length;
  const boldLeadBulletCount = (
    trimmed.match(/^\s*(?:[-*•]|\d+[.)、])\s+\*\*[^*]{1,40}\*\*\s*[:：]/gm) ?? []
  ).length;
  const bulletCount = (trimmed.match(/^\s*(?:[-*•]|\d+[.)、])\s+/gm) ?? []).length;
  const emojiCount = (trimmed.match(EMOJI_REGEX) ?? []).length;

  // Reading speed: ~380 CJK chars/min or ~230 EN words/min
  const wpm = lang === 'zh' ? 380 : 230;
  const estimatedReadSeconds = words > 0 ? Math.max(1, Math.round((words / wpm) * 60)) : 0;

  return {
    chars,
    charsNoSpace,
    words,
    sentences: sentences.length,
    paragraphs,
    avgSentenceWords: Number(avg.toFixed(1)),
    burstinessCV,
    concreteFactCount,
    infoDensity,
    emDashCount,
    boldLeadBulletCount,
    bulletCount,
    emojiCount,
    estimatedReadSeconds,
  };
}

/**
 * Algorithmic repetition detector: flags repeated sentences/clauses using normalized Jaccard similarity.
 */
export function detectRepetitions(text: string, lang: Language): SlopIssue[] {
  // Cap sentence window on very large documents to keep local analysis <50ms
  const sentences = splitSentences(text, lang).slice(0, 140);
  if (sentences.length < 2) return [];

  const tokenize = (s: string): Set<string> => {
    const norm = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const set = new Set<string>();
    if (lang === 'zh') {
      // Character bigrams work reliably for Chinese semantic overlap
      for (let i = 0; i < norm.length - 1; i++) {
        set.add(norm.slice(i, i + 2));
      }
    } else {
      const words = s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      for (const w of words) set.add(w);
    }
    return set;
  };

  const tokenSets = sentences.map(tokenize);
  const issues: SlopIssue[] = [];
  const flaggedIndices = new Set<number>();

  for (let i = 0; i < sentences.length; i++) {
    if (tokenSets[i].size < 4) continue;
    for (let j = i + 1; j < sentences.length; j++) {
      if (flaggedIndices.has(j) || tokenSets[j].size < 4) continue;
      let intersection = 0;
      for (const tok of tokenSets[i]) {
        if (tokenSets[j].has(tok)) intersection += 1;
      }
      const union = tokenSets[i].size + tokenSets[j].size - intersection;
      const jaccard = union > 0 ? intersection / union : 0;
      const threshold = lang === 'zh' ? 0.52 : 0.48;
      if (jaccard >= threshold) {
        flaggedIndices.add(j);
        const start = text.indexOf(sentences[j]);
        issues.push({
          id: `rep-${j}`,
          category: 'repetition',
          severity: jaccard >= 0.7 ? 3 : 2,
          quote: sentences[j].slice(0, 110),
          reason:
            lang === 'zh'
              ? `与前文第 ${i + 1} 句高度重复（相似度 ${Math.round(jaccard * 100)}%），疑似车轱辘话`
              : `High overlap (${Math.round(jaccard * 100)}%) with sentence ${i + 1} — likely redundant restatement`,
          start: start >= 0 ? start : undefined,
          end: start >= 0 ? start + sentences[j].length : undefined,
          source: 'algorithm',
        });
      }
    }
  }

  return issues;
}

/**
 * Detects structural AI fingerprints beyond regex phrases:
 * - Overly uniform sentence lengths (low burstiness CV)
 * - Excessive bold-lead bullet lists (**Label:** ...)
 * - Heavy emoji stuffing
 */
export function detectStructuralTells(
  metrics: TextMetrics,
  lang: Language
): SlopIssue[] {
  const tells: SlopIssue[] = [];

  if (metrics.sentences >= 5 && metrics.burstinessCV < 0.28) {
    tells.push({
      id: 'struct-burstiness',
      category: 'structural_tell',
      severity: 2,
      quote: lang === 'zh' ? `句长波动度 CV = ${metrics.burstinessCV}` : `Sentence length CV = ${metrics.burstinessCV}`,
      reason:
        lang === 'zh'
          ? '全文句子长度过于整齐划一（低于 0.28），典型的 LLM 机械节奏'
          : 'Sentence lengths are suspiciously uniform (CV < 0.28), a strong LLM cadence fingerprint',
      source: 'algorithm',
    });
  }

  if (metrics.boldLeadBulletCount >= 3) {
    tells.push({
      id: 'struct-bold-bullets',
      category: 'structural_tell',
      severity: 2,
      quote:
        lang === 'zh'
          ? `${metrics.boldLeadBulletCount} 条「加粗标题：说明」列表`
          : `${metrics.boldLeadBulletCount} "**Bold Label:**" bullets`,
      reason:
        lang === 'zh'
          ? '高频「加粗引导词 + 冒号」项目符号是 AI 回答最显眼的排版模板'
          : 'Repeated "**Bold Label:**" bullet scaffolding is a hallmark AI formatting template',
      source: 'algorithm',
    });
  }

  if (metrics.emojiCount >= 4) {
    tells.push({
      id: 'struct-emoji',
      category: 'structural_tell',
      severity: 1,
      quote: lang === 'zh' ? `检测到 ${metrics.emojiCount} 个表情符号` : `${metrics.emojiCount} emojis detected`,
      reason:
        lang === 'zh'
          ? '专业文档或复盘中堆砌 Emoji 会降低信息严肃度与可读性'
          : 'Dense emoji usage adds visual noise typical of social-media AI templates',
      source: 'algorithm',
    });
  }

  return tells;
}

export function computeEmptyBreakdown(): CategoryBreakdown {
  return {
    opening_closing_fluff: { count: 0, score: 0 },
    transition_cliche: { count: 0, score: 0 },
    empty_claim: { count: 0, score: 0 },
    hedging: { count: 0, score: 0 },
    repetition: { count: 0, score: 0 },
    structural_tell: { count: 0, score: 0 },
  };
}

/**
 * Computes normalized slop score (0-100) and per-category breakdown
 * factoring in match severity weights, text length, and low concrete signal density.
 */
export function computeSlopScore(
  matches: RuleMatch[],
  extraIssues: SlopIssue[],
  metrics: TextMetrics
): { score: number; breakdown: CategoryBreakdown } {
  const breakdown = computeEmptyBreakdown();

  const allItems: Array<{ category: SlopIssue['category']; severity: number }> = [
    ...matches.map((m) => ({ category: m.category, severity: m.severity })),
    ...extraIssues.map((i) => ({ category: i.category, severity: i.severity })),
  ];

  let totalWeight = 0;
  for (const item of allItems) {
    breakdown[item.category].count += 1;
    const pts = item.severity === 3 ? 11 : item.severity === 2 ? 7 : 4;
    breakdown[item.category].score += pts;
    totalWeight += pts;
  }

  if (metrics.words === 0) {
    return { score: 0, breakdown };
  }

  // Scale gently by document length so short fluff-packed paragraphs score high
  // and long fact-rich articles aren't over-penalized for one transition word.
  const normFactor = Math.max(0.75, Math.min(2.6, Math.sqrt(metrics.words / 85)));
  let rawScore = totalWeight / normFactor;

  // Low-fact penalty if text is substantial (>55 words) with zero numbers/dates/citations
  if (metrics.words >= 55 && metrics.concreteFactCount === 0) {
    rawScore += 10;
  }
  // Moderate density bonus for fact-heavy prose
  if (metrics.infoDensity >= 25) {
    rawScore = Math.max(0, rawScore - 8);
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  // Normalize category sub-scores to 0-100 for clean visual bars
  for (const cat of SLOP_CATEGORIES) {
    breakdown[cat].score = Math.min(100, Math.round(breakdown[cat].score / normFactor));
  }

  return { score, breakdown };
}

export function getWaterRatioLabel(
  score: number,
  lang: Language,
  concreteFactCount?: number,
  words?: number
): string {
  const zeroFactLong =
    concreteFactCount !== undefined &&
    words !== undefined &&
    concreteFactCount === 0 &&
    words >= 45;

  if (lang === 'zh') {
    if (score >= 80) return '重度注水 · 纯废话文学';
    if (score >= 60) return '高含水量 · 冗余铺垫较多';
    if (score >= 40) return '中度掺水 · 需精简提纯';
    if (score >= 20) return zeroFactLong ? '偏松散 · 缺乏量化事实' : '轻微冗余 · 整体可控';
    return zeroFactLong ? '无明显套词 · 但缺少量化事实' : '表达克制 · 信息较紧致';
  }
  if (score >= 80) return 'Severe Slop · Pure Fluff';
  if (score >= 60) return 'High Noise · Heavy Padding';
  if (score >= 40) return 'Moderate Fluff · Needs Pruning';
  if (score >= 20) return zeroFactLong ? 'Soft Prose · No Concrete Metrics' : 'Light Padding · Mostly Clear';
  return zeroFactLong ? 'No Template Markers · Low Fact Density' : 'Tight & Direct';
}
