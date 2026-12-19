import { describe, expect, it } from 'vitest';
import { BUILTIN_EXAMPLES, getExamplesByLang } from '../src/core/examples';

describe('examples integrity', () => {
  it('provides 4 Chinese and 4 English built-in demos', () => {
    expect(getExamplesByLang('zh')).toHaveLength(4);
    expect(getExamplesByLang('en')).toHaveLength(4);
    expect(BUILTIN_EXAMPLES).toHaveLength(8);
  });

  it('has valid scores, non-empty skeletons, and locatable issues', () => {
    for (const ex of BUILTIN_EXAMPLES) {
      expect(ex.result.slop_score).toBeGreaterThanOrEqual(0);
      expect(ex.result.slop_score).toBeLessThanOrEqual(100);
      expect(ex.result.cleaned_text.length).toBeGreaterThan(0);
      expect(ex.result.skeleton.core_conclusion.length).toBeGreaterThan(0);
      expect(ex.result.issues.length).toBeGreaterThan(0);
      expect(ex.result.category_breakdown).toBeDefined();
      expect(ex.result.metrics_before).toBeDefined();
      expect(ex.result.metrics_after).toBeDefined();
    }
  });
});
