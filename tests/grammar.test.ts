import { describe, expect, it } from 'vitest';
import { applyGrammarFixes, runLocalGrammar } from '../src/core/localGrammar';

describe('localGrammar', () => {
  it('detects Chinese typos, mixed punctuation, and respects strict vs polish modes', () => {
    const src = '截止周五下午,我们按步就班的完成了登陆账号流程调整，我个人认为问题不大。';
    const strict = runLocalGrammar(src, 'zh', 'strict');
    const polish = runLocalGrammar(src, 'zh', 'polish');

    expect(strict.issues.some((i) => i.original.includes('按步就班'))).toBe(true);
    expect(strict.issues.some((i) => i.severity === 'style')).toBe(false);
    expect(polish.issues.some((i) => i.severity === 'style')).toBe(true);
    expect(strict.corrected_text).toContain('按部就班');
    expect(strict.corrected_text).toContain('登录');
    expect(strict.corrected_text).toContain('截至');
  });

  it('detects English spelling, agreement, spacing, and Chinglish issues', () => {
    const src = "i recieve teh file ,and He don't think there is many bugs untill Friday. I very like alot of it.";
    const strict = runLocalGrammar(src, 'en', 'strict');
    const polish = runLocalGrammar(src, 'en', 'polish');

    expect(strict.corrected_text).toContain('I receive the');
    expect(strict.corrected_text).toContain("He doesn't");
    expect(strict.corrected_text).toContain('there are many');
    expect(strict.corrected_text).toContain('until');
    expect(strict.corrected_text).toContain('a lot');
    expect(polish.corrected_text).toContain('really like');
  });

  it('returns zero issues and exact original text for clean input', () => {
    const clean = 'The migration finished twelve minutes early with zero dropped packets.';
    const res = runLocalGrammar(clean, 'en', 'strict');
    expect(res.issues).toHaveLength(0);
    expect(res.score).toBe(100);
    expect(res.corrected_text).toBe(clean);
  });

  it('supports ignoring an individual located fix cleanly', () => {
    const src = 'Please seperate teh files.';
    const res = runLocalGrammar(src, 'en', 'strict');
    expect(res.issues.length).toBeGreaterThanOrEqual(2);
    const ignoreFirst = new Set([res.issues[0].id]);
    const partial = applyGrammarFixes(src, res.issues, ignoreFirst);
    expect(partial).toContain('seperate');
    expect(partial).toContain('the');
  });
});
