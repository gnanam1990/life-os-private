import type { OcrClient, OcrReading, Result } from '@lifeos/contracts';
import { OcrReadingSchema } from '@lifeos/contracts';
import { base64Encode } from './binary.js';
import type { FilesystemLike } from './file-store.js';

export interface TextLineLike {
  text: string;
  boundingBox?: { left: number; top: number; right: number; bottom: number };
}

export interface TextBlockLike {
  text: string;
  lines?: TextLineLike[];
}

export interface TextRecognitionLike {
  processImage(options: { path: string; script?: string }): Promise<{ text: string; blocks: TextBlockLike[] }>;
}

const DATE_RE = /\b(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})\b/;
const AMOUNT_RE = /(?:total|amount|paid|grand total)[^\d]{0,20}(\d[\d,]*(?:\.\d{2})?)/i;
const MODEL_RE = /(?:model(?:\s*(?:number|no\.?))?)\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9-]{3,})/i;
const BRAND_RE = /(?:brand)\s*[:#]?\s*([A-Za-z][A-Za-z0-9 ]{1,30})/i;

type FieldName = 'brand' | 'modelNumber' | 'purchaseDate' | 'amountPaid';

interface RecognizedLine {
  text: string;
  region: { page: number; x: number; y: number; w: number; h: number };
}

function linesFromBlocks(blocks: readonly TextBlockLike[]): RecognizedLine[] {
  const out: RecognizedLine[] = [];
  for (const [blockIndex, block] of blocks.entries()) {
    const lines = block.lines ?? [];
    if (lines.length === 0 && block.text.trim().length > 0) {
      out.push({ text: block.text, region: { page: 1, x: 0, y: blockIndex, w: block.text.length, h: 1 } });
    }
    for (const [lineIndex, line] of lines.entries()) {
      const box = line.boundingBox;
      out.push({
        text: line.text,
        region:
          box === undefined
            ? { page: 1, x: 0, y: blockIndex + lineIndex, w: line.text.length, h: 1 }
            : { page: 1, x: box.left, y: box.top, w: Math.max(0, box.right - box.left), h: Math.max(0, box.bottom - box.top) },
      });
    }
  }
  return out;
}

function putField(fields: Record<string, unknown>, name: FieldName, text: string, region: RecognizedLine['region']): void {
  // ML Kit's cross-platform text recognizer does not expose a confidence
  // score. Zero is the honest value: the capture UI requires owner confirmation.
  fields[name] = {
    text,
    region,
    confidence: 0,
    perChar: Array.from({ length: text.length }, () => 0),
  };
}

export function extractInvoiceFields(blocks: readonly TextBlockLike[]): unknown {
  const fields: Record<string, unknown> = {};
  for (const line of linesFromBlocks(blocks)) {
    if (!(('brand' in fields) as boolean)) {
      const match = BRAND_RE.exec(line.text);
      if (match?.[1]) putField(fields, 'brand', match[1].trim(), line.region);
    }
    if (!(('modelNumber' in fields) as boolean)) {
      const match = MODEL_RE.exec(line.text);
      if (match?.[1]) putField(fields, 'modelNumber', match[1].trim(), line.region);
    }
    if (!(('purchaseDate' in fields) as boolean)) {
      const match = DATE_RE.exec(line.text);
      if (match?.[1]) putField(fields, 'purchaseDate', match[1], line.region);
    }
    if (!(('amountPaid' in fields) as boolean)) {
      const match = AMOUNT_RE.exec(line.text);
      if (match?.[1]) putField(fields, 'amountPaid', match[1].replaceAll(',', ''), line.region);
    }
  }
  return { fields };
}

function notSetupError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /not implemented|not available|unsupported/i.test(message);
}

function missingFileError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /missing|not found|does not exist/i.test(message);
}

export class MobileOcrClient implements OcrClient {
  constructor(
    private readonly recognizer: TextRecognitionLike,
    private readonly filesystem: FilesystemLike,
    private readonly directory = 'CACHE',
  ) {}

  async read(file: Uint8Array, mime: string): Promise<Result<OcrReading, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>> {
    const extension = mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : null;
    if (extension === null) return { ok: false, error: 'UNREADABLE' };
    const path = `lifeos-ocr/${crypto.randomUUID()}.${extension}`;
    let writtenUri: string | null = null;
    let outcome: Result<OcrReading, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>;
    let cleanupFailed = false;
    try {
      const written = await this.filesystem.writeFile({
        path,
        directory: this.directory,
        data: base64Encode(file),
        recursive: true,
      });
      writtenUri = written.uri;
      const recognized = await this.recognizer.processImage({ path: written.uri, script: 'LATIN' });
      const parsed = OcrReadingSchema.safeParse(extractInvoiceFields(recognized.blocks));
      outcome = parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: 'UNREADABLE' };
    } catch (error) {
      outcome = { ok: false, error: notSetupError(error) ? 'NOT_SET_UP' : 'UNREADABLE' };
    } finally {
      if (writtenUri !== null) {
        try {
          await this.filesystem.deleteFile({ path, directory: this.directory });
        } catch (error) {
          cleanupFailed = !missingFileError(error);
        }
      }
    }
    return cleanupFailed ? { ok: false, error: 'UNREADABLE' } : outcome;
  }
}
