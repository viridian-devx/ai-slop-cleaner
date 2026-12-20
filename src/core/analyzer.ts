import { Language, LocalMetrics } from './types';
import { countWordsSmart } from './metrics';
import { stripProtectedForAnalysis } from './protect';

/**
 * Curated high-frequency AI marker lexicons for heuristic rhythm analysis.
 */
export const ZH_AI_MARKERS = [
  '此外',
  '然而',
  '值得注意的是',
  '总而言之',
  '综上所述',
  '显著',
  '深入探讨',
  '至关重要',
  '发挥了重要作用',
  '提供有力支持',
  '赋能',
  '生态',
  '不仅如此',
  '更重要的是',
  '与此同时',
  '归根结底',
  '不可否认',
  '毫无疑问',
  '显而易见',
  '全方位',
  '闭环',
  '抓手',
  '底层逻辑',
  '颠覆性',
  '前所未有',
  '不可或缺',
  '是一把双刃剑',
  '另一方面',
  '换句话说',
  '在这一过程中',
  '不难发现',
  '由此不难看出',
  '从本质上讲',
  '毋庸置疑',
  '可以说',
  '扮演着举足轻重的角色',
  '发挥着不可替代的作用',
  '提供了新的思路',
  '在很大程度上',
  '显得尤为重要',
  '随着社会的发展',
  '近年来',
];

export const EN_AI_MARKERS = [
  'delve',
  'tapestry',
  'furthermore',
  'moreover',
  'in conclusion',
  'it is worth noting',
  "it's worth noting",
  "it's important to note",
  'it is important to note',
  'pivotal',
  'landscape',
  'foster',
  'comprehensive',
  'underscore',
  'realm',
  'additionally',
  'ultimately',
  'multifaceted',
  'nuanced',
  'seamless',
  'seamlessly',
  'leverage',
  'synergy',
  'holistic',
  'transformative',
  'groundbreaking',
  'testament to',
  'ever-evolving',
  'cutting-edge',
  'game-changer',
  'robust',
  'embark',
  'intricate',
  'serves as',
  'plays a significant role',
  'plays a crucial role',
  'widely acknowledged',
  'there is no denying',
  'in order to',
  'due to the fact that',
  'at this point in time',
  'on a daily basis',
  'take into consideration',
  'in today\'s fast-paced',
  'it can be clearly seen',
];

export const ZH_CONNECTORS = [
  '此外', '另外', '同时', '与此同时', '不仅如此', '然而', '但是', '因此', '所以',
  '由此可见', '换句话说', '总而言之', '综上所述', '另一方面', '其次', '首先', '最后',
];

export const EN_CONNECTORS = [
  'furthermore', 'moreover', 'additionally', 'however', 'nevertheless', 'consequently',
  'therefore', 'thus', 'subsequently', 'meanwhile', 'ultimately', 'in addition',
  'on the other hand', 'in conclusion', 'to summarize', 'in essence',
];

const EN_ABBREVIATIONS = [
  'Dr.', 'Mr.', 'Mrs.', 'Ms.', 'Prof.', 'St.', 'Jr.', 'Sr.', 'vs.', 'etc.',
  'e.g.', 'i.e.', 'Fig.', 'Eq.', 'No.', 'Vol.', 'pp.', 'Inc.', 'Ltd.', 'U.S.', 'U.K.',
];

/**
 * Abbreviation- and decimal-safe sentence splitter for both Chinese and English.
 */
export function splitSentencesSafe(text: string, lang: Language): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  if (lang === 'zh') {
    return cleaned
      .split(/(?<=[。！？；])|\n+/)
      .map((s) => s.trim())
      .filter((s) => countWordsSmart(s) >= 2);
  }

  let protectedText = cleaned;
  // Temporarily mask dots in decimals, versions, and common abbreviations
  protectedText = protectedText.replace(/(\d)\.(\d)/g, '$1__DOT__$2');
  for (const abbr of EN_ABBREVIATIONS) {
    const escaped = abbr.replace(/\./g, '\\.');
    protectedText = protectedText.replace(new RegExp(`\\b${escaped}`, 'g'), abbr.replace(/\./g, '__DOT__'));
  }
  protectedText = protectedText.replace(/\b([A-Z])\.([A-Z])\./g, '$1__DOT__$2__DOT__');

  return protectedText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter((s) => countWordsSmart(s) >= 2);
}

function countMarkerHits(text: string, markers: string[], isEnglish: boolean): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const marker of markers) {
    if (isEnglish) {
      const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}\\b`, 'i');
      if (re.test(text)) found.push(marker);
    } else if (lower.includes(marker.toLowerCase())) {
      found.push(marker);
    }
  }
  return found;
}

function countConnectorOccurrences(text: string, connectors: string[], isEnglish: boolean): number {
  let count = 0;
  for (const conn of connectors) {
    const escaped = conn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = isEnglish ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'g');
    const m = text.match(re);
    if (m) count += m.length;
  }
  return count;
}

function computeLexicalDiversity(text: string, lang: Language): number {
  if (lang === 'zh') {
    const cjk = text.match(/[\u4e00-\u9fff]/g) ?? [];
    if (cjk.length < 4) return 0;
    const bigrams: string[] = [];
    for (let i = 0; i < cjk.length - 1; i++) bigrams.push(cjk[i] + cjk[i + 1]);
    return Number((new Set(bigrams).size / Math.max(1, bigrams.length)).toFixed(2));
  }
  const words = text.toLowerCase().match(/[a-z']{2,}/g) ?? [];
  if (words.length < 4) return 0;
  return Number((new Set(words).size / words.length).toFixed(2));
}

function computeParagraphSymmetry(text: string): number {
  const paras = text
    .split(/\n{2,}/)
    .map((p) => countWordsSmart(p.trim()))
    .filter((n) => n >= 6);
  if (paras.length < 2) return 0;
  const mean = paras.reduce((a, b) => a + b, 0) / paras.length;
  const variance = paras.reduce((a, b) => a + (b - mean) ** 2, 0) / paras.length;
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
  // Lower CV means paragraphs are eerily identical in length -> higher symmetry score
  return Math.round(Math.max(0, Math.min(100, (1 - Math.min(cv, 0.8) / 0.8) * 100)));
}

/**
 * Pure local statistical analyzer for the Humanizer module.
 * Computes sentence-length burstiness (std dev & CV), AI marker hits, connector density,
 * lexical diversity, paragraph symmetry, and a heuristic AI-risk writing rhythm score (0-100).
 *
 * NOTE: This score is a transparent writing-rhythm heuristic — NOT a commercial AI detector verdict.
 */
export function analyzeTextLocal(rawText: string, lang: Language): LocalMetrics {
  const trimmed = stripProtectedForAnalysis(rawText).trim();
  const wordCount = countWordsSmart(trimmed);
  const sentences = splitSentencesSafe(trimmed, lang);

  if (!trimmed || wordCount === 0) {
    return {
      ai_risk_score: 0,
      avg_sentence_len: 0,
      burstiness: 0,
      burstiness_cv: 0,
      paragraph_symmetry: 0,
      lexical_diversity: 0,
      connector_density: 0,
      flagged_words: [],
      sentence_count: 0,
      word_count: 0,
    };
  }

  const lengths = sentences.map((s) => countWordsSmart(s));
  const avgLen =
    lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : wordCount;
  const variance =
    lengths.length > 1
      ? lengths.reduce((a, b) => a + (b - avgLen) ** 2, 0) / lengths.length
      : 0;
  const stdDev = Math.sqrt(variance);
  const cv = avgLen > 0 ? stdDev / avgLen : 0;

  const isEn = lang === 'en';
  const flaggedWords = countMarkerHits(trimmed, isEn ? EN_AI_MARKERS : ZH_AI_MARKERS, isEn);
  const connectorCount = countConnectorOccurrences(
    trimmed,
    isEn ? EN_CONNECTORS : ZH_CONNECTORS,
    isEn
  );
  const connectorDensity = Number(((connectorCount / Math.max(wordCount, 12)) * 100).toFixed(1));
  const lexicalDiversity = computeLexicalDiversity(trimmed, lang);
  const paragraphSymmetry = computeParagraphSymmetry(trimmed);

  // Heuristic composite score (0-100)
  let risk = 18;
  // 1) Smooth, confidence-weighted sentence burstiness (avoids brittle step cliffs on 2–3 sentences)
  if (sentences.length >= 3) {
    const conf = Math.min(1, (sentences.length - 2) / 3);
    if (cv < 0.5) {
      const uniformRatio = Math.max(0, Math.min(1, (0.5 - cv) / 0.35));
      risk += 34 * uniformRatio * conf;
    } else if (cv >= 0.55) {
      risk -= 10 * conf;
    }
  }

  // 2) AI-marker lexicon hits
  risk += Math.min(36, flaggedWords.length * 7.5);

  // 3) Over-smooth transition connector density
  if (connectorDensity >= 5) risk += 16;
  else if (connectorDensity >= 3) risk += 10;
  else if (connectorDensity >= 1.5) risk += 4;

  // 4) Suspiciously uniform paragraph lengths
  if (paragraphSymmetry >= 75) risk += 10;
  else if (paragraphSymmetry >= 55) risk += 5;

  // 5) Em-dash overuse
  const emDashes = (trimmed.match(/—/g) ?? []).length;
  if (emDashes >= 3) risk += Math.min(12, (emDashes - 2) * 3);

  // 6) Repetitive phrasing penalty (low lexical diversity)
  if (lexicalDiversity > 0 && lexicalDiversity < (lang === 'zh' ? 0.72 : 0.52)) {
    risk += 8;
  }

  const aiRiskScore = Math.max(0, Math.min(100, Math.round(risk)));

  return {
    ai_risk_score: aiRiskScore,
    avg_sentence_len: Number(avgLen.toFixed(1)),
    burstiness: Number(stdDev.toFixed(1)),
    burstiness_cv: Number(cv.toFixed(2)),
    paragraph_symmetry: paragraphSymmetry,
    lexical_diversity: lexicalDiversity,
    connector_density: connectorDensity,
    flagged_words: flaggedWords,
    sentence_count: sentences.length,
    word_count: wordCount,
  };
}
