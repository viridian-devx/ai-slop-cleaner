export type FactKind = 'number' | 'date' | 'url' | 'code' | 'id' | 'email';

export interface ProtectedFact {
  value: string;
  kind: FactKind;
  preserved: boolean;
}

/**
 * Normalizes ONLY thousands-separator commas and harmless intra-token whitespace
 * so "14,280" matches "14280" and "12 月 18 日" matches "12月18日",
 * while STRICTLY rejecting value changes (18.4% -> 18.5%), dropped units (18.4% -> 18.4),
 * or truncated URL query parameters.
 */
function normalizeFactToken(raw: string): string {
  return raw
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/[ \t]+/g, '')
    .toLowerCase();
}

function normalizeForExactCheck(text: string): string {
  return text
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)\s+(年|月|日|号|小时|分钟|个百分点|个工作日|万|亿|千|元|块|人|ms|dB|MB|GB|KB|℃)/g, '$1$2')
    .replace(/(年|月)\s+(\d)/g, '$1$2')
    .replace(/([a-z]+)\s+(\d{1,2},\s*\d{4})/gi, '$1$2')
    .replace(/\s*([<>=])\s*/g, '$1');
}

function checkFactPreserved(
  fact: string,
  kind: FactKind,
  revised: string | null,
  revisedNormalized: string
): boolean {
  if (revised === null) return true;
  if (kind === 'url' || kind === 'code' || kind === 'email') {
    return revised.includes(fact);
  }
  if (revised.includes(fact)) return true;

  // Allow comma / whitespace-only equivalence for numeric/date/id tokens,
  // while guarding against prefix collisions (e.g. "18.4" must NOT match "18.45")
  const normFact = normalizeFactToken(fact);
  const escaped = normFact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nextIsDigitOrDot = /\d$/.test(normFact) ? '(?![\\d.%])' : '';
  const re = new RegExp(escaped + nextIsDigitOrDot, 'i');
  return re.test(revisedNormalized.replace(/[ \t]+/g, '').toLowerCase());
}

function pushFact(
  out: ProtectedFact[],
  seen: Set<string>,
  value: string,
  kind: FactKind,
  revised: string | null,
  revisedNormalized: string
) {
  const clean = value.trim().replace(/[.,;!?。，；！？]+$/, (end) => {
    if (kind === 'url') return '';
    return end === '.' ? '' : end;
  });
  if (!clean) return;
  const dedupeKey = `${kind}:${normalizeFactToken(clean)}`;
  if (seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  out.push({
    value: clean,
    kind,
    preserved: checkFactPreserved(clean, kind, revised, revisedNormalized),
  });
}

/**
 * Shared Fact Guard extractor used across SlopClean, Humanizer, and Grammar Check.
 */
export function extractProtectedFacts(
  original: string,
  revised: string | null = null
): ProtectedFact[] {
  if (!original.trim()) return [];
  const out: ProtectedFact[] = [];
  const seen = new Set<string>();
  const revisedNormalized = revised ? normalizeForExactCheck(revised) : '';

  // 1. Full URLs (including query params; stop before CJK punct, backticks, or Emoji)
  const urls = original.match(/https?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/gi) ?? [];
  for (const u of urls) pushFact(out, seen, u, 'url', revised, revisedNormalized);

  // 2. Emails
  const emails = original.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g) ?? [];
  for (const em of emails) pushFact(out, seen, em, 'email', revised, revisedNormalized);

  // 3. Inline code spans
  const codes = original.match(/`[^`\n]{2,60}`/g) ?? [];
  for (const c of codes) pushFact(out, seen, c, 'code', revised, revisedNormalized);

  // Mask code/URLs/emails before extracting IDs, dates, and numbers
  const proseOnly = original
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/https?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/gi, ' ')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, ' ');

  // 4. IDs, versions, statistical p-values
  const ids =
    proseOnly.match(
      /#[A-Za-z0-9-]+|\bInvoice\s*#\d+\b|\bv\d+\.\d+(?:\.\d+)?\b|\bp\s*[<=]\s*0?\.\d+/gi
    ) ?? [];
  for (const id of ids) pushFact(out, seen, id, 'id', revised, revisedNormalized);

  // 5. Explicit dates & times (ZH & EN)
  const dates =
    proseOnly.match(
      /(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号](?:\s*(?:上午|下午|晚上)?\s*\d{1,2}\s*点(?:\s*\d{1,2}\s*分?)?前?)?|\d{4}\/\d{1,2}\/\d{1,2}(?:\s+\d{1,2}:\d{2})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?/gi
    ) ?? [];
  for (const d of dates) pushFact(out, seen, d, 'date', revised, revisedNormalized);

  // 6. Currency, comma-formatted numbers, percentages, and technical/quantity units
  const nums =
    proseOnly.match(
      /(?:[$¥€£]\s?\d{1,3}(?:,\d{3})*(?:\.\d+)?|[$¥€£]\s?\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?\s?(?:%|℃|dB|ms|MB|GB|KB|M|k|K|万|亿|千|元|块|人|小时|分钟|个百分点|个工作日))/g
    ) ?? [];
  for (const n of nums) {
    if (out.length >= 16) break;
    pushFact(out, seen, n, 'number', revised, revisedNormalized);
  }

  return out.slice(0, 16);
}
