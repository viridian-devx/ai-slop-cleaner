import { BatchItem, CleanerResult, Language, SLOP_CATEGORIES } from './types';
import { computeCompressionPct } from './diff';

const CATEGORY_TITLES: Record<Language, Record<(typeof SLOP_CATEGORIES)[number], string>> = {
  zh: {
    opening_closing_fluff: '客套开场/收尾',
    transition_cliche: '机械过渡/八股',
    empty_claim: '空洞大词/黑话',
    hedging: '和稀泥/免责',
    repetition: '车轱辘话/重复',
    structural_tell: 'AI 结构指纹',
  },
  en: {
    opening_closing_fluff: 'Opening/Closing Fluff',
    transition_cliche: 'Transition Cliché',
    empty_claim: 'Empty Claim / Buzzword',
    hedging: 'Hedging / Both-Sides',
    repetition: 'Repetition',
    structural_tell: 'Structural AI Tell',
  },
};

export function generateMarkdownReport(
  original: string,
  result: CleanerResult,
  lang: Language
): string {
  const compression = computeCompressionPct(original, result.cleaned_text);
  const dateStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const titles = CATEGORY_TITLES[lang];

  const facts = result.skeleton.key_facts.length
    ? result.skeleton.key_facts.map((f) => `- ${f}`).join('\n')
    : lang === 'zh'
      ? '- （无）'
      : '- (None)';

  const gaps = result.skeleton.assumptions_or_gaps.length
    ? result.skeleton.assumptions_or_gaps.map((g) => `- ${g}`).join('\n')
    : lang === 'zh'
      ? '- （无）'
      : '- (None)';

  const issuesList = result.issues.length
    ? result.issues
        .map(
          (i, idx) =>
            `${idx + 1}. **[${titles[i.category]} | S${i.severity}]** \`${i.quote.replace(/`/g, "'")}\` — ${i.reason}`
        )
        .join('\n')
    : lang === 'zh'
      ? '无显著问题命中。'
      : 'No significant slop issues detected.';

  const followUps = result.follow_up_questions?.length
    ? `\n## ${lang === 'zh' ? '建议追问' : 'Suggested Follow-Up Questions'}\n${result.follow_up_questions
        .map((q) => `- ${q}`)
        .join('\n')}\n`
    : '';

  if (lang === 'zh') {
    return `# AI Slop Cleaner 去噪报告

- **生成时间**：${dateStr}
- **含水量评分**：**${result.slop_score} / 100**（${result.water_ratio_label}）
- **字符压缩率**：${compression}%（${original.trim().length} → ${result.cleaned_text.trim().length} 字符）
- **引擎 / 模式**：${result.engine ?? 'local'} / ${result.mode ?? 'trim'}${result.model ? ` (${result.model})` : ''}

## 纯净正文

${result.cleaned_text}

## 信息骨架

### 核心结论
${result.skeleton.core_conclusion}

### 可证伪事实
${facts}

### 隐含假设与缺口
${gaps}
${followUps}
## 废话诊断清单（${result.issues.length} 项）

${issuesList}
`;
  }

  return `# AI Slop Cleaner Report

- **Generated**: ${dateStr}
- **Slop Score**: **${result.slop_score} / 100** (${result.water_ratio_label})
- **Compression**: ${compression}% (${original.trim().length} → ${result.cleaned_text.trim().length} chars)
- **Engine / Mode**: ${result.engine ?? 'local'} / ${result.mode ?? 'trim'}${result.model ? ` (${result.model})` : ''}

## Cleaned Text

${result.cleaned_text}

## Information Skeleton

### Core Conclusion
${result.skeleton.core_conclusion}

### Verifiable Facts
${facts}

### Assumptions & Evidence Gaps
${gaps}
${followUps}
## Detected Issues (${result.issues.length})

${issuesList}
`;
}

export function generateBatchMarkdown(items: BatchItem[], lang: Language): string {
  const done = items.filter((it) => it.status === 'done' && it.result);
  const header =
    lang === 'zh'
      ? `# AI Slop Cleaner 批量去噪报告（${done.length} 条）\n\n`
      : `# AI Slop Cleaner Batch Report (${done.length} items)\n\n`;
  const body = done
    .map((it, idx) => {
      const r = it.result!;
      const comp = computeCompressionPct(it.input, r.cleaned_text);
      return [
        `## ${idx + 1}. ${it.label}`,
        `- ${lang === 'zh' ? '含水量' : 'Slop Score'}: **${r.slop_score}/100** | ${lang === 'zh' ? '压缩率' : 'Compression'}: **${comp}%**`,
        '',
        r.cleaned_text,
        '',
        `> **${lang === 'zh' ? '核心结论' : 'Core Conclusion'}:** ${r.skeleton.core_conclusion}`,
        '',
      ].join('\n');
    })
    .join('\n---\n\n');
  return header + body;
}

export function generatePrintableHtml(
  original: string,
  result: CleanerResult,
  lang: Language
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const compression = computeCompressionPct(original, result.cleaned_text);
  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8" />
<title>AI Slop Cleaner Report</title>
<style>
  body { font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; max-width: 820px; margin: 40px auto; padding: 0 24px; color: #111827; line-height: 1.65; }
  h1 { border-bottom: 2px solid #0d9488; padding-bottom: 10px; }
  .meta { display: flex; gap: 16px; flex-wrap: wrap; background: #f3f4f6; padding: 12px 16px; border-radius: 8px; margin-bottom: 24px; font-size: 14px; }
  pre { white-space: pre-wrap; background: #f9fafb; border: 1px solid #e5e7eb; padding: 16px; border-radius: 8px; font-family: inherit; }
  ul { padding-left: 20px; }
  li { margin-bottom: 6px; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #ccfbf1; color: #115e59; font-weight: 600; font-size: 12px; }
</style>
</head>
<body>
  <h1>AI Slop Cleaner ${lang === 'zh' ? '去噪报告' : 'Report'}</h1>
  <div class="meta">
    <span><span class="badge">${result.slop_score}/100</span> ${esc(result.water_ratio_label)}</span>
    <span>${lang === 'zh' ? '压缩率' : 'Compression'}: <strong>${compression}%</strong></span>
    <span>${lang === 'zh' ? '引擎' : 'Engine'}: ${esc(result.engine ?? 'local')}</span>
  </div>
  <h2>${lang === 'zh' ? '纯净正文' : 'Cleaned Text'}</h2>
  <pre>${esc(result.cleaned_text)}</pre>
  <h2>${lang === 'zh' ? '核心结论' : 'Core Conclusion'}</h2>
  <p>${esc(result.skeleton.core_conclusion)}</p>
  <h2>${lang === 'zh' ? '支撑事实' : 'Verifiable Facts'}</h2>
  <ul>${result.skeleton.key_facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  <h2>${lang === 'zh' ? '隐含假设与缺口' : 'Assumptions & Gaps'}</h2>
  <ul>${result.skeleton.assumptions_or_gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
  <h2>${lang === 'zh' ? '问题清单' : 'Issues'} (${result.issues.length})</h2>
  <ul>${result.issues.map((i) => `<li><strong>[${esc(i.category)}]</strong> ${esc(i.quote)} — ${esc(i.reason)}</li>`).join('')}</ul>
</body>
</html>`;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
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
