import type { Transport } from '../../transport.js';
import type { TextDraftRoute } from '@lifeos/model/drafts';

export interface ServiceDraftRequest {
  /** The case drafted for, so the draft call's Receipt row is listed under it. */
  caseId?: string;
  purpose: 'reply' | 'reminder' | 'notice' | 'quote_request';
  route: TextDraftRoute;
  previewedText: string;
  previewHash: string;
}

export type ServiceDraftResult = { ok: true; text: string } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Why drafting is refused while the panic lock is on: shown next to the button and on refusal. */
export const LOCKED_DRAFT_REASON = 'The app is locked. Unlock it to draft.';

/** The service's reason when it refused the draft; the panic lock gets a plain sentence. */
function refusalFrom(value: unknown): string | null {
  if (!isRecord(value) || value['success'] !== false || !isRecord(value['error'])) return null;
  const { code, message } = value['error'];
  if (code === 'LOCKED') return LOCKED_DRAFT_REASON;
  return typeof message === 'string' && message !== '' ? message : null;
}

function draftTextFrom(value: unknown): string | null {
  if (!isRecord(value) || value['success'] !== true) return null;
  const data = value['data'];
  if (typeof data === 'string' && data.trim() !== '') return data;
  if (isRecord(data) && typeof data['text'] === 'string' && data['text'].trim() !== '') return data['text'];
  return null;
}

export async function requestDraft(
  transport: Transport,
  input: ServiceDraftRequest,
): Promise<ServiceDraftResult> {
  const res = await transport.post('/v1/drafts', {
    ...(input.caseId !== undefined ? { caseId: input.caseId } : {}),
    purpose: input.purpose,
    route: input.route,
    previewedText: input.previewedText,
    previewHash: input.previewHash,
  });
  if (!res.ok) return { ok: false, error: res.error };
  const refusal = refusalFrom(res.value);
  if (refusal !== null) return { ok: false, error: refusal };
  const text = draftTextFrom(res.value);
  if (text === null) return { ok: false, error: 'draft response did not include text' };
  return { ok: true, text };
}
