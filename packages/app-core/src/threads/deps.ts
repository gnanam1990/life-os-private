import type {
  ApiEnvelope,
  Case,
  MessageReader,
  OutboundCall,
  Workspace,
} from '@lifeos/contracts';
import type { ThreadStore } from '@lifeos/store';
import type { CoreRequest } from '../core.js';
import type { DocumentReading } from '../routes/documents.js';
import type { ThreadBus } from './bus.js';

export type RequestContext = CoreRequest['context'];

// What the thread routes and the reply pipeline need from the core. `call` re-enters the core's
// own route table, so a reply reuses the existing handlers (cases, preview, screen, receipts,
// actions, voice questions) and never duplicates their money logic.
export interface ThreadDeps {
  store(vaultId: string): Promise<ThreadStore | null>;
  call(context: RequestContext, method: string, path: string, body?: unknown, query?: Record<string, string>): Promise<ApiEnvelope>;
  workspace(vaultId: string, id: string): Promise<Workspace | null>;
  caseById(vaultId: string, id: string): Promise<Case | null>;
  documentForSource(vaultId: string, sourceId: string): Promise<DocumentReading | null>;
  writeReceipt(call: OutboundCall): Promise<void>;
  isLocked(vaultId: string): boolean;
  messageReader: MessageReader | undefined;
  bus: ThreadBus;
  nowIso(): string;
  newId(prefix: string): string;
}

export function envelopeOk(data: unknown, meta: Record<string, unknown> = {}): ApiEnvelope {
  return { success: true, data, error: null, meta } as ApiEnvelope;
}

export function envelopeFail(code: string, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

export function errorCodeOf(envelope: ApiEnvelope): string {
  return envelope.success ? 'INTERNAL' : envelope.error.code;
}
