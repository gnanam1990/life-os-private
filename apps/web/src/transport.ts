// Transport port: how the shell reaches the app core. The browser shell uses
// HttpTransport; the desktop and mobile shells add their own in M14/M20.

export interface Transport {
  get(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  post(path: string, body: unknown): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  patch(path: string, body: unknown): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  put(path: string, body: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
}

export class HttpTransport implements Transport {
  private readonly baseUrl: string;
  private readonly sessionToken: string | undefined;
  private readonly vaultId: string;
  private readonly actorId: string;

  constructor(baseUrl: string, sessionToken?: string, vaultId = '', actorId = 'owner') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.sessionToken = sessionToken;
    this.vaultId = vaultId;
    this.actorId = actorId;
  }

  private headers(write: boolean): Record<string, string> {
    const h: Record<string, string> = {
      'content-type': 'application/json',
      'x-vault-id': this.vaultId,
      'x-actor-id': this.actorId,
    };
    if (this.sessionToken !== undefined) h['authorization'] = `Bearer ${this.sessionToken}`;
    if (write) h['x-request-id'] = crypto.randomUUID();
    return h;
  }

  private async send(method: string, path: string, body?: unknown) {
    try {
      const init: RequestInit = { method, headers: this.headers(method !== 'GET') };
      if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
      const res = await fetch(`${this.baseUrl}${path}`, init);
      const json = (await res.json()) as unknown;
      if (!res.ok) return { ok: false as const, error: `HTTP ${res.status}` };
      return { ok: true as const, value: json };
    } catch {
      return { ok: false as const, error: 'network' };
    }
  }

  async get(path: string) {
    return this.send('GET', path);
  }

  async post(path: string, body: unknown) {
    return this.send('POST', path, body);
  }

  async patch(path: string, body: unknown) {
    return this.send('PATCH', path, body);
  }

  async put(path: string, body: string) {
    return this.send('PUT', path, body);
  }

  /** Confirm the listener is the Life OS service before a key is ever sent. */
  async verifyService(): Promise<boolean> {
    const res = await this.get('/v1/health');
    if (!res.ok) return false;
    const body = res.value as { ok?: unknown } | null;
    return body !== null && body.ok === true;
  }
}
