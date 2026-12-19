// Identity numbers and secrets are masked before anything reaches a prompt, a
// log or an export.

const IDENTITY_PATTERNS: readonly { kind: string; pattern: RegExp }[] = [
  // US SSN
  { kind: 'ssn', pattern: /\b\d{3}-\d{2}-\d{4}\b/g },
  // India Aadhaar (12 digits, optionally space-grouped)
  { kind: 'aadhaar', pattern: /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g },
  // India PAN (ABCDE1234F)
  { kind: 'pan', pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  // long card numbers (13-19 digits)
  { kind: 'card', pattern: /\b(?:\d[ -]?){13,19}\b/g },
  // API keys and tokens
  { kind: 'api_key', pattern: /\b(?:sk|pk|api|key|token|monid)_[A-Za-z0-9_-]{16,}\b/gi },
];

export interface MaskHit {
  kind: string;
  count: number;
}

export function maskSecrets(text: string): { masked: string; hits: readonly MaskHit[] } {
  let masked = text;
  const hits: MaskHit[] = [];
  for (const { kind, pattern } of IDENTITY_PATTERNS) {
    const matches = masked.match(pattern);
    if (matches !== null && matches.length > 0) {
      hits.push({ kind, count: matches.length });
      masked = masked.replace(pattern, `[masked:${kind}]`);
    }
  }
  return { masked, hits };
}

export function containsIdentityNumber(text: string): boolean {
  return IDENTITY_PATTERNS.some(({ pattern }) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}
