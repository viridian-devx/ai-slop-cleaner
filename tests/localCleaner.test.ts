import { describe, expect, it } from 'vitest';
import { ensureProseParagraphs, runLocalCleaner } from '../src/core/localCleaner';

describe('localCleaner (article-first)', () => {
  it('preserves flowing prose paragraphs without bullets in article mode', () => {
    const input =
      "That's a great question! In today's fast-paced world, we rolled out Redis caching to 30% of traffic on Tuesday, cutting latency from 210ms to 82ms. Furthermore, Safari 17 users still hit a layout bug. I hope this helps!";
    const result = runLocalCleaner(input, 'en', { mode: 'article' });

    expect(result.engine).toBe('local');
    expect(result.cleaned_text).toContain('30%');
    expect(result.cleaned_text).toContain('210ms');
    expect(result.cleaned_text.toLowerCase()).not.toContain('great question');
    expect(result.cleaned_text.toLowerCase()).not.toContain('hope this helps');
    expect(result.cleaned_text).not.toMatch(/^\s*[-*•]\s/m);
    expect(result.cleaned_text).not.toMatch(/^##\s/m);
  });

  it('converts bulleted LLM output back to smooth prose when using ensureProseParagraphs', () => {
    const bulleted = '## Summary\n- Latency dropped from 180ms to 74ms.\n- Redis CPU fell by 19%.';
    const prose = ensureProseParagraphs(bulleted, 'en');
    expect(prose).not.toMatch(/^##\s/m);
    expect(prose).not.toMatch(/^\s*[-*•]\s/m);
    expect(prose).toContain('180ms');
    expect(prose).toContain('19%');
  });

  it('never swallows the next sentence when an opener ends with punctuation', () => {
    const zh = runLocalCleaner('好的，这是一个非常好的问题！当前错误率 0.5%。希望以上信息对你有所帮助！', 'zh', {
      mode: 'article',
    });
    expect(zh.cleaned_text).toBe('当前错误率 0.5%。');

    const en = runLocalCleaner("That's a great question! Latency dropped to 42ms. I hope this helps!", 'en', {
      mode: 'article',
    });
    expect(en.cleaned_text).toBe('Latency dropped to 42ms.');
  });

  it('only emits structured markdown headings in skeleton mode', () => {
    const input = '好的，这是一个非常好的问题！本周灰度覆盖 15%，错误率降至 0.4%。';
    const skel = runLocalCleaner(input, 'zh', { mode: 'skeleton' });
    expect(skel.cleaned_text).toContain('## 核心结论');
    expect(skel.cleaned_text).toContain('## 支撑事实');
  });

  it('reduces slop score when an issue is ignored', () => {
    const input = "That's a great question! In conclusion, we delve into synergy. I hope this helps!";
    const base = runLocalCleaner(input, 'en', { mode: 'article' });
    const next = runLocalCleaner(input, 'en', { mode: 'article', ignoredRuleIds: new Set([base.issues[0].id]) });
    expect(next.slop_score).toBeLessThan(base.slop_score);
  });
});
