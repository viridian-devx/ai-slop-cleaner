import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeTextLocal, splitSentencesSafe } from '../src/core/analyzer';
import { getGrammarExamples } from '../src/core/examples';
import { generateCleanerMarkdown, generatePromptLintMarkdown } from '../src/core/export';
import { extractProtectedFacts } from '../src/core/factGuard';
import { detectCrossIntent } from '../src/core/intentDetector';
import {
  canUseLlmConfig,
  runCleanerLlm,
  runGrammarLlm,
  runHumanizerLlm,
  runPromptLintLlm,
} from '../src/core/llm';
import { runLocalCleaner } from '../src/core/localCleaner';
import { runLocalGrammar } from '../src/core/localGrammar';
import { buildGrammarSystemPrompt, buildHumanizerSystemPrompt } from '../src/core/prompts';
import {
  countSyntaxWarnings,
  extractConflictPairs,
} from '../src/core/promptlint/diagnostics';
import { buildMetaPromptBundle, fixAllHints } from '../src/core/promptlint/fixer';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { runLocalLint } from '../src/core/promptlint/rules';
import {
  buildRedPenEdits,
  synthesizeCleanedText,
} from '../src/core/redPen';
import { MAX_HISTORY_ITEMS, loadHistory, saveHistory } from '../src/core/storage';
import type { ApiConfig, HistoryEntry } from '../src/core/types';

const cloudConfig: ApiConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'sk-test-123456',
  model: 'gpt-4o-mini',
  temperature: 0.2,
  maxTokens: 1024,
};

const ollamaConfig: ApiConfig = {
  baseUrl: 'http://localhost:11434/v1',
  apiKey: '',
  model: 'qwen2.5:7b',
  temperature: 0.2,
  maxTokens: 1024,
};

function makeLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Layer 1 · A. SlopClean & Red-Pen edge cases (#2, #3, #8, #13, #14, #15)', () => {
  it('supports idempotent repeated toggle and adjacent deletions without offset drift', () => {
    const orig = '好的！没问题！\n\n昨日注册人数达到 14,280 人，环比增长 18.4%。';
    const res = runLocalCleaner(orig, 'zh', { mode: 'article' });
    const edits = buildRedPenEdits(orig, res.cleaned_text, res.issues, 'zh');
    const delEdits = edits.filter((e) => e.kind === 'delete' || e.kind === 'replace');
    expect(delEdits.length).toBeGreaterThanOrEqual(1);

    const targetId = delEdits[0].id;
    const restored1 = synthesizeCleanedText(orig, edits, new Set([targetId]));
    const recut = synthesizeCleanedText(orig, edits, new Set());
    const restored2 = synthesizeCleanedText(orig, edits, new Set([targetId]));
    expect(restored2).toBe(restored1);
    expect(recut).toBe(res.cleaned_text);
    expect(restored1).toContain('14,280');
    expect(restored1).toContain('18.4%');
  });

  it('handles unclosed fenced code blocks gracefully without swallowing code', () => {
    const orig = '好的！下面为您整理了代码：\n```python\ndef ping():\n    return "ok"\n';
    const res = runLocalCleaner(orig, 'zh', { mode: 'article' });
    expect(res.cleaned_text).toContain('def ping():');
    expect(res.cleaned_text).toContain('return "ok"');
  });

  it('is idempotent on second SlopClean pass (0% extra shrink) and preserves article prose', () => {
    const sample =
      '好的！下面为您起草一段说明。\n\n在过去一个季度里，团队稳步推进了支付系统迁移。截至 2026 年 12 月 18 日，P99 延迟从 340ms 降到 112ms，错误率压在 0.08%。\n\n希望这能帮到您！';
    const pass1 = runLocalCleaner(sample, 'zh', { mode: 'article' });
    const pass2 = runLocalCleaner(pass1.cleaned_text, 'zh', { mode: 'article' });
    expect(pass2.cleaned_text).toBe(pass1.cleaned_text);
    expect(pass1.cleaned_text).not.toMatch(/^\s*[-*]\s+/m);
  });

  it('does not falsely flag single natural 不是…而是… contrast', () => {
    const prose = '其实不是我不想去聚餐，而是那天晚上得帮家里搬东西，确实抽不开身。';
    const res = runLocalCleaner(prose, 'zh', { mode: 'article' });
    expect(res.cleaned_text).toContain('不是我不想去聚餐');
  });
});

describe('Layer 1 · B. Humanizer & statistical analyzer (#16–#24)', () => {
  it('splits English abbreviations and decimals without false sentence breaks', () => {
    const sents = splitSentencesSafe(
      'Dr. Smith tested v2.4 in the U.S. today, e.g. checking 3.14 latency. Next he filed the report.',
      'en'
    );
    expect(sents.length).toBe(2);
    expect(sents[0]).toContain('Dr. Smith');
    expect(sents[0]).toContain('3.14');
  });

  it('splits Chinese punctuation cleanly', () => {
    const sents = splitSentencesSafe('今天下雨了。我带了伞！你呢？其实还好；走吧。', 'zh');
    expect(sents.length).toBe(5);
  });

  it('computes exact Burstiness std dev and guards empty / single-sentence NaN', () => {
    const uniform = analyzeTextLocal(
      'One two three four five six seven eight nine ten. One two three four five six seven eight nine ten. One two three four five six seven eight nine ten. One two three four five six seven eight nine ten.',
      'en'
    );
    expect(uniform.burstiness).toBe(0);

    const varied = analyzeTextLocal(
      'One two three four. One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four. One two three four five six. One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six.',
      'en'
    );
    expect(varied.burstiness).toBe(10);

    for (const edge of ['', 'Single short sentence.']) {
      const m = analyzeTextLocal(edge, 'en');
      expect(Number.isFinite(m.avg_sentence_len)).toBe(true);
      expect(Number.isFinite(m.burstiness)).toBe(true);
      expect(Number.isFinite(m.ai_risk_score)).toBe(true);
    }
  });

  it('dedupes case-insensitive AI marker hits and scores natural prose lower than AI slop', () => {
    const aiText =
      'Furthermore, it is worth noting that we must delve into this tapestry of seamless synergy. Moreover, let us delve deeper into this holistic landscape. Additionally, the multifaceted approach remains pivotal to comprehensive growth. Ultimately, this groundbreaking shift fosters remarkable outcomes.';
    const mAi = analyzeTextLocal(aiText, 'en');
    const delveHits = mAi.flagged_words.filter((w) => w.toLowerCase() === 'delve');
    expect(delveHits.length).toBe(1);

    const humanText =
      'Maya stopped by Tuesday. She poured dark coffee—bitter, hot, no milk—and pointed at the peeling paint by the sill. We checked cedar trim prices down the block. Honestly, $140 felt fine; finding one dry Saturday to sand and seal it is the real snag.';
    const mHuman = analyzeTextLocal(humanText, 'en');
    expect(mAi.ai_risk_score - mHuman.ai_risk_score).toBeGreaterThanOrEqual(25);
  });

  it('differentiates style and intensity directives inside Humanizer system prompts', () => {
    const acadLight = buildHumanizerSystemPrompt('en', 'academic', 'light');
    const casualDeep = buildHumanizerSystemPrompt('en', 'casual', 'deep');
    const profBal = buildHumanizerSystemPrompt('en', 'professional', 'balanced');
    expect(acadLight).toContain('Academic');
    expect(acadLight).toContain('Light:');
    expect(casualDeep).toContain('Casual');
    expect(casualDeep).toContain('Deep:');
    expect(profBal).toContain('Professional');
    expect(profBal).toContain('Balanced:');
    expect(profBal).toContain('PRESERVE ALL FACTS');
  });
});

describe('Layer 1 · C. Grammar checker (#26–#35)', () => {
  it('returns 100 and verbatim text for clean input', () => {
    const clean = 'The team shipped release v2.4 on Tuesday morning without incidents.';
    const res = runLocalGrammar(clean, 'en', 'strict');
    expect(res.score).toBe(100);
    expect(res.issues).toEqual([]);
    expect(res.corrected_text).toBe(clean);
  });

  it('distinguishes strict vs polish mode prompts and style filtering', () => {
    expect(buildGrammarSystemPrompt('zh', 'strict')).toContain('严禁擅自改写作者的个人文风');
    expect(buildGrammarSystemPrompt('zh', 'polish')).toContain('适度优化明显翻译腔');

    const chinglish = 'I very like this idea, and I will discuss about it with teh team.';
    const strictRes = runLocalGrammar(chinglish, 'en', 'strict');
    const polishRes = runLocalGrammar(chinglish, 'en', 'polish');
    expect(strictRes.issues.some((i) => i.severity === 'style')).toBe(false);
    expect(polishRes.issues.some((i) => i.severity === 'style')).toBe(true);
    expect(polishRes.issues.some((i) => i.original.toLowerCase() === 'teh')).toBe(true);
  });

  it('flags mixed Chinese/English punctuation while protecting code and URLs', () => {
    const mixed = '你好,世界。请运行 `git reset --soft HEAD~1` 并访问 https://example.com/a,b 查看。';
    const res = runLocalGrammar(mixed, 'zh', 'strict');
    expect(res.issues.some((i) => i.category === 'punctuation')).toBe(true);
    expect(res.corrected_text).toContain('`git reset --soft HEAD~1`');
    expect(res.corrected_text).toContain('https://example.com/a,b');
    expect(getGrammarExamples('zh').length).toBeGreaterThan(0);
    expect(getGrammarExamples('en').length).toBeGreaterThan(0);
  });
});

describe('Layer 1 · D. PromptLint full conflict, syntax & cap matrix (#36–#50)', () => {
  it('detects cross-unit duration conflict (#37)', () => {
    const p = 'Give me a recipe ready under 20 minutes that requires 18-hour simmering.';
    const hints = runLocalLint(p, 'general', 'en');
    expect(hints.some((h) => h.ruleId === 'conflict-duration')).toBe(true);
    expect(extractConflictPairs(hints.map((h) => ({ ...h, quote: h.quote }))).length).toBeGreaterThan(0);
  });

  it('detects verbatim vs deep rewrite conflict (#39)', () => {
    const p = '请保持原文一字不变，同时对全文进行深度润色改写。';
    expect(runLocalLint(p, 'writing', 'zh').some((h) => h.ruleId === 'conflict-verbatim-rewrite')).toBe(true);
  });

  it('detects ban-examples vs N examples conflict (#41)', () => {
    const p = '不要举例说明餐厅推荐，但每个景点旁请举 3 个例子。';
    expect(runLocalLint(p, 'general', 'zh').some((h) => h.ruleId === 'conflict-examples')).toBe(true);
  });

  it('detects source-only vs web-search conflict (#42)', () => {
    const p = '仅依据摘要总结结论，并联网查 2026 年 12 月最新 SOTA 指标。';
    expect(runLocalLint(p, 'analysis', 'zh').some((h) => h.ruleId === 'conflict-source-web')).toBe(true);
  });

  it('detects ban-numbering vs circled/parenthesized numbers (#43)', () => {
    const p = '不要使用任何编号，但请用 ①②③④ 标出步骤。';
    expect(runLocalLint(p, 'general', 'zh').some((h) => h.ruleId === 'conflict-numbering')).toBe(true);
  });

  it('detects Chinese/English double-negation (#44)', () => {
    expect(
      runLocalLint('帮我审阅这份草稿，别只改错别字不改逻辑。', 'writing', 'zh').some(
        (h) => h.ruleId === 'double-negation'
      )
    ).toBe(true);
    expect(
      runLocalLint('Rewrite this email without making it not engaging.', 'writing', 'en').some(
        (h) => h.ruleId === 'double-negation'
      )
    ).toBe(true);
  });

  it('detects mid-prompt self-correction and strips retracted clause cleanly (#45)', () => {
    const p = '把下面内容翻译成法语，wait no 改成日语吧。';
    const hints = runLocalLint(p, 'general', 'zh');
    expect(hints.some((h) => h.ruleId === 'self-correction')).toBe(true);
    const fixed = fixAllHints(p, 'general', 'zh');
    expect(fixed.text).toContain('日语');
    expect(fixed.text.toLowerCase()).not.toContain('wait no');
    expect(fixAllHints(fixed.text, 'general', 'zh').appliedCount).toBe(0);
  });

  it('caps incomplete or constraints-only prompts at <= 48 (#46)', () => {
    const truncated = runLocalDiagnosis('把这段翻译成', 'writing', 'zh');
    expect(truncated.issues.some((i) => i.ruleId === 'incomplete-prompt')).toBe(true);
    expect(truncated.score).toBeLessThanOrEqual(48);

    const constraintsOnly = runLocalDiagnosis('别太长，用表格，禁编造', 'general', 'zh');
    expect(constraintsOnly.issues.some((i) => i.ruleId === 'incomplete-prompt')).toBe(true);
    expect(constraintsOnly.score).toBeLessThanOrEqual(48);
  });

  it('flags broken syntax tokens in real time (#47)', () => {
    expect(countSyntaxWarnings('Summarize {{user_draft} now')).toBeGreaterThanOrEqual(1);
    expect(countSyntaxWarnings('Check "unclosed string')).toBeGreaterThanOrEqual(1);
    expect(countSyntaxWarnings('```python\nprint(1)')).toBeGreaterThanOrEqual(1);
    expect(countSyntaxWarnings('Clean {{var}} with "quoted" text')).toBe(0);
  });

  it('splits classic ↔ conflict quotes into left/right Conflict Pair Cards (#50)', () => {
    const hints = runLocalLint('请简短一点写，但必须详尽包含所有细节。', 'general', 'zh');
    const pairs = extractConflictPairs(hints);
    expect(pairs.length).toBeGreaterThanOrEqual(1);
    expect(pairs[0].left.length).toBeGreaterThan(0);
    expect(pairs[0].right.length).toBeGreaterThan(0);
  });

  it('keeps clean prompts high scoring with 0 conflicts (#48)', () => {
    const cleanZh =
      '把以下新闻压成 3 条要点（每条 ≤ 25 字），仅据原文，缺处标[未说明]，禁客套开场白：\n{{news}}';
    const rZh = runLocalDiagnosis(cleanZh, 'analysis', 'zh');
    expect(rZh.score).toBeGreaterThanOrEqual(95);
    expect(rZh.issues.filter((i) => i.type === 'conflict')).toHaveLength(0);

    const cleanEn =
      'Summarize {{article}} into 3 bullets (max 20 words each). Use source only; mark gaps [not stated]; never fabricate.\nNo preamble.';
    const rEn = runLocalDiagnosis(cleanEn, 'analysis', 'en');
    expect(rEn.score).toBeGreaterThanOrEqual(95);
    expect(rEn.issues.filter((i) => i.type === 'conflict')).toHaveLength(0);
  });

  it('preserves full idempotency across conflict prompts on pass 2 (#50)', () => {
    const cases = [
      '总结这段报告，字数不超过100字，但至少得写够300字。',
      '只输出合法 JSON，不要任何解释文字，同时在 JSON 外面详细解释原因。',
      'Answer strictly in English, with a Chinese summary.',
      '不要举例，但每个章节举 3 个例子。',
      '仅依据摘要总结，并联网查最新数据。',
      '不要使用任何编号，用 ①②③ 标出。',
    ];
    for (const c of cases) {
      const p1 = fixAllHints(c, 'analysis', 'zh').text;
      const p2 = fixAllHints(p1, 'analysis', 'zh');
      expect(p2.appliedCount, c).toBe(0);
      expect(p2.text, c).toBe(p1);
    }
  });
});

describe('Layer 1 · E/F. Fact Guard & Cross-Intent (#51–#62)', () => {
  it('detects dates across ZH/EN formats and technical metrics like dB / % / ms', () => {
    const src = '2026/12/15 14:22 实测噪音 42dB，延迟 126ms，错误率 0.08%，截止 December 15, 2026。';
    const facts = extractProtectedFacts(src, src);
    expect(facts.some((f) => f.value.includes('42dB'))).toBe(true);
    expect(facts.some((f) => f.value.includes('0.08%'))).toBe(true);
    expect(facts.some((f) => f.value.includes('December 15, 2026'))).toBe(true);
    expect(facts.every((f) => f.preserved)).toBe(true);
  });

  it('routes pasted prose in PromptLint to Cleaner and pasted prompts in Cleaner to PromptLint', () => {
    const prose = '好的，没问题！下面为您起草了一封邮件，希望以上内容对您有所帮助。';
    expect(detectCrossIntent(prose, 'promptlint')?.target).toBe('cleaner');
    const prompt = '请你扮演资深架构师，帮我写一段重构方案并输出 JSON 格式，禁止编造。';
    expect(detectCrossIntent(prompt, 'cleaner')?.target).toBe('promptlint');
  });
});

describe('Layer 1 · H. BYOK / Ollama / Error Tiers / Abort (#81–#90)', () => {
  it('gates cloud endpoints without API key while allowing Ollama without key', () => {
    expect(canUseLlmConfig({ ...cloudConfig, apiKey: '' })).toBe(false);
    expect(canUseLlmConfig(cloudConfig)).toBe(true);
    expect(canUseLlmConfig(ollamaConfig)).toBe(true);
  });

  it('strips Markdown JSON fences from LLM responses and parses cleanly', async () => {
    const wrapped =
      'Sure, here is the JSON:\n```json\n{"slop_score":42,"water_ratio_label":"偏水","cleaned_text":"精简后正文。","skeleton":{"core_conclusion":"核心","key_facts":["12ms"],"assumptions_or_gaps":[]},"issues":[],"follow_up_questions":[]}\n```\nDone!';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { content: wrapped } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const res = await runCleanerLlm('好的！原文 12ms。', 'zh', 'article', cloudConfig);
    expect(res.slop_score).toBe(42);
    expect(res.cleaned_text).toBe('精简后正文。');
  });

  it('handles truncated JSON without crashing silently and differentiates 401/403/429 errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"score": 80, "issues": [' } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    await expect(runPromptLintLlm('总结 {{text}}', 'zh', 'general', cloudConfig)).rejects.toThrow();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('invalid key', { status: 401, statusText: 'Unauthorized' }))
    );
    await expect(runGrammarLlm('hello', 'en', 'strict', cloudConfig)).rejects.toThrow(/401.*Auth/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('forbidden', { status: 403, statusText: 'Forbidden' }))
    );
    await expect(runHumanizerLlm('hello', 'en', 'casual', 'light', cloudConfig)).rejects.toThrow(/403.*Auth/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('slow down', { status: 429, statusText: 'Too Many Requests' }))
    );
    await expect(runCleanerLlm('hello', 'en', 'article', cloudConfig)).rejects.toThrow(/429.*Rate limit/i);
  });

  it('cancels in-flight requests cleanly via AbortController', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        });
      })
    );
    const pending = runCleanerLlm('test text', 'en', 'article', cloudConfig, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toThrow(/abort/i);
  });

  it('builds complete web-AI handoff bundle preserving user input verbatim', () => {
    const userText = 'Summarize {{quarterly_report}} for board members in 4 bullets.';
    const bundle = buildMetaPromptBundle(userText, 'analysis', 'en');
    expect(bundle).toContain(userText);
    expect(bundle).toContain('analysis');
    expect(bundle).not.toContain('undefined');
  });
});

describe('Layer 1 · I. History FIFO cap & Markdown export (#93, #94)', () => {
  it('caps unpinned history entries at MAX_HISTORY_ITEMS (50) FIFO', () => {
    const mockStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', mockStorage);

    expect(MAX_HISTORY_ITEMS).toBe(50);
    const entries: HistoryEntry[] = Array.from({ length: 65 }, (_, i) => ({
      id: `h-${i}`,
      module: 'cleaner',
      timestamp: 1000 + i,
      title: `Item ${i}`,
      language: 'zh',
      engine: 'local',
      primaryMetric: 50,
      inputText: `text ${i}`,
    }));
    saveHistory(entries);
    const loaded = loadHistory();
    expect(loaded).toHaveLength(50);
    expect(loaded[0].id).toBe('h-0');
    expect(loaded[49].id).toBe('h-49');
  });

  it('generates readable bilingual Markdown reports for Cleaner and PromptLint', () => {
    const orig = '好的！昨日延迟从 420ms 降到 265ms。\n\n希望这对你有帮助！';
    const clRes = runLocalCleaner(orig, 'zh', { mode: 'article' });
    const clMd = generateCleanerMarkdown(orig, clRes, 'zh');
    expect(clMd).toContain('# AntiSlop Studio · 去噪报告');
    expect(clMd).toContain('265ms');

    const plOrig = '帮我总结 {{doc}}，尽量详细一点。';
    const plRes = runLocalDiagnosis(plOrig, 'analysis', 'zh');
    const plMd = generatePromptLintMarkdown(plOrig, 'analysis', plRes, 'zh');
    expect(plMd).toContain('# AntiSlop Studio · 提示词优化报告');
    expect(plMd).toContain('{{doc}}');
  });
});
