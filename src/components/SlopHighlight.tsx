import React, { useMemo, useState } from 'react';
import { RuleMatch, SlopCategory } from '../core/types';
import { useLanguage } from '../i18n';
import { CATEGORY_STYLES } from './categoryTheme';

interface SlopHighlightProps {
  text: string;
  matches: RuleMatch[];
  activeRange?: { start: number; end: number } | null;
  disabledCategories: Set<SlopCategory>;
  onSelectMatch?: (match: RuleMatch) => void;
}

type Segment =
  | { kind: 'plain'; text: string; key: string }
  | { kind: 'mark'; match: RuleMatch; key: string };

export const SlopHighlight: React.FC<SlopHighlightProps> = ({
  text,
  matches,
  activeRange,
  disabledCategories,
  onSelectMatch,
}) => {
  const { t } = useLanguage();
  const [hovered, setHovered] = useState<RuleMatch | null>(null);

  const visibleMatches = useMemo(
    () => matches.filter((m) => !disabledCategories.has(m.category)),
    [matches, disabledCategories]
  );

  const segments = useMemo<Segment[]>(() => {
    if (!text) return [];
    const list: Segment[] = [];
    let cursor = 0;

    for (const m of visibleMatches) {
      if (m.start < cursor || m.end > text.length) continue;
      if (m.start > cursor) {
        list.push({ kind: 'plain', text: text.slice(cursor, m.start), key: `p-${cursor}` });
      }
      list.push({ kind: 'mark', match: m, key: m.id });
      cursor = m.end;
    }

    if (cursor < text.length) {
      list.push({ kind: 'plain', text: text.slice(cursor), key: `p-end-${cursor}` });
    }
    return list;
  }, [text, visibleMatches]);

  if (!text.trim()) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-xs text-ink-muted">
        {t.input.emptyHint}
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex-1 overflow-auto whitespace-pre-wrap break-words p-4 font-sans text-[13.5px] leading-[1.8] text-ink">
        {segments.map((seg) => {
          if (seg.kind === 'plain') {
            return <React.Fragment key={seg.key}>{seg.text}</React.Fragment>;
          }
          const { match } = seg;
          const style = CATEGORY_STYLES[match.category];
          const isActive =
            activeRange &&
            match.start < activeRange.end &&
            match.end > activeRange.start;

          return (
            <mark
              key={seg.key}
              className={`slop-mark ${style.mark} ${isActive ? 'slop-mark-active' : ''}`}
              onMouseEnter={() => setHovered(match)}
              onMouseLeave={() => setHovered((cur) => (cur?.id === match.id ? null : cur))}
              onClick={() => onSelectMatch?.(match)}
              title={`${t.categories[match.category].label} (S${match.severity}): ${match.reason}`}
            >
              {match.quote}
            </mark>
          );
        })}
      </div>

      {/* Live inspector footer bar */}
      <div className="min-h-[42px] shrink-0 border-t border-line bg-elevated/90 px-3.5 py-2 text-xs">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-2 animate-fade-in">
            <span
              className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${CATEGORY_STYLES[hovered.category].badge}`}
            >
              {t.categories[hovered.category].short} · S{hovered.severity}
            </span>
            <span className="truncate font-mono text-[11px] text-ink">
              &ldquo;{hovered.quote}&rdquo;
            </span>
            <span className="text-ink-secondary">— {hovered.reason}</span>
          </div>
        ) : visibleMatches.length === 0 ? (
          <span className="text-ink-muted">{t.input.noHighlights}</span>
        ) : (
          <span className="text-ink-muted">
            {visibleMatches.length} {t.input.hits} · {t.result.jumpHint}
          </span>
        )}
      </div>
    </div>
  );
};
