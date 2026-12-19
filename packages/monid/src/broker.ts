import type { LookupBroker, LookupKind, LookupResult, OutboundCall } from '@lifeos/contracts';
import { MonidClient, type MonidRun } from './client.js';
import { ulid } from './ulid.js';

export const ALLOWED_FIELDS: Record<LookupKind, readonly string[]> = {
  price: ['query', 'modelNumber', 'domain', 'currency'],
  shopping: ['query', 'category', 'domain', 'currency'],
  repair_shops: ['query', 'region'],
  trip_flights: ['origin', 'destination', 'date', 'cabin'],
  trip_hotels: ['city', 'checkIn', 'checkOut', 'rooms'],
  reviews: ['query', 'modelNumber', 'domain'],
  sold_listings: ['query', 'modelNumber', 'domain'],
  product_detail: ['modelNumber', 'domain'],
  product_offers: ['modelNumber', 'domain', 'currency'],
};

const CACHE_TTL_MS = 60 * 60 * 1000;
const PROVIDER = 'shop';

export interface BrokerDeps {
  clock: () => Date;
  writeReceipt: (call: OutboundCall) => Promise<void>;
  endpoints?: Partial<Record<LookupKind, string[]>>;
}

interface CacheEntry {
  result: LookupResult;
  storedAtMs: number;
}

function emptyResult(status: LookupResult['status'], clock: () => Date, extra: Partial<LookupResult> = {}): LookupResult {
  return {
    status,
    items: [],
    observedAt: clock().toISOString(),
    fromCache: false,
    ...extra,
  };
}

function mapRun(run: MonidRun): LookupResult['status'] {
  if (run.status === 'BLOCKED') return 'blocked_cap';
  if (run.status === 'TIMED_OUT') return 'timeout_stale';
  if (run.status !== 'COMPLETED') return 'failed';
  if (run.providerHttpStatus === 404) return 'no_result';
  if (run.providerHttpStatus !== null && run.providerHttpStatus >= 400) return 'failed';
  return 'ok';
}

function cacheKey(kind: LookupKind, fields: Readonly<Record<string, string | number>>): string {
  const parts = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${String(fields[k])}`);
  return `${kind}|${parts.join('|')}`;
}

export class LookupBrokerImpl implements LookupBroker {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly client: MonidClient,
    private readonly deps: BrokerDeps,
  ) {}

  async run(req: {
    kind: LookupKind;
    fields: Readonly<Record<string, string | number>>;
    maxCostUsd: number;
    vaultId: string;
    caseId?: string;
    idempotencyKey: string;
  }): Promise<LookupResult> {
    const allowed = ALLOWED_FIELDS[req.kind];
    const unknown = Object.keys(req.fields).filter((f) => !allowed.includes(f));
    if (unknown.length > 0) return emptyResult('failed', this.deps.clock);

    const key = cacheKey(req.kind, req.fields);
    const cached = this.cache.get(key);
    if (cached && this.deps.clock().getTime() - cached.storedAtMs < CACHE_TTL_MS) {
      return { ...cached.result, fromCache: true };
    }

    const ladder = this.deps.endpoints?.[req.kind] ?? ['search'];
    let lastStatus: LookupResult['status'] = 'no_result';
    for (const endpoint of ladder) {
      const outcome = await this.runEndpoint(req, endpoint);
      if (outcome.result.status === 'ok') {
        this.cache.set(key, { result: outcome.result, storedAtMs: this.deps.clock().getTime() });
        return outcome.result;
      }
      lastStatus = outcome.result.status;
      if (outcome.result.status !== 'no_result' && outcome.result.status !== 'endpoint_retired') {
        return outcome.result;
      }
    }
    return emptyResult(lastStatus, this.deps.clock);
  }

  private async runEndpoint(
    req: {
      kind: LookupKind;
      fields: Readonly<Record<string, string | number>>;
      maxCostUsd: number;
      vaultId: string;
      caseId?: string;
      idempotencyKey: string;
    },
    endpoint: string,
  ): Promise<{ result: LookupResult }> {
    const started = this.deps.clock().getTime();
    const runInput: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.fields)) runInput[k] = String(v);

    let response = await this.client.run({
      provider: PROVIDER,
      endpoint,
      input: { body: runInput },
      maxCost: req.maxCostUsd,
      idempotencyKey: req.idempotencyKey,
      tag: req.kind,
    });

    if (!response.ok && response.error.errorCode === 'NO_KEY') {
      return { result: emptyResult('not_set_up', this.deps.clock) };
    }
    if (!response.ok && response.error.httpStatus === 429 && response.error.retryAfterSeconds !== null) {
      const waitSeconds = response.error.retryAfterSeconds;
      await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
      response = await this.client.run({
        provider: PROVIDER,
        endpoint,
        input: { body: runInput },
        maxCost: req.maxCostUsd,
        idempotencyKey: req.idempotencyKey,
        tag: req.kind,
      });
    }
    if (!response.ok) {
      const mapped = mapHttpError(response.error.httpStatus, response.error.errorCode);
      const result = emptyResult(mapped, this.deps.clock, {
        retryAfterSeconds: response.error.retryAfterSeconds ?? undefined,
      });
      if (mapped !== 'not_set_up') {
        await this.writeReceiptRow(req, endpoint, started, mapped, null, 'unknown');
      }
      return { result };
    }

    const run = response.value;
    const status = mapRun(run);
    const receiptId = `call_${ulid(this.deps.clock().getTime())}`;
    if (status !== 'not_set_up') {
      await this.writeReceiptRow(req, endpoint, started, status, run.costUsd, receiptId, run.runId);
    }
    const items = extractItems(run.output);
    const result: LookupResult = {
      status,
      items,
      observedAt: this.deps.clock().toISOString(),
      fromCache: false,
      endpointUsed: endpoint,
      receiptId,
    };
    return { result };
  }

  private async writeReceiptRow(
    req: { kind: LookupKind; fields: Readonly<Record<string, string | number>>; vaultId: string; caseId?: string },
    endpoint: string,
    startedMs: number,
    status: OutboundCall['status'],
    billedCostUsd: number | null,
    receiptId: string,
    runId?: string,
  ): Promise<void> {
    const sent = Object.keys(req.fields).filter((f) => ALLOWED_FIELDS[req.kind].includes(f));
    const notSent = Object.keys(req.fields).filter((f) => !ALLOWED_FIELDS[req.kind].includes(f));
    await this.deps.writeReceipt({
      id: receiptId,
      caseId: req.caseId ?? null,
      destination: 'monid',
      provider: PROVIDER,
      endpoint,
      fieldsSent: sent,
      notSent,
      at: this.deps.clock().toISOString(),
      latencyMs: Math.max(0, this.deps.clock().getTime() - startedMs),
      billedCostUsd,
      runId: runId ?? 'unknown',
      status,
      vaultId: req.vaultId,
    });
  }
}

function mapHttpError(httpStatus: number, errorCode: string): LookupResult['status'] {
  if (errorCode === 'NO_KEY') return 'not_set_up';
  if (httpStatus === 400 && errorCode === 'MAX_COST_EXCEEDED') return 'above_cost_cap';
  if (httpStatus === 401 || httpStatus === 403) return 'not_set_up';
  if (httpStatus === 402) return 'credit_used_up';
  if (httpStatus === 408 || errorCode === 'TIMED_OUT') return 'timeout_stale';
  if (httpStatus === 410 || errorCode === 'ENDPOINT_RETIRED') return 'endpoint_retired';
  if (httpStatus === 429) return 'rate_limited';
  return 'failed';
}

function extractItems(output: unknown): unknown[] {
  if (output !== null && typeof output === 'object' && 'items' in output) {
    const items = (output as { items: unknown }).items;
    if (Array.isArray(items)) return items;
  }
  if (Array.isArray(output)) return output;
  return [];
}
