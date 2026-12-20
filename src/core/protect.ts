/**
 * Masks sensitive non-prose spans (fenced code blocks, inline code, URLs, emails, LaTeX math)
 * before running text-cleaning, humanizing, or grammar-checking rules so code, links,
 * and formulas are NEVER corrupted.
 */
export interface MaskedText {
  masked: string;
  restore: (text: string) => string;
  tokens: string[];
}

const TOKEN_PREFIX = '\uE000AS_PROT_';
const TOKEN_SUFFIX = '\uE001';

// Order matters: block constructs before inline constructs.
const PROTECTED_PATTERNS: RegExp[] = [
  /```[\s\S]*?(?:```|$)/g,            // fenced code blocks (incl. unclosed trailing fence)
  /\$\$[\s\S]*?\$\$/g,                // block LaTeX math
  /`[^`\n]+`/g,                       // inline code spans
  /https?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/gi,      // HTTP/HTTPS URLs (stops before CJK punct, backticks, or Emoji)
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, // email addresses
  /(?<!\$)\$(?!\$|\s)(?=[^$\n]*[\\^_={}])[^$\n]{1,120}(?<!\s)\$(?!\$)/g, // inline LaTeX math (never matches currency like "$100 to $200")
  /“[^”\n]{2,}”|「[^」\n]{2,}」|『[^』\n]{2,}』|"[^"\n]{2,}"|‘[^’\n]{1,60}’|(?<![A-Za-z0-9])'[^'\n]{2,60}'(?![A-Za-z0-9])/g, // meta-quotes / cited snippets
];

/**
 * Strips invisible copy-paste artifacts from PDFs / WeChat / Word / Notion
 * (BOM, zero-width spaces, soft hyphens) while preserving normal whitespace.
 */
export function sanitizeInvisibleChars(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '');
}

export function maskProtectedRegions(rawInput: string): MaskedText {
  const sanitized = sanitizeInvisibleChars(rawInput);
  const tokens: string[] = [];
  let masked = sanitized;

  for (const pattern of PROTECTED_PATTERNS) {
    masked = masked.replace(pattern, (match) => {
      const idx = tokens.length;
      tokens.push(match);
      return `${TOKEN_PREFIX}${idx}${TOKEN_SUFFIX}`;
    });
  }

  const restore = (text: string): string =>
    text.replace(
      /\uE000AS_PROT_(\d+)\uE001/g,
      (_, idxStr: string) => tokens[Number(idxStr)] ?? ''
    );

  return { masked, restore, tokens };
}

export function hasProtectedToken(segment: string): boolean {
  return segment.includes(TOKEN_PREFIX);
}

/**
 * Strips protected tokens temporarily when computing pure prose metrics
 * (word count, sentence variance, AI-marker hits).
 */
export function stripProtectedForAnalysis(rawInput: string): string {
  const sanitized = sanitizeInvisibleChars(rawInput);
  let out = sanitized;
  for (const pattern of PROTECTED_PATTERNS) {
    out = out.replace(pattern, ' ');
  }
  return out;
}
