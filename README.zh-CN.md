# AntiSlop Studio（写作净化工作台）

**[English README (README.md)](./README.md)**

基于 **Tauri v2 + Vite + React + TypeScript + Tailwind CSS** 构建的**本地优先、中英文双语桌面写作工具箱**。

在统一的左侧导航栏与纸墨编辑风界面下，集成四个职责清晰的模块（已合并 `viridian-devx/promptlint` 的提示词优化能力）：

1. **文章去噪器（Slop Cleaner）**：面向**人类读者**。剔除客套开场、鸡汤收尾、机械过渡与黑话；默认「保留文章感」与「紧致短文」严禁拆成要点列表。已加入引号内元引用保护及 `闭环温控 / 抓手卡扣 / 对齐表格 / robust coffee` 等多义词防误伤。
2. **降 AI 率重构（Humanizer）**：面向**人类读者**。先在纯本地计算**句长波动度 σ（Burstiness）**、**平均句长**、**连接词密度**、**词汇丰富度**与**高频模板词**，再结合风格预设打破机械节奏。
3. **语法与表达校对（Grammar Check）**：面向**人类读者**。检查错别字、中英文标点混用、主谓搭配、语病与翻译腔，支持逐条 **采纳 / 忽略**。
4. **提示词优化器（Prompt Lint）**：专门面向 **AI 指令**（`通用 / 代码 / Agent / 分析 / 写作 / 学术`）。诊断模糊词、冗余人设、逻辑冲突、约束缺口及常见语音转写口水词（如 `接下去的话 / 看一下那个 / 那个就是 / 再分那个`）；内置 **27 种输入类型与 32 种输出形态判断库**（`ioCatalog.ts`，含统计汇总类自动推荐 Markdown 表格并预警缺失原始数据）；生成 **精简版 / 普通版 / 详细版** 三档输出及独立 **「需求分析」** Tab（任务类型、核心目标、执行步骤、统计维度、指标口径、疑似错字/转写非破坏提醒与可一键复制的追问清单）；默认离线模式与静默本地回退；保留 `{{占位符}}` 与代码块，支持三档 Diff、一键修复、约束积木与「打包给网页 AI」。

> **零 API Key 离线可用**：四个模块均内置纯本地确定性引擎，无需联网即可体验完整功能；也可连接本地 **Ollama** 或任意 OpenAI 兼容端点（LM Studio、DeepSeek、OpenAI、Gemini、OpenRouter、硅基流动）做深度改写。Tauri 桌面版通过 Rust 原生 HTTP 代理（`reqwest` + `rustls-tls`）彻底规避 WebView CORS 限制。

![AntiSlop Studio 界面预览](./docs/preview.png)

> **关于统计指标的坦诚说明**：软件中的「含水量」与「节奏风险估算分」属于基于句长方差、高频词与连接词密度的**本地启发式估算**，主要用于辅助优化写作节奏与信息密度，**并非任何商业 AI 检测器的官方评分**。

---

## 核心亮点

- **三模块一键流转**：去噪器结果 → `送去降 AI 率` / `送去校对`；降 AI 率结果 → `送去校对` / `去噪`，全程保留你在编辑器中的微调。
- **保留文章感硬约束**：Prompt 与本地后处理（`ensureProseParagraphs`）双重保护，`保留文章感` 与 `紧致短文` 始终输出流畅自然段。
- **本地统计特征引擎（`analyzer.ts`）**：兼容中英文标点、小数版本号（`v2.1`）与英文缩写（`Dr.`、`e.g.`）的安全分句，实时输出句长标准差 `σ`、变异系数 `CV`、段落对称度与连接词密度。
- **克制编辑风 UI**：默认「纸张浅色（Warm Paper）」并配套「墨韵深色（Espresso Dark）」，采用衬线标题、等宽统计数字与单轴细分割线，告别花哨胶囊与仪表盘堆砌。
- **12 个内置双语演示样例**：三个模块各内置中/英文 2 个样例，打开即用。
- **可撤销的偏移量红笔审稿视图（`redPen.ts`）**：在「去噪器」中点击红色删除线或墨绿替换词即可单处恢复 / 重新划删（纯偏移量切片，无错位风险），琥珀波浪线仅作批注，纯净正文、压缩比与事实保护条同步重算。
- **共享事实保护条（`factGuard.ts`）**：同时挂载在「去噪器 / 降 AI 率 / 语法校对」三个人类阅读模块顶部，允许千分位逗号与空格等价，严格预警数值篡改、单位丢失与 URL 参数截断。
- **Prompt Lint v1.2 深度区分**：冷色蓝图编译器（`data-tool="promptlint"`）与暖色红笔审稿台（`data-tool="slopclean"`）硬隔离，配备 4 项可执行度 Checklist、`↔` 冲突对抗卡（字数、跨单位时长、纯 JSON 混正文、中英文冲突、原文不变 vs 深度改写、禁举例 vs 要例子、仅据原文 vs 联网查新、禁编号 vs 变体编号、中途改口）、残缺指令封顶 `≤ 48`、`!isDirty` 双语 Demo 同步与可关闭的跨模块防误用横幅。
- **实用桌面工具**：自定义规则与白名单（支持 JSON 导入导出）、多配置方案与 Ollama 自动检测、仅当前会话保留 API Key、跨模块本地历史记录（FIFO 上限 50 条，可筛选/置顶）、`Ctrl/Cmd+K` 命令面板、`React.lazy` 懒加载拆包（零 `>500 kB` 警告）、按模块 `AbortController` 竞态防护、拖放导入及 Markdown/TXT 导出。

---

## 开发与打包

```bash
npm install
npm run dev          # 启动本地预览 http://localhost:1420
npm test             # 运行 Layer 1 + Layer 2 测试（19 个文件，195 条用例）
npm run test:e2e     # 运行 Layer 3 Playwright 冒烟测试（3 条，复用本机 Chrome）
npm run lint         # TypeScript 类型检查
npm run build        # 构建生产产物（零 >500 kB chunk 警告）
```

### Tauri v2 桌面端构建

需安装 [Rust](https://rustup.rs/) 与平台依赖（参见 [Tauri v2 官方前置要求](https://v2.tauri.app/start/prerequisites/)）：

```bash
npm run tauri:dev    # 启动桌面端（默认 1320×840，最小 960×660）
npm run tauri:build  # 打包 Windows / macOS / Linux 安装包
```

跨平台 GitHub Actions 构建模板位于 [`docs/ci-and-release.yml.template`](./docs/ci-and-release.yml.template)；将其复制到 `.github/workflows/ci-and-release.yml`（可通过 GitHub 网页端创建，或执行 `gh auth refresh -s workflow` 后推送）即可云端自动编译三端安装包。

### 本地 Ollama 离线配置

```bash
ollama pull qwen2.5:7b
```

打开左下角 **设置 → 模型与端点 → Ollama (Local)**，点击 **检测本地 Ollama 模型** 并测试连接即可，API Key 可留空或填 `ollama`。

## 开源协议

[MIT](./LICENSE) © 2026 viridian-devx
