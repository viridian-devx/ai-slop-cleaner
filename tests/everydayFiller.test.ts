import { describe, expect, it } from 'vitest';
import { runLocalCleaner } from '../src/core/localCleaner';

describe('Everyday conversational filler & truisms', () => {
  it('distills the user screenshot rambling paragraph while preserving concrete scenes as smooth prose', () => {
    const input =
      '窗外风把树枝吹得轻轻晃着，其实也就是普通的夜里，没什么特别的事要发生。桌上放着半杯凉掉的水，放久了口感平平，不喝也没关系，喝一口也不会怎么样。时间就这么慢慢往前走，一分一秒都在走，你盯着看的时候会觉得它慢，不去留意，转眼就滑过去了。偶尔脑子里会冒出来些零散的念头，飘一会儿也就散了，不用抓住，也不用刻意去想明白。';
    const res = runLocalCleaner(input, 'zh', { mode: 'article' });

    // Must recognize substantial filler instead of calling it "10 · 高密度干货"!
    expect(res.slop_score).toBeGreaterThanOrEqual(50);
    expect(res.issues.length).toBeGreaterThanOrEqual(5);
    expect(res.water_ratio_label).not.toContain('高密度干货');

    // Must keep every concrete visual scene cleanly as flowing prose (no bullets!)
    expect(res.cleaned_text).toContain('窗外风把树枝吹得轻轻晃着');
    expect(res.cleaned_text).toContain('桌上放着半杯凉掉的水');
    expect(res.cleaned_text).toContain('时间慢慢往前走');
    expect(res.cleaned_text).toContain('零散的念头');
    expect(res.cleaned_text).not.toMatch(/^\s*[-*•]\s/m);

    // Must strip the everyday fluff clauses cleanly
    expect(res.cleaned_text).not.toContain('没什么特别的事要发生');
    expect(res.cleaned_text).not.toContain('不喝也没关系');
    expect(res.cleaned_text).not.toContain('一分一秒都在走');
    expect(res.cleaned_text).not.toContain('不用抓住');
    expect(res.cleaned_text.length).toBeLessThan(input.length * 0.55);
  });

  it('catches Chinese meeting small-talk and "正确的废话" symmetry', () => {
    const meeting =
      '今天开会主要就是聊了一下接下来的计划，也没定下特别具体的东西，大家各自说了说自己的想法，觉得好像都挺有道理的，反正到时候再看情况吧，差不多就这样。';
    const res1 = runLocalCleaner(meeting, 'zh', { mode: 'article' });
    expect(res1.slop_score).toBeGreaterThanOrEqual(45);
    expect(res1.issues.length).toBeGreaterThanOrEqual(4);

    const truism =
      '我觉得这件事吧，怎么说呢，说简单也简单，说复杂也复杂。如果你认真去做，可能会做得更好；如果你不怎么上心，效果可能就不太理想。就是这么个道理，你细品。';
    const res2 = runLocalCleaner(truism, 'zh', { mode: 'article' });
    expect(res2.slop_score).toBeGreaterThanOrEqual(45);
    expect(res2.issues.length).toBeGreaterThanOrEqual(3);
  });

  it('catches English everyday conversational rambling while keeping concrete imagery', () => {
    const enInput =
      "To be completely honest, it's just a normal Tuesday evening and nothing special is going on. There's a half-empty mug of cold coffee on the desk — it tastes pretty flat now, so drinking it or not drinking it doesn't really matter either way. Time keeps moving forward, second by second; it feels slow if you stare at it, yet slips by if you don't pay attention. Random thoughts pop up now and then, and there's no need to hold onto them or figure them out.";
    const res = runLocalCleaner(enInput, 'en', { mode: 'article' });

    expect(res.slop_score).toBeGreaterThanOrEqual(50);
    expect(res.cleaned_text).toContain('half-empty mug of cold coffee');
    expect(res.cleaned_text).not.toContain('nothing special is going on');
    expect(res.cleaned_text).not.toContain('second by second');
    expect(res.cleaned_text).not.toContain('no need to hold onto them');
  });

  it('does NOT over-flag crisp factual Chinese or English prose', () => {
    const crispZh = '昨天下午 3 点，我去了书店买了两本技术书，总共花了 86 元，回家看了 40 页。';
    const resZh = runLocalCleaner(crispZh, 'zh', { mode: 'article' });
    expect(resZh.slop_score).toBeLessThan(20);
    expect(resZh.cleaned_text).toBe(crispZh);

    const crispEn = 'We deployed v2.4 on Tuesday at 14:00 UTC. Error rate fell from 1.8% to 0.2%.';
    const resEn = runLocalCleaner(crispEn, 'en', { mode: 'article' });
    expect(resEn.slop_score).toBeLessThan(20);
    expect(resEn.cleaned_text).toBe(crispEn);
  });
});
