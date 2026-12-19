// Statement/receipt PDF: the text layer is read through format-specific
// parsers in a registry. A scan (no text layer) goes to the OcrClient port.

import { inflate } from 'pako';
import type { OcrClient, Result } from '@lifeos/contracts';

export type PdfFormatParser = (text: string) => readonly Record<string, string>[];

export interface PdfParserRegistry {
  register(formatId: string, parser: PdfFormatParser): void;
  parserFor(formatId: string): PdfFormatParser | null;
  formats(): readonly string[];
}

export function createRegistry(): PdfParserRegistry {
  const parsers = new Map<string, PdfFormatParser>();
  return {
    register(formatId, parser) {
      parsers.set(formatId, parser);
    },
    parserFor(formatId) {
      return parsers.get(formatId) ?? null;
    },
    formats() {
      return [...parsers.keys()];
    },
  };
}

// Most real PDFs keep their content streams FlateDecode-compressed; those are
// inflated first so selectable text is never mistaken for a scan.
function inflateStreams(bytes: Uint8Array, latin: string): string[] {
  const contents: string[] = [];
  const streamRe = /<<(?:[^<>]|<[^<]|>[^>])*\/Filter\s*(\[\s*)?\/FlateDecode(?:[^<>]|<[^<]|>[^>])*>>\s*stream\r?\n/g;
  for (const match of latin.matchAll(streamRe)) {
    const start = (match.index ?? 0) + match[0].length;
    const end = latin.indexOf('endstream', start);
    if (end < 0) continue;
    const raw = new Uint8Array(end - start);
    for (let i = start; i < end; i += 1) raw[i - start] = latin.charCodeAt(i) & 0xff;
    try {
      contents.push(new TextDecoder('latin1').decode(inflate(raw)));
    } catch {
      // A stream that does not inflate is skipped; other streams may still decode.
    }
  }
  return contents;
}

// Minimal text-layer extraction: pull literal strings used by Tj/TJ operators.
// Returns null when the document has no text layer (a scan).
export function extractPdfTextLayer(bytes: Uint8Array): string | null {
  const latin = new TextDecoder('latin1').decode(bytes);
  if (!latin.startsWith('%PDF')) return null;
  const sources = [latin, ...inflateStreams(bytes, latin)];
  const parts: string[] = [];
  for (const source of sources) {
    parts.push(...textOperators(source));
  }
  const text = parts.join(' ').trim();
  if (text === '') return null;
  return text;
}

function textOperators(latin: string): string[] {
  const parts: string[] = [];
  const tj = /\((?:\\.|[^\\()])*\)\s*Tj/g;
  for (const match of latin.matchAll(tj)) {
    const literal = match[0].slice(1, match[0].lastIndexOf(')'));
    parts.push(literal.replaceAll('\\(', '(').replaceAll('\\)', ')').replaceAll('\\\\', '\\'));
  }
  const tjArray = /\[(?:[^\]]*)\]\s*TJ/g;
  for (const match of latin.matchAll(tjArray)) {
    const inner = match[0];
    for (const lit of inner.matchAll(/\((?:\\.|[^\\()])*\)/g)) {
      parts.push(lit[0].slice(1, -1));
    }
  }
  return parts;
}

export async function readPdf(
  bytes: Uint8Array,
  formatId: string,
  registry: PdfParserRegistry,
  ocr: OcrClient | null,
): Promise<Result<{ rows: readonly Record<string, string>[] }, 'SCAN_NEEDS_OCR' | 'OCR_FAILED' | 'UNKNOWN_FORMAT' | 'NOT_A_PDF'>> {
  const text = extractPdfTextLayer(bytes);
  if (text === null) {
    const latin = new TextDecoder('latin1').decode(bytes);
    if (!latin.startsWith('%PDF')) return { ok: false, error: 'NOT_A_PDF' };
    if (ocr === null) return { ok: false, error: 'SCAN_NEEDS_OCR' };
    const reading = await ocr.read(bytes, 'application/pdf');
    if (!reading.ok) return { ok: false, error: 'OCR_FAILED' };
    const rows: Record<string, string>[] = [];
    for (const [field, value] of Object.entries(reading.value.fields)) {
      if (value !== undefined) rows.push({ field, text: value.text });
    }
    return { ok: true, value: { rows } };
  }
  const parser = registry.parserFor(formatId);
  if (parser === null) return { ok: false, error: 'UNKNOWN_FORMAT' };
  return { ok: true, value: { rows: parser(text) } };
}
