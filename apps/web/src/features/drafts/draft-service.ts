import type { Transport } from '../../transport.js';
import type { TextDraftRoute } from '../../../../../packages/model/src/drafts/index.js';

export interface ServiceDraftRequest {
  purpose: 'reply' | 'reminder' | 'notice';
  route: TextDraftRoute;
  previewedText: string;
  previewHash: string;
}

export type ServiceDraftResult = { ok: true; text: string } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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
    purpose: input.purpose,
    route: input.route,
    previewedText: input.previewedText,
    previewHash: input.previewHash,
  });
  if (!res.ok) return { ok: false, error: res.error };
  const text = draftTextFrom(res.value);
  if (text === null) return { ok: false, error: 'draft response did not include text' };
  return { ok: true, text };
}
