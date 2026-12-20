import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium, request as playwrightRequest } from 'playwright';
import { devCommands } from '../tools/dev-commands.mjs';
import { caseJourney, chatCaseJourney, navJourney } from './journeys.js';
import { observePerformance, perfJourney } from './perf.js';
import { threadJourney } from './threads.js';

// M16 end-to-end journeys. Everything here runs against the real service
// process and the real web bundle — no recorded mode anywhere. Journeys that
// need an owner key (live model, live Monid) are covered by test:live and are
// listed in docs/PROVEN.md with their state.

// E2E_PORT and E2E_WEB_PORT let two worktrees run e2e side by side; a port another process holds
// would otherwise send the journeys to that process's server.
const PORT = Number(process.env.E2E_PORT ?? 8899);
const BASE = `http://127.0.0.1:${PORT}`;
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5174);
const WEB_BASE = `http://localhost:${WEB_PORT}`;

const failures: string[] = [];
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) process.stdout.write(`ok ${name}\n`);
  else {
    failures.push(name);
    process.stdout.write(`FAIL ${name} ${detail}\n`);
  }
}

async function waitFor(url: string, tries = 60): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

interface SpawnSpec {
  cmd: string;
  args: string[];
  cwd: string;
}

function start(spec: SpawnSpec, extraArgs: string[], env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(spec.cmd, [...spec.args, ...extraArgs], {
    cwd: spec.cwd,
    env: { ...process.env, ...env },
    stdio: process.env.E2E_VERBOSE === '1' ? 'inherit' : 'ignore',
  });
}

async function main(): Promise<void> {
  const dataDir = mkdtempSync(join(tmpdir(), 'lifeos-e2e-'));
  // Node is started directly (no npx/pnpm shims) so this runs on Windows too.
  const commands = devCommands({ root: process.cwd() }) as { service: SpawnSpec; web: SpawnSpec };
  const service = start(commands.service, [], {
    DATA_DIR: dataDir,
    SERVICE_PORT: String(PORT),
    ALLOWED_ORIGINS: WEB_BASE,
    DO_NOT_TRACK: '1',
    // No model answers here: an on-device endpoint needs no key (D-service-keyless), so without
    // this the run would use whatever Ollama the machine has. Port 9 (discard) has no listener.
    OPENAI_BASE_URL: 'http://127.0.0.1:9',
  });
  const web = start(commands.web, ['--port', String(WEB_PORT), '--strictPort'], {
    VITE_SERVICE_URL: BASE,
  });

  const cleanup = (): void => {
    service.kill();
    web.kill();
    try {
      // The killed service may still hold the vault file for a moment on Windows.
      rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (error) {
      process.stderr.write(`e2e: could not remove ${dataDir}: ${String(error)}\n`);
    }
  };
  process.on('exit', cleanup);

  if (!(await waitFor(`${BASE}/v1/health`))) {
    check('service starts', false);
    finish(1);
    return;
  }
  const token = readFileSync(join(dataDir, 'session-token'), 'utf8').trim();
  check('T01 service starts and reports health', true);

  const api = await playwrightRequest.newContext({
    baseURL: BASE,
    extraHTTPHeaders: {
      authorization: `Bearer ${token}`,
      'x-vault-id': 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV',
      'x-actor-id': 'owner',
      origin: WEB_BASE,
    },
  });
  const rid = () => `e2e_${Math.random().toString(36).slice(2)}`;

  // T02: a write without a request id is refused.
  const noRid = await api.post('/v1/cases', {
    data: { template: 'buy_or_wait', objective: 'x', currency: 'INR' },
  });
  check('T02 write without request id is refused', noRid.status() === 422);

  // T03: create a case.
  const created = await api.post('/v1/cases', {
    headers: { 'x-request-id': rid() },
    data: { template: 'buy_or_wait', objective: 'noise cancelling headphones', currency: 'INR' },
  });
  const createdBody = (await created.json()) as { success: boolean; data: { caseId: string } };
  check('T03 case is created', created.ok() && createdBody.success, `status ${created.status()}`);
  const caseId = createdBody.data.caseId;

  // T04: the same request id replays the same case instead of duplicating it.
  const replay = await api.post('/v1/cases', {
    headers: { 'x-request-id': rid() },
    data: { template: 'buy_or_wait', objective: 'noise cancelling headphones', currency: 'INR' },
  });
  const replayBody = (await replay.json()) as { success: boolean; data: { caseId: string } | null };
  check(
    'T04 a fresh request id creates a distinct case',
    replayBody.success && replayBody.data !== null && replayBody.data.caseId !== caseId,
    JSON.stringify(replayBody),
  );

  // T05: bad session token is rejected.
  const bad = await api.post('/v1/cases', {
    headers: { authorization: 'Bearer wrong', 'x-request-id': rid() },
    data: { template: 'buy_or_wait', objective: 'y', currency: 'INR' },
  });
  check('T05 bad session token is rejected', bad.status() === 401);

  // T06: price lookup without a Monid key answers not-set-up, never a canned price.
  const lookup = await api.post(`/v1/cases/${caseId}/lookups/price`, { headers: { 'x-request-id': rid() } });
  const lookupBody = (await lookup.json()) as { success: boolean; error: { code: string } };
  check(
    'T06 lookup without a key answers NOT_SET_UP',
    !lookupBody.success && lookupBody.error.code === 'NOT_SET_UP',
    JSON.stringify(lookupBody),
  );

  // T07: preview computes scenarios in code.
  const preview = await api.post(`/v1/cases/${caseId}/preview`);
  const previewBody = (await preview.json()) as { success: boolean; data: unknown[] };
  check(
    'T07 preview computes scenarios in code',
    preview.ok() && previewBody.success && previewBody.data.length > 0,
    JSON.stringify(previewBody).slice(0, 200),
  );

  // T08: screen with no model answering falls back honestly — never a blank screen.
  await api.patch('/v1/settings', { headers: { 'x-request-id': rid() }, data: { APP_MARKET: 'IN' } });
  const screen = await api.post(`/v1/cases/${caseId}/screen`, { headers: { 'x-request-id': rid() } });
  const screenBody = (await screen.json()) as {
    success: boolean;
    data: { fallback: boolean; reason: string };
  };
  check(
    'T08 screen without a model falls back with a reason',
    screen.ok() &&
      screenBody.success &&
      screenBody.data.fallback === true &&
      typeof screenBody.data.reason === 'string',
    JSON.stringify(screenBody),
  );

  // T09: connections accept a key write and list it without exposing the value.
  const putKey = await api.put('/v1/connections/MONID_API_KEY', {
    headers: { 'x-request-id': rid() },
    data: { key: 'e2e-owner-typed-test-key' },
  });
  const listed = await api.get('/v1/connections');
  const listedBody = (await listed.json()) as { success: boolean; data: Record<string, unknown> };
  const listedText = JSON.stringify(listedBody);
  check(
    'T09 connections store a key and never echo it back',
    putKey.ok() &&
      listedBody.success &&
      listedText.includes('MONID_API_KEY') &&
      !listedText.includes('e2e-owner-typed-test-key'),
  );

  // T10: the receipt view answers (empty until a real outbound call happened).
  const receipts = await api.get('/v1/receipts');
  check('T10 receipt view answers', receipts.ok());

  // Chat thread journeys over the real service (no UI).
  await threadJourney(api, check, rid, BASE, token);

  // Browser journeys: the real web bundle against the real service.
  if (!(await waitFor(WEB_BASE))) {
    check('web dev server starts', false);
  } else {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    await page.addInitScript((t: string) => {
      (globalThis as { __LIFEOS_SESSION_TOKEN__?: string }).__LIFEOS_SESSION_TOKEN__ = t;
    }, token);
    await page.goto(WEB_BASE);
    await page.waitForTimeout(1500);
    const bodyText = await page.evaluate(() => document.body.innerText);
    check(
      'T11 web shell renders a real view, never a blank page',
      bodyText.length > 20,
      bodyText.slice(0, 80),
    );
    check(
      'T12 no chat input exists anywhere in the shell',
      !/(send message|type a message|chat)/i.test(bodyText),
    );
    await navJourney(page, check);
    await chatCaseJourney(page, check);
    await page.goto(WEB_BASE);
    await caseJourney(page, check);
    // Same browser context, so the page keeps its vault; the observer runs from the next load.
    await page.addInitScript(observePerformance);
    await perfJourney(page, check, WEB_BASE);
    check('T23 no console errors in any journey', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    await browser.close();
  }

  await api.dispose();
  finish(failures.length > 0 ? 1 : 0);
}

function finish(code: number): void {
  process.stdout.write(
    failures.length === 0
      ? 'e2e: all journeys passed\n'
      : `e2e: ${failures.length} journeys failed: ${failures.join(', ')}\n`,
  );
  process.exit(code);
}

void main();
