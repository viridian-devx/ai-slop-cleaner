import { GrammarSeverity, SlopCategory } from '../core/types';

export interface CategoryStyle {
  dot: string;
  bar: string;
  mark: string;
  badge: string;
}

/**
 * Restrained editorial palette (uses valid Tailwind v3 opacity scale strictly!).
 * No neon rainbow soup — calm highlighter inks inspired by proofreader pencils on cotton paper.
 */
export const CATEGORY_STYLES: Record<SlopCategory, CategoryStyle> = {
  opening_closing_fluff: {
    dot: 'bg-rose-600 dark:bg-rose-400',
    bar: 'bg-rose-600/80 dark:bg-rose-400/80',
    mark: 'bg-rose-500/15 text-ink border-rose-500/60 dark:bg-rose-400/20 dark:border-rose-400/60',
    badge: 'text-rose-700 dark:text-rose-300',
  },
  transition_cliche: {
    dot: 'bg-amber-600 dark:bg-amber-400',
    bar: 'bg-amber-600/80 dark:bg-amber-400/80',
    mark: 'bg-amber-500/15 text-ink border-amber-500/60 dark:bg-amber-400/20 dark:border-amber-400/60',
    badge: 'text-amber-800 dark:text-amber-300',
  },
  empty_claim: {
    dot: 'bg-orange-600 dark:bg-orange-400',
    bar: 'bg-orange-600/80 dark:bg-orange-400/80',
    mark: 'bg-orange-500/15 text-ink border-orange-500/60 dark:bg-orange-400/20 dark:border-orange-400/60',
    badge: 'text-orange-800 dark:text-orange-300',
  },
  hedging: {
    dot: 'bg-sky-600 dark:bg-sky-400',
    bar: 'bg-sky-600/80 dark:bg-sky-400/80',
    mark: 'bg-sky-500/15 text-ink border-sky-500/60 dark:bg-sky-400/20 dark:border-sky-400/60',
    badge: 'text-sky-800 dark:text-sky-300',
  },
  repetition: {
    dot: 'bg-stone-500 dark:bg-stone-400',
    bar: 'bg-stone-500/80 dark:bg-stone-400/80',
    mark: 'bg-stone-500/15 text-ink border-stone-500/60 dark:bg-stone-400/20 dark:border-stone-400/60',
    badge: 'text-stone-700 dark:text-stone-300',
  },
  structural_tell: {
    dot: 'bg-red-700 dark:bg-red-400',
    bar: 'bg-red-700/80 dark:bg-red-400/80',
    mark: 'bg-red-500/15 text-ink border-red-500/60 dark:bg-red-400/20 dark:border-red-400/60',
    badge: 'text-red-800 dark:text-red-300',
  },
};

export const GRAMMAR_SEV_STYLES: Record<GrammarSeverity, { dot: string; badge: string; border: string }> = {
  error: {
    dot: 'bg-rose-600 dark:bg-rose-400',
    badge: 'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300',
    border: 'border-l-rose-500',
  },
  warning: {
    dot: 'bg-amber-600 dark:bg-amber-400',
    badge: 'bg-amber-500/10 text-amber-800 border-amber-500/30 dark:text-amber-300',
    border: 'border-l-amber-500',
  },
  style: {
    dot: 'bg-sky-600 dark:bg-sky-400',
    badge: 'bg-sky-500/10 text-sky-800 border-sky-500/30 dark:text-sky-300',
    border: 'border-l-sky-500',
  },
};

export function getRiskTextClass(score: number): string {
  if (score >= 70) return 'text-accent';
  if (score >= 45) return 'text-amber-700 dark:text-amber-300';
  return 'text-sage';
}
