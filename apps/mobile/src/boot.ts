import { composeMobileNativeRuntime, type MobileNativeRuntime } from './native-compose.js';
import { InProcessTransport } from './transport.js';
import { captureInvoiceImage, base64Encode } from '@lifeos/platform-mobile';
import { Camera, Filesystem } from '@lifeos/platform-mobile/native';
import { runMobileCatchUp } from './background.js';

interface BridgeResult {
  ok: boolean;
  value?: unknown;
  error?: string;
}

let runtimePromise: Promise<MobileNativeRuntime> | null = null;
const catchupStarted = new Set<string>();
let lastCatchUpError: string | null = null;
let lastCatchUpResult: unknown = null;

function runtime(): Promise<MobileNativeRuntime> {
  runtimePromise ??= composeMobileNativeRuntime();
  return runtimePromise;
}

function validVaultId(value: unknown): value is string {
  return typeof value === 'string' && /^vault_[0-9A-HJKMNP-TV-Z]{26}$/.test(value);
}

async function startCatchUp(native: MobileNativeRuntime, vaultId: string): Promise<void> {
  if (catchupStarted.has(vaultId)) return;
  catchupStarted.add(vaultId);
  const trigger = native.ports.backgroundTrigger;
  if (trigger === undefined) return;
  try {
    await trigger.start(async () => {
      try {
        lastCatchUpResult = await runMobileCatchUp(native.core, native.ports, vaultId);
        lastCatchUpError = null;
      } catch (error) {
        lastCatchUpError = error instanceof Error ? error.message : 'background catch-up failed';
      }
    });
  } catch (error) {
    // A failed wake listener must never block the foreground request that
    // happened to install it. The failure remains visible in diagnostics.
    lastCatchUpError = error instanceof Error ? error.message : 'background listener unavailable';
  }
}

async function invoke(method: unknown, params: unknown): Promise<BridgeResult> {
  try {
    if (typeof method !== 'string') return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    const space = method.indexOf(' ');
    if (space <= 0) return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    const httpMethod = method.slice(0, space);
    const path = method.slice(space + 1);
    const body = params !== null && typeof params === 'object' ? { ...(params as Record<string, unknown>) } : {};
    const vaultId = body['vaultId'];
    delete body['vaultId'];
    if (!validVaultId(vaultId)) return { ok: false, error: 'VALIDATION_FAILED: vault id missing' };
    const native = await runtime();
    await startCatchUp(native, vaultId);
    const transport = new InProcessTransport(native.core, vaultId, 'owner');
    const result = await transport.request(
      httpMethod,
      path,
      Object.keys(body).length > 0 && httpMethod !== 'GET' ? body : undefined,
    );
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, value: result.value };
  } catch {
    return { ok: false, error: 'MAIN_PROCESS_ERROR' };
  }
}

Object.defineProperty(globalThis, 'lifeosBridge', {
  configurable: false,
  enumerable: false,
  writable: false,
  value: { invoke },
});

Object.defineProperty(globalThis, '__LIFEOS_MOBILE_DIAGNOSTICS__', {
  configurable: false,
  enumerable: false,
  get: () => ({ lastCatchUpError, lastCatchUpResult }),
});

// The case screen asks the phone camera for an invoice photo through this
// global; the bytes go to POST /v1/imports like any other file.
async function captureInvoice(): Promise<{ mime: string; contentBase64: string }> {
  const image = await captureInvoiceImage(Camera, Filesystem);
  return { mime: image.mime, contentBase64: base64Encode(image.bytes) };
}

Object.defineProperty(globalThis, 'lifeosCamera', {
  configurable: false,
  enumerable: false,
  writable: false,
  value: { capture: captureInvoice },
});
