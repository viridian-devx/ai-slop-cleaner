import { describe, expect, it } from 'vitest';
import {
  computeTextMetrics,
  countConcreteSignals,
  countWordsSmart,
  detectRepetitions,
} from '../src/core/metrics';
import { computeCompressionPct, computeDiffStats, computeDiffTokens } from '../src/core/diff';
import { generateMarkdownReport } from '../src/core/export';
import { runLocalCleaner } from '../src/core/localCleaner';

describe('metrics, diff, and export', () => {
  it('counts mixed CJK and English words accurately', () => {
    expect(countWordsSmart('今天延迟降至 45ms')).toBe(7); // 6 CJK chars + 1 token "45ms"
    expect(countWordsSmart('Ship v2.1 by Tuesday')).toBe(4);
  });

  it('detects concrete numerical/date/URL signals', () => {
    const text = 'On 2026-12-01 revenue grew 18.5% to $42,000 (see https://example.com/report).';
    expect(countConcreteSignals(text)).toBeGreaterThanOrEqual(4);
  });

  it('flags repetitive sentences via Jaccard overlap', () => {
    const text =
      'Our team delivered strong platform reliability improvements across production clusters this quarter. Meanwhile, our team delivered strong platform reliability improvements across all production clusters this quarter.';
    const reps = detectRepetitions(text, 'en');
    expect(reps.length).toBeGreaterThanOrEqual(1);
    expect(reps[0].category).toBe('repetition');
  });

  it('computes CJK-aware char diffs and English word diffs', () => {
    const zhTokens = computeDiffTokens('总而言之，延迟降到了45ms。', '延迟降到了45ms。', 'zh');
    const zhStats = computeDiffStats(zhTokens);
    expect(zhStats.removed).toBeGreaterThan(0);

    const enTokens = computeDiffTokens('Furthermore, latency dropped.', 'Latency dropped.', 'en');
    const enStats = computeDiffStats(enTokens);
    expect(enStats.removed).toBeGreaterThan(0);

    expect(computeCompressionPct('1234567890', '12345')).toBe(50);
  });

  it('computes text metrics including burstiness and read time', () => {
    const m = computeTextMetrics('Short line. Another short line. And one more short line.', 'en');
    expect(m.sentences).toBe(3);
    expect(m.estimatedReadSeconds).toBeGreaterThanOrEqual(1);
    expect(m.burstinessCV).toBeGreaterThanOrEqual(0);
  });

  it('generates clean Markdown reports in both languages', () => {
    const src = '好的，这是一个非常好的问题！当前错误率 0.5%。希望以上信息对你有所帮助！';
    const res = runLocalCleaner(src, 'zh', { mode: 'trim', strictness: 'balanced' });
    const md = generateMarkdownReport(src, res, 'zh');
    expect(md).toContain('# AI Slop Cleaner 去噪报告');
    expect(md).toContain('0.5%');
  });
});
