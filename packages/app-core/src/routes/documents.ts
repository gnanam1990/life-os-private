import { OcrReadingSchema, OutboundCallSchema, type ApiEnvelope, type DraftWriter, type OcrClient, type OutboundCall, type Workspace } from '@lifeos/contracts';
import { documentFieldFor } from '@lifeos/core';
import type { Repository } from '@lifeos/store';
import { z } from 'zod';
import type { CoreRequest, ErrorCode } from '../core.js';

// Invoice files, the voice question that reads them, and text drafts. A file
// is read by the injected OCR port (the loopback worker on desktop, ML Kit on
// a phone); its reading is stored in the vault so a later question can cite
// the exact region it came from. Nothing here guesses a value.

export const DocumentReadingSchema = z.strictObject({
  id: z.string().regex(/^doc_[0-9A-HJKMNP-TV-Z]{26}$/),
  caseId: z.union([z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/), z.null()]),
  mime: z.string().min(1),
  reading: OcrReadingSchema,
  vaultId: z.string().min(1),
  revision: z.number().int().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DocumentReading = z.infer<typeof DocumentReadingSchema>;

export interface DocumentDeps {
  documents: Repository<DocumentReading>;
  ocrClient: OcrClient | undefined;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const FILE_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

function decodeBase64(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return null;
  try {
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** POST /v1/imports with { mime, contentBase64, caseId? }: one invoice file. */
export async function importFile(req: CoreRequest, deps: DocumentDeps): Promise<ApiEnvelope> {
  const body = req.body as { mime?: unknown; contentBase64?: unknown; caseId?: unknown };
  if (typeof body.mime !== 'string' || !FILE_MIMES.has(body.mime)) {
    return fail('VALIDATION_FAILED', 'the file must be a PDF, JPEG, PNG or WebP');
  }
  if (deps.ocrClient === undefined) return fail('NOT_SET_UP', 'invoice reading is not set up on this device; type the fields instead');
  const bytes = typeof body.contentBase64 === 'string' ? decodeBase64(body.contentBase64) : null;
  if (bytes === null || bytes.length === 0) return fail('VALIDATION_FAILED', 'contentBase64 must be the file in base64');
  if (bytes.length > MAX_FILE_BYTES) return fail('VALIDATION_FAILED', 'the file is larger than 15 MB');
  const caseId = typeof body.caseId === 'string' && /^case_[0-9A-HJKMNP-TV-Z]{26}$/.test(body.caseId) ? body.caseId : null;
  const read = await deps.ocrClient.read(bytes, body.mime);
  if (!read.ok) {
    if (read.error === 'NOT_SET_UP') return fail('NOT_SET_UP', 'invoice reading is not set up on this device; type the fields instead');
    if (read.error === 'TIMEOUT') return fail('SOURCE_UNAVAILABLE', 'reading the file took too long; type the fields instead');
    return fail('VALIDATION_FAILED', 'this file could not be read; type the fields instead');
  }
  const stamp = deps.nowIso();
  const doc: DocumentReading = {
    id: deps.newId('doc'), caseId, mime: body.mime, reading: read.value,
    vaultId: req.context.vaultId, revision: 1, createdAt: stamp, updatedAt: stamp,
  };
  const written = await deps.documents.create(doc, { requestId: req.context.requestId });
  if (!written.ok) return fail('INTERNAL', 'the reading could not be saved');
  // The file is attached to a thread message as src_<ULID>, the same ULID as its reading.
  return ok({ documentId: written.value.id, sourceId: `src_${written.value.id.slice('doc_'.length)}`, reading: written.value.reading });
}

/** GET /v1/documents/{id}: one stored reading (fields, regions, when it was read), for its cards. */
export async function getDocument(req: CoreRequest, deps: DocumentDeps, id: string): Promise<ApiEnvelope> {
  if (!/^doc_[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) return fail('NOT_FOUND', 'no such document');
  const doc = await deps.documents.findById(req.context.vaultId, id);
  if (doc === null) return fail('NOT_FOUND', 'no such document');
  return ok({ id: doc.id, caseId: doc.caseId, mime: doc.mime, reading: doc.reading, createdAt: doc.createdAt, revision: doc.revision });
}

/** POST /v1/voice/questions: answer one confirmed question from a stored reading. */
export async function answerQuestion(req: CoreRequest, deps: DocumentDeps): Promise<ApiEnvelope> {
  const transcript = (req.body as { transcript?: unknown } | undefined)?.transcript;
  if (typeof transcript !== 'string' || transcript.trim().length === 0 || transcript.length > 500) {
    return fail('VALIDATION_FAILED', 'transcript is required');
  }
  const rule = documentFieldFor(transcript);
  if (rule === null) return fail('NOT_FOUND', 'Ask about the model number, the brand, the purchase date or the amount paid.');
  const docs = (await deps.documents.findAll(req.context.vaultId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const doc of docs) {
    const field = doc.reading.fields[rule.field];
    if (field === undefined || field.region.w <= 0 || field.region.h <= 0) continue;
    return ok({
      documentId: doc.id,
      question: transcript,
      answer: `${rule.label}: ${field.text}`,
      source: { label: `Invoice read on ${doc.createdAt.slice(0, 10)}`, excerpt: field.text, region: field.region },
      missingRegistrationCondition: null,
    });
  }
  return fail('NOT_FOUND', 'No document in this vault answers that question.');
}

export interface DraftDeps {
  draftWriter: DraftWriter | undefined;
  workspaces: Repository<Workspace>;
  /** PRD US-13: every draft call that reached an endpoint is a Receipt row. */
  receipts?: Repository<OutboundCall>;
  nowIso?: () => string;
  newId?: (prefix: string) => string;
}

const DraftBody = z.strictObject({
  // The case the studio drafts for, so its Receipt tab lists the call (additive, optional).
  caseId: z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/).optional(),
  purpose: z.enum(['reply', 'reminder', 'notice', 'quote_request']),
  route: z.enum(['text_with_preview', 'local']),
  previewedText: z.string().min(1).max(10_000),
  previewHash: z.string().regex(/^[0-9a-f]{64}$/),
});

/** POST /v1/drafts: the route travels in the request (D-draft-route-in-request). */
export async function createDraft(req: CoreRequest, deps: DraftDeps): Promise<ApiEnvelope> {
  const parsed = DraftBody.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', 'purpose, route, previewedText and previewHash are required');
  const wsId = req.context.workspaceId;
  if (wsId !== undefined) {
    const ws = await deps.workspaces.findById(req.context.vaultId, wsId);
    if (ws !== null && ws.modelRoute === 'none') return fail('MODEL_ROUTE_NONE', 'this workspace allows no model');
  }
  if (deps.draftWriter === undefined) return fail('NOT_SET_UP', 'no drafting endpoint is set up');
  const { caseId, ...input } = parsed.data;
  const started = Date.now();
  const result = await deps.draftWriter.draft(input);
  // A call left the device when the writer answered with text or the endpoint failed; a refusal
  // (not set up, route denied, preview mismatch) happens before any call and writes no row.
  if (result.ok || result.error === 'UNAVAILABLE') {
    await writeDraftReceipt(req, deps, { caseId: caseId ?? null, route: input.route, latencyMs: Date.now() - started, status: result.ok ? 'ok' : 'failed' });
  }
  if (result.ok) return ok({ text: result.value.text });
  if (result.error === 'NOT_SET_UP') return fail('NOT_SET_UP', 'the drafting endpoint or its key is not set up');
  if (result.error === 'ROUTE_DENIED') return fail('MODEL_ROUTE_NONE', 'this route does not allow drafting text');
  if (result.error === 'PREVIEW_MISMATCH') return fail('VALIDATION_FAILED', 'the text differs from the preview you saw');
  return fail('SOURCE_UNAVAILABLE', 'the drafting endpoint did not answer');
}

function chatEndpoint(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  return `${base.endsWith('/v1') ? base : `${base}/v1`}/chat/completions`;
}

function onDevice(endpoint: string): boolean {
  try {
    const host = new URL(endpoint).hostname;
    return host === 'localhost' || host === '[::1]' || /^127\./.test(host);
  } catch {
    return false;
  }
}

async function writeDraftReceipt(
  req: CoreRequest,
  deps: DraftDeps,
  call: { caseId: string | null; route: 'text_with_preview' | 'local'; latencyMs: number; status: 'ok' | 'failed' },
): Promise<void> {
  if (deps.receipts === undefined || deps.newId === undefined || deps.nowIso === undefined) return;
  const configured = deps.draftWriter?.endpoints?.()[call.route === 'local' ? 'local' : 'hosted'];
  if (configured === undefined) return;
  const endpoint = chatEndpoint(configured.baseUrl);
  const row = OutboundCallSchema.safeParse({
    id: deps.newId('call'),
    caseId: call.caseId,
    destination: 'model',
    provider: onDevice(endpoint) ? 'local_model' : 'hosted_model',
    endpoint,
    ...(configured.model !== '' ? { model: configured.model } : {}),
    fieldsSent: ['previewed_text'],
    notSent: ['unmasked identity numbers', 'secrets', 'recipient', 'attachments'],
    at: deps.nowIso(),
    latencyMs: Math.max(0, Math.round(call.latencyMs)),
    billedCostUsd: null,
    runId: deps.newId('run'),
    purpose: 'draft',
    status: call.status,
    vaultId: req.context.vaultId,
  });
  if (row.success) await deps.receipts.create(row.data, { requestId: `${req.context.requestId}:draft-receipt` });
}
