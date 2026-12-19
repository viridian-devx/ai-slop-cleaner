import { diffChars, diffWordsWithSpace, Change } from 'diff';
import { DiffStats, DiffToken, Language } from './types';
import { countWordsSmart } from './metrics';

/**
 * Computes CJK-aware diffs:
 * - Chinese text uses `diffChars` so edits inside unspaced sentences show cleanly
 * - English text uses `diffWordsWithSpace` for crisp word-level inline highlighting
 */
export function computeDiffTokens(
  original: string,
  cleaned: string,
  lang: Language
): DiffToken[] {
  const changes: Change[] =
    lang === 'zh'
      ? diffChars(original, cleaned)
      : diffWordsWithSpace(original, cleaned);

  return changes.map((part) => ({
    value: part.value,
    added: part.added,
    removed: part.removed,
  }));
}

export function computeDiffStats(tokens: DiffToken[]): DiffStats {
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  for (const tok of tokens) {
    const count = countWordsSmart(tok.value) || (tok.value.trim() ? tok.value.length : 0);
    if (tok.added) added += count;
    else if (tok.removed) removed += count;
    else unchanged += count;
  }

  return { added, removed, unchanged };
}

export function computeCompressionPct(original: string, cleaned: string): number {
  const before = original.trim().length;
  if (before === 0) return 0;
  const after = cleaned.trim().length;
  return Math.round(((before - after) / before) * 100);
}
