import { describe, expect, it } from 'vitest';
import { analyzeTextLocal, splitSentencesSafe } from '../src/core/analyzer';
import { runLocalHumanizer } from '../src/core/localHumanizer';

describe('analyzer & localHumanizer', () => {
  it('protects abbreviations and decimals during English sentence splitting', () => {
    const text = 'Dr. Smith tested v2.1 on U.S. servers (e.g. Oregon). Latency fell to 3.4ms. Next step is rollout.';
    const sents = splitSentencesSafe(text, 'en');
    expect(sents).toHaveLength(3);
  });

  it('flags uniform sentences and AI markers with a higher heuristic risk score', () => {
    const robotic =
      'Furthermore, recent research delves into the comprehensive landscape of AI systems. Moreover, models leverage seamless pipelines to foster pivotal outcomes. Additionally, teams underscore holistic strategies across the realm. In conclusion, this paradigm plays a crucial role overall.';
    const natural =
      'Speed matters. When we moved parsing to a worker thread last Tuesday, the main UI finally stopped stuttering on 4MB notes. Even old laptops feel fine now.';

    const mRobot = analyzeTextLocal(robotic, 'en');
    const mHuman = analyzeTextLocal(natural, 'en');

    expect(mRobot.flagged_words.length).toBeGreaterThanOrEqual(6);
    expect(mRobot.ai_risk_score).toBeGreaterThan(mHuman.ai_risk_score);
  });

  it('lowers heuristic risk score after local humanizing', () => {
    const zh =
      '值得注意的是，本次活动取得了显著效果。此外，设计团队提供了有力支持。总而言之，我们将在下阶段深入探讨性能优化方案，全面赋能后续生态建设。';
    const res = runLocalHumanizer(zh, 'zh', 'professional', 'balanced');

    expect(res.metrics_before && res.metrics_after).toBeTruthy();
    expect(res.metrics_after!.ai_risk_score).toBeLessThan(res.metrics_before!.ai_risk_score);
    expect(res.rewritten_text).not.toContain('值得注意的是');
    expect(res.rewritten_text).not.toContain('总而言之');
  });
});
