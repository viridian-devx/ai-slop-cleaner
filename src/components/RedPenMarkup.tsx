import React, { useMemo } from 'react';
import { computeDiffTokens } from '../core/diff';
import type { Language, SlopIssue } from '../core/types';

interface RedPenMarkupProps {
  original: string;
  revised: string;
  issues: SlopIssue[];
  lang: Language;
}

interface FlagSpan {
  start: number;
  end: number;
  reason: string;
}

/**
 * Editorial Red-Pen Markup View:
 * Shows the original paragraph with crimson strikethroughs for cut fluff and
 * amber wavy underlines for kept clichés/hedging (with hover annotations).
 */
export const RedPenMarkup: React.FC<RedPenMarkupProps> = ({
  original,
  revised,
  issues,
  lang,
}) => {
  const diffTokens = useMemo(
    () => computeDiffTokens(original, revised, lang),
    [original, revised, lang]
  );

  // Build map of quotes from issues for richer tooltip explanations on deleted/flagged spans
  const issueTips = useMemo(() => {
    const map: Array<{ quote: string; reason: string }> = [];
    for (const iss of issues) {
      if (iss.quote && iss.quote.trim().length >= 2) {
        map.push({ quote: iss.quote.trim(), reason: iss.reason });
      }
    }
    return map;
  }, [issues]);

  const findTip = (segment: string): string | undefined => {
    const s = segment.trim();
    if (!s) return undefined;
    const hit = issueTips.find((t) => s.includes(t.quote) || t.quote.includes(s));
    return hit?.reason;
  };

  // For unchanged segments, highlight any issue quote that stayed in the text (e.g., keep_flag)
  const renderUnchangedWithFlags = (text: string, keyPrefix: string) => {
    const spans: FlagSpan[] = [];
    for (const tip of issueTips) {
      let idx = text.indexOf(tip.quote);
      while (idx !== -1) {
        const end = idx + tip.quote.length;
        const overlaps = spans.some((sp) => idx < sp.end && end > sp.start);
        if (!overlaps) spans.push({ start: idx, end, reason: tip.reason });
        idx = text.indexOf(tip.quote, end);
      }
    }
    if (spans.length === 0) return <React.Fragment key={keyPrefix}>{text}</React.Fragment>;
    spans.sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    spans.forEach((sp, i) => {
      if (sp.start > cursor) {
        nodes.push(
          <React.Fragment key={`${keyPrefix}-t-${i}`}>
            {text.slice(cursor, sp.start)}
          </React.Fragment>
        );
      }
      nodes.push(
        <span
          key={`${keyPrefix}-f-${i}`}
          title={sp.reason}
          className="redpen-flag"
        >
          {text.slice(sp.start, sp.end)}
        </span>
      );
      cursor = sp.end;
    });
    if (cursor < text.length) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-end`}>{text.slice(cursor)}</React.Fragment>
      );
    }
    return <React.Fragment key={keyPrefix}>{nodes}</React.Fragment>;
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="redpen-cut px-1 text-[10px]">
            {lang === 'zh' ? '删去的套话' : 'Cut fluff'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="redpen-flag px-1 text-[10px]">
            {lang === 'zh' ? '保留但建议复审' : 'Flagged for review'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded bg-sage-soft px-1 text-[10px] text-sage">
            {lang === 'zh' ? '编辑替换词' : 'Plain edit'}
          </span>
        </span>
      </div>

      <article className="flex-1 overflow-auto rounded-xl border border-line bg-surface p-6 font-sans text-[15px] leading-[1.95] text-ink whitespace-pre-wrap break-words shadow-sm">
        {diffTokens.map((tok, i) => {
          if (tok.removed) {
            return (
              <del
                key={i}
                title={findTip(tok.value) ?? (lang === 'zh' ? '编辑红笔：建议删去' : 'Red-pen cut')}
                className="redpen-cut"
              >
                {tok.value}
              </del>
            );
          }
          if (tok.added) {
            return (
              <ins
                key={i}
                className="rounded-sm bg-sage-soft px-0.5 text-sage no-underline"
              >
                {tok.value}
              </ins>
            );
          }
          return renderUnchangedWithFlags(tok.value, `u-${i}`);
        })}
      </article>
    </div>
  );
};
