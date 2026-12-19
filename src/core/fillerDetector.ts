import { Language, RuleMatch, SlopCategory, SlopSeverity } from './types';

interface FillerPattern {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  pattern: RegExp;
  reason: string;
  /** Whether to strip the entire matched clause cleanly (keeping sentence punctuation) */
  stripClause: boolean;
  /** Optional concise replacement instead of full removal */
  replacement?: string;
}

/**
 * Everyday conversational fluff, truisms, symmetric indifference, parallel-negation tails,
 * and tautological padding — catching the "real-life rambling / 废话文学" that pure
 * corporate buzzword rules miss completely.
 */
const ZH_FILLER_PATTERNS: FillerPattern[] = [
  // 1. Symmetric indifference ("不喝也没关系，喝一口也不会怎么样", "说简单也简单，说复杂也复杂")
  {
    id: 'zf-indiff-1',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*(?:不)?[^，。；！？\n]{1,10}(?:也)?(?:没关系|无所谓|不要紧|无妨|无所谓了)[，,、]\s*[^，。；！？\n]{1,12}也(?:不会|不|没)(?:怎么样|怎样|如何|有事|差|有什么区别)/g,
    reason: '无信息量的对称敷衍句（正反结果都一样）',
    stripClause: true,
  },
  {
    id: 'zf-indiff-2',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*说([^，。；]{1,4})也\1[，,]\s*说([^，。；]{1,4})也\2/g,
    reason: '典型废话文学对称句（说了等于没说）',
    stripClause: true,
  },
  {
    id: 'zf-indiff-3',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*如果你[^，。；]{1,14}[，,]\s*(?:可能|也许|大概)(?:就|会|也)?[^；。]{1,14}[；;]\s*如果你不[^，。；]{1,14}[，,]\s*(?:效果|结果)?(?:可能|也许|大概)(?:就|会|也)?[^。；]{1,14}/g,
    reason: '正反推演都是常识性废话，无具体方法或阈值',
    stripClause: true,
  },
  {
    id: 'zf-indiff-4',
    category: 'hedging',
    severity: 2,
    pattern: /[，,]?\s*[^，。；]{1,8}(?:也好|也行|都行|都可以)[，,]\s*不?[^，。；]{1,8}(?:也好|也行|都行|都可以|也无所谓)/g,
    reason: '无立场的两头敷衍表述',
    stripClause: true,
  },

  // 2. Parallel negation tails ("不用抓住，也不用刻意去想明白")
  {
    id: 'zf-neg-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:不用|不必|不需要|没必要)[^，。；！？\n]{1,12}[，,]\s*也(?:不用|不必|不需要|没必要)(?:刻意|非要|专门|硬)?[^，。；！？\n]{1,14}/g,
    reason: '平行否定收尾，情绪舒缓但没有实质信息增量',
    stripClause: true,
  },

  // 3. Empty disclaimers / shrug padding ("其实也就是普通的夜里，没什么特别的事要发生")
  {
    id: 'zf-empty-1',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:其实)?(?:也就(?:只)?是|说白了也就是|大致就是)[^，。；！？\n]{0,12}(?:普通|平常|寻常|正常|一般)(?:的)?[^，。；！？\n]{0,8}/g,
    reason: '低信息密度铺垫（“其实也就是普通……”）',
    stripClause: true,
  },
  {
    id: 'zf-empty-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:也)?没(?:什么|啥)(?:特别|特殊|大不了|好说|新|具体|太大)(?:的)?[^，。；！？\n]{0,10}/g,
    reason: '空洞否定句（说明“没什么发生”不增加信息）',
    stripClause: true,
  },
  {
    id: 'zf-empty-3',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /[，,]?\s*(?:我觉得)?这件事吧[，,]?\s*(?:怎么说呢[，,]?)?/g,
    reason: '口语缓冲起手，无信息含量',
    stripClause: true,
  },
  {
    id: 'zf-empty-4',
    category: 'hedging',
    severity: 2,
    pattern: /[，,]?\s*(?:反正)?(?:到时候|回头|以后)再看(?:情况|吧)?/g,
    reason: '推迟结论的敷衍表述',
    stripClause: true,
  },
  {
    id: 'zf-empty-5',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /[，,]?\s*(?:差不多就这样|大致就是这样|就是这么(?:个|一)?(?:道理|回事)|先这样(?:沟通|推进)?着|你细品)/g,
    reason: '口水收尾词，无具体结论或下一步',
    stripClause: true,
  },
  {
    id: 'zf-empty-6',
    category: 'hedging',
    severity: 2,
    pattern: /[，,]?\s*(?:觉得)?(?:好像)?都挺有道理(?:的)?/g,
    reason: '无立场的和稀泥评价',
    stripClause: true,
  },
  {
    id: 'zf-empty-7',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*大家各自(?:说|聊|发表)(?:了)?(?:说|聊|一下)?自己的(?:想法|看法|意见)/g,
    reason: '没有记录谁提出了什么具体观点',
    stripClause: true,
  },

  // 4. Everyday truisms & tautologies ("放久了口感平平", "一分一秒都在走", "你盯着看的时候会觉得它慢，不去留意，转眼就滑过去了")
  {
    id: 'zf-tru-1',
    category: 'repetition',
    severity: 3,
    pattern: /[，,]?\s*一分一秒都(?:在|这么)?(?:走|流逝|过去)/g,
    reason: '同义反复的常识废话（与前句“时间往前走”重叠）',
    stripClause: true,
  },
  {
    id: 'zf-tru-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:你)?盯着看(?:的时候)?(?:就)?会觉得(?:它)?慢[，,]\s*(?:不去留意|不留意|一不留神|不去看)[，,]?\s*(?:转眼|一转眼|很快)?就(?:滑|流|过)?过去了/g,
    reason: '人尽皆知的心理常识铺垫，可整句裁掉',
    stripClause: true,
  },
  {
    id: 'zf-tru-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:放久了|放凉了|凉了之后)(?:口感|味道)?(?:平平|一般|不太好)/g,
    reason: '常识性冗余说明（“凉掉的水放久了口感平平”）',
    stripClause: true,
  },
  {
    id: 'zf-tru-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:每天太阳都会照常升起|日子就这么一天天过去|过去的就过去了|该来的总会来|生活(?:就是|总是)这样|时间总是悄无声息地流逝)/g,
    reason: '陈腐正确的废话，缺乏具体事实或新视角',
    stripClause: true,
  },
  {
    id: 'zf-tru-5',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:飘一会儿|过一会儿)?也就散了/g,
    reason: '轻量口水尾句（“也就”可精简）',
    stripClause: false,
    replacement: '，飘一会儿就散了',
  },
  {
    id: 'zf-tru-6',
    category: 'transition_cliche',
    severity: 2,
    pattern: /就这么慢慢/g,
    reason: '拖沓填充副词，可精简为“慢慢”',
    stripClause: false,
    replacement: '慢慢',
  },
  {
    id: 'zf-tru-7',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:主要就是聊了一下|大概说了一下)(?:接下来的)?(?:事情|计划|东西)?/g,
    reason: '缺乏议题与决议的模糊纪要腔',
    stripClause: true,
  },

  // 5. Generic unactionable advice platitudes
  {
    id: 'zf-adv-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:关键在于)?找到适合自己的(?:方法|方式|节奏)/g,
    reason: '正确但无法执行的空话（未给出方法对比或适用条件）',
    stripClause: false,
  },
  {
    id: 'zf-adv-2',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:注意)?劳逸结合/g,
    reason: '缺乏执行参数的常识套话',
    stripClause: false,
  },
  {
    id: 'zf-adv-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*合理规划(?:好)?(?:自己的)?时间/g,
    reason: '无具体时间分配方法的空泛建议',
    stripClause: false,
  },
  {
    id: 'zf-adv-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:不妨)?换个角度(?:思考|看待问题)/g,
    reason: '抽象鼓励语，未指明具体换到哪个角度',
    stripClause: false,
  },
  {
    id: 'zf-adv-5',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*慢慢就能(?:看到|有所)进步/g,
    reason: '无评估周期与指标的安慰式结语',
    stripClause: true,
  },
];

const EN_FILLER_PATTERNS: FillerPattern[] = [
  {
    id: 'ef-indiff-1',
    category: 'hedging',
    severity: 3,
    pattern: /[,;—-]?\s*(?:whether you [^,;.\n]{2,20} or not|drinking it or not drinking it)[^.;\n]{0,20}(?:doesn'?t really matter|makes no difference)(?: either way)?/gi,
    reason: 'Symmetric indifference filler with zero net information',
    stripClause: true,
  },
  {
    id: 'ef-empty-1',
    category: 'empty_claim',
    severity: 3,
    pattern: /[,;—-]?\s*(?:it'?s |this is )?just (?:a |an )?(?:normal|ordinary|regular|typical) [^,.;\n]{2,24}/gi,
    reason: 'Low-information scene filler',
    stripClause: true,
  },
  {
    id: 'ef-empty-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[,;—-]?\s*(?:and )?nothing (?:special|much|unusual) (?:is )?(?:going on|happening|to report|really)/gi,
    reason: 'Empty non-event statement adding zero facts',
    stripClause: true,
  },
  {
    id: 'ef-empty-3',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /\bto be (?:completely |totally )?honest,?\s*/gi,
    reason: 'Conversational throat-clearing filler',
    stripClause: true,
  },
  {
    id: 'ef-tru-1',
    category: 'repetition',
    severity: 3,
    pattern: /[,;—-]?\s*second by second/gi,
    reason: 'Tautological restatement of time passing',
    stripClause: true,
  },
  {
    id: 'ef-tru-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[;,]?\s*it feels slow (?:if|when) you stare at it[,.]?\s*(?:yet |but )?(?:it )?slips by (?:if|when) you don'?t pay attention/gi,
    reason: 'Commonplace truism with zero new insight',
    stripClause: true,
  },
  {
    id: 'ef-tru-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /[,;—-]?\s*it tastes pretty flat(?: now)?/gi,
    reason: 'Redundant truism about stale/cold drinks',
    stripClause: true,
  },
  {
    id: 'ef-neg-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[,;—-]?\s*(?:and )?there'?s no need to [^,.;\n]{2,26}(?: or [^,.;\n]{2,26})?/gi,
    reason: 'Soft trailing filler clause adding little concrete value',
    stripClause: true,
  },
  {
    id: 'ef-empty-4',
    category: 'hedging',
    severity: 2,
    pattern: /[,;—-]?\s*(?:we'?ll see how it goes|either way it'?s fine|it is what it is|pretty much just that)/gi,
    reason: 'Non-committal shrug filler',
    stripClause: true,
  },
];

/**
 * Detects adjacent-clause verb/stem repetition inside the same Chinese sentence
 * (e.g., "时间慢慢往前走，一分一秒都在走") when clause B is short & fact-free.
 */
function detectIntraSentenceZhTautology(text: string): RuleMatch[] {
  const hits: RuleMatch[] = [];
  const sentences = text.split(/(?<=[。！？\n])/);
  let cursor = 0;

  for (const rawSent of sentences) {
    const sentStart = cursor;
    cursor += rawSent.length;
    const clauses = rawSent.split(/([，,；;])/);
    // Track 2-char content tokens and key action chars seen in previous clause
    const seenStems = new Set<string>();
    let localOffset = 0;

    for (let i = 0; i < clauses.length; i += 2) {
      const clause = clauses[i];
      const punctBefore = i > 0 ? clauses[i - 1] : '';
      const trimmed = clause.trim();
      const absStart = sentStart + localOffset - (punctBefore ? punctBefore.length : 0);
      localOffset += clause.length + (clauses[i + 1]?.length ?? 0);

      if (!trimmed || /\d/.test(trimmed) || trimmed.length > 14) {
        // Seed stems from longer/first clause
        for (const m of trimmed.matchAll(/[\u4e00-\u9fff]{2}/g)) {
          if (!/^(其实|也就|这么|什么|这个|那个|还是|或者|因为|所以)$/.test(m[0])) {
            seenStems.add(m[0]);
          }
        }
        continue;
      }

      const bigrams = Array.from(trimmed.matchAll(/[\u4e00-\u9fff]{2}/g)).map((m) => m[0]);
      const repeated = bigrams.filter((bg) => seenStems.has(bg));
      if (i > 0 && repeated.length >= 2) {
        hits.push({
          id: `zf-intra-${absStart}`,
          ruleId: 'zf-intra-repeat',
          category: 'repetition',
          severity: 2,
          quote: (punctBefore + clause).trimEnd(),
          reason: `与前分句语义高度重复（重复词：${Array.from(new Set(repeated)).slice(0, 2).join('、')}）`,
          start: Math.max(sentStart, absStart),
          end: sentStart + localOffset - (clauses[i + 1]?.length ?? 0),
          stripAt: 'balanced',
          stripMode: 'phrase',
          replacement: '',
        });
      }
      for (const bg of bigrams) seenStems.add(bg);
    }
  }
  return hits;
}

export function scanEverydayFillers(text: string, lang: Language): RuleMatch[] {
  if (!text.trim()) return [];
  const patterns = lang === 'zh' ? ZH_FILLER_PATTERNS : EN_FILLER_PATTERNS;
  const matches: RuleMatch[] = [];
  let seq = 0;

  for (const fp of patterns) {
    const re = new RegExp(fp.pattern.source, fp.pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      matches.push({
        id: `fl-${seq++}`,
        ruleId: fp.id,
        category: fp.category,
        severity: fp.severity,
        quote: m[0],
        reason: fp.reason,
        start: m.index,
        end: m.index + m[0].length,
        replacement: fp.replacement ?? (fp.stripClause ? '' : undefined),
        stripAt: fp.stripClause || fp.replacement !== undefined ? 'balanced' : undefined,
        stripMode: fp.stripClause || fp.replacement !== undefined ? 'phrase' : 'keep_flag',
      });
    }
  }

  if (lang === 'zh') {
    matches.push(...detectIntraSentenceZhTautology(text));
  }

  return matches;
}
