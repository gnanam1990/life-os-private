export interface MaskedPrivateText {
  text: string;
  identityCount: number;
  secretCount: number;
}

const QUOTED_SECRET_ASSIGNMENT =
  /(\b(?:api[-_ ]?key|access[-_ ]?token|auth[-_ ]?token|secret|password|passwd|pwd)\b["']?\s*[:=]\s*)(["'])((?:\\.|[^\\])*?)\2/gi;
const UNCLOSED_QUOTED_SECRET_ASSIGNMENT =
  /(\b(?:api[-_ ]?key|access[-_ ]?token|auth[-_ ]?token|secret|password|passwd|pwd)\b["']?\s*[:=]\s*)(["'])(?![\s\S]*\2)[\s\S]*/gi;

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}\b/gi,
  /\b(?:api[-_ ]?key|access[-_ ]?token|auth[-_ ]?token|secret|password|passwd|pwd)\s*[:=]\s*(?!["'])[^\s,;]+/gi,
  /\b(?:sk-[A-Za-z0-9_-]{12,}|xox[baprs]-[A-Za-z0-9-]{10,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{20,}|ya29\.[0-9A-Za-z_-]{20,})\b/g,
];

const FIXED_IDENTITY_PATTERNS = [/\b\d{3}-\d{2}-\d{4}\b/g, /\b[A-Z]{5}\d{4}[A-Z]\b/g, /\b[A-Z]\d{7}\b/g];

const LONG_NUMBER = /\b\d(?:[ -]?\d){7,18}\b/g;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function replaceAll(text: string, pattern: RegExp, replacement: string): { text: string; count: number } {
  let count = 0;
  const next = text.replace(pattern, () => {
    count += 1;
    return replacement;
  });
  return { text: next, count };
}

function maskLongNumbers(text: string): { text: string; count: number } {
  let count = 0;
  const next = text.replace(LONG_NUMBER, (match) => {
    if (ISO_DATE.test(match)) return match;
    count += 1;
    return '[masked identity number]';
  });
  return { text: next, count };
}

function maskQuotedSecrets(text: string): { text: string; count: number } {
  let count = 0;
  const closed = text.replace(QUOTED_SECRET_ASSIGNMENT, (_match, prefix: string, quote: string) => {
    count += 1;
    return `${prefix}${quote}[masked secret]${quote}`;
  });
  const unclosed = closed.replace(UNCLOSED_QUOTED_SECRET_ASSIGNMENT, (_match, prefix: string, quote: string) => {
    count += 1;
    return `${prefix}${quote}[masked secret]`;
  });
  return { text: unclosed, count };
}

export function maskPrivateText(input: string): MaskedPrivateText {
  let text = input;
  let identityCount = 0;
  const quotedSecrets = maskQuotedSecrets(text);
  text = quotedSecrets.text;
  let secretCount = quotedSecrets.count;
  for (const pattern of SECRET_PATTERNS) {
    const replaced = replaceAll(text, pattern, '[masked secret]');
    text = replaced.text;
    secretCount += replaced.count;
  }
  for (const pattern of FIXED_IDENTITY_PATTERNS) {
    const replaced = replaceAll(text, pattern, '[masked identity number]');
    text = replaced.text;
    identityCount += replaced.count;
  }
  const longNumbers = maskLongNumbers(text);
  return { text: longNumbers.text, identityCount: identityCount + longNumbers.count, secretCount };
}
