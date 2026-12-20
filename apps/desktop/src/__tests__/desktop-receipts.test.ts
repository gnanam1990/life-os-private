import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { OutboundCall } from '@lifeos/contracts';
import { EncryptedFileSecretStore, type StringCipher } from '@lifeos/platform-desktop/node';
import { composeDesktop, type DesktopComposition } from '../compose.js';

// QA 0.1.0: the desktop's Monid receipt writer stored rows as 'outbound-call' while app-core
// reads 'outbound_call', so a desktop lookup never reached the Receipt screen.

const VAULT = `vault_${'0'.repeat(25)}R`;
const cipher: StringCipher = {
  encrypt: (plain) => Buffer.from(Buffer.from(plain, 'utf8').map((b) => b ^ 0x5a)),
  decrypt: (data) => Buffer.from(data.map((b) => b ^ 0x5a)).toString('utf8'),
};

const dirs: string[] = [];
const compositions: DesktopComposition[] = [];
afterEach(async () => {
  for (const c of compositions.splice(0)) await c.dispose();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

const req = (method: string, path: string) => ({ method, path, body: undefined, context: { vaultId: VAULT, actor: 'owner', requestId: `req_${Math.random()}` } }) as never;

describe('desktop receipts', () => {
  it('a receipt the desktop writes (a Monid lookup) is listed by GET /v1/receipts', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lifeos-desktop-receipts-'));
    dirs.push(dir);
    const composed = composeDesktop(join(dir, 'lifeos'), new EncryptedFileSecretStore(join(dir, 'key-store.json'), cipher));
    compositions.push(composed);
    expect((await composed.handle(req('GET', '/v1/receipts'))).success).toBe(true);

    const call: OutboundCall = {
      id: `call_${'0'.repeat(25)}1`,
      caseId: null,
      destination: 'monid',
      provider: 'monid',
      endpoint: 'https://monid.invalid/v1/run',
      fieldsSent: ['query'],
      notSent: ['owner name'],
      at: '2026-12-20T10:00:00Z',
      latencyMs: 12,
      billedCostUsd: 0.01,
      runId: 'run_1',
      status: 'ok',
      vaultId: VAULT,
    };
    await composed.writeReceipt(call);
    const listed = await composed.handle(req('GET', '/v1/receipts'));
    expect(JSON.stringify(listed.data)).toContain(call.id);
  });
});
