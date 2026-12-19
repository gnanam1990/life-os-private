import type { Migration } from '../src/migrations.js';

// Ledger tables: entries keep pending/posted/reversed/refunded apart; each
// allocation rows ties one credit entry to one obligation, once.
export const ledgerMigrations: readonly Migration[] = [
  {
    version: 1,
    name: 'ledger_entries_and_allocations',
    sql: `CREATE TABLE IF NOT EXISTS ledger_entries (
      id TEXT PRIMARY KEY,
      vault_id TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('pending','posted','reversed','refunded')),
      direction TEXT NOT NULL CHECK (direction IN ('debit','credit')),
      at TEXT NOT NULL,
      has_receipt INTEGER NOT NULL DEFAULT 0,
      payload BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ledger_allocations (
      id TEXT PRIMARY KEY,
      vault_id TEXT NOT NULL,
      credit_entry_id TEXT NOT NULL,
      obligation_id TEXT NOT NULL,
      payload BLOB NOT NULL,
      UNIQUE (credit_entry_id, obligation_id)
    );
    CREATE TABLE IF NOT EXISTS merchant_aliases (
      id TEXT PRIMARY KEY,
      vault_id TEXT NOT NULL,
      alias TEXT NOT NULL,
      canonical TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('owner','import','rule'))
    );`,
  },
];
