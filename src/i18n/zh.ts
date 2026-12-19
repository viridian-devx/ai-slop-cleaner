import { CleanMode, EngineMode, SlopCategory, Strictness } from '../core/types';

export interface Messages {
  appName: string;
  tagline: string;
  header: {
    examples: string;
    batch: string;
    history: string;
    settings: string;
    commandHint: string;
    themeLight: string;
    themeDark: string;
    localReady: string;
    llmReady: string;
    noKeyHint: string;
  };
  categories: Record<SlopCategory, { label: string; short: string; desc: string }>;
  modes: Record<CleanMode, { label: string; desc: string }>;
  strictness: Record<Strictness, { label: string; desc: string }>;
  engines: Record<EngineMode, { label: string; desc: string }>;
  input: {
    title: string;
    placeholder: string;
    editView: string;
    highlightView: string;
    uploadFile: string;
    paste: string;
    clear: string;
    dropHint: string;
    liveScore: string;
    hits: string;
    chars: string;
    words: string;
    runButton: string;
    running: string;
    shortcutHint: string;
    langMismatch: string;
    switchLang: string;
    filterLegend: string;
    allOn: string;
    noHighlights: string;
    emptyHint: string;
    engineLabel: string;
    modeLabel: string;
    strictnessLabel: string;
  };
  result: {
    emptyTitle: string;
    emptyDesc: string;
    tryExample: string;
    scoreLabel: string;
    compression: string;
    readingSaved: string;
    infoDensity: string;
    burstiness: string;
    concreteFacts: string;
    breakdownTitle: string;
    engineBadge: { local: string; llm: string; demo: string };
    tabs: {
      cleaned: string;
      skeleton: string;
      issues: string;
      diff: string;
      json: string;
    };
    copyText: string;
    copyMd: string;
    copyJson: string;
    exportMd: string;
    exportHtml: string;
    exportTxt: string;
    reclean: string;
    editableHint: string;
    skeletonConclusion: string;
    skeletonFacts: string;
    skeletonGaps: string;
    skeletonFollowUps: string;
    noFacts: string;
    noGaps: string;
    issuesSearch: string;
    issuesAll: string;
    issuesEmpty: string;
    ignoreIssue: string;
    restoreIssue: string;
    ignoredCount: string;
    jumpHint: string;
    severityLabel: string;
    diffInline: string;
    diffSplit: string;
    diffOriginal: string;
    diffCleaned: string;
    diffAdded: string;
    diffRemoved: string;
    fallbackNotice: string;
    seconds: string;
  };
  settings: {
    title: string;
    tabProvider: string;
    tabRules: string;
    tabAbout: string;
    profilesLabel: string;
    addProfile: string;
    deleteProfile: string;
    presetLabel: string;
    baseUrlLabel: string;
    apiKeyLabel: string;
    apiKeyOptional: string;
    modelLabel: string;
    tempLabel: string;
    maxTokensLabel: string;
    detectModels: string;
    detecting: string;
    modelsFound: string;
    testConnection: string;
    testing: string;
    ollamaTipTitle: string;
    ollamaTipBody: string;
    tauriCorsBadge: string;
    webCorsBadge: string;
    sessionOnlyLabel: string;
    sessionOnlyDesc: string;
    save: string;
    cancel: string;
    customRulesTitle: string;
    customRulesDesc: string;
    addRule: string;
    patternPlaceholder: string;
    reasonPlaceholder: string;
    replacementPlaceholder: string;
    regexToggle: string;
    noCustomRules: string;
    exportRules: string;
    importRules: string;
    whitelistTitle: string;
    whitelistDesc: string;
    whitelistPlaceholder: string;
    addWhitelist: string;
    aboutTitle: string;
    aboutBody: string;
    shortcutsTitle: string;
  };
  history: {
    title: string;
    search: string;
    empty: string;
    clearAll: string;
    pin: string;
    unpin: string;
    load: string;
    delete: string;
    itemsCount: string;
  };
  batch: {
    title: string;
    desc: string;
    delimiterNote: string;
    placeholder: string;
    uploadMultiple: string;
    runAll: string;
    exportAll: string;
    clear: string;
    empty: string;
    status: { pending: string; running: string; done: string; error: string };
    score: string;
    compression: string;
  };
  palette: {
    placeholder: string;
    noResults: string;
    groupActions: string;
    groupExamples: string;
    groupModes: string;
  };
  toast: {
    copied: string;
    exported: string;
    saved: string;
    cleared: string;
    rulesImported: string;
    rulesImportFailed: string;
    fileLoaded: string;
    recleanLoaded: string;
    llmFallback: string;
    noText: string;
    pasteFailed: string;
  };
}

export const zh: Messages = {
  appName: 'AI Slop Cleaner',
  tagline: 'AI 输出去噪器 · 剥离套话，还原信息骨架',
  header: {
    examples: '演示样例',
    batch: '批量',
    history: '历史',
    settings: '设置',
    commandHint: '命令',
    themeLight: '切换浅色模式',
    themeDark: '切换深色模式',
    localReady: '本地离线可用',
    llmReady: 'LLM 已配置',
    noKeyHint: '未填 Key 仍可本地去噪或体验样例',
  },
  categories: {
    opening_closing_fluff: {
      label: '客套开场/收尾',
      short: '客套',
      desc: '讨好式开场、时代背景铺垫、免责声明与鸡汤结尾',
    },
    transition_cliche: {
      label: '机械过渡/八股',
      short: '八股',
      desc: '高频连接词、对称式“一方面/另一方面”模板',
    },
    empty_claim: {
      label: '空洞大词/黑话',
      short: '大词',
      desc: '无量化指标的黑话、夸大形容词与宏大叙事',
    },
    hedging: {
      label: '和稀泥/免责',
      short: '和稀泥',
      desc: '两边都对、没有决策阈值的模糊限定',
    },
    repetition: {
      label: '车轱辘话/重复',
      short: '重复',
      desc: '算法检测出的高相似度同义反复句子',
    },
    structural_tell: {
      label: 'AI 结构指纹',
      short: '指纹',
      desc: '“不仅是…更是…”、密集破折号、均匀句长与加粗列表',
    },
  },
  modes: {
    trim: { label: '精简去水', desc: '保留事实与语气，删除套话和冗余' },
    skeleton: { label: '信息骨架', desc: '压缩为结论 + 事实 + 假设缺口备忘录' },
    humanize: { label: '去 AI 味', desc: '打破模板排版与僵硬书面语，更像人类表达' },
    bullet_brief: { label: '决策简报', desc: '提炼 3–5 条可执行要点与关键风险' },
  },
  strictness: {
    gentle: { label: '轻度', desc: '只删明显客套与免责' },
    balanced: { label: '均衡', desc: '清理套话并标记空洞断言' },
    ruthless: { label: '狠辣', desc: '最大程度脱水，只留干货' },
  },
  engines: {
    auto: { label: '自动', desc: 'LLM 可用时调用，否则秒切本地离线引擎' },
    local: { label: '本地离线', desc: '0ms · 规则+算法引擎，无需 Key 与联网' },
    llm: { label: 'LLM 深度', desc: '调用 Ollama 或云端模型做语义级重写' },
  },
  input: {
    title: '原文输入',
    placeholder: '粘贴任何“AI 味重、正确但废话连篇”的文本，或拖入 .txt / .md 文件…',
    editView: '编辑',
    highlightView: '实时高亮',
    uploadFile: '导入文件',
    paste: '粘贴',
    clear: '清空',
    dropHint: '释放即可导入文本文件',
    liveScore: '本地预检含水量',
    hits: '处命中',
    chars: '字符',
    words: '词/字',
    runButton: '一键去噪',
    running: '正在提纯…',
    shortcutHint: 'Ctrl+Enter 执行',
    langMismatch: '检测到粘贴文本可能为英文，是否切换为英文规则集？',
    switchLang: '切换为 EN',
    filterLegend: '点击图例筛选高亮：',
    allOn: '全部',
    noHighlights: '当前文本未命中已启用的本地规则。',
    emptyHint: '可点击顶部「演示样例」零门槛体验，或直接粘贴文本。',
    engineLabel: '引擎',
    modeLabel: '模式',
    strictnessLabel: '力度',
  },
  result: {
    emptyTitle: '等待输入文本进行去噪',
    emptyDesc: '无需 API Key 即可使用本地离线引擎，也可在右上角选择预设样例或配置本地 Ollama / 云端模型。',
    tryExample: '加载 AI 味周报样例',
    scoreLabel: '含水量评分',
    compression: '字符压缩',
    readingSaved: '节省阅读',
    infoDensity: '信息密度',
    burstiness: '句长波动 CV',
    concreteFacts: '量化/事实信号',
    breakdownTitle: '6 维含水量拆解',
    engineBadge: { local: '本地离线引擎', llm: 'LLM 语义引擎', demo: '预置演示样例' },
    tabs: {
      cleaned: '纯净正文',
      skeleton: '信息骨架',
      issues: '废话清单',
      diff: 'Diff 对比',
      json: 'JSON / 报告',
    },
    copyText: '复制正文',
    copyMd: '复制 MD',
    copyJson: '复制 JSON',
    exportMd: '导出 Markdown',
    exportHtml: '导出 HTML',
    exportTxt: '导出 TXT',
    reclean: '二次提纯',
    editableHint: '可直接微调输出正文，再复制或导出',
    skeletonConclusion: '核心结论',
    skeletonFacts: '可证伪事实 / 数据',
    skeletonGaps: '隐含假设与信息缺口',
    skeletonFollowUps: '建议追问作者的问题',
    noFacts: '原文未检测到包含数字、日期或明确交付物的可证伪事实。',
    noGaps: '暂未标记明显缺乏证据的假设。',
    issuesSearch: '搜索片段或原因…',
    issuesAll: '全部类别',
    issuesEmpty: '没有匹配的废话问题。',
    ignoreIssue: '忽略此项',
    restoreIssue: '恢复',
    ignoredCount: '已忽略',
    jumpHint: '点击跳转到原文高亮位置',
    severityLabel: '严重度',
    diffInline: '行内对比',
    diffSplit: '左右分栏',
    diffOriginal: '原文',
    diffCleaned: '去噪后',
    diffAdded: '新增',
    diffRemoved: '剔除',
    fallbackNotice: 'LLM 调用失败，已自动回退至本地离线引擎：',
    seconds: '秒',
  },
  settings: {
    title: '设置与自定义规则',
    tabProvider: '模型与端点',
    tabRules: '自定义词库与白名单',
    tabAbout: '关于与快捷键',
    profilesLabel: '配置方案',
    addProfile: '新建',
    deleteProfile: '删除',
    presetLabel: '一键预设',
    baseUrlLabel: 'Base URL（OpenAI 兼容）',
    apiKeyLabel: 'API Key',
    apiKeyOptional: '本地 Ollama 可留空或填 ollama',
    modelLabel: '模型名称',
    tempLabel: 'Temperature',
    maxTokensLabel: 'Max Tokens',
    detectModels: '自动检测 Ollama 模型',
    detecting: '检测中…',
    modelsFound: '已发现本地模型',
    testConnection: '测试连接',
    testing: '连接中…',
    ollamaTipTitle: '本地完全离线使用 Ollama',
    ollamaTipBody: '安装 Ollama 并运行 `ollama pull qwen2.5:7b` 后，保持默认地址 `http://localhost:11434/v1` 即可。API Key 留空或填 `ollama`。',
    tauriCorsBadge: 'Tauri 原生代理（零 CORS 限制）',
    webCorsBadge: '浏览器 Fetch 模式（Ollama 需允许 CORS 或用桌面版）',
    sessionOnlyLabel: '仅当前会话保留 API Key',
    sessionOnlyDesc: '开启后，云端 API Key 不会写入 localStorage（适合共用电脑）。',
    save: '保存配置',
    cancel: '取消',
    customRulesTitle: '自定义去噪规则',
    customRulesDesc: '添加团队专属黑话、禁用词或正则，立即在本地高亮与离线引擎中生效。',
    addRule: '添加规则',
    patternPlaceholder: '匹配词或正则，如：抓手/赋能 或 非常感谢.*',
    reasonPlaceholder: '命中原因说明…',
    replacementPlaceholder: '替换为（留空=保留标记）',
    regexToggle: '正则',
    noCustomRules: '还没有自定义规则。',
    exportRules: '导出 JSON',
    importRules: '导入 JSON',
    whitelistTitle: '白名单保护词',
    whitelistDesc: '加入白名单的词不会被标红或计入含水量（如生物语境的“生态”）。',
    whitelistPlaceholder: '输入受保护术语…',
    addWhitelist: '添加',
    aboutTitle: 'AI Slop Cleaner v0.2',
    aboutBody: '本地优先、中英文双语的 AI 文本去噪与信息蒸馏工具。支持 Tauri v2 桌面端（原生 Rust HTTP 代理免 CORS）和纯浏览器运行，内置 140+ 双语正则规则、句长波动度与重复度算法。',
    shortcutsTitle: '键盘快捷键',
  },
  history: {
    title: '去噪历史记录',
    search: '搜索标题或正文…',
    empty: '暂无本地历史记录，完成一次去噪后会自动保存。',
    clearAll: '清空全部',
    pin: '置顶',
    unpin: '取消置顶',
    load: '载入',
    delete: '删除',
    itemsCount: '条记录（仅存本地，最多 50 条）',
  },
  batch: {
    title: '批量去噪队列',
    desc: '一次粘贴多段文本（默认使用 `---` 单独一行分隔）或上传多个文件，批量提纯并导出汇总报告。',
    delimiterNote: '使用单独一行的 --- 分隔多条文本',
    placeholder: '第一段待去噪文本…\n---\n第二段待去噪文本…',
    uploadMultiple: '上传多个文件',
    runAll: '批量执行',
    exportAll: '导出汇总 Markdown',
    clear: '清空队列',
    empty: '暂无待处理项，请输入文本或上传文件。',
    status: { pending: '待处理', running: '处理中', done: '已完成', error: '失败' },
    score: '含水量',
    compression: '压缩',
  },
  palette: {
    placeholder: '输入命令、切换模式或加载演示样例…',
    noResults: '未找到匹配命令',
    groupActions: '快捷操作',
    groupExamples: '演示样例',
    groupModes: '切换去噪模式',
  },
  toast: {
    copied: '已复制到剪贴板',
    exported: '报告已导出',
    saved: '配置已保存',
    cleared: '已清空',
    rulesImported: '自定义规则已导入',
    rulesImportFailed: '规则文件格式无效',
    fileLoaded: '文件已载入',
    recleanLoaded: '已将输出送回输入区，可继续深度去噪',
    llmFallback: 'LLM 失败，已自动切换本地离线引擎',
    noText: '请先输入或导入文本',
    pasteFailed: '读取剪贴板失败，请直接 Ctrl+V 粘贴',
  },
};
