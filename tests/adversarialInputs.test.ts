import { describe, expect, it } from 'vitest';
import { maskProtectedRegions, sanitizeInvisibleChars } from '../src/core/protect';
import { runLocalCleaner } from '../src/core/localCleaner';
import { runLocalHumanizer } from '../src/core/localHumanizer';
import { runLocalGrammar } from '../src/core/localGrammar';
import { analyzeTextLocal } from '../src/core/analyzer';
import {
  parseCleanerJson,
  parseGrammarJson,
  parseHumanizerJson,
} from '../src/core/jsonParser';
import { scanSlopRules } from '../src/core/slopRules';

describe('Adversarial & real-world user inputs', () => {
  it('handles empty, whitespace, emoji, punctuation, and single-char inputs safely', () => {
    const weirdInputs = ['', '   \n\t  ', '。。。！！！???', '🎉🚀🔥💡', 'OK', '好', '123456'];
    for (const input of weirdInputs) {
      for (const lang of ['zh', 'en'] as const) {
        const cl = runLocalCleaner(input, lang, { mode: 'article' });
        expect(Number.isFinite(cl.slop_score)).toBe(true);
        expect(cl.slop_score).toBeGreaterThanOrEqual(0);
        expect(cl.slop_score).toBeLessThanOrEqual(100);

        const hm = runLocalHumanizer(input, lang, 'academic', 'deep');
        expect(Number.isFinite(hm.metrics_after!.ai_risk_score)).toBe(true);
        expect(Number.isFinite(hm.metrics_after!.burstiness)).toBe(true);

        const gr = runLocalGrammar(input, lang, 'polish');
        expect(Number.isFinite(gr.score)).toBe(true);

        const m = analyzeTextLocal(input, lang);
        expect(Number.isNaN(m.burstiness)).toBe(false);
        expect(Number.isNaN(m.avg_sentence_len)).toBe(false);
      }
    }
  });

  it('never corrupts fenced code blocks, inline code, URLs, emails, or LaTeX math across all 3 modules', () => {
    const sample = `That's a great question! Furthermore, check \`teh_var\`, \`delve()\`, and https://example.com/delve-into/synergy?a=1&b=2 or email recieve@example.com.

\`\`\`ts
// furthermore, i recieve teh data — leverage it!
for (let i = 0; i < 10; i++) {
  console.log("seperate", i);
}
\`\`\`

Formula: $E = mc^2$ and revenue rose from $1,200 to $1,500. I hope this helps!`;

    const cleaned = runLocalCleaner(sample, 'en', { mode: 'article' });
    expect(cleaned.cleaned_text).toContain('```ts');
    expect(cleaned.cleaned_text).toContain('for (let i = 0; i < 10; i++)');
    expect(cleaned.cleaned_text).toContain('https://example.com/delve-into/synergy?a=1&b=2');
    expect(cleaned.cleaned_text).toContain('recieve@example.com');
    expect(cleaned.cleaned_text).toContain('$E = mc^2$');
    expect(cleaned.cleaned_text).toContain('$1,200 to $1,500');
    expect(cleaned.cleaned_text.toLowerCase()).not.toContain('great question');

    const humanized = runLocalHumanizer(sample, 'en', 'academic', 'deep');
    expect(humanized.rewritten_text).toContain('console.log("seperate", i);');
    expect(humanized.rewritten_text).toContain('`delve()`');
    expect(humanized.rewritten_text).toContain('https://example.com/delve-into/synergy?a=1&b=2');
    expect(humanized.rewritten_text).toContain('`teh_var`');

    const grammar = runLocalGrammar(sample, 'en', 'polish');
    expect(grammar.corrected_text).toContain('for (let i = 0; i < 10; i++)');
    expect(grammar.corrected_text).toContain('console.log("seperate", i);');
    expect(grammar.corrected_text).toContain('`teh_var`');
    expect(grammar.corrected_text).toContain('recieve@example.com');
  });

  it('never treats two currency amounts ($100 to $200) as inline LaTeX', () => {
    const text = 'Pricing moved from $100 to $200, while $E = mc^2$ stayed masked.';
    const { masked, tokens } = maskProtectedRegions(text);
    expect(tokens).toContain('$E = mc^2$');
    expect(masked).toContain('$100 to $200');
  });

  it('strips invisible PDF/WeChat/Word copy-paste artifacts cleanly', () => {
    const dirty = '\uFEFF好的，这是一个非常好的问题！\u200B\r\n当前\u200D延迟\u00AD为 45ms。';
    const clean = sanitizeInvisibleChars(dirty);
    expect(clean).not.toMatch(/[\u200B-\u200D\uFEFF\u00AD\r]/);

    const res = runLocalCleaner(dirty, 'zh', { mode: 'article' });
    expect(res.cleaned_text).toBe('当前延迟为 45ms。');
  });

  it('handles 100% pure boilerplate input honestly without echoing all fluff back verbatim', () => {
    const pureZh = '好的，这是一个非常好的问题！希望以上信息对你有所帮助！';
    const resZh = runLocalCleaner(pureZh, 'zh', { mode: 'article' });
    expect(resZh.cleaned_text).not.toContain('这是一个非常好的问题');
    expect(resZh.cleaned_text).toContain('无剩余实质内容');

    const pureEn = "That's a great question! I hope this helps!";
    const resEn = runLocalCleaner(pureEn, 'en', { mode: 'article' });
    expect(resEn.cleaned_text).not.toContain('great question');
    expect(resEn.cleaned_text).toContain('No substantive content');
  });

  it('preserves Markdown table lines without collapsing them into prose', () => {
    const tableInput = `Here is the summary.

| Metric | Before | After |
| --- | --- | --- |
| P99 | 420ms | 265ms |

I hope this helps!`;
    const res = runLocalCleaner(tableInput, 'en', { mode: 'article' });
    expect(res.cleaned_text).toContain('| Metric | Before | After |');
    expect(res.cleaned_text).toContain('| P99 | 420ms | 265ms |');
  });

  it('does NOT falsely rewrite legitimate Chinese 的 before nouns or 截止日期', () => {
    const valid = '他以认真的态度和努力的结果完成了项目，并在截止日期前提交。迅速的发展带来新挑战。';
    const res = runLocalGrammar(valid, 'zh', 'polish');
    expect(res.corrected_text).toContain('认真的态度');
    expect(res.corrected_text).toContain('努力的结果');
    expect(res.corrected_text).toContain('截止日期');
    expect(res.corrected_text).toContain('迅速的发展');
    expect(res.issues).toHaveLength(0);
  });

  it('catches real-world Chinese verb adverb 的 -> 地 and common idioms/typos', () => {
    const wrong = '他认真的完成了提纲，部暑了服务，并在次反应问题，必须品已经准备好了。';
    const res = runLocalGrammar(wrong, 'zh', 'strict');
    expect(res.corrected_text).toContain('认真地完成');
    expect(res.corrected_text).toContain('部署');
    expect(res.corrected_text).toContain('再次');
    expect(res.corrected_text).toContain('反映问题');
    expect(res.corrected_text).toContain('必需品');
  });

  it('handles English silent-h and u-glide articles correctly (a hour vs a university vs a utility)', () => {
    const text = 'She spent a hour reading a honest review at a university about a utility and a URL.';
    const res = runLocalGrammar(text, 'en', 'strict');
    expect(res.corrected_text).toContain('an hour');
    expect(res.corrected_text).toContain('an honest');
    expect(res.corrected_text).toContain('a university');
    expect(res.corrected_text).toContain('a utility');
    expect(res.corrected_text).toContain('a URL');
  });

  it('does NOT break legitimate "had had" or parenthetical ", which ... ," relative clauses', () => {
    const valid = 'She had had enough coffee before noon.';
    expect(runLocalGrammar(valid, 'en', 'strict').issues).toHaveLength(0);

    const parenthetical =
      'The regional database servers, which were located inside the primary Oregon datacenter, finally recovered after the failover completed.';
    const hm = runLocalHumanizer(parenthetical, 'en', 'academic', 'deep');
    expect(hm.rewritten_text).not.toContain('. This were');
    expect(hm.rewritten_text).toContain(', which were located');
  });

  it('handles mixed ZH+EN code-switched prose without dropping technical identifiers', () => {
    const mixed = '本周我们把 API 的 P99 latency 从 420ms 降到了 265ms，并完成了 SAML 2.0 SSO 接入。';
    const cl = runLocalCleaner(mixed, 'zh', { mode: 'article' });
    expect(cl.cleaned_text).toContain('420ms');
    expect(cl.cleaned_text).toContain('265ms');
    expect(cl.cleaned_text).toContain('SAML 2.0 SSO');
  });

  it('survives 25,000+ char repetitive documents quickly without hanging', () => {
    const para =
      '值得注意的是，本周我们取得了显著进展，API 延迟保持在 120ms。此外，我们需要继续关注系统稳定性。';
    const huge = Array(200).fill(para).join('\n\n');
    const started = performance.now();
    const cl = runLocalCleaner(huge, 'zh', { mode: 'article' });
    const hm = runLocalHumanizer(huge, 'zh', 'professional', 'balanced');
    const gr = runLocalGrammar(huge, 'zh', 'strict');
    const elapsed = performance.now() - started;

    expect(cl.cleaned_text.length).toBeGreaterThan(0);
    expect(hm.rewritten_text.length).toBeGreaterThan(0);
    expect(Number.isFinite(gr.score)).toBe(true);
    expect(elapsed).toBeLessThan(2500);
  });

  it('handles adversarial custom regexes (zero-length / broken) safely', () => {
    const matches = scanSlopRules('Hello world', 'en', {
      customRules: [
        { id: 'r1', lang: 'en', category: 'empty_claim', pattern: '(?=world)', isRegex: true, severity: 2, reason: 'zero-len', enabled: true },
        { id: 'r2', lang: 'en', category: 'empty_claim', pattern: '(((unclosed', isRegex: true, severity: 2, reason: 'broken', enabled: true },
      ],
    });
    expect(Array.isArray(matches)).toBe(true);
  });

  it('handles malformed, truncated <think>, and weird-typed LLM JSON safely', () => {
    expect(() => parseCleanerJson('<think>truncated reasoning without close', 'en')).toThrow(/valid JSON/i);

    const weird = `Sure! Here:\n{"slop_score":"77","cleaned_text":"Done.","skeleton":{"core_conclusion":"Ok","key_facts":"Single fact string","assumptions_or_gaps":null},"issues":null}\nHope it works!`;
    const parsed = parseCleanerJson(weird, 'en');
    expect(parsed.slop_score).toBe(77);
    expect(parsed.skeleton.key_facts).toEqual(['Single fact string']);
    expect(parsed.issues).toEqual([]);

    expect(() => parseHumanizerJson('{"rewritten_text":""}', 'en')).toThrow(/rewritten_text/i);
    const gr = parseGrammarJson('{"score":"95","summary":"Clean","corrected_text":"Hi.","issues":[]}', 'en', 'Hi.');
    expect(gr.score).toBe(95);
    expect(gr.issues).toEqual([]);
  });
});
