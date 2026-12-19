export const packageName = '@lifeos/store';

export { Repository, type WriteError, type WriteOptions } from './repository.js';
export { openVault, migrationMismatch, type OpenError, type OpenedVault } from './vault.js';
export { applyMigrations, type Migration } from './migrations.js';
export { encryptAesGcm, decryptAesGcm, sha256Hex, randomKey } from './crypto.js';
export {
  storeAttachment,
  readAttachment,
  type StoredAttachment,
} from './attachments.js';
export {
  insertEntry,
  entriesForVault,
  insertAllocation,
  allocationsForObligation,
  type LedgerEntryRow,
  type AllocationRow,
} from './repos/ledger.js';
export { ledgerMigrations } from '../migrations/001-ledger.js';
export { threadMigrations } from '../migrations/002-threads.js';
export {
  ThreadStore,
  THREAD_EVENTS_KEPT,
  type ThreadWriteError,
  type ThreadListQuery,
  type EventsSince,
  type RetryRecord,
} from './repos/threads.js';
