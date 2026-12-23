import { CleanerResult, GrammarResult, Language, RewriteResult } from './types';
import { computeCompressionPct } from './diff';
import { ISSUE_LABELS, SCENARIO_LABELS } from './promptlint/i18n';
import type { DiagnosisResult as PromptDiagnosisResult, Scenario as PromptScenario } from './promptlint/types';

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateCleanerMarkdown(
  original: string,
  result: CleanerResult,
  lang: Language
): string {
  const cut = computeCompressionPct(original, result.cleaned_text);
  return lang === 'zh'
    ? `# AntiSlop Studio · 去噪报告\n\n- 含水量评分：**${result.slop_score}/100**（${result.water_ratio_label}）\n- 字数变化：${original.trim().length} → ${result.cleaned_text.trim().length}（−${cut}%）\n\n## 纯净正文\n\n${result.cleaned_text}\n\n## 信息骨架\n\n**核心结论**：${result.skeleton.core_conclusion}\n\n${result.skeleton.key_facts.map((f) => `- ${f}`).join('\n')}\n`
    : `# AntiSlop Studio · Slop Cleaner Report\n\n- Slop Score: **${result.slop_score}/100** (${result.water_ratio_label})\n- Length: ${original.trim().length} → ${result.cleaned_text.trim().length} chars (−${cut}%)\n\n## Cleaned Text\n\n${result.cleaned_text}\n\n## Information Skeleton\n\n**Core Conclusion**: ${result.skeleton.core_conclusion}\n\n${result.skeleton.key_facts.map((f) => `- ${f}`).join('\n')}\n`;
}

export function generateHumanizerMarkdown(result: RewriteResult, lang: Language): string {
  const before = result.metrics_before;
  const after = result.metrics_after;
  const stats =
    before && after
      ? lang === 'zh'
        ? `- 风险估算分：${before.ai_risk_score} → **${after.ai_risk_score}**（启发式统计指标，非商业检测器评分）\n- 句长波动 σ：${before.burstiness} → **${after.burstiness}**\n`
        : `- Heuristic AI Risk: ${before.ai_risk_score} → **${after.ai_risk_score}** (statistical writing-rhythm estimate)\n- Burstiness σ: ${before.burstiness} → **${after.burstiness}**\n`
      : '';
  return lang === 'zh'
    ? `# AntiSlop Studio · 降 AI 率重构报告\n\n${stats}\n## 重构正文\n\n${result.rewritten_text}\n\n## 关键调整\n\n${result.changes_summary.map((c) => `- ${c}`).join('\n')}\n\n> ${result.preserved_facts_note}\n`
    : `# AntiSlop Studio · Humanizer Report\n\n${stats}\n## Rewritten Text\n\n${result.rewritten_text}\n\n## Key Adjustments\n\n${result.changes_summary.map((c) => `- ${c}`).join('\n')}\n\n> ${result.preserved_facts_note}\n`;
}

export function generateGrammarMarkdown(result: GrammarResult, lang: Language): string {
  const list = result.issues.length
    ? result.issues
        .map(
          (i, idx) =>
            `${idx + 1}. **[${i.severity.toUpperCase()} / ${i.category}]** \`${i.original}\` → \`${i.corrected}\` — ${i.explanation}`
        )
        .join('\n')
    : lang === 'zh'
      ? '无明显问题。'
      : 'No issues found.';
  return lang === 'zh'
    ? `# AntiSlop Studio · 语法校对报告\n\n- 正确度评分：**${result.score}/100**\n- 总评：${result.summary}\n\n## 修正后全文\n\n${result.corrected_text}\n\n## 问题清单（${result.issues.length}）\n\n${list}\n`
    : `# AntiSlop Studio · Grammar Check Report\n\n- Correctness Score: **${result.score}/100**\n- Summary: ${result.summary}\n\n## Corrected Text\n\n${result.corrected_text}\n\n## Issues (${result.issues.length})\n\n${list}\n`;
}

export function generatePromptLintMarkdown(
  original: string,
  scenario: PromptScenario,
  result: PromptDiagnosisResult,
  lang: Language
): string {
  const cut = computeCompressionPct(original, result.optimized_concise);
  const standardText = result.optimized_standard ?? result.optimized_strict;
  const detailedText = result.optimized_detailed ?? standardText;
  const ioLine =
    result.detected_inputs?.length || result.detected_outputs?.length
      ? lang === 'zh'
        ? `- 识别 I/O：输入「${result.detected_inputs?.join(' / ') || '通用文本'}」 → 输出「${result.detected_outputs?.join(' / ') || '结构化回复'}」\n`
        : `- Detected I/O: [${result.detected_inputs?.join(' / ') || 'General'}] → [${result.detected_outputs?.join(' / ') || 'Structured Reply'}]\n`
      : '';
  const issuesMd = result.issues.length
    ? result.issues
        .map(
          (i, idx) =>
            `${idx + 1}. **[${ISSUE_LABELS[lang][i.type].label}]** ${i.quote ? `\`${i.quote}\`` : lang === 'zh' ? '_(全局)_' : '_(global)_'} — ${i.reason}（${i.suggestion}）`
        )
        .join('\n')
    : lang === 'zh'
      ? '无明显缺陷。'
      : 'No obvious issues found.';
  const req = result.requirements;
  const reqMd = req
    ? lang === 'zh'
      ? `\n## 需求分析\n\n- **任务类型**：${req.taskType}\n- **核心目标**：${req.objective}\n${req.dimensions.length ? `- **统计/分析维度**：${req.dimensions.join('、')}\n` : ''}${req.steps.length ? `\n### 执行步骤\n\n${req.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\n` : ''}${req.metrics.length ? `\n### 指标与口径\n\n${req.metrics.map((m) => `- **${m.name}**：${m.note}`).join('\n')}\n` : ''}${req.suspectedTypos.length ? `\n### 疑似语音转写/错字提醒\n\n${req.suspectedTypos.map((tp) => `- \`${tp.quote}\` → \`${tp.suggestion}\`：${tp.reason}`).join('\n')}\n` : ''}${req.openQuestions.length ? `\n### 待确认追问清单\n\n${req.openQuestions.map((q) => `- [ ] ${q}`).join('\n')}\n` : ''}`
      : `\n## Requirements Analysis\n\n- **Task Type**: ${req.taskType}\n- **Objective**: ${req.objective}\n${req.dimensions.length ? `- **Dimensions**: ${req.dimensions.join(', ')}\n` : ''}${req.steps.length ? `\n### Execution Steps\n\n${req.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\n` : ''}${req.metrics.length ? `\n### Metrics & Definitions\n\n${req.metrics.map((m) => `- **${m.name}**: ${m.note}`).join('\n')}\n` : ''}${req.suspectedTypos.length ? `\n### Possible Typos / ASR Slips\n\n${req.suspectedTypos.map((tp) => `- \`${tp.quote}\` → \`${tp.suggestion}\`: ${tp.reason}`).join('\n')}\n` : ''}${req.openQuestions.length ? `\n### Open Questions\n\n${req.openQuestions.map((q) => `- [ ] ${q}`).join('\n')}\n` : ''}`
    : '';
  const suggestedMd =
    result.suggested_constraints?.length
      ? lang === 'zh'
        ? `\n## 可选附加约束（默认未写入正文）\n\n${result.suggested_constraints.map((c) => `- [ ] ${c}`).join('\n')}\n`
        : `\n## Optional Suggested Constraints (Not Forced)\n\n${result.suggested_constraints.map((c) => `- [ ] ${c}`).join('\n')}\n`
      : '';
  return lang === 'zh'
    ? `# AntiSlop Studio · 提示词优化报告\n\n- 场景：**${SCENARIO_LABELS.zh[scenario].label}**\n- 清晰度评分：**${result.score}/100**\n- 总评：${result.summary}\n${ioLine}- 字数变化（精简版）：${original.trim().length} → ${result.optimized_concise.trim().length}（−${cut}%）\n\n## 精简版\n\n${result.optimized_concise}\n\n## 普通版\n\n${standardText}\n\n## 详细版\n\n${detailedText}\n${suggestedMd}${reqMd}\n## 诊断问题（${result.issues.length}）\n\n${issuesMd}\n`
    : `# AntiSlop Studio · Prompt Lint Report\n\n- Scenario: **${SCENARIO_LABELS.en[scenario].label}**\n- Clarity Score: **${result.score}/100**\n- Summary: ${result.summary}\n${ioLine}- Length (Concise): ${original.trim().length} → ${result.optimized_concise.trim().length} chars (−${cut}%)\n\n## Concise\n\n${result.optimized_concise}\n\n## Standard\n\n${standardText}\n\n## Detailed\n\n${detailedText}\n${suggestedMd}${reqMd}\n## Issues (${result.issues.length})\n\n${issuesMd}\n`;
}
