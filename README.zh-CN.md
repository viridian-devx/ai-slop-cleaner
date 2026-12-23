# AntiSlop Studio — 给人看的文字去 AI 味，给 AI 看的指令去废话

**[English README (README.md)](./README.md)** · **[下载桌面安装包 (Releases)](https://github.com/viridian-devx/ai-slop-cleaner/releases/latest)**

> **别把满篇套话的 AI 稿直接发给人，也别把含混啰嗦的需求直接甩给 AI。**
>
> 一个**本地优先、中英双语的轻量桌面工作台**（**Tauri v2 + React + TypeScript**）：**零 API Key 断网即用**；也支持接入 **Ollama / LM Studio / DeepSeek / OpenAI / Gemini**，并自带事实防偷改校验与可控红笔界面。

### 3 秒看懂它解决什么问题

| 场景 | 以前 | 现在 |
| :--- | :--- | :--- |
| **文章去噪（给人看）** | `“好的，没问题！下面为您起草……”` + 官话套话 + 鸡汤收尾 | 保留流畅自然段，可点击红笔逐处撤销；**Fact Guard** 自动核对数字/日期/URL/代码零误删 |
| **提示词优化（口语/语音转写）** | 充满 `接下去的话 / 看一下那个 / 那个就是`、错别字、没写输出格式 | **−34% 脱水压缩**，识别统计汇总类任务推荐 **`Markdown 表格`**，非破坏提醒 `待亏率 → 佩戴率` |
| **多文件提示词（PDF / Word / 截图）** | 只贴一句 `“按附件做”`，被误判信息不足还强塞一堆字数/自检限制 | 本地直读 PDF/Word + 支持 `Ctrl+V` 贴截图；**`克制` 档不乱加限制**，默认 **`A 先确认再做`** |

---

在统一的左侧导航栏与纸墨编辑风界面下，集成四个边界清晰的模块（已合并 `viridian-devx/promptlint` 的提示词优化能力）：

1. **文章去噪器（Slop Cleaner）**：面向**人类读者**。剔除客套开场、鸡汤收尾、机械过渡与黑话；默认「保留文章感」与「紧致短文」严禁拆成要点列表。已加入引号内元引用保护及 `闭环温控 / 抓手卡扣 / 对齐表格 / robust coffee` 等多义词防误伤。
2. **降 AI 率重构（Humanizer）**：面向**人类读者**。先在纯本地计算**句长波动度 σ（Burstiness）**、**平均句长**、**连接词密度**、**词汇丰富度**与**高频模板词**，再结合风格预设打破机械节奏。
3. **语法与表达校对（Grammar Check）**：面向**人类读者**。检查错别字、中英文标点混用、主谓搭配、语病与翻译腔，支持逐条 **采纳 / 忽略**。
4. **提示词优化器（Prompt Lint）**：专门面向 **AI 指令**（`通用 / 代码 / Agent / 分析 / 写作 / 学术`）。诊断模糊词、冗余人设、逻辑冲突、约束缺口及常见语音转写口水词；支持**本地多文件读取**（PDF、`docx` Word、截图拖拽/`Ctrl+V` 贴图、TXT/MD/CSV，视觉模型自动降级）、**约束克制度（`克制 / 均衡 / 严谨`）**、独立「可选附加约束」与 **`A 先确认再做 / B 直接执行`** 流程；内置 **27×32 I/O 判断库**、**精简版 / 普通版 / 详细版** 三档输出及独立 **「需求分析」** Tab。

> **零 API Key 离线可用**：四个模块均内置纯本地确定性引擎，无需联网即可体验完整功能；也可连接本地 **Ollama** 或任意 OpenAI 兼容端点（LM Studio、DeepSeek、OpenAI、Gemini、OpenRouter、硅基流动）做深度改写。Tauri 桌面版通过 Rust 原生 HTTP 代理（`reqwest` + `rustls-tls`）彻底规避 WebView CORS 限制。

![AntiSlop Studio 15秒演示：Word+截图生成「先确认再做」Prompt & 红笔划删一键恢复](./docs/demo.gif)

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
- **Prompt Lint v1.2 深度区分**：冷色蓝图编译器（`data-tool="promptlint"`）与暖色红笔审稿台（`data-tool="slopclean"`）硬隔离，配备 4 项可执行度 Checklist、`↔` 冲突对抗卡、残缺指令封顶 `≤ 48`、**本地多文件读取（`pdfjs-dist` 解析 PDF、`mammoth` 解析 `.docx`、截图拖拽/`Ctrl+V` 贴图与视觉模型自动降级）** + **`A 先确认再做 / B 直接执行`** 开关、**约束克制度三档拨盘（`克制 / 均衡 / 严谨`）** 与独立「可选附加约束」面板、`!isDirty` 双语 Demo 同步与可关闭的跨模块防误用横幅。
- **实用桌面工具**：自定义规则与白名单（支持 JSON 导入导出）、多配置方案与 Ollama 自动检测、仅当前会话保留 API Key、跨模块本地历史记录（FIFO 上限 50 条，可筛选/置顶）、`Ctrl/Cmd+K` 命令面板、`React.lazy` 懒加载拆包（零 `>500 kB` 警告）、按模块 `AbortController` 竞态防护、拖放导入及 Markdown/TXT 导出。

---

## 下载与安装

前往 **[GitHub Releases 最新版本](https://github.com/viridian-devx/ai-slop-cleaner/releases/latest)** 下载：

| 平台 | 文件 | 说明 |
| :--- | :--- | :--- |
| **Windows（推荐）** | `AntiSlop.Studio_*_x64-setup.exe` | NSIS 安装包（约 3 MB），启动快、支持免 CORS 本地 Ollama |
| **Windows** | `AntiSlop.Studio_*_x64_en-US.msi` | MSI 企业安装包 |
| **macOS（Apple Silicon）** | `AntiSlop.Studio_*_aarch64.dmg` | M 系列芯片桌面版 |
| **Linux（Debian/Ubuntu）** | `AntiSlop.Studio_*_amd64.deb` | 系统安装包 |
| **Linux（通用）** | `AntiSlop.Studio_*_amd64.AppImage` | 赋予可执行权限后直接运行 |
| **静态 Web 版** | `AntiSlop-Studio-v*-web.zip` | 解压后用任意本地静态服务器打开（零 Key 离线可用） |

> **首次启动提示**：个人开源构建暂未购买付费代码签名证书。Windows 若弹出 SmartScreen 提醒，点「**更多信息 → 仍要运行**」即可；macOS 若拦截，在「系统设置 → 隐私与安全性」中选择「仍要打开」。

---

## 使用说明（三种使用方式）

软件右上角提供三种运行引擎切换：**`本地规则`**（默认，零配置离线）/ **`自动`**（优先调已配模型，离线本地服务自动静默回退）/ **`LLM 深度`**（强制调模型，失败时展示原因并回退本地）。

| 方式 | 费用 | 联网/隐私 | 适合场景 |
| :--- | :--- | :--- | :--- |
| **1. 直接使用（本地规则）** | 免费 | 完全离线、不出本机 | 日常去客套、红笔审稿、统计句长波动、查基础错字、冲突检测、快速拆需求 |
| **2. 本地模型（Ollama / LM Studio）** | 免费 | 完全离线、不出本机 | 既不想付 API 费、不想传数据上云，又希望做语义级深度改写 |
| **3. 云端 API（BYOK）** | 按厂商计费 | 直连你填的端点（无中转） | 处理口语长句、复杂业务需求拆解、高质量降 AI 率重构与长文校对 |

### 方式一：直接使用（无需 API Key、无需安装本地模型）

1. 安装并打开 AntiSlop Studio，**无需任何配置**（默认即 `本地规则` 模式）。
2. 在左侧栏按目标选择模块（或点击右上角 **`演示样例`** 立刻体验）：
   - **给人看的内容（三步接力）**：`01 去噪器`（大幅脱水 + 可撤销红笔划删）→ `02 降 AI 率`（打破均匀句长）→ `03 语法校对`（逐条采纳/忽略纠错）。顶部内置 **事实保护条**，随时预警数字/日期/URL 变动。
   - **发给 AI 的指令**：`提示词优化`（查逻辑冲突、去模糊词与口语垫词、27×32 I/O 识别、生成精简/普通/详细三档指令及 **`需求分析`** Tab）。
3. **免费借力网页版 AI**：在 `提示词优化` 中点击 **`打包给网页 AI`**，软件会把你的原文与专业约束指令一并复制到剪贴板；直接粘贴给免费的网页版 DeepSeek / Gemini / ChatGPT / Claude 即可。

### 方式二：接入本地模型（Ollama / LM Studio）

适合想**完全离线免费使用 `LLM 深度` 改写**的用户（推荐下载上面的 **原生桌面安装包**，自带 Rust HTTP 代理，彻底避免浏览器 CORS 报错）。

#### Ollama（推荐）
1. 前往 [ollama.com](https://ollama.com) 安装 Ollama。
2. 在终端拉取一个轻量中文/英文表现较好的模型（按显存/内存选一个）：
   ```bash
   ollama pull qwen2.5:7b    # 推荐（均衡，中英文俱佳）
   # 或更轻量：ollama pull qwen2.5:3b / gemma3:4b
   # 或更强：  ollama pull qwen3:8b / deepseek-r1:8b
   ```
3. 打开 AntiSlop Studio 左下角 **`设置 → 模型与端点`**：
   - 选择预设 **`Ollama (Local)`**（默认 `Base URL`：`http://localhost:11434/v1`，`API Key` 留空或填 `ollama`）。
   - 点击 **`检测本地 Ollama 模型`**，在已发现列表中选中你的模型。
   - 点击 **`测试连接`** 显示成功后，点 **`保存`**。
4. 回到主界面右上角，将引擎切换为 **`自动`** 或 **`LLM 深度`** 即可使用。

#### LM Studio
1. 在 LM Studio 中加载模型并启动 **Local Server**（默认端口 `1234`）。
2. 在软件 **`设置 → 模型与端点`** 中选预设 **`LM Studio`**（`Base URL`：`http://localhost:1234/v1`，`API Key` 可留空），填入对应模型名，测试连接并保存。

### 方式三：接入云端 API（BYOK 自带密钥）

> **接了 API 之后，软件在做什么？** 它相当于给对面大模型套了一层**内置专业约束（Skill）+ 前后置校验护栏 + 交互式编辑台**：强制输出三档结果与结构化需求分析、严禁擅自写死未确认的业务公式（须标 `[建议默认口径，待确认]`）、用 **Fact Guard 事实保护条**自动捕捉模型偷改数字/吞 URL 参数、并提供可逐处撤销的红笔视图与 Diff 对比。

1. 在以下任意支持 OpenAI Chat Completions 格式的平台申请 API Key。
2. 打开左下角 **`设置 → 模型与端点`**（可点 **`新建`** 保存多套配置随时切换）：

| 预设 | Base URL | 默认模型示例 | 需要 Key |
| :--- | :--- | :--- | :---: |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | 是 |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` | 是 |
| **Gemini API** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` | 是 |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `deepseek/deepseek-chat-v3-0324:free` | 是 |
| **SiliconFlow（硅基流动）** | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-7B-Instruct` | 是 |
| **Custom Endpoint** | 任意兼容 `/chat/completions` 的地址 | 按服务商填写 | 视服务商 |

3. 填写 `API Key` 与 `Model`（如需调用特定版本模型，请核对服务商文档填写准确模型 ID）→ 点击 **`测试连接`** → **`保存`**。
4. 回到主界面，将右上角引擎切为 **`自动`** 或 **`LLM 深度`**。

> **隐私与安全**：软件**纯本地零后端**，你的 API Key 仅保存在本机浏览器/桌面端 `localStorage` 中，请求直连你填写的端点。若在共用电脑上使用，可开启设置中的 **`仅当前会话保留 API Key`**，关闭窗口即自动清除。

---

## 常用快捷键

- `Ctrl / Cmd + Enter`：运行当前模块
- `Ctrl / Cmd + K`：打开命令面板（快速切模块、切中英文、打开设置）
- `Esc`：关闭弹窗 / 抽屉 / 命令面板

## 常见问题（FAQ）

- **点运行提示本地模型离线 / 为什么没有报错横幅？**：`自动` 模式下检测到 `localhost / 127.0.0.1` 等本地端点连不上时，会自动静默回退到 `本地规则` 引擎并给出轻量提示，不打断操作；若确认 Ollama 已启动，点设置里的「测试连接」排查端口即可。
- **为什么右上角显示「本地可修 (3)」，但诊断 Tab 写着「诊断 (8)」？**：接入 LLM 后，模型会返回语义级问题建议，其中只有部分能匹配本地确定性规则自动改写；其余项请结合上下文手动修改或点击「回填编辑」微调。
- **为什么网页版直接连本地 Ollama 会跨域失败？**：浏览器出于安全策略可能拦截 `localhost:11434` 跨域请求。推荐改用 Releases 里的 **原生桌面安装包**（Tauri 内置 Rust 代理免 CORS），或为 Ollama 配置 `OLLAMA_ORIGINS`。

---

## 开发与打包

```bash
npm install
npm run dev          # 启动本地预览 http://localhost:1420
npm test             # 运行 Layer 1 + Layer 2 测试（20 个文件，204 条用例）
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

三端安装包（Windows `.exe`/`.msi`、macOS `.dmg`、Linux `.AppImage`/`.deb`）通过 GitHub Actions（[`.github/workflows/ci-and-release.yml`](./.github/workflows/ci-and-release.yml)）在推送 `v*` tag 或手动触发时自动构建。

### 本地 Ollama 离线配置

```bash
ollama pull qwen2.5:7b
```

打开左下角 **设置 → 模型与端点 → Ollama (Local)**，点击 **检测本地 Ollama 模型** 并测试连接即可，API Key 可留空或填 `ollama`。

## 开源协议

[MIT](./LICENSE) © 2026 viridian-devx
