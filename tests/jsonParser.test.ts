import { describe, expect, it } from 'vitest';
import { parseCleanerJson } from '../src/core/jsonParser';

describe('parseCleanerJson', () => {
  it('parses markdown fenced JSON cleanly', () => {
    const raw = `Sure! Here is the JSON:\n\`\`\`json\n{\n  "slop_score": 78,\n  "water_ratio_label": "High Noise",\n  "cleaned_text": "Cut latency to 80ms.",\n  "skeleton": {\n    "core_conclusion": "Latency dropped.",\n    "key_facts": ["80ms latency"],\n    "assumptions_or_gaps": []\n  },\n  "issues": [\n    { "category": "empty_claim", "severity": 3, "quote": "game-changer", "reason": "No data" }\n  ]\n}\n\`\`\``;
    const res = parseCleanerJson(raw, 'en');
    expect(res.slop_score).toBe(78);
    expect(res.cleaned_text).toBe('Cut latency to 80ms.');
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0].category).toBe('empty_claim');
  });

  it('strips <think> reasoning tags and repairs trailing commas', () => {
    const raw = `<think>Let me analyze the fluff carefully... {not real json}</think>
{
  "slop_score": 140,
  "water_ratio_label": "极水",
  "cleaned_text": "核心数字：12%。",
  "skeleton": {
    "core_conclusion": "占比 12%",
    "key_facts": ["12%",],
    "assumptions_or_gaps": ["缺样本量",],
  },
  "issues": [
    { "category": "unknown_cat", "severity": 9, "quote": "赋能", "reason": "黑话", },
  ],
}`;
    const res = parseCleanerJson(raw, 'zh');
    expect(res.slop_score).toBe(100); // clamped
    expect(res.skeleton.key_facts).toEqual(['12%']);
    expect(res.issues[0].category).toBe('empty_claim'); // normalized fallback
    expect(res.issues[0].severity).toBe(3); // clamped
  });

  it('throws readable error on non-JSON gibberish', () => {
    expect(() => parseCleanerJson('Sorry I cannot do that.', 'en')).toThrow(/valid JSON/i);
    expect(() => parseCleanerJson('抱歉，无法处理。', 'zh')).toThrow(/合法 JSON/);
  });
});
