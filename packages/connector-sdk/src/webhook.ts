// Webhook helpers: HMAC-SHA256 signature, timestamp window, replay rejection.

const TIMESTAMP_TOLERANCE_SECONDS = 300;

async function hmacSha256(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret) as Uint8Array<ArrayBuffer>, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signWebhook(secret: string, timestamp: number, body: string): Promise<string> {
  return hmacSha256(secret, `${timestamp}.${body}`);
}

export type WebhookVerdict = 'accepted' | 'bad_signature' | 'stale_timestamp' | 'replay';

export async function verifyWebhook(
  input: { secret: string; signature: string; timestamp: number; body: string; eventId: string },
  nowSeconds: number,
  seenEventIds: readonly string[],
): Promise<WebhookVerdict> {
  if (seenEventIds.includes(input.eventId)) return 'replay';
  if (Math.abs(nowSeconds - input.timestamp) > TIMESTAMP_TOLERANCE_SECONDS) return 'stale_timestamp';
  const expected = await signWebhook(input.secret, input.timestamp, input.body);
  if (expected !== input.signature) return 'bad_signature';
  return 'accepted';
}
