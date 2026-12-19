// Transport port: how the shell reaches the app core. The browser shell uses
// HttpTransport; the desktop and mobile shells add their own in M14/M20.

export interface Transport {
  get(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  put(path: string, body: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
}

export class HttpTransport implements Transport {
  private readonly baseUrl: string;
  private readonly sessionToken: string | undefined;

  constructor(baseUrl: string, sessionToken?: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.sessionToken = sessionToken;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'content-type': 'application/json' };
    if (this.sessionToken !== undefined) h['authorization'] = `Bearer ${this.sessionToken}`;
    return h;
  }

  async get(path: string) {
    try {
      const res = await fetch(`${this.baseUrl}${path}`, { headers: this.headers() });
      if (!res.ok) return { ok: false as const, error: `HTTP ${res.status}` };
      return { ok: true as const, value: (await res.json()) as unknown };
    } catch {
      return { ok: false as const, error: 'network' };
    }
  }

  async put(path: string, body: string) {
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: 'PUT',
        headers: this.headers(),
        body,
      });
      if (!res.ok) return { ok: false as const, error: `HTTP ${res.status}` };
      return { ok: true as const, value: (await res.json()) as unknown };
    } catch {
      return { ok: false as const, error: 'network' };
    }
  }

  /** Confirm the listener is the Life OS service before a key is ever sent. */
  async verifyService(): Promise<boolean> {
    const res = await this.get('/v1/health');
    if (!res.ok) return false;
    const body = res.value as { ok?: unknown } | null;
    return body !== null && body.ok === true;
  }
}
