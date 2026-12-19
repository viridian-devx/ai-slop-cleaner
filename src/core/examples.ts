import {
  CleanerExample,
  GrammarExample,
  HumanizerExample,
  Language,
} from './types';
import { computeSlopScore, computeTextMetrics } from './metrics';
import { analyzeTextLocal } from './analyzer';

function enrichCleaner(ex: CleanerExample): CleanerExample {
  const before = computeTextMetrics(ex.input, ex.lang);
  const after = computeTextMetrics(ex.result.cleaned_text, ex.lang);
  const breakdown = computeSlopScore([], ex.result.issues, before).breakdown;
  const located = ex.result.issues.map((it) => {
    const idx = ex.input.indexOf(it.quote);
    return idx >= 0 ? { ...it, start: idx, end: idx + it.quote.length } : it;
  });
  return {
    ...ex,
    result: {
      ...ex.result,
      issues: located,
      engine: 'demo',
      language: ex.lang,
      mode: ex.mode,
      category_breakdown: breakdown,
      metrics_before: before,
      metrics_after: after,
    },
  };
}

function enrichHumanizer(ex: HumanizerExample): HumanizerExample {
  return {
    ...ex,
    result: {
      ...ex.result,
      engine: 'demo',
      style: ex.style,
      language: ex.lang,
      metrics_before: analyzeTextLocal(ex.input, ex.lang),
      metrics_after: analyzeTextLocal(ex.result.rewritten_text, ex.lang),
    },
  };
}

function enrichGrammar(ex: GrammarExample): GrammarExample {
  const located = ex.result.issues.map((it) => {
    const idx = ex.input.indexOf(it.original);
    return idx >= 0 ? { ...it, start: idx, end: idx + it.original.length } : it;
  });
  return {
    ...ex,
    result: {
      ...ex.result,
      issues: located,
      engine: 'demo',
      mode: ex.mode,
      language: ex.lang,
    },
  };
}

// ==================== CLEANER DEMOS (PROSE-PRESERVING!) ====================
const RAW_CLEANER_EXAMPLES: CleanerExample[] = [
  {
    id: 'cl-zh-weekly',
    lang: 'zh',
    title: 'AI 味周报（保留文章感）',
    subtitle: '去掉客套与黑话，仍是一段自然顺畅的工作说明',
    mode: 'article',
    input: `好的，这是一个非常好的问题！下面我为你梳理一份本周工作总结。

在当今快速变化的数字化时代，本周我们团队围绕“降本增效”与“高质量发展”的底层逻辑，全面赋能核心业务场景，取得了令人瞩目的阶段性进展。值得注意的是，新上线的灰度实验已覆盖 12% 流量，次日留存率从 31.4% 提升至 33.8%。与此同时，我们稳步推进了推荐接口的持续优化，接口 P99 延迟从 420ms 降至 265ms；不仅如此，我们还沉淀了一套可复用的方法论，为后续产品迭代保驾护航。

不过支付回调仍有 2 个偶发超时 bug 尚未定位。总而言之，下周我们将继续以用户价值为抓手，推动业务迈上新的台阶。希望以上信息对你有所帮助！`,
    result: {
      slop_score: 84,
      water_ratio_label: '高含水量 · 套话密集',
      // Notice: natural human prose paragraph — NO bullet list!
      cleaned_text: `本周新上线的灰度实验已覆盖 12% 流量，次日留存率从 31.4% 升至 33.8%。同期我们优化了推荐接口，P99 延迟从 420ms 降至 265ms。

遗留问题是支付回调仍有 2 个偶发超时 bug 尚未定位，下周将优先排查。`,
      skeleton: {
        core_conclusion: '灰度实验提升次日留存 2.4 个百分点，推荐接口 P99 延迟下降 36.9%，但支付回调仍有 2 个未定位超时 bug。',
        key_facts: [
          '灰度实验覆盖 12% 流量，次日留存由 31.4% 升至 33.8%。',
          '推荐接口 P99 延迟由 420ms 降至 265ms。',
          '支付回调存在 2 个偶发超时 bug 尚未定位。',
        ],
        assumptions_or_gaps: [
          '“沉淀了可复用方法论”未提供文档链接或实际复用情况。',
          '未说明灰度留存变化的样本量与支付超时 bug 的负责人。',
        ],
      },
      issues: [
        { id: 'c1', category: 'opening_closing_fluff', severity: 3, quote: '好的，这是一个非常好的问题！下面我为你梳理一份本周工作总结。', reason: '讨好式开场与报幕废话，零信息量。' },
        { id: 'c2', category: 'opening_closing_fluff', severity: 3, quote: '在当今快速变化的数字化时代，', reason: '宏大背景铺垫，周报不需要。' },
        { id: 'c3', category: 'empty_claim', severity: 3, quote: '围绕“降本增效”与“高质量发展”的底层逻辑，全面赋能核心业务场景，取得了令人瞩目的阶段性进展。', reason: '黑话堆叠，没有对应交付物或数据。' },
        { id: 'c4', category: 'empty_claim', severity: 2, quote: '沉淀了一套可复用的方法论，为后续产品迭代保驾护航。', reason: '不可证伪的空洞表述。' },
        { id: 'c5', category: 'opening_closing_fluff', severity: 3, quote: '希望以上信息对你有所帮助！', reason: '客服式收尾套话。' },
      ],
    },
  },
  {
    id: 'cl-zh-essay',
    lang: 'zh',
    title: '专栏评论去水',
    subtitle: '砍掉鸡汤升华与对称排比，保留连贯论述',
    mode: 'article',
    input: `随着远程办公浪潮的飞速发展，我们正站在一个前所未有的工作方式拐点。真正的问题从来都不是你在哪张桌子上敲键盘——而是团队是否拥有清晰的异步协作习惯。

远程办公是一把双刃剑，既有其优点，也有其缺点。一方面，它显著降低了通勤消耗；另一方面，它也放大了沟通延迟。当团队缺少写清楚文档的耐心时，所有问题都会迅速演变成没完没了的在线会议。归根结底，过去两年多家研发团队的内部复盘都显示，真正拉低效率的不是地理距离，而是缺乏明确的决策记录与截止时间。让我们一起拥抱更高效的协作未来吧！`,
    result: {
      slop_score: 71,
      water_ratio_label: '中度掺水 · 开头结尾浮夸',
      cleaned_text: `远程办公的核心矛盾不在办公地点，而在异步协作是否清晰。它确实省去了通勤时间，但也放大了沟通延迟——一旦团队不习惯把背景和结论写进文档，问题就会堆成没完没了的线上会议。

过去两年多家研发团队的内部复盘都指向同一件事：真正拖慢进度的往往不是地理距离，而是缺少明确的决策记录与截止时间。`,
      skeleton: {
        core_conclusion: '远程协作低效的主因不是物理距离，而是缺乏异步文档习惯、决策记录与截止时间。',
        key_facts: ['多家研发团队内部复盘指向“缺少决策记录与截止时间”是主要瓶颈。'],
        assumptions_or_gaps: ['“多家研发团队”未给出具体团队数量或效率指标数据。'],
      },
      issues: [
        { id: 'ce1', category: 'opening_closing_fluff', severity: 3, quote: '随着远程办公浪潮的飞速发展，我们正站在一个前所未有的工作方式拐点。', reason: '模板化宏大开头。' },
        { id: 'ce2', category: 'hedging', severity: 2, quote: '是一把双刃剑，既有其优点，也有其缺点。', reason: '陈词滥调双面套话，删掉后直接看具体利弊更清晰。' },
        { id: 'ce3', category: 'opening_closing_fluff', severity: 3, quote: '让我们一起拥抱更高效的协作未来吧！', reason: '鸡汤式口号收尾。' },
      ],
    },
  },
  {
    id: 'cl-en-memo',
    lang: 'en',
    title: 'Engineering Update (Prose)',
    subtitle: 'Removes hype while reading like a real human note',
    mode: 'article',
    input: `That's a great question! Certainly, here's a comprehensive weekly update on our platform efforts.

In today's fast-paced landscape, our team worked tirelessly to foster cross-functional synergy and leverage cutting-edge methodologies to unlock the full potential of our infrastructure. Furthermore, it's important to note that we rolled out the new caching layer to 25% of production traffic on Tuesday, cutting median API latency from 180ms to 74ms and reducing Redis CPU load by 19%. However, Safari 17 users still hit a layout shift bug on the billing page that remains unassigned.

In conclusion, all in all, we are confident these pivotal steps will seamlessly move the needle going forward. I hope this helps!`,
    result: {
      slop_score: 82,
      water_ratio_label: 'High Noise · Heavily AI-Flavored',
      cleaned_text: `On Tuesday we rolled out the new caching layer to 25% of production traffic. Median API latency fell from 180ms to 74ms, and Redis CPU load dropped by 19%.

One issue remains open: Safari 17 users still see a layout shift on the billing page, and the bug does not yet have an owner.`,
      skeleton: {
        core_conclusion: 'The caching rollout cut median latency by 58.9% and Redis CPU by 19% at 25% traffic; a Safari 17 billing bug remains unowned.',
        key_facts: [
          'Caching layer deployed to 25% of production traffic on Tuesday.',
          'Median API latency dropped from 180ms to 74ms.',
          'Redis CPU load decreased by 19%.',
        ],
        assumptions_or_gaps: ['No p99 latency or error-rate data reported; Safari 17 bug lacks owner and ETA.'],
      },
      issues: [
        { id: 'ew1', category: 'opening_closing_fluff', severity: 3, quote: "That's a great question! Certainly, here's a comprehensive weekly update on our platform efforts.", reason: 'Sycophantic chatbot opener.' },
        { id: 'ew2', category: 'empty_claim', severity: 3, quote: 'foster cross-functional synergy and leverage cutting-edge methodologies to unlock the full potential', reason: 'Buzzword salad with zero concrete work described.' },
        { id: 'ew3', category: 'opening_closing_fluff', severity: 3, quote: 'I hope this helps!', reason: 'Boilerplate sign-off.' },
      ],
    },
  },
  {
    id: 'cl-en-essay',
    lang: 'en',
    title: 'Opinion Essay De-Slop',
    subtitle: 'Strips throat-clearing, keeps natural editorial flow',
    mode: 'article',
    input: `When it comes to software architecture, there is no one-size-fits-all answer. In a world where hype cycles move faster than engineering teams, the real secret is not chasing trendy tools — it's picking boring technology that you already know how to debug at 3 a.m.

Moreover, teams that adopt three new databases before hitting 10,000 daily active users rarely fail because Postgres is too slow. They fail because nobody remembers how to recover the backups when a migration goes sideways. Ultimately, embracing simplicity can truly elevate your team's long-term trajectory.`,
    result: {
      slop_score: 64,
      water_ratio_label: 'Moderate Fluff · Solid Core',
      cleaned_text: `Small teams rarely outgrow boring technology. When someone adopts three new databases before reaching 10,000 daily active users, Postgres is almost never the bottleneck; the outage happens because nobody remembers how to restore backups after a failed migration.

Pick tools you already know how to debug at 3 a.m. Reliability beats novelty.`,
      skeleton: {
        core_conclusion: 'Before 10k DAU, operational familiarity and simple backup recovery matter far more than chasing new databases.',
        key_facts: ['Author cites 10,000 daily active users as the rough threshold where database sprawl hurts teams.'],
        assumptions_or_gaps: ['No specific incident study or outage frequency is referenced.'],
      },
      issues: [
        { id: 'ee1', category: 'hedging', severity: 2, quote: 'there is no one-size-fits-all answer.', reason: 'Throat-clearing truism before taking a clear stance.' },
        { id: 'ee2', category: 'structural_tell', severity: 3, quote: "the real secret is not chasing trendy tools — it's picking boring technology", reason: 'Formulaic "not X — it\'s Y" hook.' },
        { id: 'ee3', category: 'empty_claim', severity: 2, quote: "elevate your team's long-term trajectory.", reason: 'Vague wrap-up cliché.' },
      ],
    },
  },
];
export const CLEANER_EXAMPLES: CleanerExample[] = RAW_CLEANER_EXAMPLES.map(enrichCleaner);

// ==================== HUMANIZER DEMOS ====================
const RAW_HUMANIZER_EXAMPLES: HumanizerExample[] = [
  {
    id: 'hm-zh-academic',
    lang: 'zh',
    title: '学术摘要降 AI 味',
    subtitle: '学术严谨风 · 打碎等长句与“此外/显著/至关重要”',
    style: 'academic',
    input: `近年来，人工智能技术在医疗影像分析领域发挥了重要作用。此外，深度学习算法能够显著提高病灶检测的准确率与效率。然而，模型在不同医院的设备之间往往缺乏足够的泛化能力。值得注意的是，数据分布差异对诊断稳定性产生了至关重要的影响。综上所述，本研究提出了一种跨中心自适应框架，为临床辅助诊断提供了有力支持。`,
    result: {
      rewritten_text: `医疗影像分析正广泛依赖深度学习模型，病灶检出速度与精度确实提升了不少。但难题仍在。一旦把模型迁移到其他医院的成像设备上，泛化表现往往迅速下滑——设备参数与数据分布的差异，会直接拖累诊断的稳定性。

本文提出一种跨中心自适应框架，试图缓解这一迁移退化，使辅助诊断在多院区条件下保持可用。`,
      changes_summary: [
        '移除了「此外」「然而」「值得注意的是」「综上所述」四处模板连接词。',
        '插入短句「但难题仍在。」，打破原文 5 句几乎等长的平缓节奏。',
        '将「发挥了重要作用」「提供有力支持」等虚化表述替换为更具体克制的学术动词。',
      ],
      preserved_facts_note: '完整保留医疗影像背景、跨医院设备泛化问题、数据分布差异及“跨中心自适应框架”核心贡献。',
    },
  },
  {
    id: 'hm-zh-work',
    lang: 'zh',
    title: '职场复盘自然化',
    subtitle: '职场平实风 · 像真实项目负责人写的总结',
    style: 'professional',
    input: `值得注意的是，本次活动在整体执行过程中取得了显著的传播效果。此外，设计团队与运营团队之间形成了良好的协同机制，为项目的顺利推进提供了有力支持。然而，活动报名页在晚高峰时段出现了一定程度的加载缓慢问题。总而言之，我们将在下一阶段深入探讨性能优化方案，全面赋能后续营销生态建设。`,
    result: {
      rewritten_text: `这次活动的传播数据不错，设计和运营两边的配合也比较顺，排期没掉链子。唯一出问题的是报名页——晚高峰一到，加载明显变慢。下一阶段我会先盯住首屏性能优化，避免下次拉新再卡在这条线上。`,
      changes_summary: [
        '删去了「值得注意的是」「此外」「总而言之」「全面赋能」等模板与黑话。',
        '长短句交替更自然，用「排期没掉链子」「唯一出问题的是报名页」还原同事沟通口吻。',
      ],
      preserved_facts_note: '保留传播效果正向、设计与运营协作顺畅、晚高峰报名页加载慢及后续优化计划。',
    },
  },
  {
    id: 'hm-en-academic',
    lang: 'en',
    title: 'Academic Paragraph Rewrite',
    subtitle: 'Breaks uniform cadence and removes delve/furthermore/pivotal',
    style: 'academic',
    input: `Furthermore, recent studies delve into the intricate landscape of urban microclimates and underscore the pivotal role of tree canopies. Moreover, shaded corridors can significantly reduce afternoon surface temperatures during extreme heat events. Additionally, municipalities must foster comprehensive planting strategies to protect vulnerable populations. In conclusion, green infrastructure serves as a testament to resilient city planning.`,
    result: {
      rewritten_text: `Shade changes a city block quickly. Recent microclimate measurements show that dense tree canopies lower afternoon surface temperatures during heat waves. That cooling effect is sharpest in narrow, asphalt-heavy corridors.

Planning around it is harder. Cities need planting programs aimed specifically at heat-exposed neighborhoods, not just broad greening targets. Done well, urban forestry becomes practical heat-risk infrastructure rather than decoration.`,
      changes_summary: [
        'Removed "Furthermore", "Moreover", "Additionally", "In conclusion", "delve", "landscape", "underscore", and "pivotal".',
        'Alternated 6-word anchor sentences ("Shade changes a city block quickly.", "Planning around it is harder.") with medium analytical sentences.',
        'Replaced vague "testament to resilient city planning" with concrete wording.',
      ],
      preserved_facts_note: 'Preserves tree canopy cooling during heat events, shaded corridors, municipal planting strategies, and vulnerable populations.',
    },
  },
  {
    id: 'hm-en-casual',
    lang: 'en',
    title: 'Blog Post Natural Voice',
    subtitle: 'Casual style · removes corporate stiffness',
    style: 'casual',
    input: `It is worth noting that building a daily reading habit requires a comprehensive approach. Furthermore, individuals should leverage small pockets of time throughout the day to foster continuous learning. Moreover, consistency plays a crucial role in long-term retention. Ultimately, embracing this holistic mindset will seamlessly unlock personal growth.`,
    result: {
      rewritten_text: `Reading every day sounds simple until Tuesday hits. Don't wait for a quiet two-hour block — you won't get it. Grab ten minutes on the train or right before bed, and leave the book where you'll trip over it.

Ten pages a day feels tiny, sure. Over a year, though, it adds up faster than any ambitious weekend sprint.`,
      changes_summary: [
        'Stripped "It is worth noting", "comprehensive", "leverage", "foster", "holistic", "seamlessly", and "Ultimately".',
        'Introduced punchy short clauses and concrete everyday examples without changing the core advice.',
      ],
      preserved_facts_note: 'Retains the core advice: use small daily windows, stay consistent, and prioritize long-term reading growth.',
    },
  },
];
export const HUMANIZER_EXAMPLES: HumanizerExample[] = RAW_HUMANIZER_EXAMPLES.map(enrichHumanizer);

// ==================== GRAMMAR DEMOS ====================
const RAW_GRAMMAR_EXAMPLES: GrammarExample[] = [
  {
    id: 'gr-zh-report',
    lang: 'zh',
    title: '工作邮件综合校对',
    subtitle: '错别字 + 混用标点 + 冗余动词',
    mode: 'polish',
    input: `截止周五下午,我们按步就班的完成了新版本的登陆账号流程调整,并进行了详细的测试。不过仍有超过30%以上的用户反映通知太晚?接下来我们会再接再励，尽快解决这些问题，我个人认为下周可以顺利上线。`,
    result: {
      score: 62,
      summary: '检出 6 处问题：错别字与成语误用 3 处、中英文标点混用 2 处、语义重复与冗余 1 处。',
      corrected_text: `截至周五下午，我们按部就班地完成了新版本的登录账号流程调整，并详细测试了相关功能。不过仍有超过30%的用户反映通知太晚？接下来我们会再接再厉，尽快解决这些问题，我认为下周可以顺利上线。`,
      issues: [
        { id: 'gz1', severity: 'warning', category: 'spelling_typo', original: '截止周五', corrected: '截至周五', explanation: '表示时间节点应使用“截至”' },
        { id: 'gz2', severity: 'error', category: 'spelling_typo', original: '按步就班的', corrected: '按部就班地', explanation: '成语应为“按部就班”，状语用“地”' },
        { id: 'gz3', severity: 'warning', category: 'spelling_typo', original: '登陆账号', corrected: '登录账号', explanation: '进入系统应使用“登录”' },
        { id: 'gz4', severity: 'warning', category: 'punctuation', original: '下午,我们', corrected: '下午，我们', explanation: '中文语境混用了英文半角逗号' },
        { id: 'gz5', severity: 'warning', category: 'word_choice', original: '超过30%以上', corrected: '超过30%', explanation: '“超过”与“以上”语义重复' },
        { id: 'gz6', severity: 'error', category: 'spelling_typo', original: '再接再励', corrected: '再接再厉', explanation: '规范成语写法为“再接再厉”' },
        { id: 'gz7', severity: 'style', category: 'awkward_expression', original: '我个人认为', corrected: '我认为', explanation: '表达略冗余，可精简' },
      ],
    },
  },
  {
    id: 'gr-zh-clean',
    lang: 'zh',
    title: '干净文本（严格模式测试）',
    subtitle: '无错误时应返回空问题列表，不无中生有',
    mode: 'strict',
    input: `本周接口平均响应时间从 240ms 降至 138ms，错误率保持在 0.12% 以下。下周重点排查支付回调的偶发超时。`,
    result: {
      score: 100,
      summary: '未发现拼写、标点或语法错误，原文保持不变。',
      corrected_text: `本周接口平均响应时间从 240ms 降至 138ms，错误率保持在 0.12% 以下。下周重点排查支付回调的偶发超时。`,
      issues: [],
    },
  },
  {
    id: 'gr-en-email',
    lang: 'en',
    title: 'English Email & Chinglish',
    subtitle: 'Typos, subject-verb agreement, spacing, and awkward phrasing',
    mode: 'polish',
    input: `i recieve teh updated draft yesterday ,and there is many small issues we should discuss about . He don't think we can seperate the deployment untill Friday, so we need to make a decision soon. Actually I very like the new layout alot.`,
    result: {
      score: 54,
      summary: 'Found 8 issues across spelling, agreement, punctuation spacing, and phrasing.',
      corrected_text: `I received the updated draft yesterday, and there are many small issues we should discuss. He doesn't think we can separate the deployment until Friday, so we need to decide soon. Actually, I really like the new layout a lot.`,
      issues: [
        { id: 'ge1', severity: 'error', category: 'grammar_structure', original: 'i recieve teh', corrected: 'I received the', explanation: 'Capitalize "I", past tense "received", and spell "the".' },
        { id: 'ge2', severity: 'warning', category: 'punctuation', original: 'yesterday ,and', corrected: 'yesterday, and', explanation: 'Place comma right after word, then a space.' },
        { id: 'ge3', severity: 'error', category: 'grammar_structure', original: 'there is many', corrected: 'there are many', explanation: 'Use plural verb "are" with "many".' },
        { id: 'ge4', severity: 'style', category: 'awkward_expression', original: 'discuss about', corrected: 'discuss', explanation: '"Discuss" does not take "about".' },
        { id: 'ge5', severity: 'error', category: 'grammar_structure', original: "He don't", corrected: "He doesn't", explanation: 'Third-person singular takes "doesn\'t".' },
        { id: 'ge6', severity: 'error', category: 'spelling_typo', original: 'seperate the deployment untill', corrected: 'separate the deployment until', explanation: 'Fix typos "separate" and "until".' },
        { id: 'ge7', severity: 'style', category: 'awkward_expression', original: 'very like', corrected: 'really like', explanation: 'More idiomatic English phrasing.' },
        { id: 'ge8', severity: 'error', category: 'spelling_typo', original: 'alot', corrected: 'a lot', explanation: '"A lot" is two separate words.' },
      ],
    },
  },
  {
    id: 'gr-en-clean',
    lang: 'en',
    title: 'Clean Prose (Strict Check)',
    subtitle: 'Verifies strict mode makes zero phantom edits',
    mode: 'strict',
    input: `The migration finished twelve minutes ahead of schedule, with zero dropped packets across both regions.`,
    result: {
      score: 100,
      summary: 'No objective spelling, punctuation, or grammar errors found.',
      corrected_text: `The migration finished twelve minutes ahead of schedule, with zero dropped packets across both regions.`,
      issues: [],
    },
  },
];
export const GRAMMAR_EXAMPLES: GrammarExample[] = RAW_GRAMMAR_EXAMPLES.map(enrichGrammar);

export function getCleanerExamples(lang: Language) {
  return CLEANER_EXAMPLES.filter((e) => e.lang === lang);
}
export function getHumanizerExamples(lang: Language) {
  return HUMANIZER_EXAMPLES.filter((e) => e.lang === lang);
}
export function getGrammarExamples(lang: Language) {
  return GRAMMAR_EXAMPLES.filter((e) => e.lang === lang);
}
