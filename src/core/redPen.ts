import { computeDiffTokens } from './diff';
import type { Language, SlopCategory, SlopIssue } from './types';

export interface RedPenEdit {
  id: string;
  start: number;
  end: number;
  original: string;
  replacement: string;
  kind: 'delete' | 'replace' | 'warn';
  category: SlopCategory;
  reason: string;
}

function findBestIssue(
  segment: string,
  issues: SlopIssue[],
  fallbackReason: string
): { category: SlopCategory; reason: string } {
  const s = segment.trim();
  if (s) {
    const hit = issues.find(
      (i) => i.quote && (s.includes(i.quote) || i.quote.includes(s))
    );
    if (hit) return { category: hit.category, reason: hit.reason };
  }
  return { category: 'opening_closing_fluff', reason: fallbackReason };
}

/**
 * Ensures UTF-16 offset never splits a surrogate pair (e.g., composite Emoji).
 */
export function snapToCodePointBoundary(text: string, index: number, bias: 'left' | 'right'): number {
  let idx = Math.max(0, Math.min(text.length, index));
  if (idx > 0 && idx < text.length) {
    const prev = text.charCodeAt(idx - 1);
    const cur = text.charCodeAt(idx);
    if (prev >= 0xd800 && prev <= 0xdbff && cur >= 0xdc00 && cur <= 0xdfff) {
      idx = bias === 'left' ? idx - 1 : idx + 1;
    }
  }
  return idx;
}

/**
 * Builds deterministic, non-overlapping, UTF-16 offset-anchored RedPen edits
 * comparing `original` against `revised`, plus `warn` spans for keep-flagged quotes.
 */
export function buildRedPenEdits(
  original: string,
  revised: string,
  issues: SlopIssue[],
  lang: Language
): RedPenEdit[] {
  const tokens = computeDiffTokens(original, revised, lang);
  const edits: RedPenEdit[] = [];
  const defaultCutReason = lang === 'zh' ? '编辑红笔：删去多余表达' : 'Red-pen cut: filler removed';
  const defaultRepReason = lang === 'zh' ? '编辑红笔：替换为更平实表达' : 'Red-pen edit: plain phrasing';

  let cursor = 0;
  let editSeq = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.removed) {
      const next = tokens[i + 1];
      const start = snapToCodePointBoundary(original, cursor, 'left');
      const end = snapToCodePointBoundary(original, cursor + tok.value.length, 'right');
      const origSlice = original.slice(start, end);

      if (next?.added) {
        const meta = findBestIssue(origSlice, issues, defaultRepReason);
        edits.push({
          id: `${start}-${end}-rep-${editSeq++}`,
          start,
          end,
          original: origSlice,
          replacement: next.value,
          kind: 'replace',
          category: meta.category,
          reason: meta.reason,
        });
        i += 1; // consume paired added token
      } else {
        const meta = findBestIssue(origSlice, issues, defaultCutReason);
        edits.push({
          id: `${start}-${end}-del-${editSeq++}`,
          start,
          end,
          original: origSlice,
          replacement: '',
          kind: 'delete',
          category: meta.category,
          reason: meta.reason,
        });
      }
      cursor = end;
      continue;
    }

    if (tok.added) {
      // Pure insertion anchored at current cursor (rare in cleaner)
      edits.push({
        id: `${cursor}-${cursor}-ins-${editSeq++}`,
        start: cursor,
        end: cursor,
        original: '',
        replacement: tok.value,
        kind: 'replace',
        category: 'structural_tell',
        reason: lang === 'zh' ? '编辑补白：衔接润色' : 'Editorial connector',
      });
      continue;
    }

    // Unchanged span — attach non-destructive `warn` markers for keep_flag issues
    const segStart = cursor;
    const segText = tok.value;
    const warnRanges: Array<{ start: number; end: number; issue: SlopIssue }> = [];
    for (const iss of issues) {
      const q = iss.quote?.trim();
      if (!q || q.length < 2) continue;
      let idx = segText.indexOf(q);
      while (idx !== -1) {
        const s = snapToCodePointBoundary(original, segStart + idx, 'left');
        const e = snapToCodePointBoundary(original, segStart + idx + q.length, 'right');
        const overlaps = warnRanges.some((r) => s < r.end && e > r.start);
        if (!overlaps) warnRanges.push({ start: s, end: e, issue: iss });
        idx = segText.indexOf(q, idx + q.length);
      }
    }
    warnRanges.sort((a, b) => a.start - b.start);
    for (const w of warnRanges) {
      edits.push({
        id: `${w.start}-${w.end}-warn-${editSeq++}`,
        start: w.start,
        end: w.end,
        original: original.slice(w.start, w.end),
        replacement: original.slice(w.start, w.end),
        kind: 'warn',
        category: w.issue.category,
        reason: w.issue.reason,
      });
    }
    cursor += tok.value.length;
  }

  return edits.sort((a, b) => a.start - b.start || a.end - b.end);
}

/**
 * Deterministic offset-based text synthesis.
 * NEVER uses reverse regex replacement — safe for duplicate phrases, Emoji, \n\n, code blocks, and tables.
 */
export function synthesizeCleanedText(
  original: string,
  edits: RedPenEdit[],
  rejectedIds: Set<string>
): string {
  const active = edits
    .filter((e) => e.kind !== 'warn' && !rejectedIds.has(e.id))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  if (active.length === 0) return original;

  // Merge strictly ascending non-overlapping slices
  const parts: string[] = [];
  let cursor = 0;

  for (const edit of active) {
    if (edit.start < cursor) continue; // skip overlap safely
    parts.push(original.slice(cursor, edit.start));
    parts.push(edit.replacement);
    cursor = edit.end;
  }
  parts.push(original.slice(cursor));

  const joined = parts.join('');
  if (rejectedIds.size === 0) {
    return joined;
  }

  // Light seam cleanup strictly limited to horizontal whitespace ([ \t]) outside fenced code blocks
  const codeBlocks: string[] = [];
  let stashed = joined.replace(/```[\s\S]*?(?:```|$)/g, (block) => {
    const idx = codeBlocks.push(block) - 1;
    return `\u0000RP_CODE_${idx}\u0000`;
  });
  stashed = stashed
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t]+/gm, (m, offset: number, full: string) => {
      // Preserve Markdown list indentation & untouched paragraphs
      const rest = full.slice(offset + m.length);
      return /^(?:[-*•]|\d+[.)、]|\|)/.test(rest) ? m : '';
    })
    .replace(/[ \t]+([,.;:!?。，；：！？])/g, '$1');

  return stashed.replace(/\u0000RP_CODE_(\d+)\u0000/g, (_, idx: string) => codeBlocks[Number(idx)] ?? '');
}
