// The page sends `params` with each `lifeos:invoke`: the request body plus
// the vault it acts in. The vault is routing context, never a body field:
// app-core's request schemas are strict and reject an unknown key, so it is
// taken out here. A page-chosen request id stays in the body (some routes
// read it) and is also used to make a retried write replay.

const VAULT_ID = /^vault_[0-9A-HJKMNP-TV-Z]{26}$/;
const REQUEST_ID = /^[A-Za-z0-9:_-]{8,128}$/;

export interface InvokeParams {
  body: unknown;
  vaultId: string;
  requestId: string | null;
}

export function splitInvokeParams(params: unknown): InvokeParams {
  if (params === null || typeof params !== 'object' || Array.isArray(params)) return { body: params, vaultId: '', requestId: null };
  const { vaultId, ...body } = params as Record<string, unknown>;
  const requestId = body['requestId'];
  return {
    body,
    vaultId: typeof vaultId === 'string' && VAULT_ID.test(vaultId) ? vaultId : '',
    requestId: typeof requestId === 'string' && REQUEST_ID.test(requestId) ? requestId : null,
  };
}
