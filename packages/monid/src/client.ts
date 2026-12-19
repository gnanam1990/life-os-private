import type { HttpClient } from '@lifeos/contracts';

export type MonidRunStatus =
  | 'READY'
  | 'RUNNING'
  | 'STOPPING'
  | 'COMPLETED'
  | 'FAILED'
  | 'BLOCKED'
  | 'STOPPED'
  | 'TIMED_OUT';

export interface MonidRun {
  runId: string;
  status: MonidRunStatus;
  output: unknown;
  providerHttpStatus: number | null;
  costUsd: number | null;
  deprecation?: unknown;
}

export interface MonidError {
  httpStatus: number;
  errorCode: string;
  retryAfterSeconds: number | null;
}

export type ClientResult<T> = { ok: true; value: T } | { ok: false; error: MonidError };

export interface ClientOptions {
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPolls?: number;
}

interface RunResponseBody {
  runId?: string;
  status?: string;
  output?: unknown;
  providerResponse?: { httpStatus?: number };
  cost?: { value?: number; currency?: string };
  price?: number;
}

interface ErrorBody {
  errorCode?: string;
  code?: string;
}

function parseRun(body: string): MonidRun {
  const parsed = JSON.parse(body) as RunResponseBody;
  const costValue = parsed.cost?.value ?? parsed.price ?? null;
  return {
    runId: parsed.runId ?? '',
    status: (parsed.status ?? 'FAILED') as MonidRunStatus,
    output: parsed.output ?? null,
    providerHttpStatus: parsed.providerResponse?.httpStatus ?? null,
    costUsd: costValue,
  };
}

function parseError(status: number, headers: Record<string, string>, body: string): MonidError {
  let errorCode = `HTTP_${status}`;
  try {
    const parsed = JSON.parse(body) as ErrorBody;
    errorCode = parsed.errorCode ?? parsed.code ?? errorCode;
  } catch {
    // not JSON; keep the HTTP-derived code
  }
  const retryAfter = headers['retry-after'];
  return {
    httpStatus: status,
    errorCode,
    retryAfterSeconds: retryAfter !== undefined ? Number.parseInt(retryAfter, 10) : null,
  };
}

export class MonidClient {
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly pollIntervalMs: number;
  private readonly maxPolls: number;

  constructor(
    private readonly http: HttpClient,
    private readonly baseUrl: string,
    private readonly getKey: () => Promise<string | null>,
    options: ClientOptions = {},
  ) {
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.pollIntervalMs = options.pollIntervalMs ?? 2000;
    this.maxPolls = options.maxPolls ?? 30;
  }

  private async post(path: string, payload: object, idempotencyKey?: string): Promise<ClientResult<string>> {
    const key = await this.getKey();
    if (key === null) return { ok: false, error: { httpStatus: 0, errorCode: 'NO_KEY', retryAfterSeconds: null } };
    const headers: Record<string, string> = {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    };
    if (idempotencyKey !== undefined) headers['idempotency-key'] = idempotencyKey;
    const res = await this.http.request({
      method: 'POST',
      url: `${this.baseUrl}${path}`,
      headers,
      body: JSON.stringify(payload),
      timeoutMs: 30000,
    });
    if (!res.ok) return { ok: false, error: { httpStatus: 0, errorCode: res.error, retryAfterSeconds: null } };
    if (res.value.status >= 400) {
      return { ok: false, error: parseError(res.value.status, res.value.headers, res.value.body) };
    }
    return { ok: true, value: res.value.body };
  }

  private async get(path: string): Promise<ClientResult<string>> {
    const key = await this.getKey();
    if (key === null) return { ok: false, error: { httpStatus: 0, errorCode: 'NO_KEY', retryAfterSeconds: null } };
    const res = await this.http.request({
      method: 'GET',
      url: `${this.baseUrl}${path}`,
      headers: { authorization: `Bearer ${key}` },
      timeoutMs: 30000,
    });
    if (!res.ok) return { ok: false, error: { httpStatus: 0, errorCode: res.error, retryAfterSeconds: null } };
    if (res.value.status >= 400) {
      return { ok: false, error: parseError(res.value.status, res.value.headers, res.value.body) };
    }
    return { ok: true, value: res.value.body };
  }

  async discoverEndpoints(q: string): Promise<ClientResult<unknown>> {
    const res = await this.post('/v1/discover/endpoints', { q, readonly: true });
    if (!res.ok) return res;
    return { ok: true, value: JSON.parse(res.value) };
  }

  async inspect(provider: string, endpoint: string): Promise<ClientResult<unknown>> {
    const res = await this.post('/v1/inspect', { provider, endpoint });
    if (!res.ok) return res;
    return { ok: true, value: JSON.parse(res.value) };
  }

  async walletBalance(): Promise<ClientResult<{ balance: number; held: number; topup: number }>> {
    const res = await this.get('/v1/wallet/balance');
    if (!res.ok) return res;
    return { ok: true, value: JSON.parse(res.value) as { balance: number; held: number; topup: number } };
  }

  async getRun(runId: string): Promise<ClientResult<MonidRun>> {
    const res = await this.get(`/v1/runs/${runId}`);
    if (!res.ok) return res;
    return { ok: true, value: parseRun(res.value) };
  }

  async run(input: {
    provider: string;
    endpoint: string;
    input: { body?: object; queryParams?: object; pathParams?: object };
    maxCost: number;
    idempotencyKey: string;
    tag?: string;
  }): Promise<ClientResult<MonidRun>> {
    const payload: Record<string, unknown> = {
      provider: input.provider,
      endpoint: input.endpoint,
      input: input.input,
      maxCost: input.maxCost,
    };
    if (input.tag !== undefined) payload['tag'] = input.tag;
    const res = await this.post('/v1/run', payload, input.idempotencyKey);
    if (!res.ok) return res;
    const first = JSON.parse(res.value) as RunResponseBody;
    let run = parseRun(res.value);
    if (first.status === 'COMPLETED' || first.status === 'BLOCKED' || first.status === 'FAILED') return { ok: true, value: run };
    let polls = 0;
    while (run.status === 'READY' || run.status === 'RUNNING' || run.status === 'STOPPING') {
      if (polls >= this.maxPolls) {
        return { ok: false, error: { httpStatus: 408, errorCode: 'TIMED_OUT', retryAfterSeconds: null } };
      }
      await this.sleep(this.pollIntervalMs);
      const polled = await this.getRun(run.runId);
      if (!polled.ok) return polled;
      run = polled.value;
      polls += 1;
    }
    return { ok: true, value: run };
  }
}
