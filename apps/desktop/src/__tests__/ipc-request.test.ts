import { describe, expect, it } from 'vitest';
import { coreRequestFromIpc } from '../ipc-request.js';

const VAULT = 'vault_0HZMGBHRGW5K5B1WPG2QQTY0EQ';
const fresh = (): string => 'generated-request-id';

describe('coreRequestFromIpc', () => {
  it('takes the vault id out of the body, so strict request schemas accept the write', () => {
    const req = coreRequestFromIpc('POST /v1/workspaces', { template: 'home', name: 'Home', modelRoute: 'states_only', vaultId: VAULT }, fresh);
    expect(req).not.toBeNull();
    expect(req?.body).toEqual({ template: 'home', name: 'Home', modelRoute: 'states_only' });
    expect(req?.context).toMatchObject({ actorId: 'owner', vaultId: VAULT, requestId: 'generated-request-id' });
  });

  it('uses a page-chosen request id for replay and keeps it out of the body', () => {
    const req = coreRequestFromIpc('POST /v1/threads', { workspaceId: 'ws_1', requestId: 'thread-create:abc123', vaultId: VAULT }, fresh);
    expect(req?.context.requestId).toBe('thread-create:abc123');
    expect(req?.body).toEqual({ workspaceId: 'ws_1' });
  });

  it('sends no body on GET and DELETE', () => {
    expect(coreRequestFromIpc('GET /v1/workspaces', { vaultId: VAULT }, fresh)?.body).toBeUndefined();
    expect(coreRequestFromIpc('DELETE /v1/watches/w_1', { vaultId: VAULT }, fresh)?.body).toBeUndefined();
  });

  it('keeps an empty write body as an empty object', () => {
    expect(coreRequestFromIpc('POST /v1/threads/t/messages/m/parts/p/retry', { vaultId: VAULT }, fresh)?.body).toEqual({});
  });

  it('passes the path through with its query, which the core splits', () => {
    expect(coreRequestFromIpc('POST /v1/threads/t/messages?expectedRevision=3', { vaultId: VAULT }, fresh)?.path).toBe('/v1/threads/t/messages?expectedRevision=3');
  });

  it('drops a vault id or request id that does not have the expected shape', () => {
    const req = coreRequestFromIpc('POST /v1/cases', { vaultId: 'vault_../../etc', requestId: 'x', title: 't' }, fresh);
    expect(req?.context.vaultId).toBe('');
    expect(req?.context.requestId).toBe('generated-request-id');
    expect(req?.body).toEqual({ title: 't' });
  });

  it('refuses anything that is not an HTTP verb and a /v1/ path', () => {
    for (const method of [42, '', 'GET', 'GET /admin', 'TRACE /v1/cases', ' /v1/cases', 'POST v1/cases']) {
      expect(coreRequestFromIpc(method, {}, fresh)).toBeNull();
    }
  });

  it('does not change the params object it was given', () => {
    const params = { vaultId: VAULT, requestId: 'thread-create:abc123', name: 'n' };
    coreRequestFromIpc('POST /v1/workspaces', params, fresh);
    expect(params).toEqual({ vaultId: VAULT, requestId: 'thread-create:abc123', name: 'n' });
  });
});
