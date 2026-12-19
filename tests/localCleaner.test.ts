import { describe, expect, it } from 'vitest';
import { runLocalCleaner } from '../src/core/localCleaner';

describe('localCleaner', () => {
  it('strips fluff and preserves quantitative facts in English trim mode', () => {
    const input =
      "That's a great question! In today's fast-paced world, we deployed the Redis cache to 30% of traffic on 2026-12-01, cutting latency from 210ms to 82ms. Furthermore, please feel free to reach out if you have any questions!";
    const result = runLocalCleaner(input, 'en', { mode: 'trim', strictness: 'balanced' });

    expect(result.engine).toBe('local');
    expect(result.slop_score).toBeGreaterThan(20);
    expect(result.cleaned_text).toContain('30%');
    expect(result.cleaned_text).toContain('210ms');
    expect(result.cleaned_text).toContain('82ms');
    expect(result.cleaned_text.toLowerCase()).not.toContain('great question');
    expect(result.cleaned_text.toLowerCase()).not.toContain('feel free to reach out');
    expect(result.skeleton.key_facts.length + result.skeleton.core_conclusion.length).toBeGreaterThan(0);
  });

  it('strips Chinese pleasantries and extracts skeleton headings', () => {
    const input =
      '好的，这是一个非常好的问题！总而言之，本周灰度流量达到 15%，接口错误率从 2.4% 降至 0.6%。希望以上信息对你有所帮助！';
    const result = runLocalCleaner(input, 'zh', { mode: 'skeleton', strictness: 'balanced' });

    expect(result.cleaned_text).toContain('## 核心结论');
    expect(result.cleaned_text).toContain('## 支撑事实');
    expect(result.cleaned_text).toContain('## 隐含假设与缺口');
    expect(result.cleaned_text).toContain('15%');
    expect(result.cleaned_text).not.toContain('希望以上信息对你有所帮助');
  });

  it('compresses more aggressively under ruthless than gentle strictness', () => {
    const input =
      '总而言之，此外，另外，在一定程度上我们需要关注系统稳定性。总的来说，目前平均耗时为 120ms。';
    const gentle = runLocalCleaner(input, 'zh', { mode: 'trim', strictness: 'gentle' });
    const ruthless = runLocalCleaner(input, 'zh', { mode: 'trim', strictness: 'ruthless' });

    expect(ruthless.cleaned_text.length).toBeLessThanOrEqual(gentle.cleaned_text.length);
  });

  it('produces concise bullets in bullet_brief mode and drops bold labels in humanize mode', () => {
    const input =
      '- **Seamless Speed:** Reduced cold start from 3.2s to 0.9s.\n- **Robust Scale:** Handles 10,000 requests per second.';
    const brief = runLocalCleaner(input, 'en', { mode: 'bullet_brief', strictness: 'balanced' });
    const human = runLocalCleaner(input, 'en', { mode: 'humanize', strictness: 'balanced' });

    expect(brief.cleaned_text.startsWith('- ')).toBe(true);
    expect(human.cleaned_text).not.toContain('**Seamless Speed:**');
  });

  it('reduces slop score when an issue is explicitly ignored', () => {
    const input =
      "That's a great question! In conclusion, we should delve into synergy. I hope this helps!";
    const base = runLocalCleaner(input, 'en', { mode: 'trim', strictness: 'balanced' });
    expect(base.issues.length).toBeGreaterThan(0);

    const ignored = new Set([base.issues[0].id]);
    const rescored = runLocalCleaner(input, 'en', {
      mode: 'trim',
      strictness: 'balanced',
      ignoredRuleIds: ignored,
    });
    expect(rescored.slop_score).toBeLessThan(base.slop_score);
  });

  it('never swallows the following factual sentence when an opener includes terminal punctuation', () => {
    const zh = runLocalCleaner('好的，这是一个非常好的问题！当前错误率 0.5%。希望以上信息对你有所帮助！', 'zh', {
      mode: 'trim',
      strictness: 'balanced',
    });
    expect(zh.cleaned_text).toBe('当前错误率 0.5%。');

    const en = runLocalCleaner("That's a great question! Latency dropped to 42ms. I hope this helps!", 'en', {
      mode: 'trim',
      strictness: 'balanced',
    });
    expect(en.cleaned_text).toBe('Latency dropped to 42ms.');
  });
});
