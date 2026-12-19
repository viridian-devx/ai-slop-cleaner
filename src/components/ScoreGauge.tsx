import React from 'react';
import { CategoryBreakdown, SLOP_CATEGORIES } from '../core/types';
import { useLanguage } from '../i18n';
import { CATEGORY_STYLES, getScoreColor } from './categoryTheme';

interface ScoreGaugeProps {
  score: number;
  label: string;
  breakdown?: CategoryBreakdown;
}

export const ScoreGauge: React.FC<ScoreGaugeProps> = ({ score, label, breakdown }) => {
  const { t } = useLanguage();
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference * (1 - clamped / 100);
  const color = getScoreColor(clamped);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-elevated/70 p-3.5 sm:flex-row sm:items-center">
      {/* SVG ring gauge */}
      <div className="flex shrink-0 items-center gap-3">
        <div className="relative h-20 w-20">
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
            <circle
              cx="42"
              cy="42"
              r={radius}
              strokeWidth="7"
              fill="none"
              className="stroke-subtle"
            />
            <circle
              cx="42"
              cy="42"
              r={radius}
              strokeWidth="7"
              fill="none"
              stroke={color.stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-mono text-xl font-bold leading-none ${color.text}`}>
              {clamped}
            </span>
            <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-ink-muted">
              / 100
            </span>
          </div>
        </div>

        <div className="min-w-0 sm:max-w-[140px]">
          <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
            {t.result.scoreLabel}
          </div>
          <div className="mt-0.5 text-sm font-semibold leading-snug text-ink">{label}</div>
        </div>
      </div>

      {/* 6-dimension breakdown bars */}
      {breakdown && (
        <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-1.5 border-t border-line pt-2.5 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 lg:grid-cols-3">
          {SLOP_CATEGORIES.map((cat) => {
            const info = breakdown[cat];
            const style = CATEGORY_STYLES[cat];
            return (
              <div key={cat} className="min-w-0">
                <div className="mb-1 flex items-center justify-between gap-1 text-[11px]">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-ink-secondary">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                    <span className="truncate">{t.categories[cat].short}</span>
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">{info.count}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                    style={{ width: `${Math.min(100, info.score)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
