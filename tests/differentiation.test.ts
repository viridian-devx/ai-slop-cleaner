import { describe, expect, it } from 'vitest';
import { detectCrossIntent, extractProtectedFacts } from '../src/core/intentDetector';
import {
  buildExecutabilityChecklist,
  countSyntaxWarnings,
  extractConflictPairs,
} from '../src/core/promptlint/diagnostics';

describe('Cross-intent detector (PromptLint vs SlopClean)', () => {
  it('flags AI-generated prose pasted into PromptLint', () => {
    const zhReply = '好的，没问题！总而言之，本季度我们实现了稳定增长，希望这能帮到您。';
    expect(detectCrossIntent(zhReply, 'promptlint')?.target).toBe('cleaner');

    const enReply =
      'Sure thing! Moving steadily forward, in conclusion, I hope this email finds you well.';
    expect(detectCrossIntent(enReply, 'promptlint')?.target).toBe('cleaner');
  });

  it('flags AI prompts pasted into SlopClean', () => {
    const zhPrompt = '请你扮演一位资深产品经理，帮我写一份 {{product}} 的落地页文案，禁止编造数据。';
    expect(detectCrossIntent(zhPrompt, 'cleaner')?.target).toBe('promptlint');

    const enPrompt = 'Write a concise summary of {{article}} and output only JSON. Never fabricate.';
    expect(detectCrossIntent(enPrompt, 'cleaner')?.target).toBe('promptlint');
  });

  it('stays quiet when text matches the current tool', () => {
    expect(
      detectCrossIntent('帮我写一个 Python 爬虫脚本，禁止编造 API 参数，返回 JSON。', 'promptlint')
    ).toBeNull();
    expect(
      detectCrossIntent('各位同事大家好，截至 2026 年 12 月 18 日，Q4 新客达到 14,280 人。', 'cleaner')
    ).toBeNull();
  });
});

describe('Fact Guard & PromptLint diagnostics', () => {
  it('extracts verifiable facts and marks missing ones', () => {
    const orig =
      '截至 2026 年 12 月 18 日，注册量达到 14,280 人，增长 18.4%，参见 https://example.com 与 `git reset`。';
    const good = '2026 年 12 月 18 日注册 14,280 人（+18.4%），见 https://example.com 和 `git reset`。';
    const goodFacts = extractProtectedFacts(orig, good, 'zh');
    expect(goodFacts.length).toBeGreaterThanOrEqual(4);
    expect(goodFacts.every((f) => f.preserved)).toBe(true);

    const dropped = '2026 年 12 月 18 日注册人数大幅上升。';
    const badFacts = extractProtectedFacts(orig, dropped, 'zh');
    expect(badFacts.some((f) => !f.preserved && f.value.includes('18.4%'))).toBe(true);
  });

  it('builds 4-item executability checklist, conflict pairs, and syntax warnings', () => {
    const issues = [
      {
        type: 'conflict' as const,
        quote: '≤100字 vs 至少写够300字',
        reason: 'Length limits contradict each other.',
        suggestion: 'Keep one exact word limit.',
      },
      {
        type: 'missing_format' as const,
        quote: null,
        reason: 'No format specified.',
        suggestion: 'Specify JSON or bullet limit.',
      },
    ];
    const checks = buildExecutabilityChecklist('请帮我写一段总结', issues, 'zh');
    expect(checks).toHaveLength(4);
    expect(checks.find((c) => c.id === 'goal')?.passed).toBe(true);
    expect(checks.find((c) => c.id === 'noConflict')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'bounded')?.passed).toBe(true);
    expect(checks.find((c) => c.id === 'format')?.passed).toBe(false);

    const pairs = extractConflictPairs(issues);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].left).toBe('≤100字');
    expect(pairs[0].right).toBe('至少写够300字');

    expect(countSyntaxWarnings('测试 {{unclosed 和 "未闭合引号')).toBe(2);
    expect(countSyntaxWarnings('正常 {{var}} 与 "完整引用"')).toBe(0);
  });
});
