import { describe, expect, it } from 'vitest';
import { generatePromptLintMarkdown } from '../src/core/export';
import { parsePromptLintJson } from '../src/core/jsonParser';
import { runLocalCleaner } from '../src/core/localCleaner';
import { EXAMPLE_PROMPTS } from '../src/core/promptlint/examples';
import {
  CONSTRAINT_CHIPS,
  buildMetaPromptBundle,
  fixAllHints,
  toggleConstraintChip,
} from '../src/core/promptlint/fixer';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { extractPlaceholders } from '../src/core/promptlint/tokens';
import { scanSlopRules } from '../src/core/slopRules';

describe('Merged Prompt Lint module', () => {
  it('diagnoses and tightens all built-in bilingual prompt samples', () => {
    for (const ex of EXAMPLE_PROMPTS) {
      for (const lang of ['zh', 'en'] as const) {
        const res = runLocalDiagnosis(ex.input[lang], ex.scenario, lang);
        expect(res.score).toBeGreaterThanOrEqual(0);
        expect(res.score).toBeLessThanOrEqual(100);
        expect(res.optimized_concise.length).toBeGreaterThan(0);
        expect(res.optimized_strict.length).toBeGreaterThan(0);
      }
    }
  });

  it('preserves {{placeholders}} and supports guardrail chips & Web AI bundle', () => {
    const raw = '你好！请你扮演一位资深专家，尽量详细地总结 {{article}}，谢谢！';
    expect(extractPlaceholders(raw)).toEqual(['{{article}}']);

    const { text: fixed } = fixAllHints(raw, 'analysis', 'zh');
    expect(fixed).toContain('{{article}}');
    expect(fixed).not.toContain('资深专家');
    expect(fixed).not.toContain('谢谢');

    const chip = CONSTRAINT_CHIPS.find((c) => c.id === 'no-hallucination')!;
    const withChip = toggleConstraintChip(fixed, chip, 'zh');
    expect(withChip).toMatch(/禁编造/);
    const withoutChip = toggleConstraintChip(withChip, chip, 'zh');
    expect(withoutChip).not.toMatch(/禁编造/);

    const bundle = buildMetaPromptBundle(raw, 'analysis', 'zh');
    expect(bundle).toContain('{{article}}');
    expect(bundle).toContain('optimized_concise');
  });

  it('parses PromptLint LLM JSON including R1 think blocks and string scores', () => {
    const raw = `<think>checking {ignore}</think>
\`\`\`json
{
  "score": "74/100",
  "summary": "Tightened filler and added a compact guardrail.",
  "issues": [
    { "type": "vague_term", "quote": "detailed", "reason": "Subjective length.", "suggestion": "Specify max words.", }
  ],
  "optimized_concise": "Summarize {{article}} in 3 bullets.",
  "optimized_strict": "Summarize {{article}} in 3 bullets. Flag unknowns.",
}
\`\`\``;
    const parsed = parsePromptLintJson(raw, 'en');
    expect(parsed.score).toBe(74);
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.optimized_concise).toContain('{{article}}');
  });

  it('exports bilingual Prompt Lint markdown reports', () => {
    const ex = EXAMPLE_PROMPTS[0];
    const mdZh = generatePromptLintMarkdown(ex.input.zh, ex.scenario, ex.result.zh, 'zh');
    expect(mdZh).toContain('提示词优化报告');
    const mdEn = generatePromptLintMarkdown(ex.input.en, ex.scenario, ex.result.en, 'en');
    expect(mdEn).toContain('Prompt Lint Report');
  });
});

describe('Merged Slop Cleaner polysemy & meta-quote protections', () => {
  it('avoids false positives on hardware engineering, spreadsheets, and culinary prose', () => {
    const hwZh = '这批货的闭环温控测试做完了，电源线的抓手卡扣有点松，顺便对齐表格里的两处报价。';
    expect(scanSlopRules(hwZh, 'zh')).toHaveLength(0);

    const coffeeEn = 'She poured me a cup of robust coffee before the meeting.';
    expect(scanSlopRules(coffeeEn, 'en')).toHaveLength(0);
  });

  it('protects meta-quoted slop words inside quotation marks', () => {
    const zhQuoted = '老周强调：“我们不要再写什么‘赋能’、‘抓手’这种虚词了。”接口延迟降到 112ms。';
    const zhRes = runLocalCleaner(zhQuoted, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('赋能');
    expect(zhRes.cleaned_text).toContain('抓手');

    const enQuoted = `Maya wrote: "Stop writing 'delve into' and 'tapestry' in every draft." Memory dropped to 189 MB.`;
    const enRes = runLocalCleaner(enQuoted, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('delve into');
    expect(enRes.cleaned_text).toContain('tapestry');
  });
});
