import { describe, expect, it } from 'vitest';
import { generatePromptLintMarkdown } from '../src/core/export';
import { parsePromptLintJson } from '../src/core/jsonParser';
import { INPUT_CATALOG, OUTPUT_CATALOG, detectIoProfile } from '../src/core/promptlint/ioCatalog';
import { buildThreeTierOutputs, runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { buildSystemPrompt } from '../src/core/promptlint/prompts';
import { runLocalLint } from '../src/core/promptlint/rules';

describe('PromptLint I/O detection catalog (27 inputs / 32 outputs)', () => {
  it('exposes rich, unique input and output catalog entries', () => {
    expect(INPUT_CATALOG.length).toBeGreaterThanOrEqual(27);
    expect(OUTPUT_CATALOG.length).toBeGreaterThanOrEqual(32);
    expect(new Set(INPUT_CATALOG.map((i) => i.kind)).size).toBe(INPUT_CATALOG.length);
    expect(new Set(OUTPUT_CATALOG.map((o) => o.kind)).size).toBe(OUTPUT_CATALOG.length);
  });

  const inputSamples: Array<[string, string, 'zh' | 'en', 'general' | 'coding' | 'agent' | 'analysis' | 'writing' | 'academic']> = [
    ['git_diff', '请评审这段 diff --git a/app.ts b/app.ts 的 PR 变更风险。', 'zh', 'coding'],
    ['error_log', 'Fix this TypeError: Cannot read properties of undefined traceback.', 'en', 'coding'],
    ['source_code', '审查下面代码：\n```ts\nexport function sum(a: number, b: number) { return a + b; }\n```', 'zh', 'coding'],
    ['sql_schema', '根据这个 CREATE TABLE orders (id INT, total DECIMAL) 表结构优化查询。', 'zh', 'coding'],
    ['api_spec', 'Review GET /v2/users OpenAPI endpoint auth and error responses.', 'en', 'coding'],
    ['config_file', '帮我检查 Dockerfile 和 nginx.conf 部署配置是否存在安全隐患。', 'zh', 'coding'],
    ['csv_table', '分析这份 CSV 报表和销售数据里的异常波动。', 'zh', 'analysis'],
    ['json_xml', '解析这段 JSON 响应报文字段 payload。', 'zh', 'coding'],
    ['academic_paper', '审阅这篇论文摘要和实验结果，检查 DOI 引用。', 'zh', 'academic'],
    ['contract_legal', '审阅这份 NDA 合同条款的违约金与合规风险。', 'zh', 'analysis'],
    ['resume_jd', '对比我的简历和这个岗位 JD，找出匹配度缺口。', 'zh', 'writing'],
    ['meeting_notes', '把这份会议纪要和讨论记录拆成待办责任人。', 'zh', 'analysis'],
    ['email_thread', '针对客户来信的邮件原文和客诉工单写一封回复。', 'zh', 'writing'],
    ['user_feedback', '汇总这 50 条用户反馈和 NPS 问卷差评原因。', 'zh', 'analysis'],
    ['marketing_copy', '改写我的 SaaS 落地页文案与商品详情宣传稿。', 'zh', 'writing'],
    ['math_formula', '推导这个 LaTeX 公式 $$\\sum_{i=1}^n x_i$$ 并给出证明。', 'zh', 'academic'],
    ['test_cases', '补充这组验收标准对应的边界测试用例。', 'zh', 'coding'],
    ['tool_output', 'Based on the retrieved context from RAG tool output, answer safely.', 'en', 'agent'],
    ['image_visual', '根据这张 UI 截图和设计稿列出交互缺陷。', 'zh', 'analysis'],
    ['audio_video', '提炼这份播客字幕 SRT 时间轴里的核心观点。', 'zh', 'analysis'],
    ['prompt_input', '审计这段系统提示词模板是否有注入漏洞。', 'zh', 'agent'],
    ['url_web', '检查这个网页链接 https://example.com/docs?v=2 的要点。', 'zh', 'analysis'],
    ['placeholder_var', '总结 {{quarterly_report}} 的核心风险。', 'zh', 'analysis'],
  ];

  it.each(inputSamples)('detects input kind "%s"', (expectedKind, text, locale, scenario) => {
    const profile = detectIoProfile(text, scenario, 'general', locale);
    expect(profile.inputs.map((i) => i.kind)).toContain(expectedKind);
  });

  const outputSamples: Array<[string, string, 'zh' | 'en']> = [
    ['json_schema', '只输出合法 JSON 对象。', 'zh'],
    ['yaml_toml', '生成 GitHub Actions 的 YAML 配置。', 'zh'],
    ['csv_tsv', '输出标准 CSV 格式，逗号分隔。', 'zh'],
    ['markdown_table', '用 Markdown 表格对比三个方案。', 'zh'],
    ['code_patch', '仅返回最小改动 unified diff 补丁。', 'zh'],
    ['sql_query', '写一条兼容 Postgres 的 SQL 查询。', 'zh'],
    ['unit_tests', '为这个函数补充 vitest 单元测试。', 'zh'],
    ['regex_pattern', '写一个匹配邮箱的正则表达式。', 'zh'],
    ['mermaid_diagram', '输出 Mermaid 流程图展示调用链路。', 'zh'],
    ['checklist', '整理成可勾选验收 checklist 清单。', 'zh'],
    ['action_items', '提取会议行动项（含责任人与截止时间）。', 'zh'],
    ['step_runbook', '写一份分步排障手册和学习路线图。', 'zh'],
    ['tldr_exec', '先给一句话结论 TL;DR 再列要点。', 'zh'],
    ['comparison_matrix', '客观对比 React 和 Vue 的优缺点与 trade-offs。', 'zh'],
    ['rubric_scorecard', '按严重度输出代码审查报告与评分表。', 'zh'],
    ['email_reply', '起草一封可直接发送的催款邮件。', 'zh'],
    ['social_post', '写一篇小红书种草文案加标题备选。', 'zh'],
    ['translation_bilingual', '输出双语对照表，准确翻译成英文。', 'zh'],
    ['slide_outline', '按页生成 10 页 PPT 演讲大纲。', 'zh'],
    ['script_storyboard', '输出 60 秒视频脚本与分镜表。', 'zh'],
    ['citation_bibtex', '按 BibTeX 和 APA 引用格式整理文献。', 'zh'],
    ['itinerary_schedule', '制定 5 天东京旅游行程表。', 'zh'],
    ['recipe_card', '输出一份 2 人份晚餐菜谱和配料表。', 'zh'],
    ['interview_qa', '生成 5 道模拟面试题和 STAR 回答框架。', 'zh'],
    ['flashcards_quiz', '出 10 道选择题和记忆卡片（含答案）。', 'zh'],
    ['agent_protocol', '定义带错误状态码和失败兜底的工具调用协议。', 'zh'],
    ['short_story', '写一个 500 字短篇故事。', 'zh'],
    ['article_prose', '写一段连贯自然段散文，不要列清单。', 'zh'],
    ['plain_text', '仅输出纯文本，不要用 Markdown。', 'zh'],
    ['bullets_list', '提炼 5 条精炼要点列表。', 'zh'],
  ];

  it.each(outputSamples)('detects output kind "%s"', (expectedKind, text, locale) => {
    const profile = detectIoProfile(text, 'general', 'general', locale);
    expect(profile.outputs.map((o) => o.kind)).toContain(expectedKind);
  });

  it('flags missing source material and recommends structured outputs cleanly', () => {
    const missingIn = detectIoProfile('请帮我总结提炼关键问题。', 'analysis', 'summarize', 'zh');
    expect(missingIn.missingInputWarning).toBe(true);
    expect(missingIn.ioNotes.some((n) => n.ruleId === 'io-missing-input')).toBe(true);

    const noFmtHints = runLocalLint('请审查这段报错日志：TypeError: x is undefined', 'coding', 'zh');
    expect(noFmtHints.length).toBeGreaterThan(0);

    const clean = runLocalDiagnosis(
      '把以下新闻压成 3 条要点（每条 ≤ 25 字），仅据原文，缺处标[未说明]，禁客套开场白：\n{{news}}',
      'analysis',
      'zh'
    );
    expect(clean.issues.some((i) => i.ruleId === 'io-missing-input')).toBe(false);
    expect(clean.score).toBeGreaterThanOrEqual(95);
  });
});

describe('PromptLint 3-tier outputs (精简版 / 普通版 / 详细版)', () => {
  it('generates distinct concise < standard < detailed tiers preserving placeholders', () => {
    const raw =
      '你好！你是一个拥有20年经验的世界顶级工程师，请帮我看看下面这个报错日志 TypeError 和代码 {{snippet}}，尽量详细一点，不要写太长，顺便给个最小改动方案，谢谢！';
    const res = runLocalDiagnosis(raw, 'coding', 'zh');

    expect(res.optimized_concise.length).toBeLessThan(raw.length);
    expect(res.optimized_standard).toBeTruthy();
    expect(res.optimized_detailed).toBeTruthy();
    expect(res.optimized_standard!.length).toBeGreaterThan(res.optimized_concise.length);
    expect(res.optimized_detailed!.length).toBeGreaterThan(res.optimized_standard!.length);

    for (const tier of [res.optimized_concise, res.optimized_standard!, res.optimized_detailed!]) {
      expect(tier).toContain('{{snippet}}');
    }
    expect(res.optimized_standard).toContain('输入：');
    expect(res.optimized_standard).toContain('输出：');
    expect(res.optimized_standard).toContain('约束：');

    expect(res.optimized_detailed).toContain('## 目标');
    expect(res.optimized_detailed).toContain('## 输入说明');
    expect(res.optimized_detailed).toContain('## 执行要求与约束');
    expect(res.optimized_detailed).toContain('## 输出规范');
    expect(res.optimized_detailed).toContain('## 交付前自检');
    expect(res.detected_inputs?.length).toBeGreaterThanOrEqual(2);
    expect(res.detected_outputs?.length).toBeGreaterThanOrEqual(1);
  });

  it('builds English 3-tier outputs and upgrades legacy demos cleanly', () => {
    const rawEn = 'Hi! Please summarize this CSV sales report {{csv_data}} into a Markdown table.';
    const tiers = buildThreeTierOutputs(rawEn, 'analysis', 'en');
    expect(tiers.detectedInputs.some((i) => i.includes('CSV'))).toBe(true);
    expect(tiers.detectedOutputs.some((o) => o.includes('Table'))).toBe(true);
    expect(tiers.standard).toContain('Input:');
    expect(tiers.standard).toContain('Output:');
    expect(tiers.detailed).toContain('## Goal');
    expect(tiers.detailed).toContain('## Output Specification');
    expect(tiers.detailed).toContain('## Self-Check Before Responding');
  });

  it('parses both new 3-tier and legacy 2-tier LLM JSON schemas and exports all 3 tiers to MD', () => {
    const newJson = JSON.stringify({
      score: 72,
      summary: '清晰但缺输出字段约束',
      detected_inputs: ['源代码片段'],
      detected_outputs: ['合法 JSON'],
      issues: [],
      optimized_concise: '解析 {{src}} 为 JSON。',
      optimized_standard: '解析 {{src}} 为 JSON。\n输出：合法 JSON。',
      optimized_detailed: '## 目标\n解析 {{src}}。\n## 输出规范\n严格 JSON。',
    });
    const parsedNew = parsePromptLintJson(newJson, 'zh');
    expect(parsedNew.optimized_standard).toContain('输出：合法 JSON');
    expect(parsedNew.optimized_detailed).toContain('## 输出规范');
    expect(parsedNew.detected_inputs).toEqual(['源代码片段']);

    const legacyJson = JSON.stringify({
      score: 65,
      summary: 'Legacy response',
      issues: [],
      optimized_concise: 'Short prompt.',
      optimized_strict: 'Bounded prompt.',
    });
    const parsedLegacy = parsePromptLintJson(legacyJson, 'en');
    expect(parsedLegacy.optimized_standard).toBe('Bounded prompt.');
    expect(parsedLegacy.optimized_strict).toBe('Bounded prompt.');

    const md = generatePromptLintMarkdown('原始 {{src}}', 'coding', parsedNew, 'zh');
    expect(md).toContain('## 精简版');
    expect(md).toContain('## 普通版');
    expect(md).toContain('## 详细版');
    expect(md).toContain('源代码片段');

    expect(buildSystemPrompt('coding', 'zh')).toContain('optimized_detailed');
    expect(buildSystemPrompt('coding', 'en')).toContain('optimized_standard');
  });
});
