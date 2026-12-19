import { describe, expect, it } from 'vitest';
import { MobileHttpClient, type NativeHttpLike } from '../http-client.js';
import { MobileNotifier, type LocalNotificationsLike } from '../notifier.js';
import { MobileFileStore, type FilesystemLike } from '../file-store.js';
import { MobileOcrClient, type TextRecognitionLike } from '../ocr-client.js';
import { captureInvoiceImage, type CameraLike } from '../camera.js';
import { MobileBackgroundTrigger, type AppLifecycleLike } from '../background-trigger.js';

describe('native HTTP port', () => {
  it('uses the native bridge with response text and preserves status and headers', async () => {
    const calls: unknown[] = [];
    const native: NativeHttpLike = {
      async request(options) {
        calls.push(options);
        return { status: 201, headers: { 'x-test': 'yes' }, data: 'response-body', url: options.url };
      },
    };
    const client = new MobileHttpClient(native);
    const result = await client.request({
      method: 'POST',
      url: 'https://api.invalid/endpoint',
      headers: { authorization: 'Bearer redacted' },
      body: '{"field":"value"}',
      timeoutMs: 1234,
    });
    expect(result).toEqual({ ok: true, value: { status: 201, headers: { 'x-test': 'yes' }, body: 'response-body' } });
    expect(calls[0]).toMatchObject({
      method: 'POST',
      url: 'https://api.invalid/endpoint',
      data: '{"field":"value"}',
      responseType: 'text',
      connectTimeout: 1234,
      readTimeout: 1234,
    });
  });

  it('maps timeout rejection to TIMEOUT and other failure to NETWORK', async () => {
    const timeoutClient = new MobileHttpClient({
      async request() {
        throw new Error('connection timed out');
      },
    });
    expect(await timeoutClient.request({ method: 'GET', url: 'https://api.invalid', headers: {}, timeoutMs: 5 })).toEqual({ ok: false, error: 'TIMEOUT' });
    const networkClient = new MobileHttpClient({
      async request() {
        throw new Error('host unreachable');
      },
    });
    expect(await networkClient.request({ method: 'GET', url: 'https://api.invalid', headers: {}, timeoutMs: 5 })).toEqual({ ok: false, error: 'NETWORK' });
  });
});

describe('local notification port', () => {
  it('schedules an immediate local notification with a stable numeric id and the route in extra data', async () => {
    const scheduled: unknown[] = [];
    const plugin: LocalNotificationsLike = {
      async schedule(options) {
        scheduled.push(options);
        return { notifications: options.notifications.map((n) => ({ id: n.id })) };
      },
    };
    const notifier = new MobileNotifier(plugin);
    await notifier.notify({ id: 'watch-alert-1', title: 'Life OS', body: 'A watch reached its target.', route: '/today' });
    await notifier.notify({ id: 'watch-alert-1', title: 'Life OS', body: 'A watch reached its target.', route: '/today' });
    const first = (scheduled[0] as { notifications: { id: number; extra: { route: string } }[] }).notifications[0];
    const second = (scheduled[1] as { notifications: { id: number }[] }).notifications[0];
    expect(first?.id).toBe(second?.id);
    expect(first?.extra.route).toBe('/today');
    expect(Number.isInteger(first?.id)).toBe(true);
  });
});

class MemoryFilesystem implements FilesystemLike {
  readonly files = new Map<string, string>();
  readonly writePaths: string[] = [];

  async writeFile(options: { path: string; data: string | Blob; recursive?: boolean }): Promise<{ uri: string }> {
    if (typeof options.data !== 'string') throw new Error('native test bridge writes base64 strings');
    this.writePaths.push(options.path);
    this.files.set(options.path, options.data);
    return { uri: `file:///data/${options.path}` };
  }

  async readFile(options: { path: string }): Promise<{ data: string | Blob }> {
    const data = this.files.get(options.path);
    if (data === undefined) throw new Error('file missing');
    return { data };
  }

  async deleteFile(options: { path: string }): Promise<void> {
    if (!this.files.delete(options.path)) throw new Error('file missing');
  }

  async mkdir(options: { path: string; recursive?: boolean }): Promise<void> {
    void options;
  }

  async getUri(options: { path: string }): Promise<{ uri: string }> {
    return { uri: `file:///data/${options.path}` };
  }
}

describe('mobile file store', () => {
  it('stores bytes under their sha256 digest per vault and reads them back exactly', async () => {
    const fs = new MemoryFilesystem();
    const store = new MobileFileStore(fs);
    const bytes = crypto.getRandomValues(new Uint8Array(256));
    const written = await store.put(`vault_${'0'.repeat(25)}A`, bytes);
    expect(written.digest).toMatch(/^[0-9a-f]{64}$/);
    const read = await store.get(`vault_${'0'.repeat(25)}A`, written.digest);
    expect(read).toEqual({ ok: true, value: bytes });
    const otherVault = await store.get(`vault_${'0'.repeat(25)}B`, written.digest);
    expect(otherVault).toEqual({ ok: false, error: 'NOT_FOUND' });
    await store.delete(`vault_${'0'.repeat(25)}A`, written.digest);
    expect(await store.get(`vault_${'0'.repeat(25)}A`, written.digest)).toEqual({ ok: false, error: 'NOT_FOUND' });
  });
});

describe('on-device OCR and camera capture', () => {
  it('extracts invoice fields from recognised lines with real regions and zero-confidence confirmation markers', async () => {
    const fs = new MemoryFilesystem();
    const recognizer: TextRecognitionLike = {
      async processImage(options) {
        expect(options.path).toContain('lifeos-ocr');
        return {
          text: 'Brand: Acme\nModel number: WX-1000-AB\nPurchase date: 2026-11-02\nGrand total paid: 64,000.00',
          blocks: [
            {
              text: 'Brand: Acme',
              lines: [
                {
                  text: 'Brand: Acme',
                  boundingBox: { left: 10, top: 20, right: 110, bottom: 40 },
                  elements: [{ text: 'Brand: Acme' }],
                },
              ],
            },
            {
              text: 'Model number: WX-1000-AB',
              lines: [
                {
                  text: 'Model number: WX-1000-AB',
                  boundingBox: { left: 10, top: 50, right: 210, bottom: 70 },
                  elements: [{ text: 'Model number: WX-1000-AB' }],
                },
              ],
            },
            {
              text: 'Purchase date: 2026-11-02',
              lines: [
                {
                  text: 'Purchase date: 2026-11-02',
                  boundingBox: { left: 10, top: 80, right: 220, bottom: 100 },
                  elements: [{ text: 'Purchase date: 2026-11-02' }],
                },
              ],
            },
            {
              text: 'Grand total paid: 64,000.00',
              lines: [
                {
                  text: 'Grand total paid: 64,000.00',
                  boundingBox: { left: 10, top: 110, right: 230, bottom: 130 },
                  elements: [{ text: 'Grand total paid: 64,000.00' }],
                },
              ],
            },
          ],
        };
      },
    };
    const client = new MobileOcrClient(recognizer, fs);
    const result = await client.read(new Uint8Array([137, 80, 78, 71]), 'image/png');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fields.brand?.text).toBe('Acme');
    expect(result.value.fields.modelNumber?.text).toBe('WX-1000-AB');
    expect(result.value.fields.purchaseDate?.text).toBe('2026-11-02');
    expect(result.value.fields.amountPaid?.text).toBe('64000.00');
    expect(result.value.fields.modelNumber?.region).toEqual({ page: 1, x: 10, y: 50, w: 200, h: 20 });
    expect(result.value.fields.modelNumber?.confidence).toBe(0);
    expect(result.value.fields.modelNumber?.perChar.every((v) => v === 0)).toBe(true);
    expect(fs.writePaths.filter((path) => path.includes('lifeos-ocr'))).toHaveLength(1);
    expect([...fs.files.keys()].filter((path) => path.includes('lifeos-ocr'))).toHaveLength(0);
  });

  it('does not report OCR success when the temporary invoice image cannot be removed', async () => {
    const fs = new MemoryFilesystem();
    fs.deleteFile = async () => {
      throw new Error('cache locked');
    };
    const recognizer: TextRecognitionLike = {
      async processImage() {
        return { text: '', blocks: [] };
      },
    };
    const result = await new MobileOcrClient(recognizer, fs).read(new Uint8Array([1, 2, 3]), 'image/jpeg');
    expect(result).toEqual({ ok: false, error: 'UNREADABLE' });
  });

  it('returns UNREADABLE for a PDF because on-device image recognition is not a PDF reader', async () => {
    let called = false;
    const client = new MobileOcrClient(
      {
        async processImage() {
          called = true;
          return { text: '', blocks: [] };
        },
      },
      new MemoryFilesystem(),
    );
    expect(await client.read(new Uint8Array([37, 80, 68, 70]), 'application/pdf')).toEqual({ ok: false, error: 'UNREADABLE' });
    expect(called).toBe(false);
  });

  it('captures a camera image, reads its bytes and does not save it to the gallery', async () => {
    const imageBytes = new Uint8Array([1, 2, 3, 250]);
    const base64 = 'AQID+g==';
    const fs = new MemoryFilesystem();
    fs.files.set('file:///cache/invoice.jpg', base64);
    const calls: unknown[] = [];
    const camera: CameraLike = {
      async takePhoto(options) {
        calls.push(options);
        return { type: 0, uri: 'file:///cache/invoice.jpg', saved: false };
      },
    };
    const captured = await captureInvoiceImage(camera, fs);
    expect(captured).toEqual({ bytes: imageBytes, mime: 'image/jpeg' });
    expect(calls[0]).toMatchObject({ saveToGallery: false, editable: 'no' });
  });
});

describe('mobile background trigger', () => {
  it('reports Android minimum interval and invokes one catch-up check when the app becomes active', async () => {
    const listeners: ((state: { isActive: boolean }) => void)[] = [];
    const app: AppLifecycleLike = {
      async addListener(_eventName, fn) {
        listeners.push(fn);
        return { remove: async () => undefined };
      },
    };
    let ticks = 0;
    const trigger = new MobileBackgroundTrigger(app, 'android');
    expect(trigger.capabilities()).toEqual({ minIntervalMinutes: 15, runsWhenAppClosed: true });
    await trigger.start(async () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
    listeners[0]?.({ isActive: false });
    expect(ticks).toBe(1);
    listeners[0]?.({ isActive: true });
    expect(ticks).toBe(2);
    await trigger.stop();
  });

  it('reports iOS background execution as system-granted rather than guaranteed after close', () => {
    const trigger = new MobileBackgroundTrigger({ addListener: async () => ({ remove: async () => undefined }) }, 'ios');
    expect(trigger.capabilities()).toEqual({ minIntervalMinutes: 15, runsWhenAppClosed: false });
  });
});
