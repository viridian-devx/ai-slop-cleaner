# AI Slop Cleaner（AI 输出去噪器）

**[English README (README.md)](./README.md)**

基于 **Tauri v2 + Vite + React + TypeScript + Tailwind CSS** 构建的**本地优先、中英文双语桌面与 Web 工具**。

粘贴任何一段“AI 味重、正确但废话连篇”的文本，软件会自动识别客套开场、机械过渡、无数据支撑的黑话大词、和稀泥与车轱辘话，将其剥离并蒸馏为高信息密度的 **信息骨架**（核心结论 + 可证伪事实 + 隐含假设与缺口）。

> **零门槛离线可用**：不填 API Key、不装 Ollama 也能用内置规则与算法引擎秒级去噪；也可连接本地 **Ollama** 或任意 OpenAI 兼容端点（LM Studio、DeepSeek、OpenAI、Gemini、OpenRouter、硅基流动）做语义级重写。

![AI Slop Cleaner 界面预览](./docs/preview.png)

---

## 核心功能

- **桌面端 / Web 双模运行**：
  - **Tauri v2 轻量桌面端**（默认 `1280×800`，最小 `900×640`）：内置 Rust 原生 `reqwest`（`rustls-tls`）代理命令（`llm_chat_completion`、`ollama_list_models`），**真正免除 WebView CORS 跨域限制**调用本地 Ollama 与云端 API。
  - 纯浏览器环境自动回退为标准 `fetch()` 模式。
- **零 API 本地离线引擎（`<10ms`）**：
  - 内置确定性清洗管线，支持 **轻度 / 均衡 / 狠辣** 三档力度。
  - 自动提取启发式「信息骨架」并生成针对缺失证据的追问建议。
  - 问题清单支持逐项 **忽略 / 恢复**，实时重新评分与清洗。
- **140+ 双语规则与结构算法**：
  - 覆盖 **6 大维度**：客套开场/收尾、机械过渡/八股、空洞大词/黑话、和稀泥/免责、车轱辘话/重复、AI 结构指纹。
  - **75+ 中文 + 75+ 英文** 正则规则，支持区间重叠消除。
  - 算法检测 **Jaccard 重复句**、**句长波动度 CV（Burstiness）**、**密集「加粗标题：」列表模板**、**破折号过度堆砌（≥ 3 个）**。
  - 支持 **自定义规则（文本/正则 + JSON 导入导出）** 与 **白名单保护词**。
- **4 种去噪模式**：
  - `精简去水` · `信息骨架` · `去 AI 味` · `决策简报`
- **多端点 LLM 工作台**：
  - 支持多配置方案与 8 个一键预设：**Ollama**、**LM Studio**、**DeepSeek**、**OpenAI**、**Gemini 兼容端点**、**OpenRouter**、**硅基流动**、**自定义**。
  - 一键 **自动检测 Ollama 模型**（`/api/tags`）与 **测试连接延迟**。
  - 支持 **仅当前会话保留 API Key**（不写入 `localStorage`）。
  - 容错 JSON 解析：自动剥离 `<think>...</think>` 思考标签（适配 DeepSeek-R1 / Qwen3）、代码围栏、多余闲聊与尾逗号，并做字段归一化与评分钳制。
- **交互与效率工具**：
  - **6 维 SVG 含水量评分环** + 中英文智能字/词统计。
  - **实时高亮视图**：分类图例点击筛选、悬停诊断提示、与问题清单双向联动跳转。
  - **CJK 智能 Diff 对比**：中文按字、英文按词对比，支持 **行内对比 / 左右分栏**。
  - **可编辑正文 + 一键「二次提纯」**。
  - **本地历史记录抽屉**（搜索、置顶、最多 50 条）、**批量去噪队列**（多段/多文件处理与汇总导出）、**`Ctrl/Cmd+K` 命令面板**、**拖放导入文件**、**深浅双主题**、**Markdown / HTML / TXT / JSON 多格式导出**。
- **8 个内置双语演示样例**（中/英各 4 个）：周报水分、和稀泥建议、鸡汤/LinkedIn 观点文、空洞产品发布稿。

---

## 快速开始

### 前端 / Web 开发

```bash
npm install
npm run dev      # 启动开发服务器 http://localhost:1420
npm test         # 运行 Vitest 单元测试
npm run lint     # TypeScript 类型检查
npm run build    # 构建生产产物到 dist/
```

### Tauri v2 桌面端构建

本地构建需要安装 [Rust](https://rustup.rs/) 及平台依赖（参见 [Tauri v2 官方前置要求](https://v2.tauri.app/start/prerequisites/)）：

```bash
npm run tauri:dev    # 启动桌面开发窗口
npm run tauri:build  # 打包 Windows (.msi/.exe)、macOS (.dmg)、Linux (.deb/.AppImage)
```

### GitHub Actions 云端自动打包

仓库已附带跨平台 CI 与 Tauri v2 桌面打包工作流模板：[`docs/ci-and-release.yml.template`](./docs/ci-and-release.yml.template)。将其复制到 `.github/workflows/ci-and-release.yml`（可在 GitHub 网页端直接新建，或执行 `gh auth refresh -s workflow` 后推送），即可自动在 `windows-latest`、`ubuntu-22.04` 与 `macos-latest` 上编译生成跨平台安装包。

### 配置本地 Ollama（完全离线）

1. 安装 [Ollama](https://ollama.com/) 并拉取模型：
   ```bash
   ollama pull qwen2.5:7b
   ```
2. 打开右上角 **设置 → 模型与端点 → Ollama (Local Offline)**。
3. 点击 **自动检测 Ollama 模型** → **测试连接** → **保存配置**。
4. API Key 可留空或填写 `ollama`。

---

## 企划案优化说明

关于相对原始 Gemini v0.1 企划案的缺陷修正与功能升级详情，请查看 [`docs/SPEC_OPTIMIZATION.md`](./docs/SPEC_OPTIMIZATION.md)。

## 开源协议

[MIT](./LICENSE) © 2026 Eric-gui-1
