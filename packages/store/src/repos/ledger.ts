import type { Db, Result } from '@lifeos/contracts';
import { decryptAesGcm, encryptAesGcm } from '../crypto.js';

// Typed access to the ledger tables created by migrations/001-ledger.
//
// Amounts, merchants, account references and allocation sizes are sensitive:
// they travel inside an AES-GCM payload encrypted with the vault key, exactly
// like record rows. Cleartext columns are limited to what queries order and
// filter on — ids, state, direction and timestamps.

export interface LedgerEntryRow {
  id: string;
  vault_id: string;
  amount_minor: number;
  currency: string;
  state: 'pending' | 'posted' | 'reversed' | 'refunded';
  direction: 'debit' | 'credit';
  provider_reference: string | null;
  merchant: string;
  at: string;
  account_id: string;
  transfer_pair_id: string | null;
  has_receipt: number;
}

export interface AllocationRow {
  id: string;
  vault_id: string;
  credit_entry_id: string;
  obligation_id: string;
  amount_minor: number;
}

interface SensitiveEntry {
  amount_minor: number;
  currency: string;
  provider_reference: string | null;
  merchant: string;
  account_id: string;
  transfer_pair_id: string | null;
}

async function seal(key: Uint8Array, _table: string, _id: string, _vaultId: string, value: unknown): Promise<Uint8Array> {
  return encryptAesGcm(key, new TextEncoder().encode(JSON.stringify(value)));
}

async function unseal<T>(key: Uint8Array, _table: string, _id: string, _vaultId: string, payload: Uint8Array): Promise<T | null> {
  const plain = await decryptAesGcm(key, payload);
  if (!plain.ok) return null;
  try {
    return JSON.parse(new TextDecoder().decode(plain.value)) as T;
  } catch {
    return null;
  }
}

export async function insertEntry(db: Db, key: Uint8Array, row: LedgerEntryRow): Promise<void> {
  const payload = await seal(key, 'ledger_entries', row.id, row.vault_id, {
    amount_minor: row.amount_minor,
    currency: row.currency,
    provider_reference: row.provider_reference,
    merchant: row.merchant,
    account_id: row.account_id,
    transfer_pair_id: row.transfer_pair_id,
  } satisfies SensitiveEntry);
  await db.execute(
    `INSERT INTO ledger_entries (id, vault_id, state, direction, at, has_receipt, payload)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [row.id, row.vault_id, row.state, row.direction, row.at, row.has_receipt, payload],
  );
}

interface StoredEntry {
  id: string;
  vault_id: string;
  state: 'pending' | 'posted' | 'reversed' | 'refunded';
  direction: 'debit' | 'credit';
  at: string;
  has_receipt: number;
  payload: Uint8Array;
}

export async function entriesForVault(db: Db, key: Uint8Array, vaultId: string): Promise<readonly LedgerEntryRow[]> {
  const rows = await db.query<StoredEntry>(
    'SELECT id, vault_id, state, direction, at, has_receipt, payload FROM ledger_entries WHERE vault_id = ? ORDER BY at, id',
    [vaultId],
  );
  const out: LedgerEntryRow[] = [];
  for (const row of rows) {
    const sensitive = await unseal<SensitiveEntry>(key, 'ledger_entries', row.id, row.vault_id, row.payload);
    if (sensitive === null) continue;
    out.push({ ...row, ...sensitive, payload: undefined } as unknown as LedgerEntryRow);
  }
  return out;
}

export async function insertAllocation(db: Db, key: Uint8Array, row: AllocationRow): Promise<Result<true, 'CREDIT_REUSED'>> {
  const pair = await db.query<AllocationRow>(
    'SELECT id FROM ledger_allocations WHERE credit_entry_id = ? AND obligation_id = ?',
    [row.credit_entry_id, row.obligation_id],
  );
  if (pair.length > 0) return { ok: false, error: 'CREDIT_REUSED' };
  // A credit never funds more than it holds: allocations across all
  // obligations together may not exceed the credit's amount.
  const entries = await db.query<StoredEntry>(
    'SELECT id, vault_id, state, direction, at, has_receipt, payload FROM ledger_entries WHERE id = ? AND vault_id = ?',
    [row.credit_entry_id, row.vault_id],
  );
  const entry = entries[0];
  if (entry === undefined) return { ok: false, error: 'CREDIT_REUSED' };
  const sensitive = await unseal<SensitiveEntry>(key, 'ledger_entries', entry.id, entry.vault_id, entry.payload);
  if (sensitive === null) return { ok: false, error: 'CREDIT_REUSED' };
  const siblings = await db.query<{ id: string; payload: Uint8Array }>(
    'SELECT id, payload FROM ledger_allocations WHERE credit_entry_id = ? AND vault_id = ?',
    [row.credit_entry_id, row.vault_id],
  );
  let allocated = 0;
  for (const sibling of siblings) {
    const part = await unseal<{ amount_minor: number }>(key, 'ledger_allocations', sibling.id, row.vault_id, sibling.payload);
    if (part === null) return { ok: false, error: 'CREDIT_REUSED' };
    allocated += part.amount_minor;
  }
  if (allocated + row.amount_minor > sensitive.amount_minor) return { ok: false, error: 'CREDIT_REUSED' };
  const payload = await seal(key, 'ledger_allocations', row.id, row.vault_id, { amount_minor: row.amount_minor });
  await db.execute(
    'INSERT INTO ledger_allocations (id, vault_id, credit_entry_id, obligation_id, payload) VALUES (?, ?, ?, ?, ?)',
    [row.id, row.vault_id, row.credit_entry_id, row.obligation_id, payload],
  );
  return { ok: true, value: true };
}

export async function allocationsForObligation(db: Db, key: Uint8Array, vaultId: string, obligationId: string): Promise<readonly AllocationRow[]> {
  const rows = await db.query<{ id: string; vault_id: string; credit_entry_id: string; obligation_id: string; payload: Uint8Array }>(
    'SELECT id, vault_id, credit_entry_id, obligation_id, payload FROM ledger_allocations WHERE vault_id = ? AND obligation_id = ?',
    [vaultId, obligationId],
  );
  const out: AllocationRow[] = [];
  for (const row of rows) {
    const part = await unseal<{ amount_minor: number }>(key, 'ledger_allocations', row.id, row.vault_id, row.payload);
    if (part === null) continue;
    out.push({ id: row.id, vault_id: row.vault_id, credit_entry_id: row.credit_entry_id, obligation_id: row.obligation_id, amount_minor: part.amount_minor });
  }
  return out;
}
