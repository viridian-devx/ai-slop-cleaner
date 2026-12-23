import {
  ActiveModule,
  CleanMode,
  EngineMode,
  GrammarCategory,
  GrammarMode,
  GrammarSeverity,
  Intensity,
  RewriteStyle,
  SlopCategory,
} from '../core/types';

export interface Messages {
  studioName: string;
  studioSub: string;
  nav: Record<ActiveModule, { label: string; short: string; desc: string }>;
  sidebar: {
    workspace: string;
    groupHuman: string;
    groupModel: string;
    history: string;
    commands: string;
    settings: string;
    themeLight: string;
    themeDark: string;
    localMode: string;
    llmMode: string;
  };
  common: {
    examples: string;
    edit: string;
    highlight: string;
    importFile: string;
    paste: string;
    clear: string;
    copy: string;
    exportMd: string;
    exportTxt: string;
    diff: string;
    diffInline: string;
    diffSplit: string;
    diffOriginal: string;
    diffUpdated: string;
    added: string;
    removed: string;
    chars: string;
    words: string;
    sentences: string;
    running: string;
    engine: Record<EngineMode, string>;
    engineBadge: { local: string; llm: string; demo: string };
    fallbackNotice: string;
    langMismatch: string;
    switchLang: string;
    sendToCleaner: string;
    sendToHumanizer: string;
    sendToGrammar: string;
    dropHint: string;
  };
  categories: Record<SlopCategory, { label: string; short: string; desc: string }>;
  cleaner: {
    title: string;
    subtitle: string;
    placeholder: string;
    modes: Record<CleanMode, { label: string; desc: string }>;
    run: string;
    emptyTitle: string;
    emptyDesc: string;
    tryDemo: string;
    slopScore: string;
    lengthDelta: string;
    tabs: { article: string; redpen: string; skeleton: string; issues: string; diff: string };
    factGuardTitle: string;
    factGuardAllSafe: string;
    factGuardMissing: string;
    protectedFactsCount: string;
    redpenToggle: string;
    diffToggle: string;
    boundaryHint: string;
    looksLikePrompt: string;
    switchToPromptLint: string;
    conclusion: string;
    facts: string;
    gaps: string;
    noFacts: string;
    noGaps: string;
    issuesEmpty: string;
    ignore: string;
    restore: string;
    proseNote: string;
    localSemanticHint: string;
    configureModel: string;
    hits: string;
    noHighlights: string;
    allOn: string;
  };
  humanizer: {
    title: string;
    subtitle: string;
    placeholder: string;
    styles: Record<RewriteStyle, { label: string; desc: string }>;
    intensities: Record<Intensity, string>;
    run: string;
    emptyTitle: string;
    emptyDesc: string;
    tryDemo: string;
    heuristicNote: string;
    riskScore: string;
    burstiness: string;
    avgLen: string;
    connectors: string;
    symmetry: string;
    diversity: string;
    flaggedWords: string;
    noFlags: string;
    beforeAfter: string;
    tabs: { rewrite: string; diff: string; notes: string };
    changesTitle: string;
    preservedTitle: string;
  };
  grammar: {
    title: string;
    subtitle: string;
    placeholder: string;
    modes: Record<GrammarMode, { label: string; desc: string }>;
    severities: Record<GrammarSeverity, string>;
    categories: Record<GrammarCategory, string>;
    run: string;
    emptyTitle: string;
    emptyDesc: string;
    tryDemo: string;
    scoreLabel: string;
    tabs: { text: string; issues: string; diff: string };
    noIssuesTitle: string;
    noIssuesDesc: string;
    apply: string;
    ignore: string;
    appliedNote: string;
  };
  promptlint: {
    title: string;
    subtitle: string;
    placeholder: string;
    run: string;
    emptyTitle: string;
    emptyDesc: string;
    tryDemo: string;
    clarityScore: string;
    tokens: string;
    tabs: { concise: string; standard: string; detailed: string; requirements: string; issues: string; diff: string };
    reqTitle: string;
    reqTaskType: string;
    reqObjective: string;
    reqSteps: string;
    reqDimensions: string;
    reqMetrics: string;
    reqTyposTitle: string;
    reqTyposNote: string;
    reqQuestionsTitle: string;
    reqCopyQuestions: string;
    reqQuestionsCopied: string;
    reqEmpty: string;
    attachBtn: string;
    attachHint: string;
    attachParsing: string;
    attachLimit: string;
    attachScanned: string;
    attachImageOnly: string;
    attachError: string;
    attachTruncated: string;
    attachExecLabel: string;
    attachExecConfirm: string;
    attachExecDirect: string;
    attachSendImages: string;
    attachVisionNote: string;
    attachPastedImage: string;
    strictnessLabel: string;
    strictnessRelaxed: string;
    strictnessBalanced: string;
    strictnessStrict: string;
    strictnessRelaxedTip: string;
    strictnessBalancedTip: string;
    strictnessStrictTip: string;
    suggestedTitle: string;
    suggestedHint: string;
    suggestedAdded: string;
    ioDetectedLabel: string;
    ioInputLabel: string;
    ioOutputLabel: string;
    ioGenericInput: string;
    executability: string;
    conflictCardTitle: string;
    conflictLabel: string;
    conflictsCount: string;
    syntaxWarnCount: string;
    boundaryHint: string;
    looksLikeProse: string;
    switchToCleaner: string;
    conciseNote: string;
    standardNote: string;
    detailedNote: string;
    strictNote: string;
    guardrails: string;
    fixAll: string;
    fixAutoLocal: string;
    fixAutoLocalTip: string;
    fixOne: string;
    copyWebAi: string;
    applyBack: string;
    noIssuesTitle: string;
    noIssuesDesc: string;
    placeholderWarn: string;
    globalLabel: string;
    diffConcise: string;
    diffStandard: string;
    diffDetailed: string;
    diffStrict: string;
    allFixed: string;
    noFixable: string;
    webAiCopied: string;
    appliedBack: string;
    manualHint: string;
  };
  settings: {
    title: string;
    tabProvider: string;
    tabRules: string;
    tabAbout: string;
    profiles: string;
    addProfile: string;
    deleteProfile: string;
    preset: string;
    baseUrl: string;
    apiKey: string;
    apiKeyHint: string;
    model: string;
    temp: string;
    maxTokens: string;
    detectModels: string;
    detecting: string;
    modelsFound: string;
    testConnection: string;
    testing: string;
    tauriBadge: string;
    webBadge: string;
    sessionOnly: string;
    sessionOnlyDesc: string;
    ollamaTip: string;
    save: string;
    cancel: string;
    customRulesTitle: string;
    customRulesDesc: string;
    addRule: string;
    patternPh: string;
    reasonPh: string;
    replacePh: string;
    regex: string;
    noRules: string;
    exportRules: string;
    importRules: string;
    whitelistTitle: string;
    whitelistDesc: string;
    whitelistPh: string;
    add: string;
    aboutTitle: string;
    aboutBody: string;
    disclaimerTitle: string;
    disclaimerBody: string;
    shortcuts: string;
  };
  history: {
    title: string;
    search: string;
    empty: string;
    clearAll: string;
    all: string;
    localOnly: string;
  };
  palette: {
    placeholder: string;
    empty: string;
    modules: string;
    actions: string;
  };
  toast: {
    copied: string;
    exported: string;
    saved: string;
    cleared: string;
    noText: string;
    fileLoaded: string;
    pasteFailed: string;
    llmFallback: string;
    ollamaOfflineFallback: string;
    visionFallback: string;
    handedOff: string;
    rulesImported: string;
    rulesImportFailed: string;
  };
}

export const zh: Messages = {
  studioName: 'AntiSlop Studio',
  studioSub: '写作净化工作台',
  nav: {
    cleaner: { label: '01 去噪器', short: '去噪', desc: '明显缩短 (−15~−60%) · 红笔脱水' },
    humanizer: { label: '02 降 AI 率', short: '自然化', desc: '篇幅持平 (±10%) · 打破均匀节奏' },
    grammar: { label: '03 语法校对', short: '校对', desc: '微调终稿 (±3%) · 拼写与语病' },
    promptlint: { label: '提示词优化', short: '提示词', desc: '发给 AI 之前 · 指令编译' },
  },
  sidebar: {
    workspace: '工具',
    groupHuman: 'AI 生成之后 · 给人类看',
    groupModel: '发给 AI 之前 · 给模型看',
    history: '历史记录',
    commands: '命令面板',
    settings: '设置',
    themeLight: '纸张浅色',
    themeDark: '墨韵深色',
    localMode: '离线就绪',
    llmMode: '模型已连',
  },
  common: {
    examples: '演示样例',
    edit: '编辑',
    highlight: '标注',
    importFile: '导入',
    paste: '粘贴',
    clear: '清空',
    copy: '复制',
    exportMd: '导出 MD',
    exportTxt: '导出 TXT',
    diff: '对比',
    diffInline: '行内',
    diffSplit: '分栏',
    diffOriginal: '原文',
    diffUpdated: '修改后',
    added: '新增',
    removed: '删减',
    chars: '字',
    words: '词',
    sentences: '句',
    running: '处理中…',
    engine: { auto: '自动', local: '本地规则', llm: 'LLM 深度' },
    engineBadge: { local: '本地引擎', llm: 'LLM', demo: '样例' },
    fallbackNotice: '模型调用失败，已自动回退本地引擎：',
    langMismatch: '粘贴内容似乎是英文，是否切换规则语言？',
    switchLang: '切换为 EN',
    sendToCleaner: '去噪',
    sendToHumanizer: '送去降 AI 率',
    sendToGrammar: '送去校对',
    dropHint: '释放即可载入文本文件',
  },
  categories: {
    opening_closing_fluff: { label: '客套开场/收尾', short: '客套', desc: '讨好式开场、免责与鸡汤升华' },
    transition_cliche: { label: '机械过渡/八股', short: '过渡', desc: '模板连接词与对称平衡句' },
    empty_claim: { label: '空洞大词/黑话', short: '空话', desc: '无数据支撑的宏大修饰与黑话' },
    hedging: { label: '和稀泥/免责', short: '和稀泥', desc: '两边都对、没有阈值的模糊表述' },
    repetition: { label: '同义反复', short: '重复', desc: '算法检出的高相似度车轱辘话' },
    structural_tell: { label: '结构指纹', short: '结构', desc: '密集破折号、加粗列表与对称句式' },
  },
  cleaner: {
    title: '文章去噪器',
    subtitle: '去掉客套、黑话与重复，保留自然顺畅的段落行文。',
    placeholder: '粘贴 AI 生成或水分较重的文章，也可以直接拖入 .txt / .md 文件…',
    modes: {
      article: { label: '保留文章感', desc: '只删废话与套话，严禁拆成要点列表' },
      concise_article: { label: '紧致短文', desc: '更大力度压缩，仍保持完整自然段' },
      skeleton: { label: '提取骨架', desc: '以结构化方式列出结论、事实与漏洞' },
    },
    run: '开始去噪',
    emptyTitle: '像编辑一样裁掉废话',
    emptyDesc: '默认「保留文章感」只剪去客套与空词，输出依然是一篇完整的文章。需要结构化摘要时再切到「提取骨架」。',
    tryDemo: '载入周报样例',
    slopScore: '含水量',
    lengthDelta: '篇幅变化',
    tabs: { article: '纯净正文', redpen: '红笔审稿', skeleton: '信息骨架', issues: '废话诊断', diff: '改动对比' },
    factGuardTitle: '事实保护',
    factGuardAllSafe: '全部保留',
    factGuardMissing: '需核对',
    protectedFactsCount: '受保护事实',
    redpenToggle: '红笔划删',
    diffToggle: '逐字对比',
    boundaryHint: '面向人类阅读：砍客套废话、保文章连贯、零误删事实。',
    looksLikePrompt: '这段内容更像是发给 AI 的提示词，而非待润色文章。',
    switchToPromptLint: '一键带去提示词优化 →',
    conclusion: '核心结论',
    facts: '可证伪事实与数据',
    gaps: '假设与缺口',
    noFacts: '原文未见包含数字、日期或明确交付物的事实。',
    noGaps: '暂未标记明显缺乏依据的假设。',
    issuesEmpty: '没有命中需要清理的套话。',
    ignore: '忽略',
    restore: '恢复',
    proseNote: '可直接修改后再复制、导出，或送到下一个模块继续润色。',
    localSemanticHint: '若仍有隐晦废话未删净，可连接 Ollama / DeepSeek 启用「LLM 深度」语义提纯。',
    configureModel: '配置模型',
    hits: '处标注',
    noHighlights: '当前未命中已开启的规则。',
    allOn: '全部',
  },
  humanizer: {
    title: '降 AI 率重构',
    subtitle: '结合本地句长波动度与模板词统计，让行文节奏更贴近人类写作。',
    placeholder: '粘贴需要打破机械感、降低模板化痕迹的段落…',
    styles: {
      academic: { label: '学术严谨', desc: '保留术语与克制感，消除机械衔接' },
      casual: { label: '自然口语', desc: '短句灵动，少官话与翻译腔' },
      professional: { label: '职场平实', desc: '干脆可靠，像同事写的真实备忘录' },
    },
    intensities: { light: '轻度', balanced: '均衡', deep: '深度' },
    run: '自然化重构',
    emptyTitle: '打破均匀机械的写作节奏',
    emptyDesc: '左侧会实时分析句长波动度（σ）、连接词密度与高频 AI 词；点击运行即可看到前后指标对比。',
    tryDemo: '载入学术摘要样例',
    heuristicNote: '注：风险分为基于句长方差、高频词与连接词密度的本地启发式估算，仅作写作节奏参考，并非任何商业检测器的官方评分。',
    riskScore: '节奏风险估算',
    burstiness: '句长波动 σ',
    avgLen: '平均句长',
    connectors: '连接词密度',
    symmetry: '段落对称度',
    diversity: '词汇丰富度',
    flaggedWords: '命中高频词',
    noFlags: '暂未命中明显模板词',
    beforeAfter: '改写前后对比',
    tabs: { rewrite: '重构正文', diff: '逐句对比', notes: '修改说明' },
    changesTitle: '主要调整',
    preservedTitle: '事实保留说明',
  },
  grammar: {
    title: '语法与表达校对',
    subtitle: '检查错别字、中英文标点混用、搭配与语病，不擅自破坏原意。',
    placeholder: '粘贴需要校对的中文或英文稿件…',
    modes: {
      strict: { label: '严格纠错', desc: '只改客观错别字、标点与硬语病，不改文风' },
      polish: { label: '含表达润色', desc: '同时优化翻译腔、冗余与拗口句式' },
    },
    severities: { error: '错误', warning: '建议', style: '润色' },
    categories: {
      spelling_typo: '拼写/错字',
      punctuation: '标点/空格',
      grammar_structure: '语法/语病',
      word_choice: '用词/搭配',
      awkward_expression: '表达/翻译腔',
    },
    run: '开始校对',
    emptyTitle: '逐处检查，逐条可控',
    emptyDesc: '严格模式下遇到无错误文本会保持原文不变，拒绝无中生有。你可以逐条采纳或忽略每处建议。',
    tryDemo: '载入邮件校对样例',
    scoreLabel: '正确度',
    tabs: { text: '修正正文', issues: '问题清单', diff: '改动对比' },
    noIssuesTitle: '未发现明显问题',
    noIssuesDesc: '原文拼写、标点与基础语法表现良好，保持原样。',
    apply: '采纳',
    ignore: '忽略',
    appliedNote: '点击「忽略/采纳」可实时更新修正正文。',
  },
  promptlint: {
    title: '提示词优化器',
    subtitle: '写给 AI 的指令编译器：剔除模糊与客套，按需补齐约束与占位符保护。',
    placeholder: '粘贴待优化的 Prompt…\n\n自动保留 {{variable}}、[占位符] 与代码块；离线规则可原地去噪、补边界并对比 Diff。',
    run: '诊断并优化',
    emptyTitle: '像编译器一样收紧提示词',
    emptyDesc: '与左侧三个「给人看的文稿」模块不同，这里专门面向 AI 指令：挑出模糊词、冗余人设、逻辑冲突与缺失边界。',
    tryDemo: '载入提示词样例',
    clarityScore: '清晰度',
    tokens: 'tok',
    tabs: { concise: '精简版', standard: '普通版', detailed: '详细版', requirements: '需求分析', issues: '诊断', diff: 'Diff' },
    reqTitle: '结构化需求拆解',
    reqTaskType: '任务类型',
    reqObjective: '核心目标',
    reqSteps: '执行步骤',
    reqDimensions: '分析维度与对象',
    reqMetrics: '核心指标与口径',
    reqTyposTitle: '疑似语音转写 / 错别字',
    reqTyposNote: '仅作核对提醒，未自动改写原文。',
    reqQuestionsTitle: '待确认追问清单',
    reqCopyQuestions: '复制追问',
    reqQuestionsCopied: '已复制追问清单，可直接发回对方确认',
    reqEmpty: '暂未提取到结构化需求条目，可先点击「诊断并优化」刷新。',
    attachBtn: '附加文件',
    attachHint: '支持 PDF / Word(.docx) / 截图 / TXT / MD / CSV，拖入或 Ctrl+V 贴图（本地解析，不覆盖正文）',
    attachParsing: '正在本地读取…',
    attachLimit: '最多同时附加 12 个文件',
    attachScanned: '扫描件/纯图',
    attachImageOnly: '截图',
    attachError: '读取失败',
    attachTruncated: '已节选',
    attachExecLabel: '执行方式',
    attachExecConfirm: 'A 先确认再做',
    attachExecDirect: 'B 直接执行',
    attachSendImages: '附带截图给视觉模型',
    attachVisionNote: '当前端点若不支持看图将自动降级为纯文本',
    attachPastedImage: '已添加剪贴板截图',
    strictnessLabel: '约束',
    strictnessRelaxed: '克制',
    strictnessBalanced: '均衡',
    strictnessStrict: '严谨',
    strictnessRelaxedTip: '松：不擅自加字数/条数/自检墙，最适合多文件任务',
    strictnessBalancedTip: '均衡：仅保留必要边界与输出形态，不编造死数字',
    strictnessStrictTip: '严：完整工程契约与交付前自检',
    suggestedTitle: '可选附加约束',
    suggestedHint: '默认未塞进正文，点 + 才追加',
    suggestedAdded: '已追加到左侧编辑区',
    ioDetectedLabel: '输入输出识别',
    ioInputLabel: '输入',
    ioOutputLabel: '输出',
    ioGenericInput: '任务描述内联',
    executability: '指令可执行度',
    conflictCardTitle: '逻辑冲突对抗',
    conflictLabel: '冲突',
    conflictsCount: '冲突',
    syntaxWarnCount: '残缺符号',
    boundaryHint: '面向模型执行：查逻辑冲突、去模糊词、识别输入输出并生成三档指令。',
    looksLikeProse: '这段内容更像是 AI 生成的正文，而非提问指令。',
    switchToCleaner: '一键带去去噪器 →',
    conciseNote: '精简版：仅删废话、寒暄与模糊修饰，只减不增，保留全部核心意图。',
    standardNote: '普通版：平衡日常可用，补齐简洁的输入 / 输出 / 关键约束（直接粘贴发给 AI）。',
    detailedNote: '详细版：工程级完整契约（目标 / 输入说明 / 执行约束 / 输出规范 / 自检清单）。',
    strictNote: '在去噪版基础上补齐最短缺口与关键约束，保持紧凑可执行。',
    guardrails: '约束积木',
    fixAll: '全部修复',
    fixAutoLocal: '本地可修',
    fixAutoLocalTip: '仅应用可由确定性规则自动处理的项；其余语义问题请手动调整或回填编辑。',
    fixOne: '修复',
    copyWebAi: '打包给网页 AI',
    applyBack: '回填编辑',
    noIssuesTitle: '指令清晰紧凑',
    noIssuesDesc: '未发现明显模糊词、冗余人设、逻辑冲突或关键约束缺口。',
    placeholderWarn: '以下变量占位符未在新版本中保留，请核对：',
    globalLabel: '全局缺失',
    diffConcise: '对比精简版',
    diffStandard: '对比普通版',
    diffDetailed: '对比详细版',
    diffStrict: '对比轻边界',
    allFixed: '已原地修复问题并更新对比',
    noFixable: '当前没有可自动修复的本地项',
    webAiCopied: '已复制诊改指令与原文，可直接粘贴给网页版 AI',
    appliedBack: '已回填到左侧编辑器，可继续微调复测',
    manualHint: '该项需结合语义手动调整，或切换 LLM 深度处理',
  },
  settings: {
    title: '工作台设置',
    tabProvider: '模型与端点',
    tabRules: '自定义词库',
    tabAbout: '关于与说明',
    profiles: '配置方案',
    addProfile: '新建',
    deleteProfile: '删除',
    preset: '常用预设',
    baseUrl: 'Base URL（OpenAI 兼容）',
    apiKey: 'API Key',
    apiKeyHint: '本地 Ollama 可留空或填写 ollama',
    model: '模型名称',
    temp: 'Temperature',
    maxTokens: 'Max Tokens',
    detectModels: '检测本地 Ollama 模型',
    detecting: '检测中…',
    modelsFound: '已发现模型',
    testConnection: '测试连接',
    testing: '测试中…',
    tauriBadge: 'Tauri 原生代理 · 免 CORS 调用本地与云端模型',
    webBadge: '浏览器模式 · 本地 Ollama 需允许 CORS 或使用桌面安装包',
    sessionOnly: '仅当前会话保留 API Key',
    sessionOnlyDesc: '开启后云端 Key 不写入 localStorage，适合共用设备。',
    ollamaTip: '完全离线使用：安装 Ollama 并执行 `ollama pull qwen2.5:7b`，保持默认地址 `http://localhost:11434/v1` 即可。',
    save: '保存',
    cancel: '取消',
    customRulesTitle: '自定义去噪规则',
    customRulesDesc: '添加团队禁用词或正则，立即在去噪器的高亮与离线引擎中生效。',
    addRule: '添加规则',
    patternPh: '词条或正则…',
    reasonPh: '标注原因…',
    replacePh: '替换为（留空仅标注）',
    regex: '正则',
    noRules: '还没有自定义规则。',
    exportRules: '导出 JSON',
    importRules: '导入 JSON',
    whitelistTitle: '白名单保护词',
    whitelistDesc: '白名单内的词不会被去噪器标红（例如生物学语境的“生态”）。',
    whitelistPh: '输入保护词…',
    add: '添加',
    aboutTitle: 'AntiSlop Studio v1.2',
    aboutBody: '本地优先、中英文双语的桌面写作与提示词工作台：前三项（去噪器 / 降 AI 率 / 语法校对）面向人类读者正文，第四项（提示词优化）专门面向 AI 指令编译，统一复用配置与历史记录。',
    disclaimerTitle: '关于统计指标的坦诚说明',
    disclaimerBody: '本软件的「含水量」与「节奏风险估算分」基于句长标准差、连接词密度、词表命中率等纯本地统计特征计算，用于辅助改善文章流畅度与信息密度，不代表任何商业 AI 检测器的官方评分。',
    shortcuts: '快捷键',
  },
  history: {
    title: '历史记录',
    search: '搜索历史文本…',
    empty: '暂无记录，运行任意模块后会自动保存在本地。',
    clearAll: '清空',
    all: '全部',
    localOnly: '仅存本地（最多 50 条）',
  },
  palette: {
    placeholder: '切换模块、加载样例或执行操作…',
    empty: '未找到匹配项',
    modules: '切换模块',
    actions: '快捷操作',
  },
  toast: {
    copied: '已复制',
    exported: '已导出',
    saved: '设置已保存',
    cleared: '已清空',
    noText: '请先输入或导入文本',
    fileLoaded: '已载入文件',
    pasteFailed: '剪贴板读取受限，请直接 Ctrl+V 粘贴',
    llmFallback: '模型调用失败，已自动回退至本地规则引擎',
    ollamaOfflineFallback: '未检测到本地模型服务，已静默使用本地规则引擎',
    visionFallback: '当前模型不支持看图，已自动以纯文本+附件清单重试',
    handedOff: '已带入目标模块',
    rulesImported: '已导入规则',
    rulesImportFailed: '规则文件格式无效',
  },
};
