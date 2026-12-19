// Audit journal: append-only, hash-chained. No delete or update method.

export interface JournalEntry {
  seq: number;
  at: string;
  kind: string;
  summary: string;
  prevHash: string;
  hash: string;
}

const GENESIS = '0'.repeat(64);

async function hashText(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function entryBody(entry: Omit<JournalEntry, 'hash'>): string {
  return `${entry.seq}|${entry.at}|${entry.kind}|${entry.summary}|${entry.prevHash}`;
}

export async function appendEntry(entries: readonly JournalEntry[], input: { at: string; kind: string; summary: string }): Promise<JournalEntry> {
  const last = entries.length === 0 ? null : entries[entries.length - 1] ?? null;
  const prevHash = last === null ? GENESIS : last.hash;
  const body = { seq: entries.length + 1, at: input.at, kind: input.kind, summary: input.summary, prevHash };
  return { ...body, hash: await hashText(entryBody(body)) };
}

// Redaction: error traces and exports never carry secrets or keys.
export function redact(text: string): string {
  return text
    .replace(/[A-Za-z0-9_\-]{24,}\.[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{24,}/g, '[redacted-token]')
    .replace(/\b[0-9a-f]{64}\b/g, '[redacted-hash]')
    .replace(/\b\d{12}\b/g, '[redacted-id]')
    .replace(/\b\d{16}\b/g, '[redacted-card]');
}

// A changed journal entry breaks the chain and is detected.
export async function verifyChain(entries: readonly JournalEntry[]): Promise<{ ok: boolean; firstBadSeq: number | null }> {
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry === undefined) return { ok: false, firstBadSeq: i + 1 };
    const expectedPrev = i === 0 ? GENESIS : (entries[i - 1]?.hash ?? GENESIS);
    if (entry.prevHash !== expectedPrev) return { ok: false, firstBadSeq: entry.seq };
    const recomputed = await hashText(entryBody({ seq: entry.seq, at: entry.at, kind: entry.kind, summary: entry.summary, prevHash: entry.prevHash }));
    if (recomputed !== entry.hash) return { ok: false, firstBadSeq: entry.seq };
  }
  return { ok: true, firstBadSeq: null };
}
