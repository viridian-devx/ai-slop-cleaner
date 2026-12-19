import { describe, expect, it } from 'vitest';
import {
  parseCleanerJson,
  parseGrammarJson,
  parseHumanizerJson,
} from '../src/core/jsonParser';

describe('jsonParser (all 3 modules)', () => {
  it('parses fenced cleaner JSON cleanly', () => {
    const raw = `\`\`\`json\n{"slop_score":72,"water_ratio_label":"Noise","cleaned_text":"Clean prose.","skeleton":{"core_conclusion":"Ok","key_facts":["12%"],"assumptions_or_gaps":[]},"issues":[{"category":"empty_claim","severity":2,"quote":"synergy","reason":"Vague"}]}\n\`\`\``;
    const res = parseCleanerJson(raw, 'en');
    expect(res.slop_score).toBe(72);
    expect(res.cleaned_text).toBe('Clean prose.');
  });

  it('strips <think> tags and repairs trailing commas for humanizer JSON', () => {
    const raw = `<think>thinking {bad}</think>\n{"rewritten_text":"Short sentence. Then longer context.","changes_summary":["Varied cadence",],"preserved_facts_note":"Kept all numbers.",}`;
    const res = parseHumanizerJson(raw, 'en');
    expect(res.rewritten_text).toContain('Short sentence.');
    expect(res.changes_summary).toEqual(['Varied cadence']);
  });

  it('parses grammar JSON with strict severity normalization', () => {
    const raw = `{"score":120,"summary":"1 error","corrected_text":"Fixed text.","issues":[{"severity":"error","category":"spelling_typo","original":"teh","corrected":"the","explanation":"Typo"}]}`;
    const res = parseGrammarJson(raw, 'en', 'teh');
    expect(res.score).toBe(100);
    expect(res.issues[0].severity).toBe('error');
  });
});
