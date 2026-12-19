import { describe, expect, it } from 'vitest';
import { runLocalCleaner } from '../src/core/localCleaner';
import { runLocalHumanizer } from '../src/core/localHumanizer';
import { runLocalGrammar } from '../src/core/localGrammar';

describe('General-purpose 10-persona bilingual scenarios', () => {
  it('Persona 1: Chinese & English customer-service / email boilerplate', () => {
    const zhMail =
      '非常感谢您的耐心等待！给您带来不便深表歉意。订单 #A1042 已于今天上午 10 点重新发出，预计 48 小时内送达。祝您生活愉快！';
    const zhRes = runLocalCleaner(zhMail, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('#A1042');
    expect(zhRes.cleaned_text).toContain('48 小时');
    expect(zhRes.cleaned_text).not.toContain('祝您生活愉快');
    expect(zhRes.cleaned_text).not.toContain('深表歉意');

    const enMail =
      'Hope this email finds you well! Thank you for reaching out. We apologize for any inconvenience this may have caused. Invoice #908 was refunded ($49.00) this morning and will appear within 3 business days.';
    const enRes = runLocalCleaner(enMail, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('#908');
    expect(enRes.cleaned_text).toContain('$49.00');
    expect(enRes.cleaned_text).not.toContain('finds you well');
    expect(enRes.cleaned_text).not.toContain('apologize for any inconvenience');
  });

  it('Persona 2: Chinese & English academic essay padding', () => {
    const zhAcad =
      '随着社会的发展和时代的进步，我们不难发现，实验组准确率从 78% 升至 91%。毋庸置疑的是，样本量为 1,200 例。';
    const zhRes = runLocalCleaner(zhAcad, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('78%');
    expect(zhRes.cleaned_text).toContain('91%');
    expect(zhRes.cleaned_text).not.toContain('随着社会的发展和时代的进步');

    const enAcad =
      'Since the dawn of time, it is widely acknowledged that cooling helps servers. In order to cut downtime, due to the fact that fans fail, we added redundancy across 4 racks on a daily basis.';
    const enRes = runLocalCleaner(enAcad, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('To cut downtime');
    expect(enRes.cleaned_text).toContain('because fans fail');
    expect(enRes.cleaned_text).toContain('daily');
    expect(enRes.cleaned_text).not.toContain('Since the dawn of time');
  });

  it('Persona 3: Chinese Xiaohongshu / social-media hype & English LinkedIn bait', () => {
    const zhSoc =
      '家人们谁懂啊！话不多说，直接上干货：每天提前 15 分钟写完当天清单能减少一半返工。建议先点赞收藏，关注不迷路！';
    const zhRes = runLocalCleaner(zhSoc, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('15 分钟');
    expect(zhRes.cleaned_text).not.toContain('家人们谁懂啊');
    expect(zhRes.cleaned_text).not.toContain('关注不迷路');

    const enSoc =
      'Hot take: shipping smaller PRs cuts review wait time by 60%. Let that sink in. Read that again. Drop a comment below!';
    const enRes = runLocalCleaner(enSoc, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('60%');
    expect(enRes.cleaned_text).not.toContain('Let that sink in');
    expect(enRes.cleaned_text).not.toContain('Drop a comment below');
  });

  it('Persona 4: Chatbot dialog & knowledge-cutoff artifacts', () => {
    const zhBot =
      '好的，我明白你的意思！根据目前公开的信息，SQLite 单库适合多数中小桌面应用。如果你希望我进一步写示例随时告诉我？';
    const zhRes = runLocalCleaner(zhBot, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('SQLite');
    expect(zhRes.cleaned_text).not.toContain('我明白你的意思');
    expect(zhRes.cleaned_text).not.toContain('如果你希望我进一步');

    const enBot =
      "Sure thing! That's a very insightful observation. As of my last knowledge update, HTTP/3 runs over QUIC. Let me know if you'd like me to expand on that.";
    const enRes = runLocalCleaner(enBot, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('HTTP/3 runs over QUIC');
    expect(enRes.cleaned_text).not.toContain('Sure thing');
    expect(enRes.cleaned_text).not.toContain('knowledge update');
  });

  it('Persona 5: Workplace meeting rambling & generic marketing hype', () => {
    const zhWork =
      '先说一下背景，本周整体来看比较顺利，做好相关工作，进一步提升效率。重磅推出行业领先的一站式解决方案，预计 Q2 节省 18% 云账单。';
    const zhRes = runLocalCleaner(zhWork, 'zh', { mode: 'article' });
    expect(zhRes.cleaned_text).toContain('18%');
    expect(zhRes.issues.some((i) => i.quote.includes('重磅推出') || i.quote.includes('行业领先'))).toBe(true);

    const enWork =
      'We are thrilled to announce our industry-leading, turnkey solution. We reduced cold start from 2.4s to 0.7s. At this point in time, a large number of teams can deploy in the near future.';
    const enRes = runLocalCleaner(enWork, 'en', { mode: 'article' });
    expect(enRes.cleaned_text).toContain('0.7s');
    expect(enRes.cleaned_text).toContain('Now, many teams');
    expect(enRes.cleaned_text).toContain('many teams');
    expect(enRes.cleaned_text).toContain('soon');
  });

  it('Persona 6: English wordy academic Humanizer tightening', () => {
    const en =
      'It is widely acknowledged that due to the fact that sensors drift, teams take into consideration calibration on a daily basis. There is no denying that automated tests have the ability to catch regressions.';
    const hm = runLocalHumanizer(en, 'en', 'academic', 'balanced');
    expect(hm.rewritten_text).toContain('Because sensors drift');
    expect(hm.rewritten_text).toContain('consider');
    expect(hm.rewritten_text).toContain('daily');
    expect(hm.rewritten_text).toContain('can catch');
    expect(hm.metrics_after!.ai_risk_score).toBeLessThan(hm.metrics_before!.ai_risk_score);
  });

  it('Persona 7: Chinese real-world typos & valid reduplication protection', () => {
    const typos = '帐单里有错误，我决对不是故意烦燥，这批水蒸汽和幅射数据以致于今天才整理完。';
    const res = runLocalGrammar(typos, 'zh', 'strict');
    expect(res.corrected_text).toContain('账单');
    expect(res.corrected_text).toContain('绝对');
    expect(res.corrected_text).toContain('烦躁');
    expect(res.corrected_text).toContain('水蒸气');
    expect(res.corrected_text).toContain('辐射');
    expect(res.corrected_text).toContain('以至于');

    // Legitimate Chinese reduplications must NOT be flagged!
    const validRedup = '她慢慢走过去，轻轻推开门，想看看里面刚刚整理好的文档。';
    expect(runLocalGrammar(validRedup, 'zh', 'strict').issues).toHaveLength(0);
  });

  it('Persona 8: English ESL contractions, uncountables, redundant pairs & Jony Ive safety', () => {
    const esl =
      'i dont know why ive recieved so many feedbacks and informations, we should return back and explain me this more better. Jony Ive designed it on it\'s own. Your welcome.';
    const res = runLocalGrammar(esl, 'en', 'strict');
    expect(res.corrected_text).toContain("don't");
    expect(res.corrected_text).toContain("I've");
    expect(res.corrected_text).toContain('feedback');
    expect(res.corrected_text).toContain('information');
    expect(res.corrected_text).toContain('return');
    expect(res.corrected_text).not.toContain('return back');
    expect(res.corrected_text).toContain('explain to me');
    expect(res.corrected_text).toContain('better');
    expect(res.corrected_text).not.toContain('more better');
    expect(res.corrected_text).toContain('its own');
    expect(res.corrected_text).toContain("you're welcome".toLowerCase().replace(/^y/, res.corrected_text.includes("You're welcome") ? 'Y' : 'y'));
    // Valid surname "Ive" and valid word "ill" / "ID" stay untouched!
    expect(res.corrected_text).toContain('Jony Ive');

    const validWords = 'She felt ill yesterday and showed her ID at the clinic.';
    expect(runLocalGrammar(validWords, 'en', 'strict').issues).toHaveLength(0);
  });
});
