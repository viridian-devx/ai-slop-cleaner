import { describe, expect, it } from 'vitest';
import {
  getCleanerExamples,
  getGrammarExamples,
  getHumanizerExamples,
} from '../src/core/examples';

describe('examples integrity (all 3 modules)', () => {
  it('provides 2 ZH + 2 EN demos per module (12 total)', () => {
    expect(getCleanerExamples('zh')).toHaveLength(2);
    expect(getCleanerExamples('en')).toHaveLength(2);
    expect(getHumanizerExamples('zh')).toHaveLength(2);
    expect(getHumanizerExamples('en')).toHaveLength(2);
    expect(getGrammarExamples('zh')).toHaveLength(2);
    expect(getGrammarExamples('en')).toHaveLength(2);
  });

  it('ensures default Cleaner article demos contain NO bullet lists or markdown headings', () => {
    for (const ex of [...getCleanerExamples('zh'), ...getCleanerExamples('en')]) {
      expect(ex.mode).toBe('article');
      expect(ex.result.cleaned_text).not.toMatch(/^\s*[-*•]\s/m);
      expect(ex.result.cleaned_text).not.toMatch(/^##\s/m);
    }
  });

  it('computes real before/after metrics on Humanizer demos', () => {
    for (const ex of [...getHumanizerExamples('zh'), ...getHumanizerExamples('en')]) {
      expect(ex.result.metrics_before).toBeDefined();
      expect(ex.result.metrics_after).toBeDefined();
      expect(ex.result.metrics_after!.ai_risk_score).toBeLessThan(
        ex.result.metrics_before!.ai_risk_score
      );
    }
  });
});
