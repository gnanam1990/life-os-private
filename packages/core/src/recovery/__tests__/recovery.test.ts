import { describe, expect, it } from 'vitest';
import { BACKUP_VERSION, engageLock, exportBackup, importBackup, lockBlocks } from '../recovery.js';
import { appendEntry, redact, verifyChain } from '../../audit/audit.js';

const NOW = '2026-12-19T00:00:00.000Z';

describe('backup and restore', () => {
  it('an encrypted backup round-trips with the right passphrase', async () => {
    const records = [{ kind: 'case', id: 'case_1' }, { kind: 'watch', id: 'watch_2' }];
    const exported = await exportBackup('vault_x', records, 'correct horse', NOW);
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    expect(exported.value.version).toBe(BACKUP_VERSION);
    expect(JSON.stringify(exported.value)).not.toContain('correct horse');
    const restored = await importBackup(exported.value, 'correct horse');
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.value.records).toEqual(records);
  });

  it('a backup without its key cannot be read', async () => {
    const exported = await exportBackup('vault_x', [{ a: 1 }], 'right key', NOW);
    if (!exported.ok) throw new Error('export failed');
    const wrong = await importBackup(exported.value, 'wrong key');
    expect(wrong).toEqual({ ok: false, error: 'WRONG_KEY' });
  });

  it('a foreign or future format is rejected, and an empty passphrase is refused', async () => {
    const exported = await exportBackup('vault_x', [], 'k', NOW);
    if (!exported.ok) throw new Error('export failed');
    const bad = await importBackup({ ...exported.value, version: 99 }, 'k');
    expect(bad).toEqual({ ok: false, error: 'BAD_FORMAT' });
    const empty = await exportBackup('vault_x', [], '', NOW);
    expect(empty).toEqual({ ok: false, error: 'EMPTY_PASSPHRASE' });
  });
});

describe('panic lock', () => {
  it('W14: lock stops new grants, outside operations and learning; reads continue; in-flight is journaled', () => {
    const lock = engageLock(NOW, ['op1', 'op2']);
    expect(lock.inFlightJournaled).toEqual(['op1', 'op2']);
    expect(lockBlocks(lock, 'new_grant')).toBe(true);
    expect(lockBlocks(lock, 'outside_operation')).toBe(true);
    expect(lockBlocks(lock, 'learning')).toBe(true);
    expect(lockBlocks(lock, 'read')).toBe(false);
    expect(lockBlocks(null, 'new_grant')).toBe(false);
  });
});

describe('audit journal', () => {
  it('appends are hash-chained and a changed entry breaks the chain', async () => {
    const first = await appendEntry([], { at: NOW, kind: 'grant_created', summary: 'grant g1' });
    const second = await appendEntry([first], { at: NOW, kind: 'lookup', summary: 'monid run' });
    expect(second.prevHash).toBe(first.hash);
    expect(await verifyChain([first, second])).toEqual({ ok: true, firstBadSeq: null });

    const tampered = { ...second, summary: 'altered' };
    const broken = await verifyChain([first, tampered]);
    expect(broken.ok).toBe(false);
    expect(broken.firstBadSeq).toBe(2);
  });

  it('a broken link is detected even when hashes are recomputed', async () => {
    const first = await appendEntry([], { at: NOW, kind: 'k', summary: 's1' });
    const second = await appendEntry([first], { at: NOW, kind: 'k', summary: 's2' });
    const relinked = { ...second, prevHash: 'f'.repeat(64) };
    expect((await verifyChain([first, relinked])).firstBadSeq).toBe(2);
  });

  it('exports and error traces are redacted', () => {
    expect(redact('card 4111111111111111 used')).toBe('card [redacted-card] used');
    expect(redact('key abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789 leaked')).toBe('key [redacted-hash] leaked');
    expect(redact('plain text')).toBe('plain text');
  });
});
