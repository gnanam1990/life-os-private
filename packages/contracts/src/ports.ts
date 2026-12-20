import type { CaseDescription } from './schemas/case-description.js';
import type { LookupResult } from './schemas/lookup-result.js';
import type { OcrReading } from './schemas/ocr-reading.js';
import type { ThreadStreamFrame } from './schemas/thread-event.js';

export type Result<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E; detail?: string };

export interface Clock {
  now(): Date;
  timezone(): string;
}

export type SqlValue = string | number | Uint8Array | null;

export interface Db {
  query<T>(sql: string, params?: readonly SqlValue[]): Promise<readonly T[]>;
  execute(sql: string, params?: readonly SqlValue[]): Promise<{ rowsAffected: number }>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface DbFactory {
  open(name: string, key: Uint8Array): Promise<Result<Db, 'WRONG_KEY' | 'UNAVAILABLE'>>;
}

export interface KeyProvider {
  getVaultKey(vaultId: string): Promise<Result<Uint8Array, 'NOT_FOUND' | 'LOCKED'>>;
  createVaultKey(vaultId: string): Promise<Uint8Array>;
  deleteVaultKey(vaultId: string): Promise<void>;
  // Restore installs the key the recovery key unwraps. Optional: a host that
  // cannot import keys rejects restores onto fresh installs honestly.
  importVaultKey?(vaultId: string, key: Uint8Array): Promise<void>;
}

export type SecretName = 'MONID_API_KEY' | 'OPENAI_API_KEY' | 'LOCAL_MODEL_API_KEY';

export interface SecretStore {
  has(name: SecretName): Promise<boolean>;
  get(name: SecretName): Promise<string | null>;
  set(name: SecretName, value: string): Promise<void>;
  delete(name: SecretName): Promise<void>;
}

export interface HttpRequest {
  method: 'GET' | 'POST';
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
}

export interface HttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface HttpClient {
  request(req: HttpRequest): Promise<Result<HttpResponse, 'TIMEOUT' | 'NETWORK'>>;
}

export interface Notifier {
  notify(note: { id: string; title: string; body: string; route: string }): Promise<void>;
}

export interface BackgroundTrigger {
  start(onTick: () => Promise<void>): Promise<void>;
  stop(): Promise<void>;
  capabilities(): { minIntervalMinutes: number; runsWhenAppClosed: boolean };
}

export interface FileStore {
  put(vaultId: string, bytes: Uint8Array): Promise<{ digest: string }>;
  get(vaultId: string, digest: string): Promise<Result<Uint8Array, 'NOT_FOUND'>>;
  delete(vaultId: string, digest: string): Promise<void>;
}

export interface Transcript {
  text: string;
  segments: readonly { text: string; confidence: number }[];
}

export interface OcrClient {
  read(file: Uint8Array, mime: string): Promise<Result<OcrReading, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>>;
}

export interface SpeechClient {
  transcribe(audio: Uint8Array, mime: string): Promise<Result<Transcript, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>>;
}

export type OpinionKind = 'mirror' | 'advisor' | 'challenger';

export type ComponentGroup = string;

export type ModelRoute = 'states_only' | 'text_with_preview' | 'local' | 'none';

export type FallbackReason =
  | 'generator_unavailable'
  | 'not_set_up'
  | 'endpoint_unreachable'
  | 'invalid_twice'
  | 'route_none';

export interface ScreenMeta {
  model: string;
  promptRevision: string;
  retries: number;
  ms: number;
}

/** One model call a generation made, for its Receipt row (PRD US-13). No keys, no content. */
export interface ScreenCall {
  endpoint: string;
  /** The model the call named, for the Receipt (acceptance 0.1.0). Optional and additive. */
  model?: string;
  fieldsSent: readonly string[];
  notSent: readonly string[];
  latencyMs: number;
  status: 'ok' | 'not_set_up' | 'timeout_stale' | 'failed';
}

export interface ScreenGenerator {
  generate(input: {
    caseDescription: CaseDescription;
    group: ComponentGroup;
    allowedIds: readonly string[];
    expectedStances: Readonly<Record<OpinionKind, string>>;
    route: ModelRoute;
  }): Promise<
    | { fallback: false; program: string; meta: ScreenMeta; calls?: readonly ScreenCall[] }
    | { fallback: true; reason: FallbackReason; calls?: readonly ScreenCall[] }
  >;
}

export type DraftPurpose = 'reply' | 'reminder' | 'notice' | 'quote_request';

export interface DraftWriter {
  draft(input: {
    purpose: DraftPurpose;
    previewedText: string;
    previewHash: string;
    route: ModelRoute;
  }): Promise<Result<{ text: string }, 'NOT_SET_UP' | 'ROUTE_DENIED' | 'PREVIEW_MISMATCH' | 'UNAVAILABLE'>>;
  /** The endpoints the drafts may go to (no keys), so the preview can name the one it uses. */
  endpoints?(): { hosted?: { baseUrl: string; model: string }; local?: { baseUrl: string; model: string } };
}

// The "Read a message" model call (docs/DECISIONS.md D-read-message). The core masks the text
// before calling and validates the output with ReadMessageOutputSchema; the reader only picks
// among the closed intent list and never acts. Every attempt that reached an endpoint reports it,
// so the core can write the receipt row (fields sent: masked_text).
export type MessageReaderResult =
  | { status: 'ok'; output: unknown; endpoint: string; latencyMs: number; model?: string }
  | { status: 'failed'; endpoint: string; latencyMs: number; model?: string }
  | { status: 'not_set_up' }
  | { status: 'route_denied' };

export interface MessageReader {
  read(input: {
    maskedText: string;
    slots: readonly { token: string; kind: string }[];
    intents: readonly string[];
    route: ModelRoute;
  }): Promise<MessageReaderResult>;
}

export type LookupKind =
  | 'price'
  | 'shopping'
  | 'repair_shops'
  | 'trip_flights'
  | 'trip_hotels'
  | 'reviews'
  | 'sold_listings'
  | 'product_detail'
  | 'product_offers';

export interface LookupBroker {
  run(req: {
    kind: LookupKind;
    fields: Readonly<Record<string, string | number>>;
    maxCostUsd: number;
    vaultId: string;
    caseId?: string;
    idempotencyKey: string;
    // Marks the receipt row so callers can attribute spend, e.g. a watch id.
    receiptPurpose?: string;
  }): Promise<LookupResult>;
}

export interface RequestContext {
  actorId: string;
  vaultId: string;
  workspaceId?: string;
  requestId: string;
  expectedRevision?: number;
}

export interface ApiRequest {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
  context: RequestContext;
}

export interface CaseEvent {
  cursor: string;
  caseId: string;
  kind: string;
  at: string;
  payload: Record<string, unknown>;
}

export type { ApiEnvelope as ApiResponse } from './schemas/api-envelope.js';

// What a stream delivers: case progress events, or thread frames (docs/design/CHAT-UI.md 3.2).
export type StreamEvent = CaseEvent | ThreadStreamFrame;

export interface Transport {
  send(req: ApiRequest): Promise<import('./schemas/api-envelope.js').ApiEnvelope>;
  // Optional. Opens a stream on an events path (`/v1/cases/{id}/events`,
  // `/v1/threads/{id}/events`) from `cursor` (null = from now) and returns the unsubscribe
  // function. HTTP: Server-Sent Events; desktop: an IPC event channel; mobile: an in-process
  // callback. A host without it polls the same path with `?cursor=` every THREAD_EVENT_POLL_MS.
  // `onError` receives an error code when the stream ends abnormally; the caller resumes from
  // its last applied cursor.
  subscribe?(
    path: string,
    cursor: string | null,
    onEvent: (e: StreamEvent) => void,
    onError?: (code: 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE') => void,
  ): () => void;
}

export interface Ports {
  clock: Clock;
  dbFactory: DbFactory;
  keyProvider: KeyProvider;
  secretStore: SecretStore;
  httpClient: HttpClient;
  notifier?: Notifier;
  backgroundTrigger?: BackgroundTrigger;
  fileStore?: FileStore;
  ocrClient?: OcrClient;
  speechClient?: SpeechClient;
  screenGenerator?: ScreenGenerator;
  draftWriter?: DraftWriter;
  lookupBroker?: LookupBroker;
  messageReader?: MessageReader;
}
