import { describe, expect, it } from 'vitest';
import {
  parseCleanerJson,
  parseGrammarJson,
  parseHumanizerJson,
  parsePromptLintJson,
} from '../src/core/jsonParser';
import { buildSystemPrompt } from '../src/core/promptlint/prompts';

describe('jsonParser (all 3 modules)', () => {
  it('parses fenced cleaner JSON cleanly', () => {
    const raw = `\`\`\`json\n{"slop_score":72,"water_ratio_label":"Noise","cleaned_text":"Clean prose.","skeleton":{"core_conclusion":"Ok","key_facts":["12%"],"assumptions_or_gaps":[]},"issues":[{"category":"empty_claim","severity":2,"quote":"synergy","reason":"Vague"}]}\n\`\`\``;
    const res = parseCleanerJson(raw, 'en');
    expect(res.slop_score).toBe(72);
    expect(res.cleaned_text).toBe('Clean prose.');
  });

  it('strips <think> tags and repairs trailing commas for humanizer JSON', () => {
    const raw = `<think>thinking {bad}</think>\n{"rewritten_text":"Short sentence. Then longer context.","changes_summary":["Varied cadence",],"preserved_facts_note":"Kept all numbers.",}`;
    const res = parseHumanizerJson(raw, 'en');
    expect(res.rewritten_text).toContain('Short sentence.');
    expect(res.changes_summary).toEqual(['Varied cadence']);
  });

  it('parses grammar JSON with strict severity normalization', () => {
    const raw = `{"score":120,"summary":"1 error","corrected_text":"Fixed text.","issues":[{"severity":"error","category":"spelling_typo","original":"teh","corrected":"the","explanation":"Typo"}]}`;
    const res = parseGrammarJson(raw, 'en', 'teh');
    expect(res.score).toBe(100);
    expect(res.issues[0].severity).toBe('error');
  });

  it('parses PromptLint LLM requirements JSON and gracefully omits empty objects', () => {
    const rawWithReq = JSON.stringify({
      score: 42,
      summary: '口语堆砌，缺少口径确认',
      detected_inputs: ['退货明细数据'],
      detected_outputs: ['Markdown 表格'],
      issues: [{ type: 'missing_format', quote: null, reason: '未指定格式', suggestion: '补充表格结构' }],
      optimized_concise: '统计 3 门店上月退货率与复购率并汇总。',
      optimized_standard: '输入：{{明细}}；输出：Markdown 表格；口径待确认。',
      optimized_detailed: '## 目标\n统计 3 门店。',
      requirements: {
        taskType: '数据统计与汇总',
        objective: '按门店与渠道统计退货率与复购率',
        steps: ['按门店×渠道统计', '汇总公司合计'],
        dimensions: ['门店', '渠道'],
        metrics: [
          { name: '退货率', note: '[建议默认口径，待确认] 退货单数/总订单数' },
          { name: '  ', note: 'skip empty' },
        ],
        suspectedTypos: [
          { quote: '部暑', suggestion: '部署', reason: '同音错字' },
          { quote: 'bad', suggestion: '', reason: 'skip incomplete' },
        ],
        openQuestions: ['退货率按单数还是金额计算？'],
      },
    });
    const parsed = parsePromptLintJson(rawWithReq, 'zh');
    expect(parsed.requirements?.taskType).toBe('数据统计与汇总');
    expect(parsed.requirements?.metrics).toHaveLength(1);
    expect(parsed.requirements?.suspectedTypos).toHaveLength(1);
    expect(parsed.requirements?.openQuestions).toEqual(['退货率按单数还是金额计算？']);

    const rawEmptyReq = JSON.stringify({
      score: 70,
      summary: 'ok',
      issues: [],
      optimized_concise: 'A',
      optimized_standard: 'B',
      requirements: { objective: '', steps: [], dimensions: [] },
    });
    expect(parsePromptLintJson(rawEmptyReq, 'en').requirements).toBeUndefined();
  });

  it('injects non-locked formula, concrete length cap, and requirements schema into PromptLint system prompts', () => {
    const zhSys = buildSystemPrompt('analysis', 'zh');
    expect(zhSys).toContain('[建议默认口径，待确认]');
    expect(zhSys).toContain('不超过一屏');
    expect(zhSys).toContain('"suspectedTypos"');
    expect(zhSys).toContain('"openQuestions"');

    const enSys = buildSystemPrompt('analysis', 'en');
    expect(enSys).toContain('[suggested default — confirm]');
    expect(enSys).toContain('one screen');
    expect(enSys).toContain('"suspectedTypos"');
    expect(enSys).toContain('"openQuestions"');
  });
});
