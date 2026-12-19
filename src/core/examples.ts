import { BuiltinExample } from './types';
import { computeSlopScore, computeTextMetrics } from './metrics';
import { scanSlopRules } from './slopRules';

function enrichExample(example: BuiltinExample): BuiltinExample {
  const metricsBefore = computeTextMetrics(example.input, example.lang);
  const metricsAfter = computeTextMetrics(example.result.cleaned_text, example.lang);
  const breakdown = computeSlopScore(
    [],
    example.result.issues,
    metricsBefore
  ).breakdown;

  // Locate quotes back inside input text when possible so click-to-highlight works immediately
  const locatedIssues = example.result.issues.map((issue) => {
    const idx = example.input.indexOf(issue.quote);
    return idx >= 0
      ? { ...issue, start: idx, end: idx + issue.quote.length }
      : issue;
  });

  // Ensure any major rule matches appear neatly as well without duplicating quotes
  const _localCount = scanSlopRules(example.input, example.lang).length;
  void _localCount;

  return {
    ...example,
    result: {
      ...example.result,
      issues: locatedIssues,
      engine: 'demo',
      mode: 'trim',
      strictness: 'balanced',
      language: example.lang,
      category_breakdown: breakdown,
      metrics_before: metricsBefore,
      metrics_after: metricsAfter,
    },
  };
}

const RAW_EXAMPLES: BuiltinExample[] = [
  // ================= CHINESE (4) =================
  {
    id: 'zh-weekly',
    lang: 'zh',
    tag: '周报水分',
    title: 'AI 味周报',
    subtitle: '黑话密集 + 无量化进展 + 客套收尾',
    input: `好的，这是一个非常好的问题！下面我为你梳理一份本周工作总结。

在当今快速变化的数字化时代，本周我们团队围绕“降本增效”与“高质量发展”的底层逻辑，全面赋能核心业务场景，取得了令人瞩目的阶段性进展。首先，我们对用户增长全链路进行了深度剖析与拉通，打通了关键数据闭环，显著提升了跨部门协同效率；其次，与此同时，我们稳步推进了推荐算法项目的持续优化，不仅如此，我们还沉淀了一套可复用的方法论，为后续产品迭代保驾护航、注入了新的动能。

值得注意的是，目前新上线的灰度实验已覆盖 12% 流量，次日留存率从 31.4% 提升至 33.8%，接口 P99 延迟从 420ms 降至 265ms；不过支付回调仍有 2 个偶发超时 bug 尚未定位。总的来说，下周我们将继续以用户价值为抓手，进一步对齐各方目标，推动业务迈上新的台阶。

希望以上信息对你有所帮助，如果还有其他问题欢迎随时告诉我！`,
    result: {
      slop_score: 86,
      water_ratio_label: '重度注水 · 纯废话文学',
      cleaned_text: `本周核心进展：
- 灰度实验覆盖 12% 流量：次日留存从 31.4% 升至 33.8%（+2.4 pp）。
- 推荐接口优化：P99 延迟从 420ms 降至 265ms（-36.9%）。

遗留问题：
- 支付回调仍有 2 个偶发超时 bug 未定位，需下周跟进。`,
      skeleton: {
        core_conclusion: '本周灰度实验带来次日留存 +2.4 个百分点与接口 P99 延迟 -36.9% 的改善，但存在 2 个未定位的支付超时 bug。',
        key_facts: [
          '灰度实验覆盖流量比例为 12%。',
          '次日留存率由 31.4% 提升至 33.8%。',
          '接口 P99 延迟由 420ms 降至 265ms。',
          '支付回调存在 2 个偶发超时 bug 尚未定位。',
        ],
        assumptions_or_gaps: [
          '声称“沉淀了可复用方法论”“赋能核心业务”，但未给出文档链接、适用团队或复用次数。',
          '次日留存 +2.4 pp 未说明样本量与统计显著性（是否为灰度窗口期噪声）。',
          '未交代 2 个支付超时 bug 的负责人、影响订单比例与修复截止时间。',
        ],
      },
      issues: [
        {
          id: 'ex-zw-1',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: '好的，这是一个非常好的问题！下面我为你梳理一份本周工作总结。',
          reason: '典型 AI 讨好式开场与报幕废话，零信息量。',
          source: 'llm',
        },
        {
          id: 'ex-zw-2',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: '在当今快速变化的数字化时代，',
          reason: '空洞时代背景开场，周报完全不需要铺垫宏大叙事。',
          source: 'llm',
        },
        {
          id: 'ex-zw-3',
          category: 'empty_claim',
          severity: 3,
          quote: '全面赋能核心业务场景，取得了令人瞩目的阶段性进展。',
          reason: '无任何具体交付物或数值支撑的黑话堆砌。',
          source: 'llm',
        },
        {
          id: 'ex-zw-4',
          category: 'empty_claim',
          severity: 3,
          quote: '深度剖析与拉通，打通了关键数据闭环，显著提升了跨部门协同效率',
          reason: '连续 4 个互联网黑话，未说明打通了哪两个系统、节省了多少工时。',
          source: 'llm',
        },
        {
          id: 'ex-zw-5',
          category: 'transition_cliche',
          severity: 2,
          quote: '其次，与此同时，',
          reason: '机械连接词叠用，破坏阅读节奏。',
          source: 'llm',
        },
        {
          id: 'ex-zw-6',
          category: 'empty_claim',
          severity: 2,
          quote: '稳步推进了推荐算法项目的持续优化',
          reason: '模糊周报套话，缺具体版本与上线指标。',
          source: 'llm',
        },
        {
          id: 'ex-zw-7',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: '希望以上信息对你有所帮助，如果还有其他问题欢迎随时告诉我！',
          reason: '客服式客套收尾，直接删除。',
          source: 'llm',
        },
      ],
      follow_up_questions: [
        '12% 灰度实验对应的样本量和运行天数是多少？留存变化是否通过显著性检验？',
        '那 2 个支付回调超时 bug 的影响面（失败单数/金额）和负责人是谁？',
        '所谓的“方法论”具体是指什么文档？有链接或被谁实际复用了吗？',
      ],
    },
  },
  {
    id: 'zh-hedging',
    lang: 'zh',
    tag: '和稀泥',
    title: '和稀泥技术选型',
    subtitle: '两边都对 + 没有判断阈值',
    input: `这是一个非常值得思考的问题。关于初创团队究竟该选择单体架构还是微服务架构，其实没有绝对的对错，既有其优点，也有其缺点。

一方面，微服务能够带来更好的扩展性与团队解耦，更重要的是，它能为未来的高速发展打下坚实基础；另一方面，单体架构简单直接，在开发初期显著提升了迭代效率。归根结底，这需要根据综合考虑，具体情况具体分析，因人而异，取决于多种因素。不可否认的是，不同团队在不同的发展阶段应该找到一个最佳平衡点。

一般来说，只要团队保持良好的沟通并持续优化工程规范，无论是单体还是微服务，都能够为业务价值最大化保驾护航。总而言之，建议大家根据自身实际情况审慎决策。`,
    result: {
      slop_score: 91,
      water_ratio_label: '重度注水 · 纯废话文学',
      cleaned_text: `初创团队应默认从模块化单体开始，仅在明确触发以下条件时再拆分服务：
1. 研发人数超过 15–20 人，单一代码库合并冲突或部署排队成为主要瓶颈；
2. 存在独立扩容或不同合规/故障隔离要求的模块（如支付、推理网关）。

若不满足上述条件，过早采用微服务通常只会引入分布式追踪、重试和跨服务事务成本，而不会加速迭代。`,
      skeleton: {
        core_conclusion: '原文回避了选型结论，全部由“两边都对、看情况”的正确废话构成，未提供任何可操作的触发阈值。',
        key_facts: [
          '原文没有任何团队规模、部署频率、故障率或成本数据。',
          '唯一成立的定性关系：单体早期迭代简单；微服务适合团队解耦与独立扩容。',
        ],
        assumptions_or_gaps: [
          '没有给出从单体迁移到微服务的团队规模、QPS 或部署耗时阈值。',
          '把“微服务”默认等同于“未来高速发展必备”，忽略了大量高流量模块化单体的事实。',
          '未提及运维人力成本（监控、CI/CD、分布式事务）这一初创团队最大约束。',
        ],
      },
      issues: [
        {
          id: 'ex-zh-1',
          category: 'hedging',
          severity: 3,
          quote: '没有绝对的对错，既有其优点，也有其缺点。',
          reason: '经典无立场双面套话，未对比成本权重。',
          source: 'llm',
        },
        {
          id: 'ex-zh-2',
          category: 'transition_cliche',
          severity: 2,
          quote: '一方面，微服务能够带来更好的扩展性与团队解耦',
          reason: '对称式八股balance结构。',
          source: 'llm',
        },
        {
          id: 'ex-zh-3',
          category: 'hedging',
          severity: 3,
          quote: '需要根据综合考虑，具体情况具体分析，因人而异，取决于多种因素。',
          reason: '四连环和稀泥，没有任何一个具体的决策变量。',
          source: 'llm',
        },
        {
          id: 'ex-zh-4',
          category: 'hedging',
          severity: 2,
          quote: '找到一个最佳平衡点。',
          reason: '空泛折中口号，未定义“平衡点”是什么配置。',
          source: 'llm',
        },
        {
          id: 'ex-zh-5',
          category: 'empty_claim',
          severity: 3,
          quote: '为业务价值最大化保驾护航。',
          reason: '不可证伪的宣传套话。',
          source: 'llm',
        },
      ],
      follow_up_questions: [
        '当前团队有多少后端工程师，有无专职 SRE/DevOps？',
        '各业务模块的发布频率与峰值 QPS 差距有多大？',
      ],
    },
  },
  {
    id: 'zh-essay',
    lang: 'zh',
    tag: '鸡汤升华',
    title: '鸡汤风 AI 观点文',
    subtitle: '伪深刻对比句 + 密集破折号 + 升华结尾',
    input: `随着人工智能技术的飞速发展，我们正站在一个前所未有的时代拐点。真正的问题从来都不是 AI 会不会取代人类——而是你是否准备好拥抱变化。

AI 不仅是一种工具，更是一面镜子——它映射出我们的认知边界、思考深度与协作方式。换句话说，那些善于与 AI 共舞的人，将在未来的职场中占据不可或缺的位置。这不仅仅是效率的跃迁，更是思维范式的颠覆性重构。

请记住：工具永远在迭代，但人类的好奇心与创造力才是永恒的底层逻辑。让我们一起迈向人机协同的全新纪元——因为唯有如此，才能在不确定的时代里赢得确定性的未来！`,
    result: {
      slop_score: 94,
      water_ratio_label: '重度注水 · 纯废话文学',
      cleaned_text: `原文几乎不含可验证的论据或行动建议，剥离修辞后仅剩一个平庸命题：
- AI 工具正在改变部分工作流程，能熟练使用工具的人可能获得效率优势。`,
      skeleton: {
        core_conclusion: '去除修辞与鸡汤后，全文仅表达“熟练使用 AI 工具可能带来职场优势”这一常识性判断，没有任何案例、数据或方法。',
        key_facts: [
          '（原文未包含任何可证伪事实、统计数据、研究引用或具体职业案例。）',
        ],
        assumptions_or_gaps: [
          '未定义“拥抱变化”“善于与 AI 共舞”具体指什么技能或工作流。',
          '没有区分受 AI 替代风险高与互补性强的具体工种。',
          '“人类的好奇心与创造力是永恒的底层逻辑”属于情绪抒情，缺乏证据边界。',
        ],
      },
      issues: [
        {
          id: 'ex-ze-1',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: '随着人工智能技术的飞速发展，我们正站在一个前所未有的时代拐点。',
          reason: '模板化宏大叙事起手，毫无信息密度。',
          source: 'llm',
        },
        {
          id: 'ex-ze-2',
          category: 'structural_tell',
          severity: 3,
          quote: '不是 AI 会不会取代人类——而是你是否准备好拥抱变化',
          reason: '典型 AI “不是 X——而是 Y”伪深刻翻转修辞。',
          source: 'llm',
        },
        {
          id: 'ex-ze-3',
          category: 'structural_tell',
          severity: 3,
          quote: '不仅是效率的跃迁，更是思维范式的颠覆性重构',
          reason: '过度对称的“不仅是……更是……”升华句式。',
          source: 'llm',
        },
        {
          id: 'ex-ze-4',
          category: 'empty_claim',
          severity: 2,
          quote: '永恒的底层逻辑',
          reason: '概念包装词，未提供任何可验证机制。',
          source: 'llm',
        },
        {
          id: 'ex-ze-5',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: '让我们一起迈向人机协同的全新纪元——因为唯有如此，才能在不确定的时代里赢得确定性的未来！',
          reason: '纯鸡汤强行升华收尾。',
          source: 'llm',
        },
      ],
      follow_up_questions: [
        '具体哪类岗位或任务在引入 AI 后有实测的效率提升或裁员数据？',
        '普通从业者明天就能执行的 2–3 个具体学习动作是什么？',
      ],
    },
  },
  {
    id: 'zh-pr',
    lang: 'zh',
    tag: '发布通稿',
    title: '空洞产品发布稿',
    subtitle: '加粗列表模板 + 夸大形容词',
    input: `今天，我们隆重推出新一代智能协作平台 V3.0，以全方位、颠覆性的创新体验，重新定义团队生产力！以下是三大核心亮点：

- **极致智能：** 深度融合前沿大模型，为每一位成员注入强劲动能，大幅提升协作效率。
- **无缝协同：** 打造端到端全链路闭环生态，真正拉通研发、产品与运营的沟通心智。
- **安全可靠：** 以顶层设计为企业数据保驾护航，让每一次决策都更加稳健从容。

实际上，本次更新修复了 Windows 端 1.8GB 内存泄漏问题，并把离线文档同步冲突率从 4.3% 降到了 0.4%，同时增加了 SSO（SAML 2.0）登录支持。展望未来，我们将继续携手广大用户共创辉煌！`,
    result: {
      slop_score: 72,
      water_ratio_label: '高含水量 · AI 味扑鼻',
      cleaned_text: `V3.0 更新内容：
- 修复 Windows 端内存泄漏问题（原占用约 1.8GB）。
- 离线文档同步冲突率从 4.3% 降至 0.4%。
- 新增 SSO（SAML 2.0）单点登录支持。`,
      skeleton: {
        core_conclusion: 'V3.0 的实际价值集中在修复 Windows 内存泄漏、降低离线同步冲突率及补齐 SAML 2.0 SSO，而非宣传稿中的空洞亮点。',
        key_facts: [
          '修复 Windows 端 1.8GB 内存泄漏问题。',
          '离线文档同步冲突率由 4.3% 降至 0.4%。',
          '新增 SAML 2.0 SSO 登录支持。',
        ],
        assumptions_or_gaps: [
          '前三条“核心亮点”全部为空话，未对应任何新功能名称、定价变化或基准测试。',
          '未说明升级是否有破坏性变更（breaking changes）或迁移成本。',
        ],
      },
      issues: [
        {
          id: 'ex-zp-1',
          category: 'empty_claim',
          severity: 3,
          quote: '全方位、颠覆性的创新体验，重新定义团队生产力',
          reason: '无任何基准对比的营销夸大词。',
          source: 'llm',
        },
        {
          id: 'ex-zp-2',
          category: 'structural_tell',
          severity: 2,
          quote: '以下是三大核心亮点：',
          reason: '典型 AI 加粗三点列表模板，真正干货被埋在了最后一段。',
          source: 'llm',
        },
        {
          id: 'ex-zp-3',
          category: 'empty_claim',
          severity: 3,
          quote: '打造端到端全链路闭环生态，真正拉通研发、产品与运营的沟通心智。',
          reason: '密集黑话堆叠，没有说明新增了哪个接口或功能。',
          source: 'llm',
        },
        {
          id: 'ex-zp-4',
          category: 'opening_closing_fluff',
          severity: 2,
          quote: '展望未来，我们将继续携手广大用户共创辉煌！',
          reason: '无路线图和时间的模板式收尾。',
          source: 'llm',
        },
      ],
    },
  },

  // ================= ENGLISH (4) =================
  {
    id: 'en-weekly',
    lang: 'en',
    tag: 'Weekly Report',
    title: 'AI-Slop Weekly Update',
    subtitle: 'Buzzwords + filler opener + buried facts',
    input: `That's a great question! Certainly, here's a comprehensive weekly update on our engineering initiatives.

In today's fast-paced landscape, our team worked tirelessly to foster cross-functional synergy and leverage cutting-edge methodologies to unlock the full potential of our core platform. Furthermore, we delved into the multifaceted tapestry of our onboarding funnel to deliver actionable insights and drive transformative, next-level value. Moreover, it's important to note that we rolled out the new caching layer to 25% of production traffic on Tuesday, cutting median API latency from 180ms to 74ms and reducing Redis CPU load by 19%. However, Safari 17 users still hit a layout shift bug on the billing page that remains unassigned.

In conclusion, all in all, we are confident these pivotal steps will seamlessly move the needle going forward. I hope this helps — please don't hesitate to reach out if you have any questions!`,
    result: {
      slop_score: 84,
      water_ratio_label: 'Severe Slop · Pure Fluff',
      cleaned_text: `Weekly Engineering Update:
- Rolled out new caching layer to 25% of production traffic on Tuesday.
- Median API latency dropped from 180ms to 74ms (-58.9%).
- Redis CPU load dropped by 19%.

Open Blocker:
- Billing page layout shift bug on Safari 17 is still unassigned.`,
      skeleton: {
        core_conclusion: 'The new caching layer cut median API latency by 58.9% and Redis CPU by 19% at 25% rollout, while a Safari 17 billing bug remains unowned.',
        key_facts: [
          'Caching layer deployed to 25% of production traffic on Tuesday.',
          'Median API latency dropped from 180ms to 74ms.',
          'Redis CPU load decreased by 19%.',
          'Safari 17 billing-page layout shift bug has no owner assigned.',
        ],
        assumptions_or_gaps: [
          'Claims about "onboarding funnel actionable insights" cite zero experiments, metrics, or deliverables.',
          'No target date for ramping caching layer from 25% to 100%, and no error-rate or p99 latency figure reported.',
        ],
      },
      issues: [
        {
          id: 'ex-ew-1',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: "That's a great question! Certainly, here's a comprehensive weekly update",
          reason: 'Sycophantic chatbot opener with zero informational value.',
          source: 'llm',
        },
        {
          id: 'ex-ew-2',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: "In today's fast-paced landscape,",
          reason: 'Empty scene-setting cliché.',
          source: 'llm',
        },
        {
          id: 'ex-ew-3',
          category: 'empty_claim',
          severity: 3,
          quote: 'foster cross-functional synergy and leverage cutting-edge methodologies to unlock the full potential',
          reason: 'Dense buzzword salad masking what work actually happened.',
          source: 'llm',
        },
        {
          id: 'ex-ew-4',
          category: 'empty_claim',
          severity: 3,
          quote: 'delved into the multifaceted tapestry of our onboarding funnel to deliver actionable insights',
          reason: 'Classic LLM purple prose ("delve", "tapestry", "multifaceted") with zero concrete outcome.',
          source: 'llm',
        },
        {
          id: 'ex-ew-5',
          category: 'transition_cliche',
          severity: 2,
          quote: 'Moreover,',
          reason: 'Stacked mechanical essay transition.',
          source: 'llm',
        },
        {
          id: 'ex-ew-6',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: "I hope this helps — please don't hesitate to reach out if you have any questions!",
          reason: 'Boilerplate AI sign-off.',
          source: 'llm',
        },
      ],
      follow_up_questions: [
        'What happened to p99 latency and error rates after the 25% cache rollout?',
        'When will the Safari 17 billing bug be assigned, and how many checkout sessions does it affect?',
      ],
    },
  },
  {
    id: 'en-hedging',
    lang: 'en',
    tag: 'Both-Sides',
    title: 'Fence-Sitting Strategy Advice',
    subtitle: 'Endless hedging without decision rules',
    input: `When it comes to deciding whether a small SaaS team should build or buy authentication, there is no right or wrong answer. It's a double-edged sword with both pros and cons, and there is truly no one-size-fits-all solution.

On the other hand, building in-house offers robust flexibility and deep control, while buying an external provider can streamline development. Ultimately, the choice depends on various factors and should be evaluated on a case-by-case basis. To some extent, teams must strike the right balance between security, cost, and speed. Generally speaking, whatever path you choose, remember that execution plays a crucial role in long-term success.`,
    result: {
      slop_score: 89,
      water_ratio_label: 'Severe Slop · Pure Fluff',
      cleaned_text: `Default rule for small SaaS teams: buy managed auth (e.g., SSO/MFA/passkey providers) unless you have a dedicated security engineer or strict air-gapped compliance needs.

Switch to building in-house only if:
- Monthly active user (MAU) vendor pricing exceeds the annual cost of maintaining auth internally, OR
- You require custom cryptographic/protocol behavior vendors cannot support.`,
      skeleton: {
        core_conclusion: 'The source refuses to commit to a decision rule, repeating "it depends" variations without naming thresholds.',
        key_facts: [
          '(Zero pricing tiers, engineering hours, compliance standards, or MAU breakpoints cited in the source.)',
        ],
        assumptions_or_gaps: [
          'Omits the real trade-off: security liability (password resets, MFA, breach risk) vs. vendor lock-in and MAU fee scaling.',
          'No quantitative break-even point is suggested.',
        ],
      },
      issues: [
        {
          id: 'ex-eh-1',
          category: 'hedging',
          severity: 3,
          quote: 'there is no right or wrong answer. It\'s a double-edged sword with both pros and cons',
          reason: 'Triple cliché dodging a recommendation.',
          source: 'llm',
        },
        {
          id: 'ex-eh-2',
          category: 'hedging',
          severity: 3,
          quote: 'depends on various factors and should be evaluated on a case-by-case basis.',
          reason: 'Lists zero actual deciding variables.',
          source: 'llm',
        },
        {
          id: 'ex-eh-3',
          category: 'hedging',
          severity: 2,
          quote: 'strike the right balance between security, cost, and speed.',
          reason: 'Unactionable truism without weights or constraints.',
          source: 'llm',
        },
        {
          id: 'ex-eh-4',
          category: 'hedging',
          severity: 2,
          quote: 'plays a crucial role in',
          reason: 'Wordy hedge masking an empty concluding platitude.',
          source: 'llm',
        },
      ],
      follow_up_questions: [
        'What is your projected MAU over the next 12–24 months?',
        'Do enterprise customers require SOC 2, SAML SSO, or self-hosted air-gapped deployment?',
      ],
    },
  },
  {
    id: 'en-linkedin',
    lang: 'en',
    tag: 'LinkedIn Slop',
    title: 'Thought-Leadership Fluff',
    subtitle: 'Not just X, but Y + em-dash overload',
    input: `Here's the thing: in a world where everyone is chasing speed, the real secret isn't working harder — it's working smarter. Let's unpack this.

Great engineering culture is not just about writing code — it's about fostering a holistic ecosystem of relentless curiosity. It's a testament to the power of human empathy. Needless to say, AI is a game-changer that will revolutionize every industry — and arguably, leaders who fail to adapt will be left behind.

By embracing this paradigm shift, we can unlock unprecedented synergy and elevate our teams to the next level. Are you ready to take the leap?`,
    result: {
      slop_score: 95,
      water_ratio_label: 'Severe Slop · Pure Fluff',
      cleaned_text: `Distilled claim (unsupported):
- The author believes engineering teams should prioritize adaptability, empathy, and AI adoption over raw hours worked.

No evidence, case studies, or concrete practices are included.`,
      skeleton: {
        core_conclusion: 'Stripped of LinkedIn cadence and clichés, the post contains only generic slogans about working smarter and adopting AI.',
        key_facts: [
          '(Zero measurable facts, examples, or references appear anywhere in the post.)',
        ],
        assumptions_or_gaps: [
          '"Working smarter" and "holistic ecosystem of curiosity" are undefined slogans.',
          'Claims AI will "revolutionize every industry" without scoping timelines, error rates, or task suitability.',
        ],
      },
      issues: [
        {
          id: 'ex-el-1',
          category: 'structural_tell',
          severity: 3,
          quote: "the real secret isn't working harder — it's working smarter",
          reason: 'Signature AI/LinkedIn "not X — it\'s Y" framing paired with a tired cliché.',
          source: 'llm',
        },
        {
          id: 'ex-el-2',
          category: 'empty_claim',
          severity: 3,
          quote: 'fostering a holistic ecosystem of relentless curiosity. It\'s a testament to the power of human empathy.',
          reason: 'Pure purple prose with zero operational meaning.',
          source: 'llm',
        },
        {
          id: 'ex-el-3',
          category: 'empty_claim',
          severity: 3,
          quote: 'a game-changer that will revolutionize every industry',
          reason: 'Unsubstantiated superlative hype.',
          source: 'llm',
        },
        {
          id: 'ex-el-4',
          category: 'opening_closing_fluff',
          severity: 3,
          quote: 'By embracing this paradigm shift, we can unlock unprecedented synergy and elevate our teams to the next level.',
          reason: 'Empty motivational wrap-up packed with 5 buzzwords.',
          source: 'llm',
        },
      ],
    },
  },
  {
    id: 'en-pr',
    lang: 'en',
    tag: 'Launch Post',
    title: 'Buzzword-Heavy Release Note',
    subtitle: 'Bold-lead bullets hiding 3 real changes',
    input: `We are thrilled to announce Acme Sync v4.0 — a groundbreaking, world-class, transformative release designed to empower modern teams! Let's dive in:

- **Seamless Intelligence:** Leverages cutting-edge architecture to deliver impactful, next-level collaboration.
- **Holistic Reliability:** A robust, best-in-class foundation underscoring our unwavering commitment to excellence.
- **Streamlined Velocity:** Revolutionizes daily workflows across your entire ecosystem so nothing slows you down.

In reality, v4.0 drops cold-start time from 3.2s to 0.9s, adds offline conflict resolution using CRDTs, and fixes a memory spike when opening workspaces larger than 500MB. Looking ahead, we can't wait to continue shaping the future together!`,
    result: {
      slop_score: 76,
      water_ratio_label: 'High Noise · Heavily AI-Flavored',
      cleaned_text: `Acme Sync v4.0 release notes:
- Cold-start time reduced from 3.2s to 0.9s (-71.9%).
- Added CRDT-based offline conflict resolution.
- Fixed memory spike when opening workspaces > 500MB.`,
      skeleton: {
        core_conclusion: 'v4.0 delivers three concrete engineering wins (faster cold start, CRDT offline sync, >500MB workspace fix) buried beneath promotional hype.',
        key_facts: [
          'Cold-start time fell from 3.2s to 0.9s.',
          'Offline conflict resolution now uses CRDTs.',
          'Fixed memory spike on workspaces larger than 500MB.',
        ],
        assumptions_or_gaps: [
          'All three bold-lead bullet points contain zero feature descriptions or benchmarks.',
          'No hardware/OS spec provided for the 3.2s → 0.9s cold-start measurement.',
        ],
      },
      issues: [
        {
          id: 'ex-ep-1',
          category: 'empty_claim',
          severity: 3,
          quote: 'groundbreaking, world-class, transformative release designed to empower modern teams',
          reason: 'Stack of unsubstantiated marketing superlatives.',
          source: 'llm',
        },
        {
          id: 'ex-ep-2',
          category: 'structural_tell',
          severity: 2,
          quote: '- **Seamless Intelligence:** Leverages cutting-edge architecture to deliver impactful, next-level collaboration.',
          reason: 'Template bold-lead bullet packed with empty adjectives.',
          source: 'llm',
        },
        {
          id: 'ex-ep-3',
          category: 'opening_closing_fluff',
          severity: 2,
          quote: "Looking ahead, we can't wait to continue shaping the future together!",
          reason: 'Empty forward-looking slogan lacking roadmap dates.',
          source: 'llm',
        },
      ],
    },
  },
];

export const BUILTIN_EXAMPLES: BuiltinExample[] = RAW_EXAMPLES.map(enrichExample);

export function getExamplesByLang(lang: 'zh' | 'en'): BuiltinExample[] {
  return BUILTIN_EXAMPLES.filter((e) => e.lang === lang);
}
