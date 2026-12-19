// Transport port: how the shell reaches the app core. The browser shell uses
// HttpTransport; the desktop and mobile shells add their own in M14/M20.

export interface Transport {
  get(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  put(path: string, body: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
}

export class HttpTransport implements Transport {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async get(path: string) {
    try {
      const res = await fetch(`${this.baseUrl}${path}`);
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
        headers: { 'content-type': 'application/json' },
        body,
      });
      if (!res.ok) return { ok: false as const, error: `HTTP ${res.status}` };
      return { ok: true as const, value: (await res.json()) as unknown };
    } catch {
      return { ok: false as const, error: 'network' };
    }
  }
}
