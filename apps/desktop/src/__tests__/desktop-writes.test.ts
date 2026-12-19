import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { IpcTransport, type IpcBridge } from '@lifeos/platform-desktop/electron';
import { EncryptedFileSecretStore, type StringCipher } from '@lifeos/platform-desktop/node';
import { composeDesktop, type DesktopComposition } from '../compose.js';
import { coreRequestFromIpc } from '../ipc-request.js';

// The page's IpcTransport, the main process's request builder and the real desktop composition,
// wired as main.ts wires them. Every write the desktop screens make goes through this path; the
// stray `vaultId` body key made each strict one fail with VALIDATION_FAILED.

const VAULT = `vault_${'0'.repeat(25)}D`;
const INR = (amountMinor: number) => ({ amountMinor, currency: 'INR' });
// Reversible stand-in for safeStorage, so the test never touches the real key store.
const cipher: StringCipher = {
  encrypt: (plain) => Buffer.from(Buffer.from(plain, 'utf8').map((b) => b ^ 0x33)),
  decrypt: (data) => Buffer.from(data.map((b) => b ^ 0x33)).toString('utf8'),
};

const dirs: string[] = [];
const compositions: DesktopComposition[] = [];
afterEach(async () => {
  for (const c of compositions.splice(0)) await c.dispose();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

function desktop(): IpcTransport {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-desktop-writes-'));
  dirs.push(dir);
  const composed = composeDesktop(join(dir, 'lifeos'), new EncryptedFileSecretStore(join(dir, 'key-store.json'), cipher));
  compositions.push(composed);
  const bridge: IpcBridge = {
    async invoke(method, params) {
      const request = coreRequestFromIpc(method, params, randomUUID);
      if (request === null) return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      return { ok: true, value: await composed.handle(request) };
    },
  };
  return new IpcTransport(bridge, VAULT);
}

interface Envelope<T> {
  success: boolean;
  data: T;
  error: { code: string; message: string } | null;
}

async function written<T>(call: Promise<{ ok: true; value: unknown } | { ok: false; error: string }>): Promise<T> {
  const result = await call;
  expect(result.ok).toBe(true);
  const envelope = (result as { value: Envelope<T> }).value;
  expect(envelope.error).toBeNull();
  expect(envelope.success).toBe(true);
  return envelope.data;
}

describe('desktop writes through the IPC bridge', () => {
  it('creates a workspace, a case, a budget, a quote, an offer and a conversation', async () => {
    const transport = desktop();
    const workspace = await written<{ id: string }>(transport.post('/v1/workspaces', { template: 'home', name: 'Home', modelRoute: 'states_only' }));
    const opened = await written<{ caseId: string }>(
      transport.post('/v1/cases', { template: 'repair_or_replace', objective: 'Fridge stopped cooling', currency: 'INR', workspaceId: workspace.id }),
    );
    const caseId = opened.caseId;
    await written(transport.put(`/v1/cases/${caseId}/envelope`, JSON.stringify({ amount: INR(5_000_000), tightMargin: INR(500_000) })));
    await written(transport.put(`/v1/cases/${caseId}/quote`, JSON.stringify({ amount: INR(1_200_000), includes: ['compressor'], validUntil: '2027-01-10' })));
    await written(
      transport.post(`/v1/cases/${caseId}/offers`, {
        title: 'Fridge 260 L', seller: 'Local store', price: INR(2_600_000), delivery: INR(0), installation: INR(0), discount: INR(0),
        condition: 'new', url: 'https://example.org/listing',
      }),
    );
    const thread = await written<{ id: string }>(transport.post('/v1/threads', { workspaceId: workspace.id }, { requestId: `thread-create:${randomUUID()}` }));

    const got = await written<{ envelope: unknown; quote: unknown; offers: unknown[] }>(transport.get(`/v1/cases/${caseId}`));
    expect(got.envelope).not.toBeNull();
    expect(got.quote).not.toBeNull();
    expect(got.offers).toHaveLength(1);
    expect(thread.id).toMatch(/^thr_/);
  });

  it('replays a resent write with the same request id instead of running it twice', async () => {
    const transport = desktop();
    const workspace = await written<{ id: string }>(transport.post('/v1/workspaces', { template: 'home', name: 'Home', modelRoute: 'states_only' }));
    const requestId = `thread-create:${randomUUID()}`;
    const first = await written<{ id: string }>(transport.post('/v1/threads', { workspaceId: workspace.id }, { requestId }));
    const again = await written<{ id: string }>(transport.post('/v1/threads', { workspaceId: workspace.id }, { requestId }));
    expect(again.id).toBe(first.id);
    const list = await written<unknown[] | { threads: unknown[] }>(transport.get(`/v1/threads?workspaceId=${workspace.id}`));
    const threads = Array.isArray(list) ? list : list.threads;
    expect(threads).toHaveLength(1);
  });
});
