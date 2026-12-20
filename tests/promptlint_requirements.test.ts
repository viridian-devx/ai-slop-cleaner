import { describe, expect, it } from 'vitest';
import { computeCompressionPct } from '../src/core/diff';
import { generatePromptLintMarkdown } from '../src/core/export';
import { fixAllHints } from '../src/core/promptlint/fixer';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { getDefaultSettings, loadSettings } from '../src/core/storage';
import { en } from '../src/i18n/en';
import { zh } from '../src/i18n/zh';

const KINDERGARTEN_ASR_PROMPT =
  '要统计一下每个部小朋友的出行方式，做一个统计。接下去的话，看一下那个，家长和戴头盔吧。那个就是小朋友戴头盔，结算出一个待亏率。先分4部，各个部统计，再分那个，再合起来，整个幼儿园统计。';

describe('PromptLint ASR De-noising, Stats I/O & Requirements Analysis', () => {
  it('compresses real Chinese ASR kindergarten prompt far beyond 3% and strips spoken fillers', () => {
    const res = runLocalDiagnosis(KINDERGARTEN_ASR_PROMPT, 'general', 'zh');
    const cut = computeCompressionPct(KINDERGARTEN_ASR_PROMPT, res.optimized_concise);

    console.log('[Kindergarten ASR Concise]', res.optimized_concise, `(−${cut}%)`);
    console.log('[Kindergarten ASR I/O]', res.detected_inputs, '→', res.detected_outputs);
    console.log('[Kindergarten ASR Requirements]', JSON.stringify(res.requirements, null, 2));

    expect(cut).toBeGreaterThanOrEqual(20);
    expect(res.optimized_concise).not.toMatch(/接下去的话|看一下那个|那个就是|再分那个/);
    expect(res.optimized_concise).toContain('4部');
    expect(res.optimized_concise).toContain('出行方式');
    expect(res.optimized_concise).toContain('整个幼儿园');
    // Must NOT silently auto-mutate suspected ASR typo in user prose
    expect(res.optimized_concise).toContain('待亏率');
  });

  it('recommends Markdown table and flags missing raw dataset for stats aggregation tasks', () => {
    const res = runLocalDiagnosis(KINDERGARTEN_ASR_PROMPT, 'general', 'zh');
    expect(res.detected_outputs?.some((o) => o.includes('表格'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'io-missing-input')).toBe(true);
    expect(res.optimized_standard).toMatch(/\{\{.*\}\}|待统计明细/);
    expect(res.optimized_detailed).toContain('## 执行步骤');
    expect(res.optimized_detailed).toContain('## 待确认项');
  });

  it('produces rich structured requirements with non-destructive typo reminders and open questions', () => {
    const res = runLocalDiagnosis(KINDERGARTEN_ASR_PROMPT, 'general', 'zh');
    const req = res.requirements;
    expect(req).toBeDefined();
    expect(req!.taskType).toBe('数据统计与汇总');
    expect(req!.objective).toContain('佩戴率（疑似原词：待亏率）');
    expect(req!.steps.length).toBeGreaterThanOrEqual(3);
    expect(req!.steps.some((s) => s.includes('整个幼儿园'))).toBe(true);
    expect(req!.dimensions.some((d) => d.includes('4'))).toBe(true);
    expect(req!.dimensions.some((d) => d.includes('小朋友'))).toBe(true);
    expect(req!.dimensions.some((d) => d.includes('家长'))).toBe(true);
    expect(req!.dimensions.some((d) => d.includes('出行方式'))).toBe(true);
    expect(req!.dimensions.some((d) => d.includes('头盔'))).toBe(true);
    expect(req!.metrics.some((m) => m.name.includes('佩戴率'))).toBe(true);
    expect(req!.suspectedTypos.some((tp) => tp.quote === '待亏率' && tp.suggestion === '佩戴率')).toBe(true);
    expect(req!.openQuestions.length).toBeGreaterThanOrEqual(3);
    expect(req!.openQuestions.some((q) => q.includes('待亏率'))).toBe(true);
    expect(req!.openQuestions.some((q) => q.includes('家长') && q.includes('小朋友'))).toBe(true);
  });

  it('handles English stats & ASR-filler prompt and detects English typo slips', () => {
    const input =
      'So um, we need to aggregate commute mode and helmet compliance rate across 4 departments, and then like summarize the total across the entire school. Please definately include teh combined ratio.';
    const res = runLocalDiagnosis(input, 'analysis', 'en');
    expect(res.optimized_concise).not.toMatch(/\bum\b|and then like/i);
    expect(res.detected_outputs?.some((o) => /table/i.test(o))).toBe(true);
    expect(res.requirements?.taskType).toBe('Stats & Aggregation');
    expect(res.requirements?.metrics.length).toBeGreaterThanOrEqual(1);
    expect(res.requirements?.suspectedTypos.some((tp) => tp.quote.toLowerCase() === 'definately')).toBe(true);
    expect(res.requirements?.openQuestions.length).toBeGreaterThanOrEqual(1);
  });

  it('includes requirements analysis section in Markdown export in both languages', () => {
    const zhRes = runLocalDiagnosis(KINDERGARTEN_ASR_PROMPT, 'general', 'zh');
    const zhMd = generatePromptLintMarkdown(KINDERGARTEN_ASR_PROMPT, 'general', zhRes, 'zh');
    expect(zhMd).toContain('## 需求分析');
    expect(zhMd).toContain('### 疑似语音转写/错字提醒');
    expect(zhMd).toContain('### 待确认追问清单');

    const enInput = 'Summarize helmet stats across 4 departments and calculate the combined rate.';
    const enRes = runLocalDiagnosis(enInput, 'analysis', 'en');
    const enMd = generatePromptLintMarkdown(enInput, 'analysis', enRes, 'en');
    expect(enMd).toContain('## Requirements Analysis');
    expect(enMd).toContain('### Open Questions');
  });

  it('keeps fixAllHints idempotent and clean prompts scoring >= 95', () => {
    const once = fixAllHints(KINDERGARTEN_ASR_PROMPT, 'general', 'zh');
    const twice = fixAllHints(once.text, 'general', 'zh');
    expect(twice.text).toBe(once.text);

    const cleanZh =
      '请根据以下 CSV 统计表汇总各部门转化率，以 Markdown 表格输出（含合计行，保留 1 位小数）；缺失数据标 [未说明]，严禁编造。\n\n{{csv_data}}';
    const cleanRes = runLocalDiagnosis(cleanZh, 'analysis', 'zh');
    expect(cleanRes.score).toBeGreaterThanOrEqual(95);
  });

  it('defaults engineMode to local when missing from persisted settings', () => {
    expect(getDefaultSettings().engineMode).toBe('local');
    const store = new Map<string, string>();
    const prevStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
    try {
      store.set('antislop_settings_v1', JSON.stringify({ profiles: [], activeProfileId: 'x' }));
      expect(loadSettings().engineMode).toBe('local');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('maintains 100% i18n key parity for new requirements keys', () => {
    const zhPlKeys = Object.keys(zh.promptlint).sort();
    const enPlKeys = Object.keys(en.promptlint).sort();
    expect(zhPlKeys).toEqual(enPlKeys);
    expect(Object.keys(zh.promptlint.tabs).sort()).toEqual(Object.keys(en.promptlint.tabs).sort());
    expect(Object.keys(zh.toast).sort()).toEqual(Object.keys(en.toast).sort());
  });
});
