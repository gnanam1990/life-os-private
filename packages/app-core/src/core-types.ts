import type { ApiEnvelope, Case, Decision, Envelope, Offer, Quote, Scenario, TripComponent } from '@lifeos/contracts';
import type { OpenedVault, Repository, ThreadStore } from '@lifeos/store';
import type { DocumentReading } from './routes/documents.js';

// The request, envelope and per-vault repository shapes shared by core.ts and the route
// modules split out of it.

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'CONFLICT_STALE_REVISION'
  | 'NOT_FOUND'
  | 'SCOPE_DENIED'
  | 'NOT_SET_UP'
  | 'SOURCE_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'COST_CAP_EXCEEDED'
  | 'CURRENCY_MISMATCH'
  | 'MODEL_ROUTE_NONE'
  | 'LOCKED'
  | 'APPROVAL_INVALID'
  | 'INTERNAL';

export interface CoreRequest {
  method: string;
  path: string;
  body?: unknown;
  query?: Record<string, string>;
  context: {
    actorId: string;
    vaultId: string;
    workspaceId?: string;
    requestId: string;
    expectedRevision?: number;
  };
}

export function withQueryFromPath(req: CoreRequest): CoreRequest {
  const mark = req.path.indexOf('?');
  if (mark < 0) return req;
  const query: Record<string, string> = { ...(req.query ?? {}) };
  for (const [k, v] of new URLSearchParams(req.path.slice(mark + 1))) query[k] = v;
  return { ...req, path: req.path.slice(0, mark), query };
}

// Hosts without a revision header (the in-process and IPC transports) send
// the expected revision as `?expectedRevision=n`. A header value wins.
export function withRevisionFromQuery(req: CoreRequest): CoreRequest {
  if (req.context.expectedRevision !== undefined) return req;
  const raw = req.query?.['expectedRevision'];
  if (raw === undefined || !/^[1-9]\d{0,8}$/.test(raw)) return req;
  return { ...req, context: { ...req.context, expectedRevision: Number.parseInt(raw, 10) } };
}

export function ok(data: unknown, meta: Record<string, unknown> = {}): ApiEnvelope {
  return { success: true, data, error: null, meta } as ApiEnvelope;
}

export function fail(code: ErrorCode, message: string): ApiEnvelope {
  return {
    success: false,
    data: null,
    error: { code, message, fields: {} },
    meta: {},
  } as ApiEnvelope;
}

export interface VaultRepos {
  vault: OpenedVault;
  cases: Repository<Case>;
  offers: Repository<Offer>;
  scenarios: Repository<Scenario>;
  decisions: Repository<Decision>;
  quotes: Repository<Quote>;
  envelopes: Repository<Envelope>;
  tripComponents: Repository<TripComponent>;
  receipts: Repository<import('@lifeos/contracts').OutboundCall>;
  watches: Repository<import('@lifeos/contracts').Watch>;
  observations: Repository<import('@lifeos/contracts').Observation>;
  workspaces: Repository<import('@lifeos/contracts').Workspace>;
  grants: Repository<import('@lifeos/contracts').Grant>;
  actions: Repository<import('@lifeos/contracts').Action>;
  episodes: Repository<import('@lifeos/contracts').Episode>;
  documents: Repository<DocumentReading>;
  threads: ThreadStore;
}
