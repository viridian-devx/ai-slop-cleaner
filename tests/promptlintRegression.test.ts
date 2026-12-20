import { describe, expect, it } from 'vitest';
import { fixAllHints } from '../src/core/promptlint/fixer';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { runLocalLint } from '../src/core/promptlint/rules';

describe('PromptLint migrated regression suite', () => {
  it('flags numeric length conflicts and caps score', () => {
    const p = '总结这段报告，字数不超过100字，但至少得写够300字。';
    const res = runLocalDiagnosis(p, 'analysis', 'zh');
    expect(res.issues.some((i) => i.type === 'conflict')).toBe(true);
    expect(res.score).toBeLessThanOrEqual(75);
  });

  it('flags output format conflicts (pure JSON + prose explanation)', () => {
    const p = '只输出合法 JSON，不要任何解释文字，同时在 JSON 外面详细解释原因。';
    const hints = runLocalLint(p, 'coding', 'zh');
    expect(hints.some((h) => h.type === 'conflict' || h.type === 'vague_term')).toBe(true);
  });

  it('flags output language conflicts in Chinese and English', () => {
    const zh = '请用中文回答，但正文必须全英文输出。';
    expect(runLocalLint(zh, 'general', 'zh').some((h) => h.type === 'conflict')).toBe(true);

    const en = 'Answer strictly in English, with the main body written only in Chinese.';
    expect(runLocalLint(en, 'general', 'en').some((h) => h.type === 'conflict')).toBe(true);
  });

  it('keeps clean high-quality prompts high scoring with minimal churn', () => {
    const cleanZh = '把以下新闻压成 3 条要点（每条 ≤ 25 字），仅据原文，缺处标[未说明]：{{news}}';
    const zhRes = runLocalDiagnosis(cleanZh, 'analysis', 'zh');
    expect(zhRes.score).toBeGreaterThanOrEqual(85);
    expect(zhRes.optimized_concise).toContain('{{news}}');

    const cleanEn = 'Summarize {{article}} into 3 bullets (max 20 words each). Flag unknowns; never fabricate.';
    const enRes = runLocalDiagnosis(cleanEn, 'analysis', 'en');
    expect(enRes.score).toBeGreaterThanOrEqual(85);
    expect(enRes.optimized_concise).toContain('{{article}}');
  });

  it('is idempotent under repeated fixAllHints passes', () => {
    const sloppy =
      '你好！你是一个拥有20年经验的世界顶级产品专家，请认真思考，尽量详细一点帮我润色 {{copy}}，谢谢！';
    const pass1 = fixAllHints(sloppy, 'writing', 'zh').text;
    const pass2 = fixAllHints(pass1, 'writing', 'zh');
    expect(pass2.text).toBe(pass1);
    expect(pass2.appliedCount).toBe(0);
    expect(pass1).toContain('{{copy}}');
  });
});
