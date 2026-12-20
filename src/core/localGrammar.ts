import {
  GrammarCategory,
  GrammarIssue,
  GrammarMode,
  GrammarResult,
  GrammarSeverity,
  Language,
} from './types';
import { sanitizeInvisibleChars } from './protect';

interface GrammarRule {
  id: string;
  severity: GrammarSeverity;
  category: GrammarCategory;
  pattern: RegExp;
  fix: string | ((...args: string[]) => string);
  explanation: string;
}

const PROTECTED_SPAN_PATTERNS: RegExp[] = [
  /```[\s\S]*?```/g,
  /\$\$[\s\S]*?\$\$/g,
  /`[^`\n]+`/g,
  /https?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/gi,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  /(?<!\$)\$(?!\$|\s)(?=[^$\n]*[\\^_={}])[^$\n]{1,120}(?<!\s)\$(?!\$)/g,
];

function findProtectedRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  for (const pat of PROTECTED_SPAN_PATTERNS) {
    const re = new RegExp(pat.source, pat.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      ranges.push({ start: m.index, end: m.index + m[0].length });
    }
  }
  return ranges;
}

const ZH_GRAMMAR_RULES: GrammarRule[] = [
  // Common Chinese typos & idiom errors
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
  { id: 'zg-13', severity: 'warning', category: 'spelling_typo', pattern: /截止(\d+月|\d+年|目前|现在|昨天|今天|周五|本周)/g, fix: '截至$1', explanation: '表示时间节点应使用“截至”（“截止日期”正确）' },
  { id: 'zg-14', severity: 'error', category: 'spelling_typo', pattern: /的的/g, fix: '的', explanation: '多余重复助词“的”' },
  { id: 'zg-15', severity: 'error', category: 'spelling_typo', pattern: /了了/g, fix: '了', explanation: '多余重复助词“了”' },
  { id: 'zg-16', severity: 'error', category: 'spelling_typo', pattern: /是是/g, fix: '是', explanation: '重复输入“是”' },
  { id: 'zg-17', severity: 'error', category: 'spelling_typo', pattern: /必须品/g, fix: '必需品', explanation: '物品名词应为“必需品”' },
  { id: 'zg-18', severity: 'error', category: 'spelling_typo', pattern: /部暑/g, fix: '部署', explanation: '规范写法为“部署”' },
  { id: 'zg-19', severity: 'error', category: 'spelling_typo', pattern: /震憾/g, fix: '震撼', explanation: '规范写法为“震撼”' },
  { id: 'zg-20', severity: 'error', category: 'spelling_typo', pattern: /即然/g, fix: '既然', explanation: '规范写法为“既然”' },
  { id: 'zg-21', severity: 'error', category: 'spelling_typo', pattern: /既使/g, fix: '即使', explanation: '规范写法为“即使”' },
  { id: 'zg-22', severity: 'error', category: 'spelling_typo', pattern: /以经/g, fix: '已经', explanation: '规范写法为“已经”' },
  { id: 'zg-23', severity: 'error', category: 'spelling_typo', pattern: /在次/g, fix: '再次', explanation: '表示重复应为“再次”' },
  { id: 'zg-24', severity: 'error', category: 'spelling_typo', pattern: /题纲/g, fix: '提纲', explanation: '规范写法为“提纲”' },
  { id: 'zg-25', severity: 'warning', category: 'word_choice', pattern: /反应(问题|情况|意见|缺陷|bug)/gi, fix: '反映$1', explanation: '向上传达或呈现情况应使用“反映”' },
  { id: 'zg-26', severity: 'error', category: 'spelling_typo', pattern: /帐单/g, fix: '账单', explanation: '货币收支应写作“账单”' },
  { id: 'zg-27', severity: 'error', category: 'spelling_typo', pattern: /幅射/g, fix: '辐射', explanation: '规范写法为“辐射”' },
  { id: 'zg-28', severity: 'error', category: 'spelling_typo', pattern: /决对/g, fix: '绝对', explanation: '规范写法为“绝对”' },
  { id: 'zg-29', severity: 'error', category: 'spelling_typo', pattern: /烦燥/g, fix: '烦躁', explanation: '情绪焦躁应写作“烦躁”' },
  { id: 'zg-30', severity: 'error', category: 'spelling_typo', pattern: /水蒸汽/g, fix: '水蒸气', explanation: '科学规范写法为“水蒸气”' },
  { id: 'zg-31', severity: 'error', category: 'spelling_typo', pattern: /兰天/g, fix: '蓝天', explanation: '颜色字应写作“蓝天”' },
  { id: 'zg-32', severity: 'error', category: 'spelling_typo', pattern: /以致于/g, fix: '以至于', explanation: '表示时间、数量或程度通常写作“以至于”' },
  { id: 'zg-33', severity: 'error', category: 'spelling_typo', pattern: /在在|有有|会会|能能/g, fix: (m) => m[0], explanation: '疑似误触重复输入单字' },

  // Punctuation errors
  { id: 'zg-p1', severity: 'error', category: 'punctuation', pattern: /[，,]{2,}/g, fix: '，', explanation: '连续重复逗号' },
  { id: 'zg-p2', severity: 'error', category: 'punctuation', pattern: /。。+/g, fix: '。', explanation: '连续重复句号' },
  { id: 'zg-p3', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]),(?=[\u4e00-\u9fff])/g, fix: '$1，', explanation: '中文语境混用了英文半角逗号' },
  { id: 'zg-p4', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]);(?=[\u4e00-\u9fff])/g, fix: '$1；', explanation: '中文语境混用了英文半角分号' },
  { id: 'zg-p5', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff]):(?=[\u4e00-\u9fff])/g, fix: '$1：', explanation: '中文语境混用了英文半角冒号' },
  { id: 'zg-p6', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff])\?(?=\s|$|[\u4e00-\u9fff])/g, fix: '$1？', explanation: '中文问句建议使用全角问号' },
  { id: 'zg-p7', severity: 'warning', category: 'punctuation', pattern: /([\u4e00-\u9fff])!(?=\s|$|[\u4e00-\u9fff])/g, fix: '$1！', explanation: '中文感叹句建议使用全角叹号' },

  // Grammar & collocation (strictly high-precision to avoid false positives!)
  { id: 'zg-g1', severity: 'warning', category: 'grammar_structure', pattern: /在([^。；\n]{2,14})的?过程中中/g, fix: '在$1的过程中', explanation: '重复叠字“中”' },
  { id: 'zg-g2', severity: 'warning', category: 'grammar_structure', pattern: /通过([^，。；\n]{2,20})[，,]使(得)?/g, fix: '通过$1，', explanation: '“通过…使…”易造成主语缺失' },
  { id: 'zg-g3', severity: 'warning', category: 'word_choice', pattern: /进行(了)?(一个|一次)?(简单|深入|详细|全面)?的?(修改|检查|优化|讨论|分析|沟通)/g, fix: (_m, le, _once, adj, verb) => `${adj ?? ''}${verb}${le ? '了' : ''}`, explanation: '弱动词“进行”冗余，可直接用实意动词' },
  { id: 'zg-g4', severity: 'warning', category: 'word_choice', pattern: /非常(至关重要|极其重要|十分关键)/g, fix: '非常关键', explanation: '程度副词语义重复' },
  { id: 'zg-g5', severity: 'warning', category: 'word_choice', pattern: /超过(\d+(?:\.\d+)?%?)以上/g, fix: '超过$1', explanation: '“超过…以上”语义重复' },
  { id: 'zg-g6', severity: 'warning', category: 'word_choice', pattern: /约(\d+(?:\.\d+)?)左右/g, fix: '约$1', explanation: '“约…左右”语义重复' },
  // Only flag 的 -> 地 before unmistakable action verbs, NEVER before nouns like 认真的态度 / 迅速的发展!
  { id: 'zg-g7', severity: 'warning', category: 'spelling_typo', pattern: /(迅速|认真|仔细|慢慢|悄悄|努力)的(完成|写|说|走|跑|看|做|想|听|学|问|答|分析|处理|执行|推进|观察|检查(?=了|完|过|出|一)|读|改|排查)/g, fix: '$1地$2', explanation: '修饰动词的状语通常应使用“地”而非“的”' },

  // Awkward / translationese (polish mode only)
  { id: 'zg-s1', severity: 'style', category: 'awkward_expression', pattern: /对于([^，。；\n]{1,12})来说[，,]?这(是|意味着)/g, fix: '$1$2', explanation: '典型翻译腔，可精简主语结构' },
  { id: 'zg-s2', severity: 'style', category: 'awkward_expression', pattern: /做出了(一个)?(重要|巨大|积极)的?(贡献|决定|改变)/g, fix: '带来$2$3', explanation: '偏直译结构，可改为更自然的动宾表达' },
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
  { id: 'eg-14', severity: 'error', category: 'spelling_typo', pattern: /\bbecuase|beacuse\b/gi, fix: 'because', explanation: 'Misspelling of "because".' },
  { id: 'eg-15', severity: 'error', category: 'spelling_typo', pattern: /\breccomend\b/gi, fix: 'recommend', explanation: 'One "c", double "m" in "recommend".' },
  { id: 'eg-16', severity: 'error', category: 'spelling_typo', pattern: /\bneccessary\b/gi, fix: 'necessary', explanation: 'One "c", double "s" in "necessary".' },
  { id: 'eg-17', severity: 'error', category: 'spelling_typo', pattern: /\bgoverment\b/gi, fix: 'government', explanation: 'Missing "n" in "government".' },
  { id: 'eg-18', severity: 'error', category: 'spelling_typo', pattern: /\btommorow\b/gi, fix: 'tomorrow', explanation: 'One "m", double "r" in "tomorrow".' },
  { id: 'eg-19', severity: 'error', category: 'spelling_typo', pattern: /\bimmediatly\b/gi, fix: 'immediately', explanation: 'Missing "e" in "immediately".' },
  { id: 'eg-20', severity: 'error', category: 'spelling_typo', pattern: /\barguement\b/gi, fix: 'argument', explanation: 'Drop the "e" in "argument".' },
  { id: 'eg-21', severity: 'error', category: 'spelling_typo', pattern: /\boccurence\b/gi, fix: 'occurrence', explanation: 'Double "c" and double "r".' },
  { id: 'eg-22', severity: 'error', category: 'spelling_typo', pattern: /\bbegining\b/gi, fix: 'beginning', explanation: 'Double "n" in "beginning".' },
  { id: 'eg-23', severity: 'error', category: 'spelling_typo', pattern: /\bwritting\b/gi, fix: 'writing', explanation: 'Single "t" in "writing".' },
  { id: 'eg-24', severity: 'error', category: 'spelling_typo', pattern: /\bdiffrent\b/gi, fix: 'different', explanation: 'Missing "e" in "different".' },
  { id: 'eg-25', severity: 'error', category: 'spelling_typo', pattern: /\bproccess\b/gi, fix: 'process', explanation: 'Single "c" in "process".' },
  { id: 'eg-26', severity: 'error', category: 'spelling_typo', pattern: /\bindependant\b/gi, fix: 'independent', explanation: 'Ends in "-ent", not "-ant".' },
  { id: 'eg-27', severity: 'error', category: 'spelling_typo', pattern: /\btruely\b/gi, fix: 'truly', explanation: 'Drop the "e" in "truly".' },
  { id: 'eg-28', severity: 'error', category: 'spelling_typo', pattern: /\bsuccesful\b/gi, fix: 'successful', explanation: 'Double "c" and double "s".' },
  { id: 'eg-29', severity: 'error', category: 'spelling_typo', pattern: /\baswell\b/gi, fix: 'as well', explanation: '"As well" is two words.' },
  { id: 'eg-30', severity: 'error', category: 'spelling_typo', pattern: /\binfront\b/gi, fix: 'in front', explanation: '"In front" is two words.' },
  { id: 'eg-31', severity: 'error', category: 'spelling_typo', pattern: /\beachother\b/gi, fix: 'each other', explanation: '"Each other" is two words.' },
  { id: 'eg-32', severity: 'error', category: 'spelling_typo', pattern: /\bnevermind\b/gi, fix: 'never mind', explanation: '"Never mind" is two words.' },
  { id: 'eg-33', severity: 'error', category: 'spelling_typo', pattern: /\bthankyou\b/gi, fix: 'thank you', explanation: '"Thank you" is two words.' },
  // Missing apostrophes in common contractions (skips valid words like "ill" / "ID")
  { id: 'eg-a1', severity: 'warning', category: 'punctuation', pattern: /\b(don|can|doesn|didn|won|isn|aren|wasn|weren|shouldn|couldn|wouldn|haven|hasn|hadn)t\b/gi, fix: "$1't", explanation: 'Missing apostrophe in contraction.' },
  { id: 'eg-a2', severity: 'warning', category: 'punctuation', pattern: /\bive\b/g, fix: "I've", explanation: 'Capitalize "I" and add apostrophe ("I\'ve").' },
  // Uncountable noun plural errors
  { id: 'eg-u1', severity: 'error', category: 'grammar_structure', pattern: /\b(information|advice|equipment|feedback|furniture|knowledge|software|hardware)s\b/gi, fix: '$1', explanation: 'Uncountable noun does not take a plural "-s".' },
  // Redundant phrasing / double comparatives
  { id: 'eg-r1', severity: 'warning', category: 'word_choice', pattern: /\breturn back\b/gi, fix: 'return', explanation: '"Return" already implies going back.' },
  { id: 'eg-r2', severity: 'warning', category: 'word_choice', pattern: /\brepeat again\b/gi, fix: 'repeat', explanation: '"Repeat" already implies doing it again.' },
  { id: 'eg-r3', severity: 'warning', category: 'word_choice', pattern: /\brevert back\b/gi, fix: 'revert', explanation: '"Revert" already means return to a prior state.' },
  { id: 'eg-r4', severity: 'warning', category: 'word_choice', pattern: /\bpast history\b/gi, fix: 'history', explanation: 'Redundant modifier ("history" is already past).' },
  { id: 'eg-r5', severity: 'error', category: 'grammar_structure', pattern: /\bmore better\b/gi, fix: 'better', explanation: 'Avoid double comparative ("more better").' },
  { id: 'eg-r6', severity: 'error', category: 'grammar_structure', pattern: /\bmost easiest\b/gi, fix: 'easiest', explanation: 'Avoid double superlative ("most easiest").' },
  // High-frequency ESL / Chinglish phrasing
  { id: 'eg-e1', severity: 'error', category: 'grammar_structure', pattern: /\b(explain|suggest|reply) me\b/gi, fix: '$1 to me', explanation: 'Use preposition "to" before the indirect object.' },
  { id: 'eg-e2', severity: 'warning', category: 'word_choice', pattern: /\bcope up with\b/gi, fix: 'cope with', explanation: 'Correct idiom is "cope with" (no "up").' },
  { id: 'eg-e3', severity: 'error', category: 'grammar_structure', pattern: /\byour welcome\b/gi, fix: "you're welcome", explanation: 'Use contraction "you\'re" (you are).' },
  { id: 'eg-e4', severity: 'error', category: 'grammar_structure', pattern: /\bit's own\b/gi, fix: 'its own', explanation: 'Possessive "its" has no apostrophe.' },

  // Repeated words (excluding legitimate "had had")
  {
    id: 'eg-d1',
    severity: 'warning',
    category: 'spelling_typo',
    pattern: /\b(?!had\s+had\b|that\s+that\b)([a-z]{2,})\s+\1\b/gi,
    fix: '$1',
    explanation: 'Possible accidental repeated word.',
  },
  // Capitalization of standalone pronoun "i"
  { id: 'eg-c1', severity: 'error', category: 'grammar_structure', pattern: /(^|[\s(])i(?=['\s.,!?])/g, fix: '$1I', explanation: 'First-person pronoun "I" must be capitalized.' },

  // Grammar & agreement
  { id: 'eg-g1', severity: 'error', category: 'grammar_structure', pattern: /\b(he|she|it)\s+don't\b/gi, fix: "$1 doesn't", explanation: 'Third-person singular takes "doesn\'t".' },
  { id: 'eg-g1b', severity: 'error', category: 'grammar_structure', pattern: /\b(he|she|it)\s+dont\b/gi, fix: "$1 doesn't", explanation: 'Third-person singular takes "doesn\'t" (with apostrophe).' },
  { id: 'eg-g2', severity: 'error', category: 'grammar_structure', pattern: /\b(they|we|you)\s+was\b/gi, fix: '$1 were', explanation: 'Takes "were", not "was".' },
  { id: 'eg-g3', severity: 'error', category: 'grammar_structure', pattern: /\bthere is (many|several|multiple|\d{2,})\b/gi, fix: 'there are $1', explanation: 'Use "there are" with plural nouns.' },
  { id: 'eg-g4', severity: 'error', category: 'grammar_structure', pattern: /\bcould of\b/gi, fix: 'could have', explanation: 'Use "could have", not "could of".' },
  { id: 'eg-g5', severity: 'error', category: 'grammar_structure', pattern: /\bshould of\b/gi, fix: 'should have', explanation: 'Use "should have", not "should of".' },
  { id: 'eg-g5b', severity: 'error', category: 'grammar_structure', pattern: /\bwould of\b/gi, fix: 'would have', explanation: 'Use "would have", not "would of".' },
  {
    id: 'eg-g6',
    severity: 'warning',
    category: 'grammar_structure',
    pattern: /\ba\s+([aeiou][a-z]{2,}|hour|honest|heir)\b/gi,
    fix: (_m, word) => (/^(uni|use|eur|one|uti|ubi|url)/i.test(word) ? `a ${word}` : `an ${word}`),
    explanation: 'Use "an" before vowel sounds (including silent "h").',
  },
  { id: 'eg-g7', severity: 'warning', category: 'word_choice', pattern: /\bless\s+(people|users|items|bugs|errors|files|steps|days)\b/gi, fix: 'fewer $1', explanation: 'Use "fewer" for countable nouns.' },

  // Punctuation
  { id: 'eg-p0', severity: 'error', category: 'punctuation', pattern: /([a-zA-Z0-9])\s+,([a-zA-Z])/g, fix: '$1, $2', explanation: 'Move space to after the comma.' },
  { id: 'eg-p1', severity: 'error', category: 'punctuation', pattern: /([a-zA-Z0-9])\s+([,.;:!?])/g, fix: '$1$2', explanation: 'Remove extra space before punctuation.' },
  { id: 'eg-p2', severity: 'warning', category: 'punctuation', pattern: /([a-zA-Z]),([a-zA-Z])/g, fix: '$1, $2', explanation: 'Add a space after the comma.' },
  { id: 'eg-p3', severity: 'error', category: 'punctuation', pattern: /,,+/g, fix: ',', explanation: 'Repeated comma.' },
  { id: 'eg-p4', severity: 'warning', category: 'punctuation', pattern: / {2,}/g, fix: ' ', explanation: 'Multiple consecutive spaces.' },

  // Awkward / Chinglish / wordy style (polish mode only)
  { id: 'eg-s1', severity: 'style', category: 'awkward_expression', pattern: /\bvery like\b/gi, fix: 'really like', explanation: 'Natural English uses "really like" rather than "very like".' },
  { id: 'eg-s2', severity: 'style', category: 'awkward_expression', pattern: /\bopen the light\b/gi, fix: 'turn on the light', explanation: 'Use the idiomatic phrasal verb "turn on".' },
  { id: 'eg-s3', severity: 'style', category: 'awkward_expression', pattern: /\blearn knowledge\b/gi, fix: 'build skills', explanation: '"Learn knowledge" sounds like literal translation.' },
  { id: 'eg-s4', severity: 'style', category: 'awkward_expression', pattern: /\bmore and more\s+([a-z]+)\b/gi, fix: 'increasingly $1', explanation: 'More concise phrasing.' },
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
 * Skips protected spans (code blocks, inline code, URLs, emails, LaTeX math)
 * while retaining 100% exact character offsets into the original text.
 */
export function runLocalGrammar(
  rawText: string,
  lang: Language,
  mode: GrammarMode
): GrammarResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const text = sanitizeInvisibleChars(rawText);

  if (!text.trim()) {
    return {
      score: 100,
      summary:
        lang === 'zh' ? '输入为空。' : 'No text provided.',
      corrected_text: text,
      issues: [],
      engine: 'local',
      mode,
      language: lang,
      latencyMs: 1,
    };
  }

  const protectedRanges = findProtectedRanges(text);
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
      const start = m.index;
      const end = m.index + m[0].length;
      // Skip matches touching code blocks, inline code, URLs, emails, or math
      if (protectedRanges.some((r) => start < r.end && end > r.start)) {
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
        start,
        end,
        source: 'rule',
      });
    }
  }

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
