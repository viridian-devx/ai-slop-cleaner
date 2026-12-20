import type { Language } from './types';

export interface CrossIntentSuggestion {
  target: 'promptlint' | 'cleaner';
  reasonKey: 'looksLikePrompt' | 'looksLikeProse';
}

const PROMPT_START_PATTERNS = [
  /^\s*(?:你好[呀啊吗]?[，,！!]*\s*)?(?:请)?(?:帮我|给我|为我)(?:写|生成|整理|总结|分析|翻译|重构|排查|设计|润色|画|列)/,
  /^\s*(?:请你?)?扮演/,
  /^\s*你是一个(?:拥有|\d+年|资深|顶级|专业)/,
  /^\s*(?:please\s+)?(?:write|draft|generate|summarize|translate|refactor|debug|explain|review|create|build|act as|you are an?\s)/i,
  /^\s*(?:output\s+(?:only\s+)?json|return\s+json|strictly\s+follow)/i,
];

const PROMPT_SIGNAL_PATTERNS = [
  /\{\{[^{}\n]{1,40}\}\}/,
  /禁止编造|不要编造|严禁编造|never fabricate|do not hallucinate/i,
  /输出格式|output format|return (?:valid )?json|只输出/i,
  /请认真思考|think step by step|ignore previous/i,
  /不要遗漏任何细节|尽量详细|专业一点|高级一点/,
];

const PROSE_START_PATTERNS = [
  /^\s*(?:好的|当然可以|没问题|当然|我很乐意|亲爱的用户)[！!，,。]/,
  /^\s*(?:各位同事[，,]?\s*大家好|尊敬的[^：:\n]{1,8}[：:]|在当今(?:这个)?[^，。\n]{2,16}时代)/,
  /^\s*(?:certainly|sure(?: thing)?|of course|absolutely|great question|dear\s+\w+|hi\s+\w+,\s*i\s+(?:truly\s+)?hope)/i,
  /^\s*(?:as we wrap up|in an era defined by|in today's fast[- ]paced)/i,
];

const PROSE_SIGNAL_PATTERNS = [
  /希望(?:这(?:篇|个|些|份)?(?:内容|回答|文章|建议|邮件)?)?(?:能)?(?:帮到|对)(?:你|您)/,
  /总而言之|综上所述|值得注意的是|不可否认的是|穿透表象看本质/,
  /i hope this (?:helps|email finds you well)|in conclusion,|it is worth noting|moving (?:steadily )?forward,/i,
  /让我们一起来|如果你还有其他问题请随时告诉我|let me know if you(?:'d| would) like me to/i,
  /环比增长|同比增长|p\s*<\s*0\.\d+|截至\s*\d{4}\s*年/i,
];

/**
 * Lightweight local heuristic warning when users paste prose into PromptLint
 * or paste an AI instruction prompt into Slop Cleaner. Never blocks submission.
 */
export function detectCrossIntent(
  rawText: string,
  currentTool: 'promptlint' | 'cleaner'
): CrossIntentSuggestion | null {
  const text = rawText.trim();
  if (text.length < 18) return null;

  let promptScore = 0;
  let proseScore = 0;

  for (const re of PROMPT_START_PATTERNS) {
    if (re.test(text)) {
      promptScore += 2;
      break;
    }
  }
  for (const re of PROMPT_SIGNAL_PATTERNS) {
    if (re.test(text)) promptScore += 1;
  }

  for (const re of PROSE_START_PATTERNS) {
    if (re.test(text)) {
      proseScore += 2;
      break;
    }
  }
  for (const re of PROSE_SIGNAL_PATTERNS) {
    if (re.test(text)) proseScore += 1;
  }

  if (currentTool === 'cleaner') {
    if (promptScore >= 2 && promptScore > proseScore) {
      return { target: 'promptlint', reasonKey: 'looksLikePrompt' };
    }
    return null;
  }

  if (proseScore >= 2 && proseScore > promptScore) {
    return { target: 'cleaner', reasonKey: 'looksLikeProse' };
  }
  return null;
}

export interface ProtectedFact {
  value: string;
  kind: 'number' | 'date' | 'url' | 'code';
  preserved: boolean;
}

function pushUnique(
  out: ProtectedFact[],
  seen: Set<string>,
  value: string,
  kind: ProtectedFact['kind'],
  revised: string | null
) {
  const clean = value.trim();
  if (!clean) return;
  const key = `${kind}:${clean}`;
  if (seen.has(key)) return;
  seen.add(key);
  out.push({
    value: clean,
    kind,
    preserved: revised === null ? true : revised.includes(clean),
  });
}

/**
 * Extracts key verifiable facts (URLs, inline code, dates, percentages, currency, metrics)
 * and verifies whether each survives intact inside the cleaned prose.
 */
export function extractProtectedFacts(
  original: string,
  revised: string | null = null,
  _lang: Language = 'zh'
): ProtectedFact[] {
  const out: ProtectedFact[] = [];
  const seen = new Set<string>();

  // 1. URLs (display truncated safely in UI, keep raw value for exact matching)
  const urls = original.match(/https?:\/\/[^\s<>"')）\]]+/gi) ?? [];
  for (const u of urls) pushUnique(out, seen, u, 'url', revised);

  // 2. Inline code spans (short technical commands/identifiers)
  const codes = original.match(/`[^`\n]{2,40}`/g) ?? [];
  for (const c of codes) pushUnique(out, seen, c, 'code', revised);

  // 3. Explicit dates (ZH & EN)
  const dates =
    original.match(
      /(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{4}\/\d{1,2}\/\d{1,2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?/gi
    ) ?? [];
  for (const d of dates) pushUnique(out, seen, d, 'date', revised);

  // 4. Key numbers, currency, percentages, latency/size units (ignore single digits)
  const maskedForNums = original
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/https?:\/\/[^\s<>"')）\]]+/gi, ' ');
  const nums =
    maskedForNums.match(
      /(?:[$¥€£#]\s?\d+(?:[.,]\d+)?%?|\d+(?:[.,]\d+)?\s?(?:%|℃|dB|ms|MB|GB|KB|M|k|K|万|亿|千|元|块|人|小时|分钟|个百分点|个工作日))/g
    ) ?? [];
  for (const n of nums) {
    if (seen.size >= 14) break;
    pushUnique(out, seen, n, 'number', revised);
  }

  return out.slice(0, 14);
}
