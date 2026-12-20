import {
  CustomRule,
  Language,
  RuleMatch,
  SlopCategory,
  SlopRule,
  SlopSeverity,
  Strictness,
} from './types';
import { scanEverydayFillers } from './fillerDetector';

function en(
  id: string,
  category: SlopCategory,
  severity: SlopSeverity,
  source: string,
  reason: string,
  options?: { replacement?: string; stripAt?: Strictness; stripMode?: 'phrase' | 'sentence' | 'keep_flag' }
): SlopRule {
  return {
    id: `en-${id}`,
    category,
    severity,
    pattern: new RegExp(source, 'gi'),
    reason,
    replacement: options?.replacement,
    stripAt: options?.stripAt ?? (severity >= 2 ? 'balanced' : 'ruthless'),
    stripMode: options?.stripMode ?? 'phrase',
  };
}

function zh(
  id: string,
  category: SlopCategory,
  severity: SlopSeverity,
  source: string,
  reason: string,
  options?: { replacement?: string; stripAt?: Strictness; stripMode?: 'phrase' | 'sentence' | 'keep_flag' }
): SlopRule {
  return {
    id: `zh-${id}`,
    category,
    severity,
    pattern: new RegExp(source, 'g'),
    reason,
    replacement: options?.replacement,
    stripAt: options?.stripAt ?? (severity >= 2 ? 'balanced' : 'ruthless'),
    stripMode: options?.stripMode ?? 'phrase',
  };
}

/**
 * Curated Chinese AI-slop rules (75+ patterns across 5 lexical/structural categories;
 * algorithmic repetition & burstiness are detected separately in metrics.ts).
 */
export const ZH_RULES: SlopRule[] = [
  // Opening / Closing fluff & disclaimers
  zh('oc-1', 'opening_closing_fluff', 3, '(?:(?:好的|当然(?:可以)?)[，,。!！]?\\s*)?这是一个(?:非常|很|十分)?(?:好|棒|深刻|有价值|值得思考)的问题[，,。!！]?', '典型 AI 讨好式开场白，无任何信息增量', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-2', 'opening_closing_fluff', 3, '当然[，,]?\\s*(?:我很乐意|让我来|下面我)(?:为你|为您|来|详细)?(?:解答|介绍|分析|梳理|说明|拆解)[。，,:：]?', '客套开场过渡，可直接进入结论', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-3', 'opening_closing_fluff', 3, '希望(?:以上|这些|上述|这)(?:信息|内容|分析|建议)?(?:能够|可以|能)?(?:对[你您]有所|对[你您]有?|帮到[你您]|有所)(?:帮助)?[。!！~]*', '机械客套收尾语', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-24', 'opening_closing_fluff', 3, '^(?:好的[，,。!！]+\\s*(?:没问题[，,。!！]+\\s*)?(?:下面(?:为您|为你|是)(?:起草|整理|优化|生成|准备)[^：:\\n]{0,30}[：:]?)?)', 'AI 应答式开场套话，可直接展示正文', { stripAt: 'gentle', replacement: '' }),
  zh('oc-25', 'opening_closing_fluff', 3, '亲爱的用户[，,]\\s*非常理解您[^！!。\\n]{0,25}[！!。]?', '过度安抚的客服开场模板', { stripAt: 'gentle', replacement: '' }),
  zh('oc-26', 'opening_closing_fluff', 2, '祝[你您](?:生活|工作|一切)(?:愉快|顺利)[！!。~]*', '通用客套结语，可省略', { stripAt: 'gentle', replacement: '' }),
  zh('oc-4', 'opening_closing_fluff', 3, '(?:如果[你您]还?有(?:任何|其他)?(?:问题|疑问|需求)[，,]?\\s*)?(?:欢迎)?随时(?:告诉我|提问|交流|沟通|联系我)[。!！~]*', '标准客服式结尾套话', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-5', 'opening_closing_fluff', 2, '总而言之[，,]?', '机械总结引导词，删除后结论更干脆', { stripAt: 'gentle', replacement: '' }),
  zh('oc-6', 'opening_closing_fluff', 2, '综上所述[，,]?', '八股式总结开场', { stripAt: 'gentle', replacement: '' }),
  zh('oc-7', 'opening_closing_fluff', 2, '总的来说[，,]?', '空泛总结套话', { stripAt: 'balanced', replacement: '' }),
  zh('oc-8', 'opening_closing_fluff', 2, '简而言之[，,]?', '提示词残留：直接给出结论即可', { stripAt: 'balanced', replacement: '' }),
  zh('oc-9', 'opening_closing_fluff', 2, '值得注意的是[，,]?', '多余注意力提示词，重要信息应直接陈述', { stripAt: 'gentle', replacement: '' }),
  zh('oc-10', 'opening_closing_fluff', 2, '不可否认(?:的是)?[，,]?', '缺乏论证的绝对化起手式', { stripAt: 'gentle', replacement: '' }),
  zh('oc-11', 'opening_closing_fluff', 2, '需要(?:特别)?(?:指出|强调|注意|说明)的是[，,]?', '冗余引导句式', { stripAt: 'gentle', replacement: '' }),
  zh('oc-12', 'opening_closing_fluff', 3, '作为(?:一个|一名)AI(?:语言模型|助手)?[，,]?', 'AI 身份免责声明', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-13', 'opening_closing_fluff', 3, '在(?:当今|这个)(?:快速变化|瞬息万变|高度互联|数字化|信息爆炸|充满挑战)(?:的时代|社会|背景下)[，,]?', '经典空洞时代背景开场', { stripAt: 'gentle', replacement: '' }),
  zh('oc-14', 'opening_closing_fluff', 3, '随着(?:科技|技术|人工智能|AI|时代)(?:的)?(?:飞速|迅速|快速|不断|蓬勃)(?:发展|进步|演进)[，,]?', '典型高考/AI 八股起手', { stripAt: 'gentle', replacement: '' }),
  zh('oc-15', 'opening_closing_fluff', 3, '让我们(?:一起|共同)?(?:期待|迎接|迈向|开启|见证)[^。!！\\n]*[。!！]?', '空洞鸡汤式升华收尾', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-16', 'opening_closing_fluff', 2, '归根结底[，,]?', '高频升华过渡词', { stripAt: 'balanced', replacement: '' }),
  zh('oc-17', 'opening_closing_fluff', 2, '展望未来[，,]?', '无具体里程碑的空泛展望', { stripAt: 'gentle', replacement: '' }),
  zh('oc-18', 'opening_closing_fluff', 3, '(?:只要我们|唯有如此[，,]?才能)[^。!！\\n]{0,40}(?:未来|成功|辉煌|共赢|新高)[。!！]?', '强行升华结尾', { stripAt: 'gentle', stripMode: 'sentence' }),
  zh('oc-19', 'opening_closing_fluff', 2, '(?:以上|本回答)(?:内容)?仅供参考[，,]?(?:不构成[^。\\n]*)[。]?', '套话免责声明', { stripAt: 'balanced', stripMode: 'sentence' }),
  zh('oc-20', 'opening_closing_fluff', 2, '毫无疑问[，,]?', '情绪强化词，不能替代证据', { stripAt: 'balanced', replacement: '' }),
  zh('oc-21', 'opening_closing_fluff', 2, '显而易见[，,]?', '武断前提词，往往遮盖论证缺口', { stripAt: 'balanced', replacement: '' }),
  zh('oc-22', 'opening_closing_fluff', 2, '众所周知[，,]?', '诉诸常识套话，缺乏来源', { stripAt: 'balanced', replacement: '' }),
  zh('oc-23', 'opening_closing_fluff', 2, '接下来[，,]?(?:我们将|我会|让我们)(?:从以下(?:几|多)个方面)?(?:进行)?(?:深入|详细|系统)(?:探讨|分析|梳理|剖析)[。:：]?', '结构报幕废话', { stripAt: 'gentle', stripMode: 'sentence' }),

  // Transition cliches
  zh('tr-1', 'transition_cliche', 2, '不仅如此[，,]?', '高频机械连接词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-2', 'transition_cliche', 2, '更重要的是[，,]?', '机械递进词，直接写论点更清晰', { stripAt: 'balanced', replacement: '' }),
  zh('tr-3', 'transition_cliche', 2, '与此同时[，,]?', '高频机械并列过渡', { stripAt: 'balanced', replacement: '同时，' }),
  zh('tr-4', 'transition_cliche', 1, '此外[，,]?', 'AI 高频堆叠过渡词', { stripAt: 'ruthless', replacement: '' }),
  zh('tr-5', 'transition_cliche', 1, '另外[，,]?', '弱信息过渡词', { stripAt: 'ruthless', replacement: '' }),
  zh('tr-6', 'transition_cliche', 2, '换句话说[，,]?', '往往预示同义反复/车轱辘话', { stripAt: 'balanced', replacement: '' }),
  zh('tr-7', 'transition_cliche', 2, '事实上[，,]?', '多余强调引导词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-8', 'transition_cliche', 2, '从某种意义上说[，,]?', '模糊化限定过渡', { stripAt: 'balanced', replacement: '' }),
  zh('tr-9', 'transition_cliche', 2, '从(?:这个|宏观|微观|长远|整体)角度(?:来看|出发)[，,]?', '空泛视角切换词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-10', 'transition_cliche', 2, '毋庸置疑[，,]?', '强行肯定连接词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-11', 'transition_cliche', 2, '在这一过程中[，,]?', '填充性过渡短语', { stripAt: 'balanced', replacement: '' }),
  zh('tr-12', 'transition_cliche', 2, '是一把双刃剑', '陈词滥调比喻，建议直接列出收益与代价', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  zh('tr-13', 'transition_cliche', 2, '显而易见的是[，,]?', '武断连接词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-14', 'transition_cliche', 2, '由此可见[，,]?', '模板化推导词', { stripAt: 'ruthless', replacement: '因此，' }),
  zh('tr-15', 'transition_cliche', 2, '基于以上(?:分析|考量|原因)[，,]?', '套话衔接词', { stripAt: 'balanced', replacement: '' }),
  zh('tr-16', 'transition_cliche', 2, '首先[，,][^。\\n]{0,30}其次[，,]', '对称式模板枚举', { stripAt: 'ruthless', stripMode: 'keep_flag' }),
  zh('tr-17', 'transition_cliche', 2, '一方面[，,][\\s\\S]{0,60}另一方面[，,]', '对称式 AI 八股平衡句式', { stripAt: 'ruthless', stripMode: 'keep_flag' }),
  zh('tr-18', 'transition_cliche', 1, '诚然[，,]?', '书面套话转折', { stripAt: 'ruthless', replacement: '' }),

  // Empty claims / buzzwords
  zh('ec-1', 'empty_claim', 3, '赋能', '典型空洞大词：应说明具体提供了什么工具、数据或能力', { stripMode: 'keep_flag' }),
  zh('ec-2', 'empty_claim', 3, '抓手(?!卡扣|结构|夹具|机构|开关|把手|配件|螺母|螺丝|孔|槽|机械)', '职场黑话：请改为具体行动或指标', { stripMode: 'keep_flag' }),
  zh('ec-3', 'empty_claim', 3, '闭环(?!温控|控制|反馈|系统|电路|回路|电机|伺服|制冷|空调|管路)', '高频黑话：未说明起止步骤和验收标准', { stripMode: 'keep_flag' }),
  zh('ec-4', 'empty_claim', 2, '底层逻辑', '滥用概念词：建议直接说明因果机制', { stripMode: 'keep_flag' }),
  zh('ec-5', 'empty_claim', 2, '显著提升', '无量化指标的断言：提升了多少？对比基线是什么？', { stripMode: 'keep_flag' }),
  zh('ec-6', 'empty_claim', 2, '大幅(?:度)?(?:提升|提高|优化|降低|改善|增长)', '缺少具体百分比或前后数值', { stripMode: 'keep_flag' }),
  zh('ec-7', 'empty_claim', 2, '深刻(?:的)?影响', '缺乏具体受影响对象与量化程度', { stripMode: 'keep_flag' }),
  zh('ec-8', 'empty_claim', 2, '全方位(?:的|地)?', '夸张修饰词，通常缺乏覆盖清单', { stripAt: 'balanced', replacement: '' }),
  zh('ec-9', 'empty_claim', 3, '颠覆性(?:的)?', '过度夸大形容词，缺少行业对比证据', { stripMode: 'keep_flag' }),
  zh('ec-10', 'empty_claim', 2, '生态(?:体系|系统|建设)?', '易泛滥的宏大词（如非生物学语境请具体说明参与方）', { stripMode: 'keep_flag' }),
  zh('ec-11', 'empty_claim', 3, '颗粒度', '互联网黑话：建议改为“细节程度”', { stripAt: 'balanced', replacement: '细节' }),
  zh('ec-12', 'empty_claim', 3, '对齐(?!表格|文档|文字|排版|页面|图片|按钮|坐标|像素|边框|列|行|数据|格式)', '常见黑话：建议改为“确认一致”', { stripAt: 'balanced', replacement: '确认一致' }),
  zh('ec-13', 'empty_claim', 3, '拉通', '黑话：建议改为“跨团队协同”或具体负责人', { stripMode: 'keep_flag' }),
  zh('ec-14', 'empty_claim', 3, '打通', '黑话：请说明具体对接了哪些接口或流程', { stripMode: 'keep_flag' }),
  zh('ec-15', 'empty_claim', 2, '沉淀', '模糊动词：改为“整理为文档/模板/数据”更清楚', { stripMode: 'keep_flag' }),
  zh('ec-16', 'empty_claim', 2, '方法论', '泛化词：若无具体步骤则为包装词', { stripMode: 'keep_flag' }),
  zh('ec-17', 'empty_claim', 2, '心智(?:占领|建设)?', '营销空词：缺少调研或留存证据', { stripMode: 'keep_flag' }),
  zh('ec-18', 'empty_claim', 2, '顶层设计', '空洞宏大词，缺少执行路径', { stripMode: 'keep_flag' }),
  zh('ec-19', 'empty_claim', 2, '高质量发展', '口号式表达，无具体KPI', { stripMode: 'keep_flag' }),
  zh('ec-20', 'empty_claim', 2, '协同效应', '抽象词：请指出谁和谁产生了什么可量化增量', { stripMode: 'keep_flag' }),
  zh('ec-21', 'empty_claim', 2, '降本增效', '口号词：省了多少钱/工时？效率提升多少？', { stripMode: 'keep_flag' }),
  zh('ec-22', 'empty_claim', 2, '价值最大化', '不可证伪的空话', { stripMode: 'keep_flag' }),
  zh('ec-23', 'empty_claim', 2, '可持续(?:的)?(?:发展|增长)', '常见套话，需附带成本或周期约束', { stripMode: 'keep_flag' }),
  zh('ec-24', 'empty_claim', 2, '不可或缺(?:的)?', '过度拔高修饰', { stripAt: 'ruthless', replacement: '关键' }),
  zh('ec-25', 'empty_claim', 2, '至关重要', 'AI 高频夸大词，删去后看论点是否仍成立', { stripAt: 'balanced', replacement: '关键' }),
  zh('ec-26', 'empty_claim', 2, '前所未有', '缺乏历史对比数据支撑', { stripMode: 'keep_flag' }),
  zh('ec-27', 'empty_claim', 2, '保驾护航', '宣传口号词，未描述具体风险控制手段', { stripMode: 'keep_flag' }),
  zh('ec-28', 'empty_claim', 2, '注入(?:了)?(?:新的|强劲)?(?:活力|动力|动能)', '典型公文/AI 虚词', { stripMode: 'keep_flag' }),
  zh('ec-29', 'empty_claim', 2, '迈上(?:了)?新(?:的)?台阶', '无数字支撑的进展描述', { stripMode: 'keep_flag' }),
  zh('ec-30', 'empty_claim', 2, '取得(?:了)?(?:显著|积极|良好|令人瞩目|突破性)(?:的)?(?:进展|成效|成果)', '典型周报水分：缺具体交付物与数据', { stripMode: 'keep_flag' }),
  zh('ec-31', 'empty_claim', 2, '稳步推进', '周报套话：完成了百分之几？卡点在哪？', { stripMode: 'keep_flag' }),
  zh('ec-32', 'empty_claim', 2, '持续优化', '模糊动作：优化了哪个指标/模块？', { stripMode: 'keep_flag' }),
  zh('ec-33', 'empty_claim', 2, '深度(?:融合|剖析|赋能|挖掘|解读)', '空泛程度副词', { stripAt: 'balanced', replacement: '' }),
  zh('ec-34', 'empty_claim', 2, '全链路', '包装黑话：建议直接写明涉及哪几个环节', { stripMode: 'keep_flag' }),

  // Hedging / Both-sidesism
  zh('hd-1', 'hedging', 3, '具体情况具体分析', '典型和稀泥，未给出决策阈值或分支条件', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  zh('hd-2', 'hedging', 3, '既有(?:其)?优点(?:[，,]?也|又有)(?:其)?(?:缺点|不足|局限)', '无立场的双面套话', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  zh('hd-3', 'hedging', 2, '因人而异', '回避给出适用人群和判断标准', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-4', 'hedging', 2, '需要综合(?:考量|考虑|评估|权衡)', '正确的废话：未列出权重或取舍标准', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-5', 'hedging', 2, '没有绝对的(?:对错|好坏|答案)', '和稀泥式结语', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  zh('hd-6', 'hedging', 2, '取决于(?:多种|很多|不同|具体)(?:因素|情况|条件)', '未列举真正起决定作用的变量', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-7', 'hedging', 2, '在一定程度上', '模糊化限定，削弱可证伪性', { stripAt: 'balanced', replacement: '' }),
  zh('hd-8', 'hedging', 2, '某种程度上', '模糊限定词', { stripAt: 'balanced', replacement: '' }),
  zh('hd-9', 'hedging', 2, '可能(?:会)?在未来', '双重不确定，建议给出时间范围或概率', { stripAt: 'ruthless', stripMode: 'keep_flag' }),
  zh('hd-10', 'hedging', 2, '不可一概而论', '回避结论的套话', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-11', 'hedging', 2, '各有千秋', '无比较维度的和稀泥表达', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-12', 'hedging', 2, '找到(?:一个|最佳)?平衡点', '空泛折中建议，缺少具体配置参数', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  zh('hd-13', 'hedging', 1, '一般(?:而言|来说)[，,]?', '弱化语气的填充词', { stripAt: 'ruthless', replacement: '' }),
  zh('hd-14', 'hedging', 2, '或许值得(?:我们)?(?:深思|思考|关注)', '回避明确表态', { stripAt: 'balanced', stripMode: 'keep_flag' }),

  // Structural AI tells
  zh('st-1', 'structural_tell', 3, '不仅是[^。；\\n]{1,35}[，,]\\s*更是[^。；\\n]{1,35}', '典型 AI “不仅是……更是……”升华句式', { stripMode: 'keep_flag' }),
  zh('st-2', 'structural_tell', 3, '不是[^。；\\n]{1,28}[，,]\\s*而是[^。；\\n]{1,32}', '高频 AI 对比翻转修辞（过度使用会显得机器味重）', { stripMode: 'keep_flag' }),
  zh('st-3', 'structural_tell', 2, '真正(?:的|重要|决定性)(?:问题|关键|核心|本质)(?:从来)?(?:都)?(?:在于|是)', '伪深度洞察起手式', { stripMode: 'keep_flag' }),
  zh('st-4', 'structural_tell', 2, '请记住[，,:：]?', '说教式强调引导', { stripAt: 'balanced', replacement: '' }),
  zh('st-5', 'structural_tell', 2, '核心在于以下(?:几|三|四|五)点[：:]?', '列表报幕结构词', { stripAt: 'balanced', stripMode: 'sentence' }),
  zh('st-6', 'structural_tell', 2, '总结(?:一下|来说)[：:]?', '重复性结构标签', { stripAt: 'balanced', replacement: '' }),
  zh('st-7', 'structural_tell', 2, '——', '中文高频破折号强调，密集出现是典型 LLM 指纹', { stripMode: 'keep_flag' }),
];

/**
 * Curated English AI-slop rules (75+ patterns across 5 lexical/structural categories).
 */
export const EN_RULES: SlopRule[] = [
  // Opening / Closing fluff
  en('oc-1', 'opening_closing_fluff', 3, "\\b(?:that'?s|what) a (?:great|fantastic|excellent|thoughtful|insightful|wonderful) question[!.,]?", 'Classic sycophantic LLM opener with zero information value', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-2', 'opening_closing_fluff', 3, "\\b(?:certainly|absolutely|of course|sure(?: thing)?)[!,.]?\\s*(?:(?:i(?:'d| would) be (?:happy|delighted) to|let'?s|here(?:'s| is)|great question)[^.!?\\n]*[.!?:]?\\s*)+", 'Polite conversational filler opener; lead with the answer', { stripAt: 'gentle', replacement: '' }),
  en('oc-23', 'opening_closing_fluff', 3, "(?:\\b(?:hi|hello|dear)\\s+[A-Z][a-z]+[,!]?\\s*)?\\bi\\s+(?:truly\\s+|sincerely\\s+)?hope\\s+this\\s+(?:email|message|note)\\s+finds\\s+you\\s+well[^.!?\\n]*[.!?]?", 'Boilerplate email pleasantry; lead with the request', { stripAt: 'gentle', replacement: '' }),
  en('oc-24', 'opening_closing_fluff', 2, "\\b(?:warmest|best|kindest)\\s+regards,\\s*[A-Z][a-z]+\\.?\\s*$", 'Generic closing sign-off boilerplate', { stripAt: 'gentle', replacement: '' }),
  en('oc-3', 'opening_closing_fluff', 3, '\\bi hope (?:this|that) (?:helps|answers your question|provides clarity|is useful)[!.,\\s]*', 'Boilerplate chatbot sign-off', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-4', 'opening_closing_fluff', 3, "\\b(?:please )?(?:(?:feel free to|don'?t hesitate to) (?:ask|reach out|let me know)|let me know if you(?:'d| would) like)[^.!?\\n]*[.!?]?", 'Generic customer-support closing fluff', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-5', 'opening_closing_fluff', 2, '\\bin conclusion,\\s*', 'Formulaic essay closing transition', { stripAt: 'gentle', replacement: '' }),
  en('oc-6', 'opening_closing_fluff', 2, '\\bto summarize,\\s*', 'Redundant summary signpost', { stripAt: 'gentle', replacement: '' }),
  en('oc-7', 'opening_closing_fluff', 2, '\\bto sum up,\\s*', 'Redundant summary signpost', { stripAt: 'gentle', replacement: '' }),
  en('oc-8', 'opening_closing_fluff', 2, "\\b(?:it'?s|it is) (?:important|worth|crucial|essential) (?:to (?:note|remember|mention|keep in mind)|noting)(?: that)?\\s*", 'Throat-clearing framing; state the point directly', { stripAt: 'gentle', replacement: '' }),
  en('oc-9', 'opening_closing_fluff', 2, '\\bneedless to say,\\s*', 'Contradictory filler — if needless, omit it', { stripAt: 'gentle', replacement: '' }),
  en('oc-10', 'opening_closing_fluff', 3, "\\bin today'?s (?:fast-paced|ever-evolving|rapidly changing|digital|dynamic|modern|competitive)(?:\\s+(?:digital|modern|competitive))? (?:world|landscape|era|environment),?\\s*", 'Stereotypical empty AI scene-setter', { stripAt: 'gentle', replacement: '' }),
  en('oc-11', 'opening_closing_fluff', 3, '\\bas an ai(?: language model| assistant)?,?\\s*', 'AI self-reference disclaimer', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-12', 'opening_closing_fluff', 2, '\\bwithout further ado,\\s*', 'Presentation filler', { stripAt: 'gentle', replacement: '' }),
  en('oc-13', 'opening_closing_fluff', 2, "\\blet'?s (?:dive|jump|unpack|take a closer look) (?:right )?in(?:to [^.,!?\\n]+)?[.!:,]?", 'Stage-direction opener with no facts', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-14', 'opening_closing_fluff', 2, '\\ball in all,\\s*', 'Vague wrapping phrase', { stripAt: 'balanced', replacement: '' }),
  en('oc-15', 'opening_closing_fluff', 2, '\\bby embracing [^.,!?\\n]{3,50},? (?:we|you|organizations|teams) can unlock [^.,!?\\n]*[.!]?', 'Uplifting generic sign-off with no concrete action', { stripAt: 'gentle', stripMode: 'sentence' }),
  en('oc-16', 'opening_closing_fluff', 2, '\\bgoing forward,\\s*', 'Corporate filler transition', { stripAt: 'balanced', replacement: '' }),
  en('oc-17', 'opening_closing_fluff', 2, '\\blooking ahead,\\s*', 'Hollow forward-looking phrase lacking dates/milestones', { stripAt: 'balanced', replacement: '' }),
  en('oc-18', 'opening_closing_fluff', 2, '\\bin the realm of\\s+', 'Wordy pseudo-formal opener (use "in")', { stripAt: 'gentle', replacement: 'in ' }),
  en('oc-19', 'opening_closing_fluff', 2, '\\bwhen it comes to\\s+', 'Wordy framing; name the subject directly', { stripAt: 'balanced', replacement: 'for ' }),
  en('oc-20', 'opening_closing_fluff', 2, '\\bwhether you(?:\'re| are) a [^.,\\n]{3,50} or a [^.,\\n]{3,50},?\\s*', 'Template LinkedIn/blog hook', { stripAt: 'gentle', replacement: '' }),
  en('oc-21', 'opening_closing_fluff', 2, '\\brest assured,?\\s*', 'Reassurance filler without evidence', { stripAt: 'balanced', replacement: '' }),
  en('oc-22', 'opening_closing_fluff', 2, '\\bat the end of the day,\\s*', 'Overused cliché summarizer', { stripAt: 'gentle', replacement: '' }),

  // Transition cliches
  en('tr-1', 'transition_cliche', 2, '\\bfurthermore,\\s*', 'High-frequency mechanical LLM transition', { stripAt: 'balanced', replacement: '' }),
  en('tr-2', 'transition_cliche', 2, '\\bmoreover,\\s*', 'High-frequency mechanical LLM transition', { stripAt: 'balanced', replacement: '' }),
  en('tr-3', 'transition_cliche', 1, '\\badditionally,\\s*', 'Overused stacked transition', { stripAt: 'ruthless', replacement: '' }),
  en('tr-4', 'transition_cliche', 2, '\\bultimately,\\s*', 'Inflationary concluding filler', { stripAt: 'balanced', replacement: '' }),
  en('tr-5', 'transition_cliche', 2, '\\ba double-edged sword\\b', 'Cliché metaphor — list concrete pros and trade-offs instead', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  en('tr-6', 'transition_cliche', 2, '\\bat its core,\\s*', 'Pseudo-profound transition cliché', { stripAt: 'balanced', replacement: '' }),
  en('tr-7', 'transition_cliche', 2, '\\bin essence,\\s*', 'Filler restatement marker', { stripAt: 'balanced', replacement: '' }),
  en('tr-8', 'transition_cliche', 2, '\\bthat being said,\\s*', 'Wordy hedging pivot', { stripAt: 'balanced', replacement: 'however, ' }),
  en('tr-9', 'transition_cliche', 2, '\\bwith that in mind,\\s*', 'Padding transition', { stripAt: 'balanced', replacement: '' }),
  en('tr-10', 'transition_cliche', 2, '\\bit goes without saying(?: that)?\\s*', 'Empty rhetorical crutch', { stripAt: 'gentle', replacement: '' }),
  en('tr-11', 'transition_cliche', 2, '\\bin other words,\\s*', 'Often signals redundant paraphrasing', { stripAt: 'balanced', replacement: '' }),
  en('tr-12', 'transition_cliche', 1, '\\bconsequently,\\s*', 'Formal stiff transition', { stripAt: 'ruthless', replacement: 'so ' }),
  en('tr-13', 'transition_cliche', 1, '\\bsubsequently,\\s*', 'Stiff transition; prefer "then"', { stripAt: 'ruthless', replacement: 'then ' }),
  en('tr-14', 'transition_cliche', 1, '\\bnevertheless,\\s*', 'Stiff transition; prefer "still" or "yet"', { stripAt: 'ruthless', replacement: 'still, ' }),
  en('tr-15', 'transition_cliche', 2, '\\bon the other hand,\\s*', 'Formulaic contrast pair', { stripAt: 'ruthless', replacement: '' }),
  en('tr-16', 'transition_cliche', 2, '\\bin this regard,\\s*', 'Empty backward pointer', { stripAt: 'balanced', replacement: '' }),
  en('tr-17', 'transition_cliche', 2, '\\bundeniably\\b', 'Asserts certainty instead of providing proof', { stripAt: 'balanced', replacement: '' }),
  en('tr-18', 'transition_cliche', 2, '\\binterestingly(?: enough)?,\\s*', 'Editorializing filler', { stripAt: 'balanced', replacement: '' }),

  // Empty claims / AI buzzwords
  en('ec-1', 'empty_claim', 3, '\\bdelve(?:s|d|ing)?(?: deeply)? into\\b', 'Signature AI verb — replace with "analyze", "read", or "check"', { stripAt: 'gentle', replacement: 'examine' }),
  en('ec-2', 'empty_claim', 3, '\\btapestry\\b', 'Classic purple-prose AI metaphor', { stripMode: 'keep_flag' }),
  en('ec-3', 'empty_claim', 3, '\\bgame[- ]?changer\\b', 'Hype label without comparative evidence', { stripMode: 'keep_flag' }),
  en('ec-4', 'empty_claim', 3, '\\brevolutioniz(?:e|es|ed|ing)\\b', 'Hyperbolic claim; state the measured change instead', { stripMode: 'keep_flag' }),
  en('ec-5', 'empty_claim', 3, '\\bsynerg(?:y|ies|istic)\\b', 'Corporate buzzword — specify the concrete combined effect', { stripMode: 'keep_flag' }),
  en('ec-6', 'empty_claim', 2, '\\bholistic(?:ally)?\\b', 'Vague umbrella adjective', { stripMode: 'keep_flag' }),
  en('ec-7', 'empty_claim', 2, '\\bpivotal\\b', 'Overused AI intensifier', { stripAt: 'balanced', replacement: 'key' }),
  en('ec-8', 'empty_claim', 2, '\\bfoster(?:s|ed|ing)?\\b', 'Generic abstract verb — specify the action', { stripMode: 'keep_flag' }),
  en('ec-9a', 'empty_claim', 2, '\\bleveraging\\b', 'Corporate filler for "using"', { stripAt: 'balanced', replacement: 'using' }),
  en('ec-9b', 'empty_claim', 2, '\\bleveraged\\b', 'Corporate filler for "used"', { stripAt: 'balanced', replacement: 'used' }),
  en('ec-9c', 'empty_claim', 2, '\\bleverages\\b', 'Corporate filler for "uses"', { stripAt: 'balanced', replacement: 'uses' }),
  en('ec-9', 'empty_claim', 2, '\\bleverage\\b', 'Corporate filler for "use"', { stripAt: 'balanced', replacement: 'use' }),
  en('ec-10', 'empty_claim', 3, '\\bunlock(?:s|ed|ing)? (?:the )?(?:full )?potential\\b', 'Marketing cliché lacking specific outcome', { stripMode: 'keep_flag' }),
  en('ec-11', 'empty_claim', 3, '\\bseamless(?:ly)?\\b', 'Unverified smoothness claim', { stripAt: 'balanced', replacement: '' }),
  en('ec-12', 'empty_claim', 2, '\\brobust(?!\\s+(?:coffee|tea|wine|beer|espresso|roast|flavor|aroma|broth|cheese|taste|brew))\\b', 'Vague engineering praise; specify limits/tests/SLAs', { stripMode: 'keep_flag' }),
  en('ec-13', 'empty_claim', 3, '\\bcutting[- ]edge\\b', 'Hype adjective lacking benchmark comparisons', { stripMode: 'keep_flag' }),
  en('ec-14', 'empty_claim', 2, '\\bgroundbreaking\\b', 'Exaggerated claim without citation', { stripMode: 'keep_flag' }),
  en('ec-15', 'empty_claim', 3, '\\btransformative\\b', 'Inflated impact adjective', { stripMode: 'keep_flag' }),
  en('ec-16', 'empty_claim', 2, '\\bcomprehensive\\b', 'Often masks missing scope boundaries', { stripMode: 'keep_flag' }),
  en('ec-17', 'empty_claim', 2, '\\bmultifaceted\\b', 'Abstract AI filler; list the actual facets', { stripMode: 'keep_flag' }),
  en('ec-18', 'empty_claim', 2, '\\bnuanced\\b', 'Vague praise word used instead of explaining the nuance', { stripMode: 'keep_flag' }),
  en('ec-19', 'empty_claim', 2, '\\bparadigm shift\\b', 'Overblown framing without evidence', { stripMode: 'keep_flag' }),
  en('ec-20', 'empty_claim', 2, '\\belevat(?:e|es|ed|ing)\\b', 'Vague promotional verb', { stripMode: 'keep_flag' }),
  en('ec-21', 'empty_claim', 2, '\\bstreamlin(?:e|es|ed|ing)\\b', 'Corporate shorthand — state steps removed or hours saved', { stripMode: 'keep_flag' }),
  en('ec-22', 'empty_claim', 2, '\\bempower(?:s|ed|ing)?\\b', 'Buzzword — state what concrete capability is granted', { stripMode: 'keep_flag' }),
  en('ec-23', 'empty_claim', 2, '\\becosystem\\b', 'Frequently overused abstract noun (whitelist if biological/literal)', { stripMode: 'keep_flag' }),
  en('ec-24', 'empty_claim', 2, '\\bunprecedented\\b', 'Requires historical baseline evidence', { stripMode: 'keep_flag' }),
  en('ec-25', 'empty_claim', 2, '\\btestament to\\b', 'Signature LLM rhetorical flourish', { stripMode: 'keep_flag' }),
  en('ec-26', 'empty_claim', 2, '\\bbeacon of\\b', 'Purple-prose AI metaphor', { stripMode: 'keep_flag' }),
  en('ec-27', 'empty_claim', 2, '\\bever[- ]evolving\\b', 'Filler adjective', { stripAt: 'balanced', replacement: 'changing' }),
  en('ec-28a', 'empty_claim', 2, '\\bunderscoring\\b', 'High-frequency AI verb ("showing" is clearer)', { stripAt: 'balanced', replacement: 'showing' }),
  en('ec-28b', 'empty_claim', 2, '\\bunderscored\\b', 'High-frequency AI verb ("showed" is clearer)', { stripAt: 'balanced', replacement: 'showed' }),
  en('ec-28c', 'empty_claim', 2, '\\bunderscores\\b', 'High-frequency AI verb ("shows" is clearer)', { stripAt: 'balanced', replacement: 'shows' }),
  en('ec-28', 'empty_claim', 2, '\\bunderscore\\b', 'High-frequency AI verb ("show" is clearer)', { stripAt: 'balanced', replacement: 'show' }),
  en('ec-29', 'empty_claim', 2, '\\bnavigat(?:e|es|ed|ing) the complexit(?:y|ies)\\b', 'Vague corporate trope', { stripMode: 'keep_flag' }),
  en('ec-30', 'empty_claim', 2, '\\bactionable insights?\\b', 'Buzzphrase — state the actual decision/action', { stripMode: 'keep_flag' }),
  en('ec-31', 'empty_claim', 2, '\\bbest[- ]in[- ]class\\b', 'Unsubstantiated superlative', { stripMode: 'keep_flag' }),
  en('ec-32', 'empty_claim', 2, '\\bmove the needle\\b', 'Office cliché — quantify the metric', { stripMode: 'keep_flag' }),
  en('ec-33', 'empty_claim', 2, '\\bimpactful\\b', 'Vague impact filler', { stripMode: 'keep_flag' }),
  en('ec-34', 'empty_claim', 2, '\\bsignificant(?:ly)? (?:improve|boost|enhance|impact|value|progress)(?:s|d|ing)?\\b', 'Unquantified improvement claim — by how much?', { stripMode: 'keep_flag' }),
  en('ec-35', 'empty_claim', 2, '\\bworld[- ]class\\b', 'Marketing superlative without proof', { stripMode: 'keep_flag' }),
  en('ec-36', 'empty_claim', 2, '\\bnext[- ]level\\b', 'Hype modifier with zero benchmark', { stripMode: 'keep_flag' }),

  // Hedging / Both-sidesism
  en('hd-1', 'hedging', 3, '\\bdepends on (?:various|many|several|different|multiple) factors\\b', 'Classic dodge — name the top 2–3 deciding variables', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  en('hd-2', 'hedging', 3, '\\bboth pros and cons\\b', 'Non-committal framing without weighing trade-offs', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  en('hd-3', 'hedging', 2, '\\bcase[- ]by[- ]case basis\\b', 'Avoids stating a clear decision rule', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  en('hd-4', 'hedging', 2, '\\bno one[- ]size[- ]fits[- ]all (?:solution|approach|answer)\\b', 'Truism that delays actionable guidance', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  en('hd-5', 'hedging', 2, '\\bthere is no (?:right or wrong|single right|easy) answer\\b', 'Fence-sitting disclaimer', { stripAt: 'gentle', stripMode: 'keep_flag' }),
  en('hd-6', 'hedging', 2, '\\bstrike (?:a|the right) balance\\b', 'Vague compromise without criteria', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  en('hd-7', 'hedging', 2, '\\bto some extent\\b', 'Vague qualifier weakening clarity', { stripAt: 'balanced', replacement: '' }),
  en('hd-8', 'hedging', 1, '\\barguably\\b', 'Soft hedge — show the argument or drop it', { stripAt: 'ruthless', replacement: '' }),
  en('hd-9', 'hedging', 1, '\\bin many ways\\b', 'Vague pluralization — specify which ways', { stripAt: 'ruthless', replacement: '' }),
  en('hd-10', 'hedging', 2, '\\bvaries (?:widely|greatly|significantly) (?:from|depending on)\\b', 'Unbounded variance claim without ranges', { stripMode: 'keep_flag' }),
  en('hd-11', 'hedging', 2, '\\bworth considering\\b', 'Non-committal nudge — say why or skip', { stripMode: 'keep_flag' }),
  en('hd-12', 'hedging', 2, '\\bgenerally speaking,\\s*', 'Softening hedge', { stripAt: 'ruthless', replacement: '' }),
  en('hd-13', 'hedging', 2, '\\bplay(?:s|ed|ing)? a (?:crucial|vital|key|important) role in\\b', 'Wordy hedge — name the exact causal verb', { stripAt: 'balanced', stripMode: 'keep_flag' }),
  en('hd-14', 'hedging', 2, '\\ba myriad of\\b', 'Inflated quantifier — give a number or "many"', { stripAt: 'balanced', replacement: 'many' }),

  // Structural AI tells
  en('st-1', 'structural_tell', 3, "\\b(?:it'?s )?not (?:just|only|merely) [^.,;\\n]{2,55},?\\s*but (?:also )?[^.,;\\n]{2,55}", 'Signature LLM "not just X, but Y" rhetorical escalation', { stripMode: 'keep_flag' }),
  en('st-2', 'structural_tell', 2, '\\bhere(?:\'s| is) the (?:thing|truth|kicker|secret|bottom line):?\\s*', 'Clickbait LinkedIn/AI cadence opener', { stripAt: 'balanced', replacement: '' }),
  en('st-3', 'structural_tell', 2, '\\bthe real (?:question|challenge|issue|magic) is\\b', 'Manufactured drama pivot', { stripMode: 'keep_flag' }),
  en('st-4', 'structural_tell', 2, '\\bin a world where\\b', 'Cinematic AI trailer hook', { stripMode: 'keep_flag' }),
  en('st-5', 'structural_tell', 2, '—', 'Heavy em-dash usage is a frequent LLM prose fingerprint', { stripMode: 'keep_flag' }),
  en('st-6', 'structural_tell', 2, '\\bfrom [^.,\\n]{2,28} to [^.,\\n]{2,28},\\s*(?:everything|it|this|we)\\b', 'Symmetrical "from X to Y" sweeping generalization', { stripMode: 'keep_flag' }),
];

export function getBuiltinRules(lang: Language): SlopRule[] {
  return lang === 'zh' ? ZH_RULES : EN_RULES;
}

export function buildCustomRuleRegex(rule: CustomRule): RegExp | null {
  if (!rule.pattern.trim()) return null;
  try {
    if (rule.isRegex) {
      return new RegExp(rule.pattern, 'gi');
    }
    const escaped = rule.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isAsciiWord = /^[a-zA-Z0-9 _-]+$/.test(rule.pattern);
    return new RegExp(isAsciiWord ? `\\b${escaped}\\b` : escaped, 'gi');
  } catch {
    return null;
  }
}

export interface ScanOptions {
  customRules?: CustomRule[];
  whitelist?: string[];
  disabledCategories?: Set<SlopCategory>;
}

function isWhitelisted(quote: string, whitelist: string[]): boolean {
  if (whitelist.length === 0) return false;
  const normalized = quote.trim().toLowerCase();
  return whitelist.some((entry) => {
    const clean = entry.trim().toLowerCase();
    return clean.length > 0 && (normalized === clean || normalized.includes(clean));
  });
}

/**
 * Overlap resolution: prefer higher severity, then longer span, then earlier start.
 */
function resolveOverlaps(matches: RuleMatch[]): RuleMatch[] {
  const sorted = [...matches].sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: RuleMatch[] = [];
  for (const candidate of sorted) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

/**
 * Scans text against the active language's built-in rules plus user custom rules,
 * applying whitelist filtering and safe non-overlapping interval resolution.
 */
export function scanSlopRules(
  text: string,
  lang: Language,
  options: ScanOptions = {}
): RuleMatch[] {
  if (!text.trim()) return [];
  const whitelist = options.whitelist ?? [];
  const disabled = options.disabledCategories;
  const rawMatches: RuleMatch[] = [];
  let seq = 0;

  const rules = getBuiltinRules(lang);
  for (const rule of rules) {
    if (disabled?.has(rule.category)) continue;
    const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      const quote = m[0];
      // Ignore single em-dash unless text uses >= 3 em-dashes (handled as structural fingerprint)
      if (rule.id.endsWith('st-5') || rule.id.endsWith('st-7')) {
        const totalEm = (text.match(/—/g) ?? []).length;
        if (totalEm < 3) continue;
      }
      // Preserve formal transitions in legal / specification prose (e.g., "Section 4.2 ... Furthermore, ...")
      if (
        lang === 'en' &&
        (rule.id === 'en-tr-1' || rule.id === 'en-tr-2') &&
        /\b(?:section|clause|article)\s+\d+|\btakes effect\b|\bmust submit\b|\bshall\b|\bpursuant to\b/i.test(text)
      ) {
        continue;
      }
      if (isWhitelisted(quote, whitelist)) continue;
      rawMatches.push({
        id: `m-${seq++}`,
        ruleId: rule.id,
        category: rule.category,
        severity: rule.severity,
        quote,
        reason: rule.reason,
        start: m.index,
        end: m.index + quote.length,
        replacement: rule.replacement,
        stripAt: rule.stripAt,
        stripMode: rule.stripMode,
        isCustom: false,
      });
    }
  }

  // User-defined custom rules
  for (const custom of options.customRules ?? []) {
    if (!custom.enabled) continue;
    if (custom.lang !== 'both' && custom.lang !== lang) continue;
    if (disabled?.has(custom.category)) continue;
    const re = buildCustomRuleRegex(custom);
    if (!re) continue;
    let m: RegExpExecArray | null;
    let safety = 0;
    while ((m = re.exec(text)) !== null && safety < 500) {
      safety += 1;
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      const quote = m[0];
      if (isWhitelisted(quote, whitelist)) continue;
      rawMatches.push({
        id: `mc-${seq++}`,
        ruleId: `custom-${custom.id}`,
        category: custom.category,
        severity: custom.severity,
        quote,
        reason: custom.reason || (lang === 'zh' ? '自定义规则命中' : 'Custom rule match'),
        start: m.index,
        end: m.index + quote.length,
        replacement: custom.replacement,
        stripAt: custom.severity >= 2 ? 'balanced' : 'ruthless',
        stripMode: custom.replacement !== undefined ? 'phrase' : 'keep_flag',
        isCustom: true,
      });
    }
  }

  // Everyday conversational fluff, truisms, symmetric indifference, parallel negations
  for (const hit of scanEverydayFillers(text, lang)) {
    if (disabled?.has(hit.category)) continue;
    if (isWhitelisted(hit.quote, whitelist)) continue;
    rawMatches.push({
      ...hit,
      id: `m-${seq++}`,
    });
  }

  return resolveOverlaps(rawMatches);
}

/**
 * Rough heuristic detector to suggest switching language if pasted text clearly mismatches.
 */
export function detectLanguage(text: string): Language {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  if (cjk === 0 && latin === 0) return 'en';
  return cjk >= Math.max(4, latin * 0.25) ? 'zh' : 'en';
}
