import type { Locale, LocalHint, PromptIssue } from './types';

export interface ExecutabilityCheck {
  id: 'goal' | 'noConflict' | 'bounded' | 'format';
  label: string;
  passed: boolean;
}

export interface ConflictPair {
  id: string;
  left: string;
  right: string;
  reason: string;
  suggestion: string;
}

export function buildExecutabilityChecklist(
  input: string,
  issues: PromptIssue[],
  locale: Locale
): ExecutabilityCheck[] {
  const hasConflict = issues.some((i) => i.type === 'conflict');
  const missingConstraint = issues.some((i) => i.type === 'missing_constraint');
  const missingFormat = issues.some((i) => i.type === 'missing_format');
  const hasGoal = input.trim().length >= 8;

  if (locale === 'en') {
    return [
      { id: 'goal', label: 'Clear Goal', passed: hasGoal },
      { id: 'noConflict', label: 'No Conflict', passed: !hasConflict },
      { id: 'bounded', label: 'Guardrails', passed: !missingConstraint },
      { id: 'format', label: 'Format Locked', passed: !missingFormat },
    ];
  }

  return [
    { id: 'goal', label: '目标明确', passed: hasGoal },
    { id: 'noConflict', label: '无逻辑冲突', passed: !hasConflict },
    { id: 'bounded', label: '边界清晰', passed: !missingConstraint },
    { id: 'format', label: '格式锁定', passed: !missingFormat },
  ];
}

/**
 * Splits conflict issues into left/right opposing fragments for the visual Conflict Pair Card.
 */
export function extractConflictPairs(issues: PromptIssue[]): ConflictPair[] {
  return issues
    .filter((i) => i.type === 'conflict')
    .map((issue, idx) => {
      const rawQuote = (issue.quote ?? '').trim();
      const parts = rawQuote
        .split(/\s*(?:↔|vs\.?|VS\.?|\/|与|和|同时|又要求|却又|\|)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);

      const left = parts[0] || rawQuote || 'A';
      const right = parts[1] || (parts[0] ? '' : 'B');
      return {
        id: `conflict-${idx}`,
        left,
        right,
        reason: issue.reason,
        suggestion: issue.suggestion,
      };
    })
    .filter((p) => p.left && p.right);
}

/**
 * Counts broken syntax tokens (unclosed fences, quotes, double braces) in real time.
 */
export function countSyntaxWarnings(input: string): number {
  if (!input.trim()) return 0;
  let warnings = 0;

  const fenceCount = (input.match(/```/g) ?? []).length;
  if (fenceCount % 2 === 1) warnings += 1;

  const openCurly = (input.match(/\{\{/g) ?? []).length;
  const closeCurly = (input.match(/\}\}/g) ?? []).length;
  if (openCurly !== closeCurly) warnings += 1;

  const zhOpenQuote = (input.match(/“/g) ?? []).length;
  const zhCloseQuote = (input.match(/”/g) ?? []).length;
  if (zhOpenQuote !== zhCloseQuote) warnings += 1;

  const asciiQuotes = (input.replace(/```[\s\S]*?(?:```|$)/g, '').match(/"/g) ?? []).length;
  if (asciiQuotes % 2 === 1) warnings += 1;

  return warnings;
}

export function countConflictHints(hints: LocalHint[]): number {
  return hints.filter((h) => h.type === 'conflict').length;
}
