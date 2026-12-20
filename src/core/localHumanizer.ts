import { Intensity, Language, RewriteResult, RewriteStyle } from './types';
import { analyzeTextLocal, splitSentencesSafe } from './analyzer';
import { hasProtectedToken, maskProtectedRegions } from './protect';

interface ReplacementRule {
  pattern: RegExp;
  replace: string;
  label: string;
  minIntensity?: Intensity;
}

const RANK: Record<Intensity, number> = { light: 1, balanced: 2, deep: 3 };

function getZhRules(style: RewriteStyle): ReplacementRule[] {
  const casual = style === 'casual';
  const academic = style === 'academic';
  return [
    { pattern: /值得注意的是[，,]?/g, replace: '', label: '移除「值得注意的是」' },
    { pattern: /总而言之[，,]?/g, replace: '', label: '移除「总而言之」' },
    { pattern: /综上所述[，,]?/g, replace: academic ? '综上，' : '', label: '压缩「综上所述」' },
    { pattern: /不可否认的是[，,]?/g, replace: '', label: '移除「不可否认的是」' },
    { pattern: /此外[，,]?/g, replace: casual ? '还有，' : '另外，', label: '替换高频词「此外」' },
    { pattern: /不仅如此[，,]?/g, replace: '', label: '去掉「不仅如此」' },
    { pattern: /更重要的是[，,]?/g, replace: casual ? '更关键的是，' : '', label: '精简「更重要的是」' },
    { pattern: /与此同时[，,]?/g, replace: '同时，', label: '简化「与此同时」' },
    { pattern: /发挥了重要作用/g, replace: academic ? '产生明显影响' : '很关键', label: '替换「发挥了重要作用」' },
    { pattern: /提供有力支持/g, replace: academic ? '提供支撑' : '帮上忙', label: '替换「提供有力支持」' },
    { pattern: /深入探讨/g, replace: academic ? '讨论' : '拆解', label: '替换「深入探讨」' },
    { pattern: /至关重要/g, replace: academic ? '关键' : '很重要', label: '弱化夸张词「至关重要」' },
    { pattern: /显著(?:提升|提高|改善)/g, replace: academic ? '明显提升' : '拉高了不少', label: '弱化空泛「显著提升」' },
    { pattern: /赋能/g, replace: '支持', label: '替换黑话「赋能」' },
    { pattern: /生态(?:体系|系统)?/g, replace: '环境', label: '替换抽象词「生态」', minIntensity: 'balanced' },
    { pattern: /全方位(?:的|地)?/g, replace: '', label: '移除「全方位」', minIntensity: 'balanced' },
    { pattern: /归根结底[，,]?/g, replace: '', label: '移除「归根结底」', minIntensity: 'balanced' },
    { pattern: /——/g, replace: '，', label: '减少破折号强调', minIntensity: 'balanced' },
    { pattern: /然而[，,]?/g, replace: casual ? '不过，' : '但', label: '柔和化「然而」', minIntensity: 'balanced' },
    { pattern: /是一把双刃剑/g, replace: '既有收益也有代价', label: '替换陈词滥调「双刃剑」', minIntensity: 'light' },
    { pattern: /换句话说[，,]?/g, replace: '也就是说，', label: '自然化「换句话说」', minIntensity: 'deep' },
    { pattern: /由此不难看出[，,]?|我们不难发现[，,]?/g, replace: '', label: '移除「不难发现/不难看出」' },
    { pattern: /从本质上讲[，,]?|从某种意义上(?:说|讲)?[，,]?/g, replace: '', label: '精简抽象起手词' },
    { pattern: /扮演着举足轻重的角色/g, replace: academic ? '占重要地位' : '很关键', label: '替换「举足轻重的角色」' },
    { pattern: /提供了(?:新的|全新的)思路/g, replace: '提供了参考', label: '简化「提供了新的思路」', minIntensity: 'balanced' },
    { pattern: /在很大程度上/g, replace: '很大程度', label: '精简「在很大程度上」', minIntensity: 'balanced' },
    { pattern: /显得尤为重要/g, replace: '很关键', label: '简化「显得尤为重要」', minIntensity: 'balanced' },
    { pattern: /随着社会的发展和时代的进步[，,]?/g, replace: '', label: '移除八股开场', minIntensity: 'light' },
  ];
}

function getEnRules(style: RewriteStyle): ReplacementRule[] {
  const casual = style === 'casual';
  const academic = style === 'academic';
  return [
    { pattern: /\bIt(?:'s| is) (?:worth|important) (?:to note|noting) that\s*/gi, replace: '', label: 'Removed "it is worth noting that"' },
    { pattern: /\bFurthermore,\s*/gi, replace: casual ? 'Also, ' : '', label: 'Replaced "Furthermore"' },
    { pattern: /\bMoreover,\s*/gi, replace: casual ? 'Plus, ' : 'Still, ', label: 'Replaced "Moreover"' },
    { pattern: /\bAdditionally,\s*/gi, replace: '', label: 'Removed stacked "Additionally"' },
    { pattern: /\bIn conclusion,\s*/gi, replace: '', label: 'Removed "In conclusion"' },
    { pattern: /\bUltimately,\s*/gi, replace: '', label: 'Removed "Ultimately"', minIntensity: 'balanced' },
    { pattern: /\bdelv(?:e|es|ed|ing)(?: deeper)? into\b/gi, replace: academic ? 'examine' : 'look at', label: 'Replaced "delve into"' },
    { pattern: /\bunderscor(?:e|es|ed|ing)\b/gi, replace: academic ? 'show' : 'highlight', label: 'Replaced "underscore"' },
    { pattern: /\bleverag(?:e|es|ed|ing)\b/gi, replace: 'use', label: 'Replaced "leverage" with "use"' },
    { pattern: /\bpivotal\b/gi, replace: academic ? 'central' : 'key', label: 'Replaced "pivotal"' },
    { pattern: /\bcomprehensive\b/gi, replace: academic ? 'detailed' : 'full', label: 'Replaced "comprehensive"', minIntensity: 'balanced' },
    { pattern: /\bfoster(?:s|ed|ing)?\b/gi, replace: academic ? 'encourage' : 'build', label: 'Replaced "foster"' },
    { pattern: /\btapestry of\s*/gi, replace: 'mix of ', label: 'Removed "tapestry of"' },
    { pattern: /\bin the realm of\s+/gi, replace: 'in ', label: 'Simplified "in the realm of"' },
    { pattern: /\bseamless(?:ly)?\b/gi, replace: 'smooth', label: 'Softened "seamless"' },
    { pattern: /\bin order to\b/gi, replace: 'to', label: 'Tightened "in order to"' },
    { pattern: /\butiliz(?:e|es|ed|ing)\b/gi, replace: 'use', label: 'Replaced "utilize" with "use"' },
    { pattern: /\bplay(?:s|ed|ing)? a (?:crucial|vital|key|important|significant) role in\b/gi, replace: 'shapes', label: 'Replaced passive cliché "plays a crucial role"', minIntensity: 'balanced' },
    { pattern: /\b(?:due|owing) to the fact that\b/gi, replace: 'because', label: 'Tightened "due to the fact that"' },
    { pattern: /\b(?:in spite of|despite) the fact that\b/gi, replace: 'although', label: 'Tightened "despite the fact that"' },
    { pattern: /\bat this point in time\b/gi, replace: 'now', label: 'Replaced "at this point in time"' },
    { pattern: /\bin the event that\b/gi, replace: 'if', label: 'Replaced "in the event that"' },
    { pattern: /\bon a daily basis\b/gi, replace: 'daily', label: 'Replaced "on a daily basis"' },
    { pattern: /\ba large number of\b/gi, replace: 'many', label: 'Replaced "a large number of"' },
    { pattern: /\btake into consideration\b/gi, replace: 'consider', label: 'Tightened "take into consideration"' },
    { pattern: /\b(?:has|have) the ability to\b/gi, replace: 'can', label: 'Tightened "has/have the ability to"' },
    { pattern: /\bcome to a conclusion\b/gi, replace: 'conclude', label: 'Tightened "come to a conclusion"' },
    { pattern: /\bit is widely acknowledged that\s*/gi, replace: '', label: 'Removed "it is widely acknowledged that"' },
    { pattern: /\bthere is no denying that\s*/gi, replace: '', label: 'Removed "there is no denying that"' },
    { pattern: /\s*—\s*/g, replace: ', ', label: 'Reduced em-dash cadence', minIntensity: 'balanced' },
  ];
}

function capitalizeSentences(text: string): string {
  return text.replace(
    /(^|[.!?]\s+|\n+)([a-z])/g,
    (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`
  );
}

/**
 * Splits overly long uniform clauses safely to raise burstiness.
 * Skips parenthetical non-restrictive relative clauses ("The servers, which are in Oregon, failed.")
 * so we never break English grammar!
 */
function varySentenceRhythm(text: string, lang: Language, intensity: Intensity): string {
  if (intensity === 'light') return text;
  const paragraphs = text.split(/\n{2,}/);

  const updated = paragraphs.map((para) => {
    if (hasProtectedToken(para) && /^\uE000AS_PROT_\d+\uE001$/.test(para.trim())) {
      return para;
    }
    const sents = splitSentencesSafe(para, lang);
    const outSents: string[] = [];

    for (let i = 0; i < sents.length; i++) {
      const s = sents[i];
      const shouldSplit = i % 2 === 1 || intensity === 'deep';

      if (lang === 'zh' && shouldSplit && s.length >= 36 && !hasProtectedToken(s)) {
        const splitAt = s.search(/[，,](?:但|不过|而且|同时|所以|因此|这)/);
        if (splitAt > 10 && splitAt < s.length - 8) {
          const left = s.slice(0, splitAt).trim();
          const right = s.slice(splitAt + 1).trim();
          outSents.push(`${left}。${right}`);
          continue;
        }
      } else if (
        lang === 'en' &&
        shouldSplit &&
        s.split(/\s+/).length >= 22 &&
        !hasProtectedToken(s)
      ) {
        // Safe split for coordinate clauses (and/but/while/so) — never split mid-parenthetical ", which ... ,".
        const splitCoord = s.match(/^(.{45,}?),\s+(and|but|while|so)\s+(.{18,})$/i);
        if (splitCoord) {
          const [, head, conj, tail] = splitCoord;
          const opener = conj.charAt(0).toUpperCase() + conj.slice(1).toLowerCase();
          outSents.push(`${head}. ${opener} ${tail}`);
          continue;
        }
        // Only split trailing ", which ..." when NO closing comma follows it
        const splitWhich = s.match(/^(.{45,}?),\s+which\s+([^,]{15,}[.!?]?)$/i);
        if (splitWhich) {
          const [, head, tail] = splitWhich;
          outSents.push(`${head}. This ${tail}`);
          continue;
        }
      }
      outSents.push(s);
    }

    return lang === 'zh' ? outSents.join('') : capitalizeSentences(outSents.join(' '));
  });

  return updated.join('\n\n');
}

/**
 * Pure local offline Humanizer engine.
 * Protects fenced code blocks, inline code, URLs, emails, and LaTeX math from corruption.
 */
export function runLocalHumanizer(
  rawText: string,
  lang: Language,
  style: RewriteStyle,
  intensity: Intensity
): RewriteResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { masked, restore } = maskProtectedRegions(rawText);
  const metricsBefore = analyzeTextLocal(rawText, lang);

  if (!rawText.trim()) {
    return {
      rewritten_text: '',
      changes_summary: [],
      preserved_facts_note: '',
      engine: 'local',
      style,
      intensity,
      language: lang,
      latencyMs: 1,
      metrics_before: metricsBefore,
      metrics_after: metricsBefore,
    };
  }

  const rules = lang === 'zh' ? getZhRules(style) : getEnRules(style);
  const changes: string[] = [];

  let out = masked;
  for (const rule of rules) {
    if (rule.minIntensity && RANK[intensity] < RANK[rule.minIntensity]) continue;
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (re.test(out)) {
      out = out.replace(rule.pattern, rule.replace);
      changes.push(rule.label);
    }
  }

  const preSplitText = out;
  const splitCandidate = varySentenceRhythm(out, lang, intensity);
  const polishHumanized = (raw: string) =>
    lang === 'zh'
      ? raw
          .replace(/(?:另外[，,]\s*){2,}/g, '另外，')
          .replace(/(?:同时[，,]\s*){2,}/g, '同时，')
          .replace(/[，,]{2,}/g, '，')
          .replace(/^[，,、\s]+/gm, '')
          .replace(/([。！？])，/g, '$1')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
      : capitalizeSentences(
          raw
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/\s+([,.;:!?])/g, '$1')
            .replace(/([.!?])\s*,/g, '$1')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
        );

  // Only keep clause splitting when it does not trigger a worse burstiness cliff
  const preRestored = restore(polishHumanized(preSplitText));
  const splitRestored = restore(polishHumanized(splitCandidate));
  const preMetrics = analyzeTextLocal(preRestored, lang);
  const splitMetrics = analyzeTextLocal(splitRestored, lang);
  const useSplit = splitMetrics.ai_risk_score <= preMetrics.ai_risk_score;
  const restored = useSplit ? splitRestored : preRestored;
  const metricsAfter = useSplit ? splitMetrics : preMetrics;
  if (metricsAfter.burstiness !== metricsBefore.burstiness) {
    changes.push(
      lang === 'zh'
        ? `句长波动度（σ）由 ${metricsBefore.burstiness} 调整至 ${metricsAfter.burstiness}`
        : `Adjusted sentence-length burstiness (σ) from ${metricsBefore.burstiness} to ${metricsAfter.burstiness}`
    );
  }
  if (changes.length === 0) {
    changes.push(
      lang === 'zh'
        ? '未命中明显高频 AI 词；如要进行深层句法重构，可配置 Ollama 或云端模型。'
        : 'No heavy template markers found. Configure Ollama or a cloud model for deep syntactic rewriting.'
    );
  }

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    rewritten_text: restored || rawText.trim(),
    changes_summary: changes.slice(0, 6),
    preserved_facts_note:
      lang === 'zh'
        ? '本地规则仅调整连接词、高频套词与长句断点，代码块、链接及数字论点均已原样保留。'
        : 'Local engine only swaps template markers and splits long coordinate clauses — code, URLs, numbers, and claims stay intact.',
    engine: 'local',
    style,
    intensity,
    language: lang,
    latencyMs: Math.max(1, Math.round(ended - started)),
    metrics_before: metricsBefore,
    metrics_after: metricsAfter,
  };
}
