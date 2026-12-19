// S12: local model drafting comparison. The owner chooses ten real replies,
// runs this script on their machine, judges the two draft columns and records
// D-private-text-route. Run: S12_REPLIES_FILE=<path> S12_OUTPUT_FILE=<path> pnpm tsx tools/spikes/s12-local-drafting.ts
// The first run writes <output>.previews.json and sends nothing. Review that file, copy it exactly to
// <output>.approved-previews.json, then run the same command again.
// Never print replies, drafts, prompts or keys.

import { appendFileSync, chmodSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type {
  HttpRequest,
  HttpResponse,
  Result,
  SecretName,
  SecretStore,
} from '../../packages/contracts/src/index.js';
import {
  DraftingClient,
  createDraftPreview,
  type DraftEndpointSetting,
  type DraftPreview,
} from '../../packages/model/src/drafts/index.js';
import type { ReceiptRow } from '../../packages/model/src/index.js';

interface ReplyInput {
  id: string;
  text: string;
}

interface ReplyPreview {
  id: string;
  hosted: DraftPreview;
  local: DraftPreview;
}

type ComparedRoute = 'text_with_preview' | 'local';

interface ReceiptContext {
  replyId: string;
  route: ComparedRoute;
}

type AuditReceipt = ReceiptRow & ReceiptContext;

interface DraftRun {
  ok: boolean;
  text: string | null;
  ms: number;
  error: string | null;
}

function loadEnv(path: string): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const match = /^([A-Z0-9_]+)=(.+)$/.exec(line.trim());
      if (match?.[1] !== undefined && match[2] !== undefined) out[match[1]] = match[2];
    }
    return out;
  } catch {
    return {};
  }
}

function envValue(fileEnv: Record<string, string>, name: string): string | undefined {
  return process.env[name] ?? fileEnv[name];
}

function parseReplies(path: string): ReplyInput[] {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  if (!Array.isArray(raw) || raw.length !== 10)
    throw new Error('S12 input must be a JSON array of exactly ten replies');
  return raw.map((item, index) => {
    const text =
      typeof item === 'string'
        ? item
        : typeof item === 'object' && item !== null
          ? (item as { text?: unknown }).text
          : undefined;
    if (typeof text !== 'string' || text.trim() === '') throw new Error(`reply ${index + 1} has no text`);
    const explicitId = typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : undefined;
    return {
      id: typeof explicitId === 'string' && explicitId !== '' ? explicitId : `reply-${index + 1}`,
      text,
    };
  });
}

const httpClient = {
  async request(req: HttpRequest): Promise<Result<HttpResponse, 'TIMEOUT' | 'NETWORK'>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    try {
      const res = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.body !== undefined ? { body: req.body } : {}),
        redirect: 'manual',
        signal: controller.signal,
      });
      return { ok: true, value: { status: res.status, headers: {}, body: await res.text() } };
    } catch {
      return { ok: false, error: 'NETWORK' };
    } finally {
      clearTimeout(timer);
    }
  },
};

function secretStore(values: Partial<Record<SecretName, string | undefined>>): SecretStore {
  return {
    has: async (name: SecretName) => values[name] !== undefined && values[name] !== '',
    get: async (name: SecretName) => values[name] ?? null,
    set: async () => {},
    delete: async () => {},
  };
}

async function buildPreviews(
  replies: ReplyInput[],
  endpoints: { hosted?: DraftEndpointSetting; local?: DraftEndpointSetting },
): Promise<ReplyPreview[]> {
  const previews: ReplyPreview[] = [];
  for (const reply of replies) {
    const hosted = await createDraftPreview({ text: reply.text, route: 'text_with_preview', endpoints });
    const local = await createDraftPreview({ text: reply.text, route: 'local', endpoints });
    if (!hosted.ok || !local.ok)
      throw new Error('S12 preview setup failed; check the model endpoint settings');
    previews.push({ id: reply.id, hosted: hosted.value, local: local.value });
  }
  return previews;
}

function previewDocument(previews: ReplyPreview[]): string {
  return `${JSON.stringify(
    {
      version: 1,
      ownerReview:
        'Check every endpointName and exactText. Copy this file exactly to the approved-previews path only if every request may be sent.',
      previews,
    },
    null,
    2,
  )}\n`;
}

function readApprovedPreview(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

function writePrivateFile(path: string, contents: string): void {
  writeFileSync(path, contents, { encoding: 'utf8', mode: 0o600 });
  chmodSync(path, 0o600);
}

function appendPrivateFile(path: string, contents: string): void {
  appendFileSync(path, contents, { encoding: 'utf8', mode: 0o600 });
  chmodSync(path, 0o600);
}

function canonicalPath(path: string): string {
  const absolute = resolve(path);
  try {
    return realpathSync(absolute);
  } catch {
    try {
      return join(realpathSync(dirname(absolute)), basename(absolute));
    } catch {
      return absolute;
    }
  }
}

function pathIdentity(path: string): string {
  const canonical = canonicalPath(path);
  try {
    const metadata = statSync(path);
    return `inode:${metadata.dev}:${metadata.ino}`;
  } catch {
    return `path:${canonical}`;
  }
}

function distinctPathError(paths: Record<string, string>): string | null {
  const seen = new Map<string, string>();
  for (const [name, path] of Object.entries(paths)) {
    const identity = pathIdentity(path);
    const existing = seen.get(identity);
    if (existing !== undefined) return `S12 paths must be distinct: ${existing} and ${name}`;
    seen.set(identity, name);
  }
  return null;
}

async function runDraft(
  client: DraftingClient,
  route: ComparedRoute,
  preview: DraftPreview,
  receiptContext: (context: ReceiptContext | null) => void,
  replyId: string,
): Promise<DraftRun> {
  const started = Date.now();
  receiptContext({ replyId, route });
  let result: Awaited<ReturnType<DraftingClient['draft']>>;
  try {
    result = await client.draft({
      purpose: 'reply',
      previewedText: preview.exactText,
      previewHash: preview.previewHash,
      route,
    });
  } finally {
    receiptContext(null);
  }
  if (!result.ok) return { ok: false, text: null, ms: Date.now() - started, error: result.error };
  return { ok: true, text: result.value.text, ms: Date.now() - started, error: null };
}

async function main(): Promise<void> {
  const repliesPath = process.env['S12_REPLIES_FILE'] ?? process.argv[2];
  const outputPath = process.env['S12_OUTPUT_FILE'] ?? process.argv[3];
  if (repliesPath === undefined || outputPath === undefined) {
    console.log(
      'not set up: provide S12_REPLIES_FILE and S12_OUTPUT_FILE; choose an output location whose preview, approval and result files are not committed',
    );
    return;
  }
  const previewPath = `${outputPath}.previews.json`;
  const approvalPath = `${outputPath}.approved-previews.json`;
  const receiptPath = `${outputPath}.receipts.jsonl`;
  const pathError = distinctPathError({
    replies: repliesPath,
    output: outputPath,
    preview: previewPath,
    approval: approvalPath,
    receipts: receiptPath,
  });
  if (pathError !== null) {
    console.log(`not set up: ${pathError}`);
    return;
  }

  const fileEnv = loadEnv('.env.local');
  const hostedBaseUrl = envValue(fileEnv, 'OPENAI_BASE_URL');
  const hostedModel = envValue(fileEnv, 'OPENAI_MODEL');
  const localBaseUrl = envValue(fileEnv, 'LOCAL_MODEL_BASE_URL');
  const localModel = envValue(fileEnv, 'LOCAL_MODEL_NAME');
  const hostedKey = envValue(fileEnv, 'OPENAI_API_KEY');
  if (
    hostedBaseUrl === undefined ||
    hostedModel === undefined ||
    hostedKey === undefined ||
    localBaseUrl === undefined ||
    localModel === undefined
  ) {
    console.log('not set up: owner must configure hosted and local model settings in .env.local before S12');
    return;
  }

  const hostedEndpoint = { baseUrl: hostedBaseUrl, model: hostedModel };
  const localEndpoint = { baseUrl: localBaseUrl, model: localModel };
  const endpoints: { hosted?: DraftEndpointSetting; local?: DraftEndpointSetting } = {
    hosted: hostedEndpoint,
    local: localEndpoint,
  };
  let activeReceiptContext: ReceiptContext | null = null;
  const auditReceipts: AuditReceipt[] = [];
  const setReceiptContext = (context: ReceiptContext | null): void => {
    activeReceiptContext = context;
  };
  const client = new DraftingClient({
    httpClient,
    secretStore: secretStore({
      OPENAI_API_KEY: hostedKey,
      LOCAL_MODEL_API_KEY: envValue(fileEnv, 'LOCAL_MODEL_API_KEY'),
    }),
    hosted: hostedEndpoint,
    local: localEndpoint,
    onReceipt: (row) => {
      if (activeReceiptContext !== null) {
        const receipt = {
          ...row,
          replyId: activeReceiptContext.replyId,
          route: activeReceiptContext.route,
        };
        auditReceipts.push(receipt);
        appendPrivateFile(receiptPath, `${JSON.stringify(receipt)}\n`);
      }
    },
  });
  const replies = parseReplies(repliesPath);
  const previews = await buildPreviews(replies, endpoints);
  const previewText = previewDocument(previews);
  writePrivateFile(previewPath, previewText);
  if (readApprovedPreview(approvalPath) !== previewText) {
    console.log(`preview approval required: review ${previewPath}`);
    console.log(`copy it exactly to ${approvalPath}, then run the same command again`);
    console.log('no model requests were sent');
    return;
  }

  writePrivateFile(receiptPath, '');

  const rows = [];
  let hostedOk = 0;
  let localOk = 0;
  let hostedMs = 0;
  let localMs = 0;
  for (const preview of previews) {
    const hosted = await runDraft(client, 'text_with_preview', preview.hosted, setReceiptContext, preview.id);
    const local = await runDraft(client, 'local', preview.local, setReceiptContext, preview.id);
    if (hosted.ok) hostedOk += 1;
    if (local.ok) localOk += 1;
    hostedMs += hosted.ms;
    localMs += local.ms;
    rows.push({
      id: preview.id,
      hostedDraft: hosted.text,
      localDraft: local.text,
      hostedError: hosted.error,
      localError: local.error,
    });
  }
  writePrivateFile(
    outputPath,
    `${JSON.stringify({ generatedAt: new Date().toISOString(), rows, receipts: auditReceipts }, null, 2)}\n`,
  );
  console.log(`hosted drafts completed: ${hostedOk}/10, mean ms ${Math.round(hostedMs / replies.length)}`);
  console.log(`local drafts completed: ${localOk}/10, mean ms ${Math.round(localMs / replies.length)}`);
  console.log(`review file written: ${outputPath}`);
  console.log('owner step HUMAN-12: judge the ten draft pairs and record D-private-text-route');
}

await main();
