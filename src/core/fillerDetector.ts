import { Language, RuleMatch, SlopCategory, SlopSeverity } from './types';

interface FillerPattern {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  pattern: RegExp;
  reason: string;
  /** Whether to strip the entire matched clause cleanly */
  stripClause: boolean;
  /** Optional concise replacement instead of full removal */
  replacement?: string;
}

/**
 * General-purpose conversational, academic, email, social-media, chatbot,
 * marketing, self-help, and everyday-rambling filler patterns for Chinese.
 * Organized by linguistic function rather than single anecdotes.
 */
const ZH_FILLER_PATTERNS: FillerPattern[] = [
  // ---- 1. Symmetric indifference & circular "正确的废话" ----
  {
    id: 'zf-indiff-1',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*(?:不)?[^，。；！？\n]{1,12}(?:也)?(?:没关系|无所谓|不要紧|无妨|无伤大雅|没差|都可以|都行)[，,、]\s*[^，。；！？\n]{1,14}也(?:不会|不|没)(?:怎么样|怎样|如何|有事|差|有什么区别|有太大影响)/g,
    reason: '无信息量的对称敷衍句（正反结果都一样）',
    stripClause: true,
  },
  {
    id: 'zf-indiff-2',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*([说算看想听写])([^，。；]{1,4})也\2[，,]\s*\1([^，。；]{1,4})也\3/g,
    reason: '废话文学对称句（说了等于没说）',
    stripClause: true,
  },
  {
    id: 'zf-indiff-3',
    category: 'hedging',
    severity: 3,
    pattern: /[，,]?\s*(?:如果|要是)(?:你)?[^，。；]{1,14}[，,]\s*(?:可能|也许|大概|往往|通常)(?:就|会|也)?[^；。]{1,14}[；;]\s*(?:如果|要是)(?:你)?不[^，。；]{1,14}[，,]\s*(?:效果|结果)?(?:可能|也许|大概|往往|通常)(?:就|会|也)?[^。；]{1,14}/g,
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
  {
    id: 'zf-indiff-5',
    category: 'repetition',
    severity: 2,
    pattern: /[，,]?\s*(?:听了|听起来)(?:仿佛|好像|如同)听了一席话|听君一席话[，,]?\s*如听一席话/g,
    reason: '网络废话文学调侃套语',
    stripClause: true,
  },

  // ---- 2. Parallel negation / low-value shrug tails ----
  {
    id: 'zf-neg-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:不用|不必|不需要|没必要|无需)[^，。；！？\n]{1,14}[，,]\s*(?:也)?(?:不用|不必|不需要|没必要|无需)(?:刻意|特意|非要|专门|硬|过度)?[^，。；！？\n]{1,16}/g,
    reason: '平行否定收尾，情绪舒缓但没有实质信息增量',
    stripClause: true,
  },

  // ---- 3. Empty disclaimers / non-event statements / oral padding ----
  {
    id: 'zf-empty-1',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:其实|本质上|说白了|说穿了|说到底)?(?:也就(?:只)?是|大致就是)[^，。；！？\n]{0,12}(?:普通|平常|寻常|正常|一般|那样|那么回事)(?:的)?[^，。；！？\n]{0,8}/g,
    reason: '低信息密度铺垫',
    stripClause: true,
  },
  {
    id: 'zf-empty-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:也)?没(?:什么|啥|多少)(?:特别|特殊|大不了|好说|新|具体|太大|必要|意思|讲究|波澜|惊喜|意外)(?:的)?[^，。；！？\n]{0,10}/g,
    reason: '空洞否定句（说明“没什么发生/没必要”不提供增量）',
    stripClause: true,
  },
  {
    id: 'zf-empty-3',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /[，,]?\s*(?:我觉得)?这件事吧[，,]?\s*(?:怎么说呢[，,]?)?|(?:其实吧|说真的|讲道理|老实说|说实话|怎么说呢|懂的都懂)[，,]?/g,
    reason: '口语缓冲引导词，删去更利落',
    stripClause: true,
  },
  {
    id: 'zf-empty-4',
    category: 'hedging',
    severity: 2,
    pattern: /[，,]?\s*(?:反正)?(?:到时候|回头|以后)(?:再|慢慢)?看(?:情况|吧)?|看情况再说|顺其自然(?:吧|就好)?|随缘吧/g,
    reason: '推迟结论的敷衍表述',
    stripClause: true,
  },
  {
    id: 'zf-empty-5',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /[，,]?\s*(?:差不多就这样|大致就是这样|大概就是这么回事|就是这么(?:个|一)?(?:道理|回事|情况)|先这样(?:沟通|推进|吧)?着?|你细品)/g,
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

  // ---- 4. Workplace meeting / weekly-report filler ----
  {
    id: 'zf-work-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*大家各自(?:说|聊|发表)(?:了)?(?:说|聊|一下)?自己的(?:想法|看法|意见)/g,
    reason: '缺乏具体发言人、论点或决议',
    stripClause: true,
  },
  {
    id: 'zf-work-2',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:主要就是|大概)(?:聊|说|过)了一下(?:接下来的)?(?:事情|计划|东西|安排)?/g,
    reason: '模糊纪要腔，缺少具体议题与产出',
    stripClause: true,
  },
  {
    id: 'zf-work-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:整体来看|目前来看)(?:还是)?(?:比较|挺)(?:顺利|平稳|正常|乐观)(?:的)?/g,
    reason: '缺少进度百分比、风险项或对比基线',
    stripClause: false,
  },
  {
    id: 'zf-work-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:暂时)?没有太大问题|(?:有问题|后续有进展)?及时(?:沟通|同步)/g,
    reason: '周报客套套话，未指明具体风险与负责人',
    stripClause: false,
  },
  {
    id: 'zf-work-5',
    category: 'empty_claim',
    severity: 2,
    pattern: /(?:进一步)(?:加强|提升|完善|推进|优化|沟通|落实)/g,
    reason: '公文式空泛动作词，缺具体指标与期限',
    stripClause: false,
  },
  {
    id: 'zf-work-6',
    category: 'empty_claim',
    severity: 2,
    pattern: /做好(?:相关|后续|各项)?(?:工作|准备|配合|衔接)|落实到位|持续跟进|保持密切沟通|按计划推进(?:中)?/g,
    reason: '无交付物与截止时间的周报口水语',
    stripClause: false,
  },
  {
    id: 'zf-work-7',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /(?:先说一下背景|简单过一下|顺便提一嘴|大致思路是这样的)[，,:：]?/g,
    reason: '报幕式缓冲语，可直接进入要点',
    stripClause: true,
  },
  {
    id: 'zf-work-8',
    category: 'empty_claim',
    severity: 2,
    pattern: /取得了(?:不错的|良好的|一致的)?(?:反响|认可|评价|效果)|得到了大家的一致认可|各方共同努力|配合相关部门/g,
    reason: '缺乏具体反馈数据、参与者或成果清单',
    stripClause: false,
  },

  // ---- 5. Academic / thesis / essay padding ----
  {
    id: 'zf-acad-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /随着社会的发展和时代的进步[，,]?|近年来[，,]?\s*越来越多的(?:学者|研究|人)开始关注/g,
    reason: '高频论文/作文八股开场',
    stripClause: true,
  },
  {
    id: 'zf-acad-2',
    category: 'empty_claim',
    severity: 2,
    pattern: /具有(?:十分|非常|极其)?重要的(?:理论意义|现实意义|参考价值)(?:和(?:理论意义|现实意义|实践价值))?/g,
    reason: '论文凑字套话，建议直接写出具体应用或结论',
    stripClause: false,
  },
  {
    id: 'zf-acad-3',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /(?:我们)?不难发现[，,]?|由此不难看出[，,]?|从本质上讲[，,]?|毋庸置疑的是[，,]?|因此可以说[，,]?/g,
    reason: '冗余断言引导词，直接陈述结论即可',
    stripClause: true,
  },
  {
    id: 'zf-acad-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /扮演着举足轻重的角色|发挥着(?:不可替代|至关重要)的作用|提供了(?:新的|全新的)(?:思路|视角|契机)/g,
    reason: '抽象拔高套话，缺乏具体机制或对比数据',
    stripClause: false,
  },
  {
    id: 'zf-acad-5',
    category: 'hedging',
    severity: 2,
    pattern: /未来还需要进一步(?:深入)?研究|本研究仍然存在一定的局限性|值得(?:我们)?进一步(?:思考|关注|探讨)/g,
    reason: '通用收尾套话，若未列明具体局限/下一步则无增量',
    stripClause: false,
  },

  // ---- 6. Email / customer-service polite boilerplate ----
  {
    id: 'zf-mail-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:非常)?感谢(?:您|你)(?:的耐心等待|在百忙之中抽出时间|对我们工作的支持(?:与理解)?)[，,。!！]?/g,
    reason: '客服/邮件模板客套语',
    stripClause: true,
  },
  {
    id: 'zf-mail-2',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:给(?:您|你)带来不便[，,]?\s*)?(?:深表|非常)歉意[，,。!！]?|非常抱歉打扰(?:您|你)[，,。!！]?/g,
    reason: '客套致歉套话，可直接交代处理进展',
    stripClause: true,
  },
  {
    id: 'zf-mail-3',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:祝您生活愉快|顺祝商祺|敬请期待|如有(?:任何)?遗漏[，,]?\s*欢迎补充|以上信息(?:仅)?供(?:您|你)参考)[，,。!！~]*/g,
    reason: '模板式邮件收尾',
    stripClause: true,
  },
  {
    id: 'zf-mail-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /您的意见对我们非常重要|我们会认真考虑您的建议|第一时间为您处理/g,
    reason: '标准化客服安抚语，无具体 SLA 或时间承诺',
    stripClause: false,
  },

  // ---- 7. Social media / Xiaohongshu / Zhihu / blog hype ----
  {
    id: 'zf-soc-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:姐妹们|家人们|宝子们|朋友们)(?:听我说|谁懂啊|看过来)[，,!！。]?|话不多说[，,]?\s*(?:直接上干货)?[，,:：!！]?/g,
    reason: '自媒体吸睛开场，无实质信息',
    stripClause: true,
  },
  {
    id: 'zf-soc-2',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:建议先?点赞收藏|关注不迷路|看到最后有惊喜|评论区告诉我|你学会了吗|是不是很简单)[，,!！。?？]*/g,
    reason: '互动引流套话',
    stripClause: true,
  },
  {
    id: 'zf-soc-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /(?:真的绝了|亲测有效|谁用谁知道|不看后悔|干货满满|一文读懂|手把手教你|保姆级教程)/g,
    reason: '自媒体营销夸张标签，缺少实测依据',
    stripClause: false,
  },

  // ---- 8. Chatbot / AI dialog artifacts ----
  {
    id: 'zf-ai-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:好的[，,]?\s*)?(?:我明白你的意思|理解你的感受|没问题[，,]?\s*我来帮你|你问到了点子上|这是一个很好的切入点)[，,。!！]?/g,
    reason: 'AI 对话确认/讨好开场残留',
    stripClause: true,
  },
  {
    id: 'zf-ai-2',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /(?:为了更好地回答你的问题|下面我为你分点说明|最后需要补充一点)[，,:：]?/g,
    reason: 'AI 报幕式过渡残留',
    stripClause: true,
  },
  {
    id: 'zf-ai-3',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /(?:如果你希望我进一步|要不要我帮你继续|我可以再为你(?:生成|整理|写))[^。\n]*[。?？]?/g,
    reason: 'AI 结尾主动追问残留',
    stripClause: true,
  },
  {
    id: 'zf-ai-4',
    category: 'hedging',
    severity: 2,
    pattern: /(?:根据目前公开的信息|由于我无法访问实时数据|截至我上次知识更新)[，,]?/g,
    reason: 'AI 知识边界免责前缀',
    stripClause: true,
  },

  // ---- 9. Marketing / PR hype ----
  {
    id: 'zf-mkt-1',
    category: 'empty_claim',
    severity: 3,
    pattern: /(?:重磅推出|隆重发布|行业领先|业界首创|史无前例|匠心打造|一站式解决方案|全场景覆盖|引爆全网|抢占先机|再创辉煌|携手共进|共赢未来|惊喜不断|不容错过)/g,
    reason: '营销宣传夸大词，缺少量化对比或案例支撑',
    stripClause: false,
  },

  // ---- 10. Everyday truisms, self-help clichés & prose padding ----
  {
    id: 'zf-tru-1',
    category: 'repetition',
    severity: 3,
    pattern: /[，,]?\s*一分一秒都(?:在|这么)?(?:走|流逝|过去)/g,
    reason: '同义反复的常识废话',
    stripClause: true,
  },
  {
    id: 'zf-tru-2',
    category: 'empty_claim',
    severity: 3,
    pattern: /[，,]?\s*(?:你)?盯着看(?:的时候)?(?:就)?会觉得(?:它)?慢[，,]\s*(?:不去留意|不留意|一不留神|不去看)[，,]?\s*(?:转眼|一转眼|很快)?就(?:滑|流|过)?过去了/g,
    reason: '人尽皆知的心理常识铺垫',
    stripClause: true,
  },
  {
    id: 'zf-tru-3',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:放久了|放凉了|凉了之后)(?:口感|味道)?(?:平平|一般|不太好)/g,
    reason: '常识性冗余说明',
    stripClause: true,
  },
  {
    id: 'zf-tru-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:每天太阳都会照常升起|日子就这么一天天过去|过去的就过去了|该来的总会来|生活(?:就是|总是)这样|时间总是悄无声息地流逝|一切都会好的|总会有办法的|都会过去的|成年人的世界没有容易二字|每个人都有自己的(?:节奏|花期|路要走))/g,
    reason: '陈腐情绪鸡汤或正确的废话',
    stripClause: true,
  },
  {
    id: 'zf-tru-5',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*(?:飘一会儿|过一会儿)?也就散了/g,
    reason: '口水虚词可精简',
    stripClause: false,
    replacement: '，飘一会儿就散了',
  },
  {
    id: 'zf-tru-6',
    category: 'transition_cliche',
    severity: 2,
    pattern: /就这么慢慢/g,
    reason: '拖沓副词，可精简为“慢慢”',
    stripClause: false,
    replacement: '慢慢',
  },
  {
    id: 'zf-tru-7',
    category: 'empty_claim',
    severity: 2,
    pattern: /(?:\s*(?:保持积极心态|坚持下去|相信自己|不断学习|持续精进|合理安排时间|合理规划(?:好)?(?:自己的)?时间|劳逸结合|多沟通多交流|循序渐进|量力而行|找到适合自己的(?:方法|方式|节奏)?|换个角度(?:思考|看待问题|看)|提升核心竞争力))/g,
    reason: '万能但缺乏具体执行参数的建议套话',
    stripClause: false,
  },
  {
    id: 'zf-tru-8',
    category: 'empty_claim',
    severity: 2,
    pattern: /[，,]?\s*慢慢就能(?:看到|有所)进步/g,
    reason: '无评估周期与指标的安慰式结语',
    stripClause: true,
  },
  {
    id: 'zf-tru-9',
    category: 'transition_cliche',
    severity: 1,
    pattern: /在很大程度上|显得尤为重要|起到(?:了)?重要作用/g,
    reason: '可精简的书面填充语',
    stripClause: false,
  },
  {
    id: 'zf-tru-10',
    category: 'transition_cliche',
    severity: 1,
    pattern: /真的非常|非常非常/g,
    reason: '重复叠加强调词，建议保留一个或用数据说明',
    stripClause: false,
    replacement: '很',
  },
];

/**
 * General-purpose English filler, padding, email, academic, social, chatbot,
 * marketing, self-help, and everyday-rambling patterns.
 */
const EN_FILLER_PATTERNS: FillerPattern[] = [
  // ---- 1. Symmetric indifference & truisms ----
  {
    id: 'ef-indiff-1',
    category: 'hedging',
    severity: 3,
    pattern: /[,;—-]?\s*(?:whether you [^,;.\n]{2,25} or (?:not|don'?t)|drinking it or not drinking it)[^.;\n]{0,24}(?:doesn'?t (?:really )?matter|makes no difference|it'?s fine)(?: either way)?/gi,
    reason: 'Symmetric indifference filler with zero net information',
    stripClause: true,
  },
  {
    id: 'ef-indiff-2',
    category: 'hedging',
    severity: 2,
    pattern: /[,;—-]?\s*(?:either way it'?s fine|one way or another|it is what it is|we'?ll see what happens|only time will tell|remains to be seen|same old same old|business as usual|pretty much just that)/gi,
    reason: 'Non-committal shrug filler',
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
    pattern: /[,;—-]?\s*(?:and )?nothing (?:too |really |very )?(?:special|major|new|big|unusual|much) (?:is )?(?:going on|happening|to report|really|to add)/gi,
    reason: 'Empty non-event statement adding zero facts',
    stripClause: true,
  },
  {
    id: 'ef-neg-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /[,;—-]?\s*(?:and )?(?:there'?s )?no need to [^,.;\n]{2,28}(?: (?:or|and) [^,.;\n]{2,28})?/gi,
    reason: 'Soft trailing filler clause adding little concrete value',
    stripClause: true,
  },
  {
    id: 'ef-tru-1',
    category: 'repetition',
    severity: 3,
    pattern: /[,;—-]?\s*(?:second by second|minute by minute)/gi,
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
    id: 'ef-tru-4',
    category: 'empty_claim',
    severity: 2,
    pattern: /\b(?:life goes on|things happen for a reason|tomorrow is another day|good things take time|practice makes perfect|time flies when you(?:'re| are) not paying attention|you win some,? you lose some)\b/gi,
    reason: 'Overused truism or platitude',
    stripClause: true,
  },

  // ---- 2. Conversational throat-clearing ----
  {
    id: 'ef-conv-1',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /\b(?:to be (?:completely |totally |brutally )?honest|if i'?m being honest|truth be told|if you ask me|in my humble opinion|for what it'?s worth|when all is said and done|by and large|more or less|long story short|let'?s be real|honestly though),?\s*/gi,
    reason: 'Conversational throat-clearing filler',
    stripClause: true,
  },

  // ---- 3. Email & customer-service boilerplate ----
  {
    id: 'ef-mail-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\b(?:i )?hope this (?:email|message|note) finds you well[.!,]?\s*/gi,
    reason: 'Classic boilerplate email opener',
    stripClause: true,
  },
  {
    id: 'ef-mail-2',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\b(?:thank you|thanks) (?:so much )?for (?:reaching out|your patience|your time and understanding)[.!,]?\s*/gi,
    reason: 'Polite email filler opener',
    stripClause: true,
  },
  {
    id: 'ef-mail-3',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\bwe apologize for any inconvenience(?: this may have caused)?[.!,]?\s*/gi,
    reason: 'Canned apology; lead with the fix or ETA',
    stripClause: true,
  },
  {
    id: 'ef-mail-4',
    category: 'opening_closing_fluff',
    severity: 2,
    pattern: /\b(?:just checking in|just following up on my previous email|friendly reminder:?|looking forward to hearing from you[.!,]?|please let me know if you have any questions[.!,]?|warmest regards,?|at your earliest convenience)\s*/gi,
    reason: 'Routine email padding',
    stripClause: false,
  },
  {
    id: 'ef-mail-5',
    category: 'empty_claim',
    severity: 2,
    pattern: /\b(?:your feedback is (?:very )?important to us|we value your input)\b/gi,
    reason: 'Generic reassurance lacking concrete action',
    stripClause: false,
  },

  // ---- 4. Workplace meeting / status fluff ----
  {
    id: 'ef-work-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /\b(?:moving in the right direction|we'?re making good progress|everything seems to be on track for the most part|we'?ll keep an eye on it|we'?ll continue to monitor|touch base|circle back|loop everyone in|put a pin in it|at a high level|keeping everyone in the loop|just to give a quick update|all hands on deck|pending further review)\b/gi,
    reason: 'Vague corporate update phrase; add metrics or an owner',
    stripClause: false,
  },

  // ---- 5. Academic & essay padding ----
  {
    id: 'ef-acad-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\b(?:since the dawn of time|throughout human history|in recent years,? there has been a growing interest in|it is widely acknowledged that|it is generally believed that|there is no denying that|it can be clearly seen that)\s*/gi,
    reason: 'Formulaic academic filler opener',
    stripClause: true,
  },
  {
    id: 'ef-acad-2',
    category: 'empty_claim',
    severity: 2,
    pattern: /\b(?:future research should further explore|more research is needed to|serves as a reminder that|raises important questions about|has sparked much debate)\b/gi,
    reason: 'Generic essay padding lacking specific hypotheses',
    stripClause: false,
  },

  // ---- 6. Social media / LinkedIn fluff ----
  {
    id: 'ef-soc-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\b(?:read that again\.?|let that sink in\.?|spoiler alert:?|hot take:?|unpopular opinion:?|save this for later\.?|drop a comment below\.?|follow for more\.?|like and subscribe\.?|stick around until the end\.?|trust me on this\.?)\s*/gi,
    reason: 'Social-media engagement bait with zero factual value',
    stripClause: true,
  },

  // ---- 7. Chatbot / AI artifacts ----
  {
    id: 'ef-ai-1',
    category: 'opening_closing_fluff',
    severity: 3,
    pattern: /\b(?:sure thing!|great point!|you hit the nail on the head\.?|that'?s a very insightful observation\.?|as of my last knowledge update,?|let me know if you'?d like me to (?:expand|elaborate|draft)[^.\n]*\.?|if you want,? i can also [^.\n]*\.?)\s*/gi,
    reason: 'AI conversational artifact',
    stripClause: true,
  },

  // ---- 8. Marketing hype & self-help clichés ----
  {
    id: 'ef-mkt-1',
    category: 'empty_claim',
    severity: 3,
    pattern: /\b(?:we are thrilled to announce|we'?re excited to share|proud to unveil|industry[- ]leading|one[- ]stop solution|end[- ]to[- ]end solution|state[- ]of[- ]the[- ]art|second to none|turnkey solution|don'?t miss out|redefining the way)\b/gi,
    reason: 'Promotional hype lacking benchmark proof',
    stripClause: false,
  },
  {
    id: 'ef-adv-1',
    category: 'empty_claim',
    severity: 2,
    pattern: /\b(?:stay positive|believe in yourself|keep pushing forward|consistency is key|manage your time wisely|maintain a healthy work-life balance|step out of your comfort zone|focus on what you can control|it'?s a marathon,? not a sprint|communication is key)\b/gi,
    reason: 'Generic self-help cliché lacking actionable specifics',
    stripClause: false,
  },

  // ---- 9. Wordy English tightening (safe inline replacements!) ----
  { id: 'ef-w-1', category: 'transition_cliche', severity: 1, pattern: /\bin order to\b/gi, reason: 'Wordy phrase — use "to"', stripClause: false, replacement: 'to' },
  { id: 'ef-w-2', category: 'transition_cliche', severity: 2, pattern: /\b(?:due|owing) to the fact that\b/gi, reason: 'Wordy phrase — use "because"', stripClause: false, replacement: 'because' },
  { id: 'ef-w-3', category: 'transition_cliche', severity: 2, pattern: /\b(?:in spite of|despite) the fact that\b/gi, reason: 'Wordy phrase — use "although"', stripClause: false, replacement: 'although' },
  { id: 'ef-w-4', category: 'transition_cliche', severity: 1, pattern: /\bat this point in time\b/gi, reason: 'Wordy phrase — use "now"', stripClause: false, replacement: 'now' },
  { id: 'ef-w-5', category: 'transition_cliche', severity: 1, pattern: /\bat the present time\b/gi, reason: 'Wordy phrase — use "currently"', stripClause: false, replacement: 'currently' },
  { id: 'ef-w-6', category: 'transition_cliche', severity: 1, pattern: /\bin the event that\b/gi, reason: 'Wordy phrase — use "if"', stripClause: false, replacement: 'if' },
  { id: 'ef-w-7', category: 'transition_cliche', severity: 1, pattern: /\bfor the purpose of\b/gi, reason: 'Wordy phrase — use "to"', stripClause: false, replacement: 'to' },
  { id: 'ef-w-8', category: 'transition_cliche', severity: 1, pattern: /\b(?:has|have) the ability to\b/gi, reason: 'Wordy phrase — use "can"', stripClause: false, replacement: 'can' },
  { id: 'ef-w-9', category: 'transition_cliche', severity: 1, pattern: /\ba large number of\b/gi, reason: 'Wordy quantifier — use "many"', stripClause: false, replacement: 'many' },
  { id: 'ef-w-10', category: 'transition_cliche', severity: 1, pattern: /\bon a daily basis\b/gi, reason: 'Wordy phrase — use "daily"', stripClause: false, replacement: 'daily' },
  { id: 'ef-w-11', category: 'transition_cliche', severity: 1, pattern: /\bon a regular basis\b/gi, reason: 'Wordy phrase — use "regularly"', stripClause: false, replacement: 'regularly' },
  { id: 'ef-w-12', category: 'transition_cliche', severity: 1, pattern: /\bin the near future\b/gi, reason: 'Wordy phrase — use "soon"', stripClause: false, replacement: 'soon' },
  { id: 'ef-w-13', category: 'transition_cliche', severity: 1, pattern: /\btake into consideration\b/gi, reason: 'Wordy nominalization — use "consider"', stripClause: false, replacement: 'consider' },
  { id: 'ef-w-14', category: 'transition_cliche', severity: 1, pattern: /\bcome to a conclusion\b/gi, reason: 'Wordy nominalization — use "conclude"', stripClause: false, replacement: 'conclude' },
  { id: 'ef-w-15', category: 'transition_cliche', severity: 1, pattern: /\bis of the opinion that\b/gi, reason: 'Wordy phrase — use "thinks"', stripClause: false, replacement: 'thinks' },
];

/**
 * General intra-sentence Chinese tautology detector:
 * flags short fact-free follow-up clauses repeating >= 2 bigrams from earlier clauses.
 */
function detectIntraSentenceZhTautology(text: string): RuleMatch[] {
  const hits: RuleMatch[] = [];
  const sentences = text.split(/(?<=[。！？\n])/);
  let cursor = 0;

  for (const rawSent of sentences) {
    const sentStart = cursor;
    cursor += rawSent.length;
    const clauses = rawSent.split(/([，,；;])/);
    const seenStems = new Set<string>();
    let localOffset = 0;

    for (let i = 0; i < clauses.length; i += 2) {
      const clause = clauses[i];
      const punctBefore = i > 0 ? clauses[i - 1] : '';
      const trimmed = clause.trim();
      const absStart = sentStart + localOffset - (punctBefore ? punctBefore.length : 0);
      localOffset += clause.length + (clauses[i + 1]?.length ?? 0);

      if (!trimmed || /\d/.test(trimmed) || trimmed.length > 16) {
        for (const m of trimmed.matchAll(/[\u4e00-\u9fff]{2}/g)) {
          if (!/^(其实|也就|这么|什么|这个|那个|还是|或者|因为|所以|如果|但是)$/.test(m[0])) {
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

/**
 * General intra-sentence English clause repetition detector:
 * flags short fact-free follow-up clauses repeating >= 3 content words from earlier in the same sentence.
 */
function detectIntraSentenceEnTautology(text: string): RuleMatch[] {
  const hits: RuleMatch[] = [];
  const stopWords = new Set(['that', 'this', 'with', 'from', 'they', 'them', 'their', 'have', 'been', 'will', 'would', 'could', 'should', 'about', 'into', 'when', 'what', 'which', 'were', 'there', 'more', 'some', 'very', 'just']);
  const sentences = text.split(/(?<=[.!?])\s+|\n/);
  let searchFrom = 0;

  for (const sent of sentences) {
    const sentIdx = text.indexOf(sent, searchFrom);
    if (sentIdx === -1) continue;
    searchFrom = sentIdx + sent.length;

    const parts = sent.split(/(,\s+|;\s+)/);
    const seen = new Set<string>();
    let offset = 0;

    for (let i = 0; i < parts.length; i += 2) {
      const clause = parts[i];
      const sepBefore = i > 0 ? parts[i - 1] : '';
      const words = (clause.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !stopWords.has(w));
      const repeated = words.filter((w) => seen.has(w));

      if (i > 0 && !/\d/.test(clause) && words.length <= 8 && repeated.length >= 3) {
        const start = sentIdx + offset - sepBefore.length;
        hits.push({
          id: `ef-intra-${start}`,
          ruleId: 'ef-intra-repeat',
          category: 'repetition',
          severity: 2,
          quote: sepBefore + clause,
          reason: `Repeats key words from earlier in the same sentence (${Array.from(new Set(repeated)).slice(0, 3).join(', ')})`,
          start: Math.max(sentIdx, start),
          end: sentIdx + offset + clause.length,
          stripAt: 'balanced',
          stripMode: 'phrase',
          replacement: '',
        });
      }
      for (const w of words) seen.add(w);
      offset += clause.length + (parts[i + 1]?.length ?? 0);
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
  } else {
    matches.push(...detectIntraSentenceEnTautology(text));
  }

  return matches;
}
