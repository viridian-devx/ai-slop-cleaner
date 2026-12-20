import { describe, expect, it } from 'vitest';
import { extractProtectedFacts } from '../src/core/factGuard';
import { runLocalCleaner } from '../src/core/localCleaner';
import { runLocalGrammar } from '../src/core/localGrammar';
import { runLocalHumanizer } from '../src/core/localHumanizer';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';

describe('40,000-input fuzz audit regressions', () => {
  it('Slop Cleaner skeleton mode is strictly idempotent in ZH and EN', () => {
    const zh = '好的！截至 2026 年 12 月 18 日，Q4 新客 14,280 人，增长 18.4%。希望这能帮到您！';
    const zh1 = runLocalCleaner(zh, 'zh', { mode: 'skeleton' });
    const zh2 = runLocalCleaner(zh1.cleaned_text, 'zh', { mode: 'skeleton' });
    expect(zh2.cleaned_text).toBe(zh1.cleaned_text);
    expect(zh2.cleaned_text).not.toContain('- 核心结论');

    const en = 'Sure! Paid seat retention climbed to 91.2%, saving $4,850 monthly.';
    const en1 = runLocalCleaner(en, 'en', { mode: 'skeleton' });
    const en2 = runLocalCleaner(en1.cleaned_text, 'en', { mode: 'skeleton' });
    expect(en2.cleaned_text).toBe(en1.cleaned_text);
    expect(en2.cleaned_text).not.toContain('- Core Conclusion');
  });

  it('Slop Cleaner protects inline Markdown table rows glued before closing fluff', () => {
    const src =
      '好的！迁移完成。\n| Service | P95 | Err |\n| --- | --- | --- |\n| auth | 48ms | 0.02% | 让我们一起期待更加美好的未来！';
    const res = runLocalCleaner(src, 'zh', { mode: 'article' });
    expect(res.cleaned_text).toContain('48ms');
    expect(res.cleaned_text).toContain('0.02%');
  });

  it('Fact Guard and Humanizer stop URL tokens before CJK punctuation, backticks, and Emoji', () => {
    const src =
      '值得注意的是，详情见 https://api.example.com/v2/items?env=dev&limit=20。```python\n# 总而言之\nreturn 1\n```🚀✨';
    const facts = extractProtectedFacts(src, src);
    const urlFact = facts.find((f) => f.kind === 'url');
    expect(urlFact?.value).toBe('https://api.example.com/v2/items?env=dev&limit=20');
    expect(urlFact?.preserved).toBe(true);

    const hm = runLocalHumanizer(src, 'zh', 'casual', 'balanced');
    expect(hm.rewritten_text).toContain('https://api.example.com/v2/items?env=dev&limit=20');
    expect(extractProtectedFacts(src, hm.rewritten_text).every((f) => f.preserved)).toBe(true);
  });

  it('Humanizer avoids burstiness step-cliff spikes on 2–3 sentence inputs', () => {
    const zh = '一方面，弹性工作节省了通勤；另一方面，面对面协作门槛升高。值得注意的是，团队始终保持高度协同，为下一阶段奠定了坚实基础。';
    const resZh = runLocalHumanizer(zh, 'zh', 'casual', 'deep');
    expect(resZh.metrics_after!.ai_risk_score).toBeLessThanOrEqual(
      resZh.metrics_before!.ai_risk_score
    );

    const en =
      'It is widely acknowledged that mitigating issues remains a pivotal challenge due to the fact that complexity rises.\n\nIt is widely acknowledged that mitigating issues remains a pivotal challenge due to the fact that complexity rises.';
    const resEn = runLocalHumanizer(en, 'en', 'casual', 'deep');
    expect(resEn.metrics_after!.ai_risk_score).toBeLessThanOrEqual(
      resEn.metrics_before!.ai_risk_score
    );
  });

  it('Grammar Check converges in one pass for "He dont" and adjacent CJK punctuation + phrasing', () => {
    const en1 = runLocalGrammar('He dont know why they was late.', 'en', 'strict');
    expect(en1.corrected_text).toBe("He doesn't know why they were late.");
    expect(runLocalGrammar(en1.corrected_text, 'en', 'strict').corrected_text).toBe(en1.corrected_text);

    const zhSrc = '你好,世界;请查看:这里?不错!不得不说，这个项目做出了一个重要的决定。';
    const zh1 = runLocalGrammar(zhSrc, 'zh', 'polish');
    const zh2 = runLocalGrammar(zh1.corrected_text, 'zh', 'polish');
    expect(zh2.corrected_text).toBe(zh1.corrected_text);
    expect(zh1.corrected_text).toContain('不错！');
    expect(zh1.corrected_text).not.toContain('不得不说');
  });

  it('PromptLint keeps clean prompts >= 95 on matching scenarios and enforces safety floor on agent/academic', () => {
    const cleanZh =
      '把以下新闻压成 3 条要点（每条 ≤ 25 字），仅据原文，缺处标[未说明]，禁客套开场白：\n{{news}}';
    expect(runLocalDiagnosis(cleanZh, 'analysis', 'zh').score).toBeGreaterThanOrEqual(95);
    expect(runLocalDiagnosis(cleanZh, 'general', 'zh').score).toBeGreaterThanOrEqual(95);
    expect(runLocalDiagnosis(cleanZh, 'agent', 'zh').score).toBeGreaterThanOrEqual(88);
    expect(runLocalDiagnosis(cleanZh, 'academic', 'zh').score).toBeGreaterThanOrEqual(88);
  });

  it('800k semantic audit: Slop Cleaner verb inflection, email openers, legal guard, and skeleton stub', () => {
    const en1 = runLocalCleaner(
      'Certainly! Great question. Leveraging a holistic approach, these findings underscore a real shift. Let me know if you\'d like me to adjust anything!',
      'en',
      { mode: 'article' }
    );
    expect(en1.cleaned_text).toContain('Using a holistic approach');
    expect(en1.cleaned_text).toContain('findings show');
    expect(en1.cleaned_text).not.toContain('Certainly');
    expect(en1.cleaned_text).not.toContain('adjust anything');

    const enMail = runLocalCleaner(
      'Hi Sarah, I truly hope this email finds you well.\n\nInvoice #4082 for $2,340 is due December 10.',
      'en',
      { mode: 'article' }
    );
    expect(enMail.cleaned_text).not.toContain('Hi Sarah, I truly');
    expect(enMail.cleaned_text).toContain('$2,340');

    const legal =
      'Section 4.2 takes effect on January 1, 2027. Any contractor billing more than $5,000 must submit receipts. Furthermore, if variance exceeds 15%, email ap@northwind.io.';
    expect(runLocalCleaner(legal, 'en', { mode: 'article' }).cleaned_text).toBe(legal);

    const zhOpener = runLocalCleaner(
      '当然可以！这是一个非常好的问题。Q4 收入增长 18.4%。希望这能帮到您！',
      'zh',
      { mode: 'article' }
    );
    expect(zhOpener.cleaned_text).toBe('Q4 收入增长 18.4%。');

    const skelEmpty = runLocalCleaner('好的！希望以上信息对你有所帮助！', 'zh', { mode: 'skeleton' });
    expect(runLocalCleaner(skelEmpty.cleaned_text, 'zh', { mode: 'skeleton' }).cleaned_text).toBe(
      skelEmpty.cleaned_text
    );
  });

  it('800k semantic audit: PromptLint keeps ZH SQL prompts in Chinese and avoids CREATE TABLE false hits', () => {
    const zhSql = runLocalDiagnosis(
      '根据这个 CREATE TABLE orders 表结构写 SQL 查询。\n输入：{{code_snippet}}',
      'coding',
      'zh'
    );
    expect(zhSql.optimized_standard).toContain('输出：');
    expect(zhSql.optimized_detailed).toContain('## 交付前自检');
    expect(zhSql.detected_outputs?.some((o) => o.includes('SQL'))).toBe(true);
    expect(zhSql.detected_outputs?.some((o) => o.includes('Markdown 表格'))).toBe(false);

    const recipe = runLocalDiagnosis('写一份 2 人份晚餐菜谱，不要太辣。', 'general', 'zh');
    expect(recipe.detected_inputs?.some((i) => i.includes('预算'))).toBe(true);
  });
});
