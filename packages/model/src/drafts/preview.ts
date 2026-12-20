import type { Result } from '@lifeos/contracts';
import { endpointBase } from '../index.js';
import { maskPrivateText } from './masking.js';

export type TextDraftRoute = 'text_with_preview' | 'local';

export interface DraftEndpointSetting {
  baseUrl?: string;
  model?: string;
}

export interface DraftPreview {
  route: TextDraftRoute;
  endpointName: string;
  exactText: string;
  previewHash: string;
  identityMaskCount: number;
  secretMaskCount: number;
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === 'localhost' || /^127(?:\.\d{1,3}){3}$/.test(normalized) || normalized === '[::1]';
}

export function isValidDraftBaseUrl(baseUrl: string): boolean {
  try {
    const url = new URL(baseUrl);
    const transportOk =
      url.protocol === 'https:' || (url.protocol === 'http:' && isLoopbackHostname(url.hostname));
    return transportOk && url.username === '' && url.password === '' && url.search === '' && url.hash === '';
  } catch {
    return false;
  }
}

/** The preview's name for an endpoint: one on this device is always a local model, whatever the route. */
export function endpointDisplayName(kind: 'hosted' | 'local', baseUrl: string, model: string): string {
  let onDevice = false;
  try {
    onDevice = isLoopbackHostname(new URL(baseUrl).hostname);
  } catch {
    onDevice = false;
  }
  return `${onDevice ? 'local' : kind} model · ${endpointBase(baseUrl)}/chat/completions · ${model}`;
}

export async function createDraftPreview(input: {
  text: string;
  route: TextDraftRoute;
  endpoints: {
    hosted?: DraftEndpointSetting;
    local?: DraftEndpointSetting;
  };
}): Promise<Result<DraftPreview, 'NOT_SET_UP' | 'ROUTE_DENIED'>> {
  if (input.route !== 'text_with_preview' && input.route !== 'local')
    return { ok: false, error: 'ROUTE_DENIED' };
  const endpoint = input.route === 'local' ? input.endpoints.local : input.endpoints.hosted;
  if (
    endpoint?.baseUrl === undefined ||
    endpoint.baseUrl === '' ||
    !isValidDraftBaseUrl(endpoint.baseUrl) ||
    endpoint.model === undefined ||
    endpoint.model === ''
  ) {
    return { ok: false, error: 'NOT_SET_UP' };
  }
  const masked = maskPrivateText(input.text);
  const kind = input.route === 'local' ? 'local' : 'hosted';
  return {
    ok: true,
    value: {
      route: input.route,
      endpointName: endpointDisplayName(kind, endpoint.baseUrl, endpoint.model),
      exactText: masked.text,
      previewHash: await sha256Hex(masked.text),
      identityMaskCount: masked.identityCount,
      secretMaskCount: masked.secretCount,
    },
  };
}
