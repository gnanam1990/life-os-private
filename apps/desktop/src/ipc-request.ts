// Turns one `lifeos:invoke` call from the page into a core request.
// The page's IpcTransport adds `vaultId` (and may add `requestId`) to the
// params so the main process can scope the call. They belong in the request
// context, not in the body: the core's strict request schemas refuse any key
// they do not know. Renderer input is untrusted, so every field is checked
// before it is used. Same contract as the mobile bridge in apps/mobile/src/boot.ts.

import type { CoreRequest } from '@lifeos/app-core';

const VERB = /^(GET|POST|PUT|PATCH|DELETE)$/;
const VAULT_ID = /^vault_[0-9A-HJKMNP-TV-Z]{26}$/;
const REQUEST_ID = /^[A-Za-z0-9:_-]{8,128}$/;

export function coreRequestFromIpc(method: unknown, params: unknown, newRequestId: () => string): CoreRequest | null {
  if (typeof method !== 'string') return null;
  const space = method.indexOf(' ');
  if (space <= 0) return null;
  const httpMethod = method.slice(0, space);
  const path = method.slice(space + 1);
  if (!VERB.test(httpMethod) || !path.startsWith('/v1/')) return null;

  const { vaultId, requestId, ...body } = params !== null && typeof params === 'object' ? (params as Record<string, unknown>) : {};
  const hasBody = httpMethod !== 'GET' && httpMethod !== 'DELETE';
  return {
    method: httpMethod,
    path,
    ...(hasBody ? { body } : {}),
    query: {},
    context: {
      actorId: 'owner',
      vaultId: typeof vaultId === 'string' && VAULT_ID.test(vaultId) ? vaultId : '',
      // A page-chosen request id makes a retried write replay instead of running twice.
      requestId: typeof requestId === 'string' && REQUEST_ID.test(requestId) ? requestId : newRequestId(),
    },
  };
}
