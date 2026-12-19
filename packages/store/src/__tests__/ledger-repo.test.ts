import { describe, expect, it } from 'vitest';
import { MemoryDbFactory } from '../drivers/memory.js';
import { applyMigrations } from '../migrations.js';
import { ledgerMigrations } from '../../migrations/001-ledger.js';
import { allocationsForObligation, entriesForVault, insertAllocation, insertEntry, type LedgerEntryRow } from '../repos/ledger.js';

function row(id: string, overrides: Partial<LedgerEntryRow> = {}): LedgerEntryRow {
  return {
    id,
    vault_id: 'vault1',
    amount_minor: 200000,
    currency: 'USD',
    state: 'posted',
    direction: 'credit',
    provider_reference: null,
    merchant: 'Acme Payroll',
    at: '2026-12-10T00:00:00.000Z',
    account_id: 'acct1',
    transfer_pair_id: null,
    has_receipt: 1,
    ...overrides,
  };
}

describe('ledger tables', () => {
  it('applies the migration, stores entries and refuses a duplicate allocation', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const opened = await factory.open(':memory:', key);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const db = opened.value;
    const applied = await applyMigrations(db, ledgerMigrations);
    expect(applied.ok).toBe(true);

    await insertEntry(db, key, row('e1'));
    const entries = await entriesForVault(db, key, 'vault1');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.amount_minor).toBe(200000);

    const first = await insertAllocation(db, key, { id: 'a1', vault_id: 'vault1', credit_entry_id: 'e1', obligation_id: 'ob1', amount_minor: 200000 });
    expect(first.ok).toBe(true);
    const dupe = await insertAllocation(db, key, { id: 'a2', vault_id: 'vault1', credit_entry_id: 'e1', obligation_id: 'ob1', amount_minor: 1 });
    expect(!dupe.ok && dupe.error).toBe('CREDIT_REUSED');
    const allocations = await allocationsForObligation(db, key, 'vault1', 'ob1');
    expect(allocations).toHaveLength(1);

    // one credit never funds two obligations beyond what it holds
    const other = await insertAllocation(db, key, { id: 'a3', vault_id: 'vault1', credit_entry_id: 'e1', obligation_id: 'ob2', amount_minor: 1 });
    expect(!other.ok && other.error).toBe('CREDIT_REUSED');

    // amounts and merchants never appear in cleartext columns
    const cols = await db.query<{ name: string }>("SELECT name FROM pragma_table_info('ledger_entries')");
    expect(cols.map((c) => c.name)).not.toContain('merchant');
    expect(cols.map((c) => c.name)).not.toContain('amount_minor');

    // migration is idempotent and checksum-stable
    const again = await applyMigrations(db, ledgerMigrations);
    expect(again.ok).toBe(true);
    await db.close();
  });
});
