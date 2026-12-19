import { describe, expect, it } from 'vitest';
import {
  detectLanguage,
  EN_RULES,
  scanSlopRules,
  ZH_RULES,
} from '../src/core/slopRules';
import { CustomRule } from '../src/core/types';

describe('slopRules', () => {
  it('provides comprehensive bilingual rule sets', () => {
    expect(ZH_RULES.length).toBeGreaterThanOrEqual(70);
    expect(EN_RULES.length).toBeGreaterThanOrEqual(70);
  });

  it('detects classic Chinese AI slop phrases without overlapping spans', () => {
    const sample =
      '好的，这是一个非常好的问题！总而言之，我们要全面赋能核心业务，抓手明确，打通闭环，具体情况具体分析。希望以上信息对你有所帮助！';
    const matches = scanSlopRules(sample, 'zh');
    const categories = new Set(matches.map((m) => m.category));

    expect(categories.has('opening_closing_fluff')).toBe(true);
    expect(categories.has('empty_claim')).toBe(true);
    expect(categories.has('hedging')).toBe(true);

    // Ensure sorted non-overlapping intervals
    for (let i = 1; i < matches.length; i++) {
      expect(matches[i].start).toBeGreaterThanOrEqual(matches[i - 1].end);
    }
  });

  it('detects English slop with case-insensitive matching and word boundaries', () => {
    const sample =
      "That's a great question! Furthermore, let's delve into this tapestry of synergy. It depends on various factors. I hope this helps!";
    const matches = scanSlopRules(sample, 'en');
    const quotes = matches.map((m) => m.quote.toLowerCase());

    expect(quotes.some((q) => q.includes('great question'))).toBe(true);
    expect(quotes.some((q) => q.includes('furthermore'))).toBe(true);
    expect(quotes.some((q) => q.includes('delve into'))).toBe(true);
    expect(quotes.some((q) => q.includes('tapestry'))).toBe(true);
    expect(quotes.some((q) => q.includes('depends on various factors'))).toBe(true);
  });

  it('respects whitelist terms', () => {
    const text = 'The forest ecosystem supports 42 bird species and fosters biodiversity.';
    const withDefault = scanSlopRules(text, 'en');
    expect(withDefault.some((m) => m.quote.toLowerCase() === 'ecosystem')).toBe(true);

    const withWhitelist = scanSlopRules(text, 'en', { whitelist: ['ecosystem'] });
    expect(withWhitelist.some((m) => m.quote.toLowerCase() === 'ecosystem')).toBe(false);
  });

  it('applies user-defined custom plain and regex rules safely', () => {
    const customRules: CustomRule[] = [
      {
        id: 'c1',
        lang: 'en',
        category: 'empty_claim',
        pattern: 'circle back',
        isRegex: false,
        severity: 3,
        reason: 'Corporate filler',
        replacement: 'follow up',
        enabled: true,
      },
      {
        id: 'c2',
        lang: 'both',
        category: 'empty_claim',
        pattern: '[invalid(',
        isRegex: true,
        severity: 2,
        reason: 'Broken regex should be ignored safely',
        enabled: true,
      },
    ];

    const matches = scanSlopRules('Let us circle back next week.', 'en', { customRules });
    expect(matches.some((m) => m.isCustom && m.quote.toLowerCase() === 'circle back')).toBe(true);
  });

  it('ignores isolated em-dash but flags dense em-dash spam (>= 3)', () => {
    const single = 'Latency fell to 45ms — a solid win.';
    const heavy = 'Speed — agility — synergy — innovation all matter.';

    expect(scanSlopRules(single, 'en').some((m) => m.quote === '—')).toBe(false);
    expect(scanSlopRules(heavy, 'en').filter((m) => m.quote === '—').length).toBe(3);
  });

  it('detects input language reliably', () => {
    expect(detectLanguage('这是一个测试文本，用来验证中文检测功能。')).toBe('zh');
    expect(detectLanguage('This is a crisp engineering memo with 12% latency savings.')).toBe('en');
  });
});
