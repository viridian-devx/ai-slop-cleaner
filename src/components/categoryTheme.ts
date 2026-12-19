import { SlopCategory } from '../core/types';

export interface CategoryStyle {
  dot: string;
  bar: string;
  badge: string;
  mark: string;
  ring: string;
}

export const CATEGORY_STYLES: Record<SlopCategory, CategoryStyle> = {
  opening_closing_fluff: {
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
    badge:
      'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    mark: 'bg-rose-500/15 text-rose-900 border-rose-500 dark:bg-rose-500/20 dark:text-rose-100 dark:border-rose-400',
    ring: 'ring-rose-500/40',
  },
  transition_cliche: {
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    badge:
      'bg-amber-500/10 text-amber-800 border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    mark: 'bg-amber-500/20 text-amber-950 border-amber-500 dark:bg-amber-500/20 dark:text-amber-100 dark:border-amber-400',
    ring: 'ring-amber-500/40',
  },
  empty_claim: {
    dot: 'bg-orange-500',
    bar: 'bg-orange-500',
    badge:
      'bg-orange-500/10 text-orange-800 border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
    mark: 'bg-orange-500/20 text-orange-950 border-orange-500 dark:bg-orange-500/20 dark:text-orange-100 dark:border-orange-400',
    ring: 'ring-orange-500/40',
  },
  hedging: {
    dot: 'bg-sky-500',
    bar: 'bg-sky-500',
    badge:
      'bg-sky-500/10 text-sky-800 border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    mark: 'bg-sky-500/15 text-sky-950 border-sky-500 dark:bg-sky-500/20 dark:text-sky-100 dark:border-sky-400',
    ring: 'ring-sky-500/40',
  },
  repetition: {
    dot: 'bg-violet-500',
    bar: 'bg-violet-500',
    badge:
      'bg-violet-500/10 text-violet-800 border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    mark: 'bg-violet-500/15 text-violet-950 border-violet-500 dark:bg-violet-500/20 dark:text-violet-100 dark:border-violet-400',
    ring: 'ring-violet-500/40',
  },
  structural_tell: {
    dot: 'bg-pink-500',
    bar: 'bg-pink-500',
    badge:
      'bg-pink-500/10 text-pink-800 border-pink-500/30 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-500/30',
    mark: 'bg-pink-500/15 text-pink-950 border-pink-500 dark:bg-pink-500/20 dark:text-pink-100 dark:border-pink-400',
    ring: 'ring-pink-500/40',
  },
};

export function getScoreColor(score: number): { stroke: string; text: string; bg: string } {
  if (score >= 75) {
    return {
      stroke: '#f43f5e',
      text: 'text-rose-500',
      bg: 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300',
    };
  }
  if (score >= 50) {
    return {
      stroke: '#f59e0b',
      text: 'text-amber-500',
      bg: 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300',
    };
  }
  if (score >= 25) {
    return {
      stroke: '#0ea5e9',
      text: 'text-sky-500',
      bg: 'bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300',
    };
  }
  return {
    stroke: '#14b8a6',
    text: 'text-teal-500',
    bg: 'bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-300',
  };
}
