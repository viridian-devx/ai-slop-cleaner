import type { ExtractedSlots } from './intent';
import type { DetectedIoProfile } from './ioCatalog';
import type { Locale, RequirementAnalysis, RequirementMetric, Scenario, SuspectedTypo } from './types';

const ASR_TYPO_RULES: Array<{
  pattern: RegExp;
  suggestion: Record<Locale, string>;
  reason: Record<Locale, string>;
}> = [
  {
    pattern: /待亏率|代亏率|佩带率|配戴率/g,
    suggestion: { zh: '佩戴率', en: 'wearing / compliance rate' },
    reason: {
      zh: '结合“头盔”语境，疑似语音转写同音错字，请确认是否为“佩戴率”。',
      en: 'Likely homophone ASR typo for “wearing rate”. Please confirm.',
    },
  },
  {
    pattern: /带头盔/g,
    suggestion: { zh: '戴头盔', en: 'wear a helmet' },
    reason: {
      zh: '穿戴动词通常写作“戴头盔”，若指“携带”可保留原词。',
      en: '“戴” is standard for wearing helmets; keep “带” only if carrying.',
    },
  },
  {
    pattern: /部暑/g,
    suggestion: { zh: '部署', en: 'deploy' },
    reason: { zh: '常见同音错别字。', en: 'Common typo.' },
  },
  {
    pattern: /登陆(系统|账号|平台)/g,
    suggestion: { zh: '登录', en: 'log in' },
    reason: { zh: '进入系统/账号规范写作“登录”。', en: 'Standard verb is “登录”.' },
  },
  {
    pattern: /帐单/g,
    suggestion: { zh: '账单', en: 'invoice / bill' },
    reason: { zh: '货币账目规范写作“账单”。', en: 'Standard spelling is “账单”.' },
  },
  {
    pattern: /反应(问题|情况|意见)/g,
    suggestion: { zh: '反映', en: 'report / reflect' },
    reason: { zh: '汇报情况规范写作“反映”。', en: 'Standard verb is “反映”.' },
  },
  {
    pattern: /\bteh\b/gi,
    suggestion: { zh: 'the', en: 'the' },
    reason: { zh: '常见拼写错字。', en: 'Common typo for “the”.' },
  },
  {
    pattern: /\brecieve\b/gi,
    suggestion: { zh: 'receive', en: 'receive' },
    reason: { zh: '常见拼写错字。', en: 'Common spelling error for “receive”.' },
  },
  {
    pattern: /\bdefinately\b/gi,
    suggestion: { zh: 'definitely', en: 'definitely' },
    reason: { zh: '常见拼写错字。', en: 'Common spelling error for “definitely”.' },
  },
];

const STATS_TASK_REGEX =
  /统计|汇总|结算|总计|合计|占比|比率|佩戴率|待亏率|合格率|转化率|完成率|通过率|留存率|增长率|分\s*\d+\s*部|各个部|各部门|各班|各组|合起来|\b(?:statistics?|stats?|aggregate|breakdown|summarize counts|percentage|ratio|compliance rate|conversion rate|total across|sum up)\b/i;

export function isStatsAggregationTask(text: string): boolean {
  return STATS_TASK_REGEX.test(text);
}

function detectTaskType(
  text: string,
  intent: ExtractedSlots['intent'],
  scenario: Scenario,
  locale: Locale,
): string {
  if (isStatsAggregationTask(text)) {
    return locale === 'en' ? 'Stats & Aggregation' : '数据统计与汇总';
  }
  const map: Record<ExtractedSlots['intent'], Record<Locale, string>> = {
    debug: { zh: '代码排错修复', en: 'Debugging & Fix' },
    refactor: { zh: '代码重构优化', en: 'Code Refactor' },
    agent: { zh: 'Agent / 系统指令', en: 'Agent System Prompt' },
    academic: { zh: '学术审阅/写作', en: 'Academic Writing / Review' },
    summarize: { zh: '文档提炼摘要', en: 'Summarization' },
    compare: { zh: '多方案对比选型', en: 'Comparison & Trade-offs' },
    email: { zh: '邮件起草/回复', en: 'Email Drafting' },
    translate: { zh: '文本翻译', en: 'Translation' },
    rewrite: { zh: '文案改写润色', en: 'Copy Editing' },
    social: { zh: '社媒内容创作', en: 'Social Content' },
    career: { zh: '求职/面试准备', en: 'Career / Interview' },
    travel: { zh: '行程规划', en: 'Travel Planning' },
    recipe: { zh: '菜谱设计', en: 'Recipe Planning' },
    learning: { zh: '学习计划制定', en: 'Study Plan' },
    story: { zh: '故事创作', en: 'Creative Story' },
    prose: { zh: '散文/段落写作', en: 'Prose Writing' },
    product: { zh: '选品推荐', en: 'Product Recommendation' },
    brainstorm: { zh: '创意脑暴', en: 'Brainstorming' },
    explain: { zh: '原理解释', en: 'Concept Explanation' },
    general: {
      zh: scenario === 'coding' ? '技术开发任务' : scenario === 'analysis' ? '分析研判任务' : '通用任务',
      en: scenario === 'coding' ? 'Engineering Task' : scenario === 'analysis' ? 'Analysis Task' : 'General Task',
    },
  };
  return map[intent][locale];
}

function extractDimensions(text: string, locale: Locale): string[] {
  const dims: string[] = [];
  const seen = new Set<string>();
  const add = (label: string) => {
    const clean = label.trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    dims.push(clean);
  };

  // Grouped partition count (e.g., 分4部 / 4 departments / 按班级)
  const groupZh = text.match(/(?:分\s*(\d+)\s*(个)?\s*(部|组|班|区|队|阶段|维度))/);
  if (groupZh) add(`${groupZh[1]} 个${groupZh[3]}（分组统计）`);
  const groupEn = text.match(/\b(\d+)\s+(departments?|groups?|classes?|teams?|regions?|sections?|tiers?)\b/i);
  if (groupEn) add(`${groupEn[1]} ${groupEn[2]}`);

  const zhEntities: Array<[RegExp, string]> = [
    [/每个部|各个部|各部(?!署)/, '各分部明细'],
    [/各部门|每个部门/, '各部门'],
    [/各班|每个班|班级/, '班级'],
    [/整个幼儿园|全园/, '全园汇总'],
    [/小朋友|幼儿|学生|孩子/, '小朋友 / 学生'],
    [/家长|父母|监护人/, '家长'],
    [/出行方式|交通方式|通勤方式/, '出行方式'],
    [/[戴带]头盔/, '头盔佩戴情况'],
    [/时间|日期|按天|按周|按月|季度|年度|Q[1-4]/i, '时间周期'],
    [/地区|城市|门店|渠道/, '地区 / 渠道'],
    [/产品|SKU|订单|用户|客户/i, '业务对象'],
  ];
  const enEntities: Array<[RegExp, string]> = [
    [/\b(?:per|each|by)\s+(?:department|division|group|class|team|region|channel|store)\b/i, 'Group breakdown'],
    [/\b(?:overall|total|combined|all\s+groups|entire\s+school)\b/i, 'Combined total'],
    [/\b(?:kids?|students?|children)\b/i, 'Children / students'],
    [/\b(?:parents?|guardians?)\b/i, 'Parents / guardians'],
    [/\b(?:commute|transport|travel)\s+mode/i, 'Travel mode'],
    [/\bhelmets?\b/i, 'Helmet usage'],
    [/\b(?:daily|weekly|monthly|quarterly|Q[1-4]|date|period)\b/i, 'Time period'],
  ];

  for (const [re, label] of locale === 'en' ? enEntities : zhEntities) {
    if (re.test(text)) add(label);
  }
  return dims.slice(0, 7);
}

function extractMetrics(text: string, locale: Locale): RequirementMetric[] {
  const out: RequirementMetric[] = [];
  const seen = new Set<string>();
  const add = (name: string, note: string) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name, note });
  };

  // Explicit Chinese rate words (incl. ASR "待亏率")
  const rateMatches = text.match(/(?:佩戴|待亏|代亏|配戴|合格|转化|完成|通过|留存|增长|错误|点击|复购|出勤)率/g) ?? [];
  for (const rm of rateMatches) {
    const display = /待亏率|代亏率|配戴率/.test(rm) ? `佩戴率（原文：${rm}）` : rm;
    add(
      display,
      locale === 'en'
        ? 'Confirm exact numerator / denominator and decimal precision.'
        : '需明确分子/分母统计口径与保留小数位（如：佩戴人数 ÷ 总人数 × 100%）。',
    );
  }

  if (/出行方式/.test(text)) {
    add(
      locale === 'en' ? 'Travel mode counts & share' : '出行方式分布（人数与占比）',
      locale === 'en'
        ? 'List counts and % share for each mode (walk, bike, scooter, car, bus).'
        : '建议同时列各类方式的人数与占比，并说明是否允许多选。',
    );
  }
  if (/合计|合起来|总计|汇总|整个幼儿园|全园|\btotal\b|\bsum up\b|\bcombined\b/i.test(text)) {
    add(
      locale === 'en' ? 'Combined total & weighted rate' : '汇总合计与加权总比率',
      locale === 'en'
        ? 'Recalculate total rate from summed numerator ÷ summed denominator (never average group rates).'
        : '总比率应按「总分子 ÷ 总分母」重新计算，严禁直接对各部百分比求算术平均。',
    );
  }
  if (/\bp95\b|\bp99\b|延迟|耗时|latency/i.test(text)) {
    add(
      locale === 'en' ? 'Latency percentiles' : '性能耗时指标',
      locale === 'en' ? 'Specify unit (ms/s) and sampling window.' : '注明单位（ms/s）与采样时间窗口。',
    );
  }
  if (/占比|百分比|比例|\bpercentage\b|\bratio\b|\bshare\b/i.test(text) && out.length === 0) {
    add(
      locale === 'en' ? 'Percentage / ratio' : '占比 / 比率',
      locale === 'en' ? 'Define numerator, denominator, and rounding rule.' : '明确分子、分母与小数保留规则。',
    );
  }

  return out.slice(0, 5);
}

function extractSteps(text: string, denoised: string, locale: Locale): string[] {
  const steps: string[] = [];
  const src = denoised || text;

  // Ordered Chinese workflow extraction (e.g., "先分4部，各个部统计，再合起来，整个幼儿园统计")
  const parts = src
    .split(/[。；;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const subStepKeywords = /(?:^|[，,])\s*(?:先|首先|然后|再|接着|最后|分别|汇总|合起来|first\b|then\b|next\b|finally\b)/i;
  for (const part of parts) {
    if (subStepKeywords.test(part) && /[，,]/.test(part)) {
      const clauses = part
        .split(/[，,]+/)
        .map((c) => c.trim())
        .filter((c) => c.length >= 3);
      for (let i = 0; i < clauses.length; i++) {
        let c = clauses[i];
        // Pair dangling transition clauses like "再合起来" + "整个幼儿园统计"
        if (/^(?:再合起来|合起来|最后汇总|再汇总|then combine|finally summarize)$/i.test(c) && i + 1 < clauses.length) {
          c = `${c}，${clauses[i + 1]}`;
          i += 1;
        }
        if (!steps.includes(c)) steps.push(c);
      }
    } else if (!steps.includes(part)) {
      steps.push(part);
    }
    if (steps.length >= 6) break;
  }

  if (steps.length === 0 && src.trim()) {
    steps.push(
      locale === 'en' ? `Execute: ${src.trim().slice(0, 80)}` : `执行核心任务：${src.trim().slice(0, 80)}`,
    );
  }
  return steps.slice(0, 6);
}

function detectSuspectedTypos(text: string, locale: Locale): SuspectedTypo[] {
  const hits: SuspectedTypo[] = [];
  const seen = new Set<string>();

  for (const rule of ASR_TYPO_RULES) {
    rule.pattern.lastIndex = 0;
    const m = rule.pattern.exec(text);
    if (!m) continue;
    const quote = m[0];
    if (seen.has(quote.toLowerCase())) continue;
    seen.add(quote.toLowerCase());
    hits.push({
      quote,
      suggestion: rule.suggestion[locale],
      reason: rule.reason[locale],
    });
  }
  return hits.slice(0, 5);
}

function buildOpenQuestions(
  text: string,
  dimensions: string[],
  metrics: RequirementMetric[],
  typos: SuspectedTypo[],
  io: DetectedIoProfile,
  scenario: Scenario,
  locale: Locale,
): string[] {
  const qs: string[] = [];
  const add = (q: string) => {
    if (q && !qs.includes(q)) qs.push(q);
  };

  if (typos.length > 0) {
    add(
      locale === 'en'
        ? `Confirm possible typo / ASR slip: ${typos.map((t) => `"${t.quote}" → "${t.suggestion}"`).join('; ')}.`
        : `请核对疑似语音转写/错别字：${typos.map((t) => `「${t.quote}」是否应为「${t.suggestion}」`).join('；')}。`,
    );
  }

  const groupMatch = text.match(/分\s*(\d+)\s*个?\s*(部|组|班|区|队)/);
  if (groupMatch) {
    add(
      locale === 'en'
        ? `List the exact names of the ${groupMatch[1]} groups and confirm whether each needs its own row/table.`
        : `请补充这 ${groupMatch[1]} 个「${groupMatch[2]}」的具体名称，并确认是否每${groupMatch[2]}单独列明？`,
    );
  }

  if (
    (/小朋友|学生|孩子/.test(text) && /家长|父母/.test(text) && /头盔/.test(text)) ||
    (/\b(?:kids?|children)\b/i.test(text) && /\bparents?\b/i.test(text) && /\bhelmet/i.test(text))
  ) {
    add(
      locale === 'en'
        ? 'Clarify helmet rate denominator: children only, parents only, or reported separately?'
        : '明确头盔佩戴率口径：只统计小朋友，还是家长与小朋友分别计算？',
    );
  } else if (metrics.some((m) => /率|percentage|ratio/i.test(m.name))) {
    add(
      locale === 'en'
        ? 'Specify the exact numerator/denominator and decimal rounding for each rate.'
        : '请写明各项比率的分子/分母定义及小数位数（如保留 1 位小数）。',
    );
  }

  if (isStatsAggregationTask(text) && !io.hasConcreteInput) {
    add(
      locale === 'en'
        ? 'Attach raw counts/CSV data (or keep `{{raw_records}}` as a placeholder before running).'
        : '请补充待统计的原始数据（人数明细/表格/CSV），或保留 `{{待统计明细}}` 占位符。',
    );
  } else if (io.missingInputWarning) {
    add(
      locale === 'en'
        ? 'Provide the source material / `{{source_text}}` to process.'
        : '请提供待处理的源材料或粘贴 `{{原文}}` 占位符。',
    );
  }

  if (isStatsAggregationTask(text) && io.outputs.length === 0) {
    add(
      locale === 'en'
        ? 'Confirm output layout: grouped breakdown Markdown table + grand total row?'
        : '建议输出「分项明细表 + 全园/全局汇总表」Markdown 表格，是否需要附简短结论？',
    );
  }

  if (isStatsAggregationTask(text) && !/日期|今天|本周|本月|20\d{2}|Q[1-4]|date|week|month/i.test(text)) {
    add(
      locale === 'en'
        ? 'State the exact reporting date or sampling period.'
        : '请补充本次统计覆盖的具体日期或时间段（避免数据口径混淆）。',
    );
  }

  if (scenario === 'agent') {
    add(
      locale === 'en'
        ? 'Specify out-of-scope refusal policy and tool-failure fallback payload.'
        : '明确越权请求拒答口径与工具调用失败时的兜底输出。',
    );
  }
  if (scenario === 'academic') {
    add(
      locale === 'en'
        ? 'Specify citation style (APA/IEEE/BibTeX) and confirm all source papers are provided.'
        : '确认引用格式（APA/IEEE/BibTeX），并声明禁止编造未提供的文献/DOI。',
    );
  }
  if (qs.length === 0 && dimensions.length === 0) {
    add(
      locale === 'en'
        ? 'Add target audience, explicit length cap, and forbidden clichés/assumptions.'
        : '建议补充目标受众、篇幅上限以及明确禁止编造/禁止输出的内容。',
    );
  }

  return qs.slice(0, 6);
}

function buildObjective(
  text: string,
  denoised: string,
  slots: ExtractedSlots,
  dimensions: string[],
  metrics: RequirementMetric[],
  typos: SuspectedTypo[],
  locale: Locale,
): string {
  if (isStatsAggregationTask(text)) {
    const cleanDim = dimensions
      .filter((d) => !/时间周期/.test(d))
      .slice(0, 4)
      .join(locale === 'en' ? ', ' : '、');
    const typoQuote = typos.find((t) => /待亏率|代亏率|配戴率/.test(t.quote))?.quote;
    const cleanMetric = metrics
      .slice(0, 2)
      .map((m) =>
        typoQuote && m.name.includes(`原文：${typoQuote}`)
          ? `佩戴率（疑似原词：${typoQuote}）`
          : m.name.replace(/（原文：[^）]+）/, ''),
      )
      .join(locale === 'en' ? ' & ' : '、');
    if (locale === 'en') {
      return `Aggregate ${cleanDim || 'the provided groups'}${cleanMetric ? ` and calculate ${cleanMetric}` : ''}, including a combined grand total.`;
    }
    return `围绕「${cleanDim || '分组对象'}」完成分类统计${cleanMetric ? `，计算${cleanMetric}` : ''}，并输出分项明细与全局汇总。`;
  }
  return slots.coreGoal || denoised || text.trim();
}

export function analyzeRequirements(
  rawText: string,
  denoised: string,
  scenario: Scenario,
  slots: ExtractedSlots,
  io: DetectedIoProfile,
  locale: Locale,
): RequirementAnalysis {
  const text = rawText.trim();
  const dimensions = extractDimensions(text, locale);
  const metrics = extractMetrics(text, locale);
  const suspectedTypos = detectSuspectedTypos(text, locale);
  const objective = buildObjective(text, denoised, slots, dimensions, metrics, suspectedTypos, locale);
  const steps = extractSteps(text, denoised, locale);
  const openQuestions = buildOpenQuestions(text, dimensions, metrics, suspectedTypos, io, scenario, locale);

  return {
    taskType: detectTaskType(text, slots.intent, scenario, locale),
    objective,
    steps,
    dimensions,
    metrics,
    suspectedTypos,
    openQuestions,
  };
}
