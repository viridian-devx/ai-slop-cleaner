import { CleanerResult, GrammarResult, Language, RewriteResult } from './types';
import { computeCompressionPct } from './diff';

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
