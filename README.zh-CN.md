# AntiSlop Studio（写作净化工作台）

**[English README (README.md)](./README.md)**

基于 **Tauri v2 + Vite + React + TypeScript + Tailwind CSS** 构建的**本地优先、中英文双语桌面写作工具箱**。

在统一的左侧导航栏与纸墨编辑风界面下，集成三个互补模块并支持一键串联流转：

1. **文章去噪器（Slop Cleaner）**：剔除客套开场、鸡汤收尾、机械过渡与黑话。默认「保留文章感」与「紧致短文」模式**严禁拆成干巴巴的要点列表**，输出依然是连贯自然的文章段落；仅在主动选择「提取骨架」时生成结构化摘要。
2. **降 AI 率重构（Humanizer）**：先在纯本地计算**句长波动度 σ（Burstiness）**、**平均句长**、**连接词密度**、**词汇丰富度**与**高频模板词**，再结合风格预设（学术严谨 / 自然口语 / 职场平实）打破机械节奏，并展示 **Before → After** 数值对比。
3. **语法与表达校对（Grammar Check）**：检查错别字、中英文标点混用、主谓搭配、语病与翻译腔/中式英语，提供「严格纠错 / 含表达润色」两档模式，支持逐条 **采纳 / 忽略** 并实时更新修正正文与 Diff。

> **零 API Key 离线可用**：三个模块均内置纯本地确定性引擎，无需联网即可体验完整功能；也可连接本地 **Ollama** 或任意 OpenAI 兼容端点（LM Studio、DeepSeek、OpenAI、Gemini、OpenRouter、硅基流动）做深度改写。Tauri 桌面版通过 Rust 原生 HTTP 代理（`reqwest` + `rustls-tls`）彻底规避 WebView CORS 限制。

![AntiSlop Studio 界面预览](./docs/preview.png)

> **关于统计指标的坦诚说明**：软件中的「含水量」与「节奏风险估算分」属于基于句长方差、高频词与连接词密度的**本地启发式估算**，主要用于辅助优化写作节奏与信息密度，**并非任何商业 AI 检测器的官方评分**。

---

## 核心亮点

- **三模块一键流转**：去噪器结果 → `送去降 AI 率` / `送去校对`；降 AI 率结果 → `送去校对` / `去噪`，全程保留你在编辑器中的微调。
- **保留文章感硬约束**：Prompt 与本地后处理（`ensureProseParagraphs`）双重保护，`保留文章感` 与 `紧致短文` 始终输出流畅自然段。
- **本地统计特征引擎（`analyzer.ts`）**：兼容中英文标点、小数版本号（`v2.1`）与英文缩写（`Dr.`、`e.g.`）的安全分句，实时输出句长标准差 `σ`、变异系数 `CV`、段落对称度与连接词密度。
- **克制编辑风 UI**：默认「纸张浅色（Warm Paper）」并配套「墨韵深色（Espresso Dark）」，采用衬线标题、等宽统计数字与单轴细分割线，告别花哨胶囊与仪表盘堆砌。
- **12 个内置双语演示样例**：三个模块各内置中/英文 2 个样例，打开即用。
- **实用桌面工具**：自定义规则与白名单（支持 JSON 导入导出）、多配置方案与 Ollama 自动检测、仅当前会话保留 API Key、跨模块本地历史记录（最多 60 条，可筛选/置顶）、`Ctrl/Cmd+K` 命令面板、拖放导入及 Markdown/TXT 导出。

---

## 开发与打包

```bash
npm install
npm run dev          # 启动本地预览 http://localhost:1420
npm test             # 运行 Vitest 单元测试（7 个文件，30 条用例）
npm run lint         # TypeScript 类型检查
npm run build        # 构建生产产物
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

[MIT](./LICENSE) © 2026 Eric-gui-1
