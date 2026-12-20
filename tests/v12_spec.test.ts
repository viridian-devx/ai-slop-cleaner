import { describe, expect, it } from 'vitest';
import { extractProtectedFacts } from '../src/core/factGuard';
import { detectCrossIntent } from '../src/core/intentDetector';
import { runLocalCleaner } from '../src/core/localCleaner';
import { CONSTRAINT_CHIPS, toggleConstraintChip } from '../src/core/promptlint/fixer';
import {
  buildRedPenEdits,
  snapToCodePointBoundary,
  synthesizeCleanedText,
} from '../src/core/redPen';
import { en } from '../src/i18n/en';
import { zh } from '../src/i18n/zh';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('v1.2 Offset-based Red-Pen synthesis engine', () => {
  it('restores a single deleted edit cleanly without shifting adjacent edits', () => {
    const orig = '好的！这是一个很好的问题！\n\n昨日延迟从 420ms 降到 265ms。\n\n希望这能帮到你！';
    const res = runLocalCleaner(orig, 'zh', { mode: 'article' });
    const edits = buildRedPenEdits(orig, res.cleaned_text, res.issues, 'zh');
    const delEdits = edits.filter((e) => e.kind === 'delete' || e.kind === 'replace');
    expect(delEdits.length).toBeGreaterThanOrEqual(2);

    // Reject only the last edit (keep closing framing, keep opening cut)
    const lastId = delEdits[delEdits.length - 1].id;
    const restored = synthesizeCleanedText(orig, edits, new Set([lastId]));
    expect(restored).toContain('420ms');
    expect(restored).toContain('265ms');
    expect(restored).toContain(delEdits[delEdits.length - 1].original.trim());
    // Re-applying with empty rejected set returns exact initial output
    const reset = synthesizeCleanedText(orig, edits, new Set());
    expect(reset).toBe(res.cleaned_text);
  });

  it('never alters text for warn-only edits and preserves Emoji surrogate pairs', () => {
    const orig = '🚀✨👨‍👩‍👧‍👦🔥 好的！延迟降到 12ms。';
    const edits = buildRedPenEdits(orig, '🚀✨👨‍👩‍👧‍👦🔥 延迟降到 12ms。', [
      {
        id: 'w1',
        category: 'empty_claim',
        severity: 2,
        quote: '12ms',
        reason: 'note only',
      },
    ], 'zh');
    const warnOnly = edits.filter((e) => e.kind === 'warn');
    expect(warnOnly.length).toBeGreaterThanOrEqual(1);
    const out = synthesizeCleanedText(orig, warnOnly, new Set());
    expect(out).toBe(orig);

    // Mid-surrogate index must snap cleanly without corrupting 🚀
    const highSurrogateIdx = 1; // inside 🚀 (UTF-16 len 2)
    expect(snapToCodePointBoundary(orig, highSurrogateIdx, 'left')).toBe(0);
    expect(snapToCodePointBoundary(orig, highSurrogateIdx, 'right')).toBe(2);
    expect(out).not.toContain('\uFFFD');
  });

  it('preserves Python indentation inside fenced code blocks during seam cleanup', () => {
    const orig = '好的！\n```python\ndef fn():\n    return 1\n```\n正文保留。';
    const edits = buildRedPenEdits(orig, '```python\ndef fn():\n    return 1\n```\n正文保留。', [], 'zh');
    const out = synthesizeCleanedText(orig, edits, new Set());
    expect(out).toContain('    return 1');
  });
});

describe('v1.2 Shared Fact Guard normalization', () => {
  it('extracts currency, percentages, dates, IDs, emails, URLs, and code spans', () => {
    const orig =
      '截至 2026年12月18日，订单 #ORD-98214（¥1,299.00，Invoice #4082，$4,850）增长 18.4%，延迟 126ms，p < 0.01，v2.4，联系 ap@northwind.io，见 https://api.example.com/v2/items?env=dev&limit=20 与 `git reset --soft HEAD~1`。';
    const facts = extractProtectedFacts(orig, orig);
    expect(facts.length).toBeGreaterThanOrEqual(10);
    expect(facts.every((f) => f.preserved)).toBe(true);
    expect(facts.some((f) => f.value.includes('limit=20'))).toBe(true);
    expect(facts.some((f) => f.value.includes('#ORD-98214'))).toBe(true);
    expect(facts.some((f) => f.value.includes('ap@northwind.io'))).toBe(true);
  });

  it('accepts thousands-comma equivalence while rejecting numeric/unit/query changes', () => {
    const orig = '注册 14,280 人，增长 18.4%，见 https://example.com/?env=dev&limit=20。';
    const commaEquiv = '注册 14280 人，增长 18.4%，见 https://example.com/?env=dev&limit=20。';
    expect(extractProtectedFacts(orig, commaEquiv).every((f) => f.preserved)).toBe(true);

    const badNum = '注册 14,280 人，增长 18.5%，见 https://example.com/?env=dev。';
    const checked = extractProtectedFacts(orig, badNum);
    expect(checked.some((f) => !f.preserved && f.value.includes('18.4%'))).toBe(true);
    expect(checked.some((f) => !f.preserved && f.value.includes('limit=20'))).toBe(true);

    // Pure unit drop (18.4% -> 18.4)
    const unitDrop = '注册 14,280 人，增长 18.4，见 https://example.com/?env=dev&limit=20。';
    expect(extractProtectedFacts(orig, unitDrop).some((f) => !f.preserved && f.value === '18.4%')).toBe(true);
  });

  it('returns empty array for lyrical prose with no verifiable facts', () => {
    expect(extractProtectedFacts('风吹过窗台，树影轻轻晃动。', '风吹过窗台。')).toEqual([]);
  });
});

describe('v1.2 Guardrails, cross-intent, i18n parity, XSS & performance', () => {
  it('ensures Guardrail chip toggle is idempotent and short inputs stay quiet', () => {
    const chip = CONSTRAINT_CHIPS.find((c) => c.id === 'no-hallucination')!;
    const s1 = toggleConstraintChip('总结文章。', chip, 'zh');
    const s2 = toggleConstraintChip(s1, chip, 'zh');
    const s3 = toggleConstraintChip(s2, chip, 'zh');
    expect(s3).toBe(s1);
    expect((s3.match(/禁编造/g) ?? []).length).toBe(1);

    expect(detectCrossIntent('测试', 'cleaner')).toBeNull();
    expect(detectCrossIntent('hello world', 'promptlint')).toBeNull();
  });

  it('maintains 100% key parity between zh.ts and en.ts', () => {
    expect(collectKeys(zh)).toEqual(collectKeys(en));
  });

  it('has zero dangerouslySetInnerHTML usage anywhere in src/', () => {
    const modules = import.meta.glob('../src/**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(modules).length).toBeGreaterThan(10);
    for (const [file, content] of Object.entries(modules)) {
      expect(content, file).not.toContain('dangerouslySetInnerHTML');
    }
  });

  it('processes 20,000-char mixed text fast without ReDoS', () => {
    const huge =
      '值得注意的是，我们在不断推进各项核心工作，P99 延迟从 420ms 降至 126ms。In today\'s fast-paced world, latency dropped 18.4%. "unclosed quote ';
    const payload = huge.repeat(Math.ceil(20000 / huge.length)).slice(0, 20000);
    const start = performance.now();
    const res = runLocalCleaner(payload, 'zh', { mode: 'article' });
    const elapsed = performance.now() - start;
    expect(res.cleaned_text.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(2000);
  });
});
