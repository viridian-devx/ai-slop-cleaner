import React from 'react';
import type { ProtectedFact } from '../core/factGuard';
import { useLanguage } from '../i18n';

interface FactGuardBarProps {
  facts: ProtectedFact[];
}

export const FactGuardBar: React.FC<FactGuardBarProps> = ({ facts }) => {
  const { t } = useLanguage();
  if (facts.length === 0) return null;

  const missingCount = facts.filter((f) => !f.preserved).length;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-elevated/35 px-6 py-2 text-[11px]">
      <span
        className={`mr-1 shrink-0 font-medium ${
          missingCount === 0 ? 'text-sage' : 'text-amber-700 dark:text-amber-300'
        }`}
      >
        {t.cleaner.factGuardTitle} ·{' '}
        {missingCount === 0
          ? `✓ ${t.cleaner.factGuardAllSafe}`
          : `⚠ ${missingCount} ${t.cleaner.factGuardMissing}`}
      </span>
      {facts.slice(0, 10).map((fact, idx) => (
        <code
          key={`${fact.kind}-${idx}`}
          title={fact.value}
          className={`max-w-[160px] truncate rounded-full border px-2 py-0.5 font-mono text-[10px] ${
            fact.preserved
              ? 'border-sage/30 bg-sage-soft text-sage'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-800 dark:text-rose-200'
          }`}
        >
          {fact.preserved ? '✓ ' : '! '}
          {fact.value}
        </code>
      ))}
      {facts.length > 10 && (
        <span className="font-mono text-[10px] text-ink-muted">+{facts.length - 10}</span>
      )}
    </div>
  );
};
