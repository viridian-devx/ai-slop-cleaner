import {
  GrammarCategory,
  GrammarIssue,
  GrammarMode,
  GrammarResult,
  GrammarSeverity,
  Language,
} from './types';

interface GrammarRule {
  id: string;
  severity: GrammarSeverity;
  category: GrammarCategory;
  pattern: RegExp;
  fix: string | ((...args: string[]) => string);
  explanation: string;
}

const ZH_GRAMMAR_RULES: GrammarRule[] = [
  // Common Chinese typos & homophone mistakes
  { id: 'zg-1', severity: 'error', category: 'spelling_typo', pattern: /按步就班/g, fix: '按部就班', explanation: '固定成语应为“按部就班”' },
  { id: 'zg-2', severity: 'error', category: 'spelling_typo', pattern: /迫不急待/g, fix: '迫不及待', explanation: '固定成语应为“迫不及待”' },
  { id: 'zg-3', severity: 'error', category: 'spelling_typo', pattern: /一如即往/g, fix: '一如既往', explanation: '固定成语应为“一如既往”' },
  { id: 'zg-4', severity: 'error', category: 'spelling_typo', pattern: /走头无路/g, fix: '走投无路', explanation: '固定成语应为“走投无路”' },
  { id: 'zg-5', severity: 'error', category: 'spelling_typo', pattern: /融汇贯通/g, fix: '融会贯通', explanation: '规范写法为“融会贯通”' },
  { id: 'zg-6', severity: 'error', category: 'spelling_typo', pattern: /再接再励/g, fix: '再接再厉', explanation: '固定成语应为“再接再厉”' },
  { id: 'zg-7', severity: 'error', category: 'spelling_typo', pattern: /挺而走险/g, fix: '铤而走险', explanation: '固定成语应为“铤而走险”' },
  { id: 'zg-8', severity: 'error', category: 'spelling_typo', pattern: /莫明其妙/g, fix: '莫名其妙', explanation: '固定成语应为“莫名其妙”' },
  { id: 'zg-9', severity: 'error', category: 'spelling_typo', pattern: /不加思索/g, fix: '不假思索', explanation: '规范写法为“不假思索”' },
  { id: 'zg-10', severity: 'error', category: 'spelling_typo', pattern: /做为/g, fix: '作为', explanation: '表身份或职能时规范写作“作为”' },
  { id: 'zg-11', severity: 'error', category: 'spelling_typo', pattern: /帐号/g, fix: '账号', explanation: '现代汉语规范字形为“账号”' },
  { id: 'zg-12', severity: 'warning', category: 'spelling_typo', pattern: /登陆(账号|系统|平台|后)/g, fix: '登录$1', explanation: '进入系统应使用“登录”' },
  { id: 'zg-13', severity: 'warning', category: 'spelling_typo', pattern: /截止(\d+月|\d+年|目前|现在|昨天|今天|周五|本周)/g, fix: '截至$1', explanation: '表示时间节点应使用“截至”' },
  { id: 'zg-14', severity: 'error', category: 'spelling_typo', pattern: /的的/g, fix: '的', explanation: '多余重复助词“的”' },
  { id: 'zg-15', severity: 'error', category: 'spelling_typo', pattern: /了了/g, fix: '了', explanation: '多余重复助词“了”' },
  { id: 'zg-16', severity: 'error', category: 'spelling_typo', pattern: /是是/g, fix: '是', explanation: '重复输入“是”' },
  // Punctuation errors
  { id: 'zg-p1', severity: 'error', category: 'punctuation', pattern: /[，,]{2,}/g, fix: '，', explanation: '连续重复逗号' },
  { id: 'zg-p2', severity: 'error', category: 'punctuation', pattern: /。。+/g, fix: '。', explanation: '连续重复句号' },
  { id: 'zg-p3', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]),([\u4e00-\u9fff])/g, fix: '$1，$2', explanation: '中文语境中混用了英文半角逗号' },
  { id: 'zg-p4', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]);([\u4e00-\u9fff])/g, fix: '$1；$2', explanation: '中文语境中混用了英文半角分号' },
  { id: 'zg-p5', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]):([\u4e00-\u9fff])/g, fix: '$1：$2', explanation: '中文语境中混用了英文半角冒号' },
  { id: 'zg-p6', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff])\?(\s|$|[\u4e00-\u9fff])/g, fix: '$1？$2', explanation: '中文问句建议使用全角问号' },
  { id: 'zg-p7', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff])!(\s|$|[\u4e00-\u9fff])/g, fix: '$1！$2', explanation: '中文感叹句建议使用全角叹号' },
  // Grammar & collocation
  { id: 'zg-g1', severity: 'warning', category: 'grammar_structure', pattern: /在([^。；\n]{2,14})的?过程中中/g, fix: '在$1的过程中', explanation: '重复叠字“中”' },
  { id: 'zg-g2', severity: 'warning', category: 'grammar_structure', pattern: /通过([^，。；\n]{2,20})[，,]使(得)?/g, fix: '通过$1，', explanation: '“通过…使…”易造成主语缺失' },
  { id: 'zg-g3', severity: 'warning', category: 'word_choice', pattern: /进行(了)?(一个|一次)?(简单|深入|详细|全面)?的?(修改|检查|优化|讨论|分析|沟通)/g, fix: '$3$4', explanation: '弱动词“进行”冗余，可直接用实意动词' },
  { id: 'zg-g4', severity: 'warning', category: 'word_choice', pattern: /非常(至关重要|极其重要|十分关键)/g, fix: '非常关键', explanation: '程度副词语义重复' },
  { id: 'zg-g5', severity: 'warning', category: 'word_choice', pattern: /超过(\d+(?:\.\d+)?%?)以上/g, fix: '超过$1', explanation: '“超过…以上”语义重复' },
  { id: 'zg-g6', severity: 'warning', category: 'word_choice', pattern: /约(\d+(?:\.\d+)?)左右/g, fix: '约$1', explanation: '“约…左右”语义重复' },
  { id: 'zg-g7', severity: 'warning', category: 'spelling_typo', pattern: /(迅速|认真|仔细|慢慢|悄悄|努力)的([\u4e00-\u9fff]{1,2})/g, fix: '$1地$2', explanation: '修饰动词的状语通常用“地”而非“的”' },
  // Awkward / translationese (polish mode only)
  { id: 'zg-s1', severity: 'style', category: 'awkward_expression', pattern: /对于([^，。；\n]{1,12})来说[，,]?这(是|意味着)/g, fix: '$1$2', explanation: '典型翻译腔，可精简主语结构' },
  { id: 'zg-s2', severity: 'style', category: 'awkward_expression', pattern: /做出了(一个)?(重要|巨大|积极)的?(贡献|决定|改变)/g, fix: '带来$2$3', explanation: '偏英式直译结构，可改为更自然的动宾表达' },
  { id: 'zg-s3', severity: 'style', category: 'awkward_expression', pattern: /我个人认为/g, fix: '我认为', explanation: '“我”与“个人”语义略有重复' },
  { id: 'zg-s4', severity: 'style', category: 'awkward_expression', pattern: /不得不说[，,]?/g, fix: '', explanation: '口水过渡词，删除后陈述更利落' },
];

const EN_GRAMMAR_RULES: GrammarRule[] = [
  // Common spelling typos
  { id: 'eg-1', severity: 'error', category: 'spelling_typo', pattern: /\bteh\b/gi, fix: 'the', explanation: 'Misspelling of "the".' },
  { id: 'eg-2', severity: 'error', category: 'spelling_typo', pattern: /\brecieve(d|s|ing)?\b/gi, fix: 'receive$1', explanation: '"i" before "e" except after "c".' },
  { id: 'eg-3', severity: 'error', category: 'spelling_typo', pattern: /\bseperate(d|s|ly)?\b/gi, fix: 'separate$1', explanation: 'Spelled with "a" ("separate").' },
  { id: 'eg-4', severity: 'error', category: 'spelling_typo', pattern: /\bdefinately\b/gi, fix: 'definitely', explanation: 'Misspelling of "definitely".' },
  { id: 'eg-5', severity: 'error', category: 'spelling_typo', pattern: /\boccured\b/gi, fix: 'occurred', explanation: 'Double the "r" in "occurred".' },
  { id: 'eg-6', severity: 'error', category: 'spelling_typo', pattern: /\buntill\b/gi, fix: 'until', explanation: '"Until" has only one "l".' },
  { id: 'eg-7', severity: 'error', category: 'spelling_typo', pattern: /\baccomodate(d|s)?\b/gi, fix: 'accommodate$1', explanation: 'Needs double "c" and double "m".' },
  { id: 'eg-8', severity: 'error', category: 'spelling_typo', pattern: /\bwierd\b/gi, fix: 'weird', explanation: 'Misspelling of "weird".' },
  { id: 'eg-9', severity: 'error', category: 'spelling_typo', pattern: /\benviroment\b/gi, fix: 'environment', explanation: 'Missing "n" in "environment".' },
  { id: 'eg-10', severity: 'error', category: 'spelling_typo', pattern: /\bmanagment\b/gi, fix: 'management', explanation: 'Missing "e" in "management".' },
  { id: 'eg-11', severity: 'error', category: 'spelling_typo', pattern: /\bwich\b/gi, fix: 'which', explanation: 'Misspelling of "which".' },
  { id: 'eg-12', severity: 'error', category: 'spelling_typo', pattern: /\bthier\b/gi, fix: 'their', explanation: 'Misspelling of "their".' },
  { id: 'eg-13', severity: 'error', category: 'spelling_typo', pattern: /\balot\b/gi, fix: 'a lot', explanation: '"A lot" is written as two words.' },
  // Repeated words & capitalization
  { id: 'eg-d1', severity: 'error', category: 'spelling_typo', pattern: /\b([a-z]{2,})\s+\1\b/gi, fix: '$1', explanation: 'Accidental repeated word.' },
  { id: 'eg-c1', severity: 'error', category: 'grammar_structure', pattern: /(^|[\s(])i(?=['\s.,!?])/g, fix: '$1I', explanation: 'First-person pronoun "I" must be capitalized.' },
  // Grammar & agreement
  { id: 'eg-g1', severity: 'error', category: 'grammar_structure', pattern: /\b(he|she|it)\s+don't\b/gi, fix: "$1 doesn't", explanation: 'Third-person singular takes "doesn\'t".' },
  { id: 'eg-g2', severity: 'error', category: 'grammar_structure', pattern: /\b(they|we)\s+was\b/gi, fix: '$1 were', explanation: 'Plural subject takes "were".' },
  { id: 'eg-g3', severity: 'error', category: 'grammar_structure', pattern: /\bthere is (many|several|multiple|\d{2,})\b/gi, fix: 'there are $1', explanation: 'Use "there are" with plural nouns.' },
  { id: 'eg-g4', severity: 'error', category: 'grammar_structure', pattern: /\bcould of\b/gi, fix: 'could have', explanation: 'Use "could have", not "could of".' },
  { id: 'eg-g5', severity: 'error', category: 'grammar_structure', pattern: /\bshould of\b/gi, fix: 'should have', explanation: 'Use "should have", not "should of".' },
  { id: 'eg-g6', severity: 'warning', category: 'grammar_structure', pattern: /\ba\s+([aeiou][a-z]{2,})\b/gi, fix: (_m, word) => (/^(uni|use|eur|one)/i.test(word) ? `a ${word}` : `an ${word}`), explanation: 'Use "an" before vowel sounds.' },
  { id: 'eg-g7', severity: 'warning', category: 'word_choice', pattern: /\bless\s+(people|users|items|bugs|errors|files|steps|days)\b/gi, fix: 'fewer $1', explanation: 'Use "fewer" for countable nouns.' },
  // Punctuation
  { id: 'eg-p0', severity: 'error', category: 'punctuation', pattern: /([a-zA-Z0-9])\s+,([a-zA-Z])/g, fix: '$1, $2', explanation: 'Move space to after the comma.' },
  { id: 'eg-p1', severity: 'error', category: 'punctuation', pattern: /([a-zA-Z0-9])\s+([,.;:!?])/g, fix: '$1$2', explanation: 'Remove extra space before punctuation.' },
  { id: 'eg-p2', severity: 'warning', category: 'punctuation', pattern: /([a-zA-Z]),([a-zA-Z])/g, fix: '$1, $2', explanation: 'Add a space after the comma.' },
  { id: 'eg-p3', severity: 'error', category: 'punctuation', pattern: /,,+/g, fix: ',', explanation: 'Repeated comma.' },
  { id: 'eg-p4', severity: 'warning', category: 'punctuation', pattern: / {2,}/g, fix: ' ', explanation: 'Multiple consecutive spaces.' },
  // Awkward / Chinglish / wordy style (polish mode)
  { id: 'eg-s1', severity: 'style', category: 'awkward_expression', pattern: /\bvery like\b/gi, fix: 'really like', explanation: 'Natural English uses "really like" rather than "very like".' },
  { id: 'eg-s2', severity: 'style', category: 'awkward_expression', pattern: /\bopen the light\b/gi, fix: 'turn on the light', explanation: 'Use the idiomatic phrasal verb "turn on".' },
  { id: 'eg-s3', severity: 'style', category: 'awkward_expression', pattern: /\blearn knowledge\b/gi, fix: 'build skills', explanation: '"Learn knowledge" sounds like literal translation.' },
  { id: 'eg-s4', severity: 'style', category: 'awkward_expression', pattern: /\bmore and more\s+([a-z]+)\b/gi, fix: 'increasingly $1', explanation: 'Slightly more concise phrasing.' },
  { id: 'eg-s5', severity: 'style', category: 'awkward_expression', pattern: /\bdiscuss about\b/gi, fix: 'discuss', explanation: '"Discuss" does not take "about".' },
  { id: 'eg-s6', severity: 'style', category: 'word_choice', pattern: /\bmake a decision\b/gi, fix: 'decide', explanation: 'Direct verb is crisper than nominalization.' },
];

function applyRuleFixFromMatch(m: RegExpExecArray, rule: GrammarRule): string {
  if (typeof rule.fix === 'function') {
    return rule.fix(m[0], ...m.slice(1));
  }
  return rule.fix.replace(/\$(\d+)/g, (_, idxStr: string) => {
    const idx = Number(idxStr);
    return m[idx] ?? '';
  });
}

/**
 * Applies a subset of located grammar issues back to the original string cleanly.
 */
export function applyGrammarFixes(
  original: string,
  issues: GrammarIssue[],
  ignoredIds: Set<string>
): string {
  const active = issues
    .filter(
      (it) =>
        !ignoredIds.has(it.id) &&
        typeof it.start === 'number' &&
        typeof it.end === 'number' &&
        it.end >= it.start
    )
    .sort((a, b) => (b.start ?? 0) - (a.start ?? 0));

  let out = original;
  for (const item of active) {
    const start = item.start!;
    const end = item.end!;
    if (out.slice(start, end) === item.original) {
      out = out.slice(0, start) + item.corrected + out.slice(end);
    }
  }
  return out;
}

/**
 * Pure local offline Grammar & Punctuation checker.
 * In `strict` mode, reports only objective `error` and `warning` issues (skips `style`).
 */
export function runLocalGrammar(
  text: string,
  lang: Language,
  mode: GrammarMode
): GrammarResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rules = lang === 'zh' ? ZH_GRAMMAR_RULES : EN_GRAMMAR_RULES;
  const rawIssues: GrammarIssue[] = [];
  let seq = 0;

  for (const rule of rules) {
    if (mode === 'strict' && rule.severity === 'style') continue;
    const re = new RegExp(
      rule.pattern.source,
      rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`
    );
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      const original = m[0];
      const corrected = applyRuleFixFromMatch(m, rule);
      if (corrected === original) continue;
      rawIssues.push({
        id: `gr-${seq++}`,
        severity: rule.severity,
        category: rule.category,
        original,
        corrected,
        explanation: rule.explanation,
        start: m.index,
        end: m.index + original.length,
        source: 'rule',
      });
    }
  }

  // Resolve overlapping matches (prefer error > warning > style, then earlier start)
  const sevWeight: Record<GrammarSeverity, number> = { error: 3, warning: 2, style: 1 };
  const sorted = [...rawIssues].sort(
    (a, b) =>
      sevWeight[b.severity] - sevWeight[a.severity] ||
      ((b.end ?? 0) - (b.start ?? 0)) - ((a.end ?? 0) - (a.start ?? 0)) ||
      (a.start ?? 0) - (b.start ?? 0)
  );
  const issues: GrammarIssue[] = [];
  for (const cand of sorted) {
    const overlaps = issues.some(
      (ex) => (cand.start ?? 0) < (ex.end ?? 0) && (cand.end ?? 0) > (ex.start ?? 0)
    );
    if (!overlaps) issues.push(cand);
  }
  issues.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

  const correctedText = applyGrammarFixes(text, issues, new Set());
  const penalty = issues.reduce(
    (sum, it) => sum + (it.severity === 'error' ? 7 : it.severity === 'warning' ? 4 : 2),
    0
  );
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const summary =
    issues.length === 0
      ? lang === 'zh'
        ? '未检测到明显错别字、标点或常见语法问题。'
        : 'No obvious typos, punctuation mistakes, or common grammar errors detected.'
      : lang === 'zh'
        ? `共检出 ${issues.length} 处问题（错误 ${issues.filter((i) => i.severity === 'error').length} · 建议 ${issues.filter((i) => i.severity === 'warning').length} · 润色 ${issues.filter((i) => i.severity === 'style').length}）。`
        : `Found ${issues.length} issue(s): ${issues.filter((i) => i.severity === 'error').length} error, ${issues.filter((i) => i.severity === 'warning').length} warning, ${issues.filter((i) => i.severity === 'style').length} style.`;

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    score,
    summary,
    corrected_text: correctedText,
    issues,
    engine: 'local',
    mode,
    language: lang,
    latencyMs: Math.max(1, Math.round(ended - started)),
  };
}
