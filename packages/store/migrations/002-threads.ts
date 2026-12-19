import type { Migration } from '../src/migrations.js';

// Chat thread tables (docs/design/CHAT-UI.md 3.1 to 3.2). Payloads are AES-GCM encrypted with
// the vault key and bound to their row, like every other vault record; only ids, order keys
// and flags are plain so the store can page, order and match without decrypting.
export const threadMigrations: readonly Migration[] = [
  {
    version: 2,
    name: 'threads_messages_links_events',
    sql: `CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      vault_id TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      case_id TEXT,
      revision INTEGER NOT NULL,
      activity_at TEXT NOT NULL,
      preview_accepted INTEGER NOT NULL DEFAULT 0,
      payload BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS threads_by_vault ON threads (vault_id, activity_at);
    CREATE UNIQUE INDEX IF NOT EXISTS threads_one_per_case ON threads (case_id) WHERE case_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS thread_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      vault_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      payload BLOB NOT NULL,
      UNIQUE (thread_id, seq)
    );
    CREATE TABLE IF NOT EXISTS thread_links (
      thread_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      vault_id TEXT NOT NULL,
      object_type TEXT NOT NULL,
      object_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (thread_id, message_id, object_type, object_id)
    );
    CREATE INDEX IF NOT EXISTS thread_links_by_object ON thread_links (vault_id, object_type, object_id);
    CREATE TABLE IF NOT EXISTS thread_events (
      cursor INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id TEXT NOT NULL,
      vault_id TEXT NOT NULL,
      payload BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS thread_events_by_thread ON thread_events (thread_id, cursor);
    CREATE TABLE IF NOT EXISTS thread_event_floor (
      thread_id TEXT PRIMARY KEY,
      floor INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS thread_requests (
      request_id TEXT PRIMARY KEY,
      result BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS thread_part_retry (
      part_id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL,
      payload BLOB NOT NULL
    )`,
  },
];
