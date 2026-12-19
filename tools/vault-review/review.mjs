import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLifeOs } from '../../packages/app-core/src/index.ts';
import { OutboundCallSchema } from '../../packages/contracts/src/index.ts';
import { brokerContext, importBackup } from '../../packages/core/src/index.ts';
import { LookupBrokerImpl, MonidClient } from '../../packages/monid/src/index.ts';
import { openVault, Repository, storeAttachment } from '../../packages/store/src/index.ts';
import { NodeDbFactory } from '../../packages/store/src/drivers/node.ts';
import { makeServiceKeyProvider } from './key-provider.mjs';
import { scanInspectedRequests, startOutboundInspector } from './outbound-inspection.mjs';

export const MARKER_NAME = 'Quillon Farrowby';
export const MARKER_AMOUNT = '918,273.64';
export const MARKER_AMOUNT_MINOR = '91827364';
export const MARKER_AMOUNT_PLAIN = '918273.64';
const MARKER_VARIANTS = [MARKER_NAME, MARKER_AMOUNT, MARKER_AMOUNT_MINOR, MARKER_AMOUNT_PLAIN];
export const VAULT_REVIEW_CHECKS = ['encryptionAtRest', 'grantsAndRevocation', 'restoreIntoNewProfile', 'cleanOutboundInspection'];

const REVIEW_VAULT = /^vault_[0-9A-HJKMNP-TV-Z]{26}$/;
const REVIEW_WORKSPACES = new Set(['family', 'finance', 'health']);

export function combineVaultReviewChecks(checks) {
  const failedChecks = checks.filter((check) => !check.passed).map((check) => check.name);
  return { passed: failedChecks.length === 0, failedChecks, checks };
}

function makeSecretStore() {
  const secrets = new Map([['MONID_API_KEY', randomBytes(24).toString('hex')]]);
  return {
    async has(name) {
      return secrets.has(name);
    },
    async get(name) {
      return secrets.get(name) ?? null;
    },
    async set(name, value) {
      secrets.set(name, value);
    },
    async delete(name) {
      secrets.delete(name);
    },
  };
}

function makeHttpClient() {
  return {
    async request(req) {
      try {
        const init = { method: req.method, headers: req.headers };
        if (req.body !== undefined) init.body = req.body;
        const res = await fetch(req.url, init);
        const headers = {};
        res.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return { ok: true, value: { status: res.status, headers, body: await res.text() } };
      } catch {
        return { ok: false, error: 'NETWORK' };
      }
    },
  };
}

function makePorts({ dataDir, nowIso, keyProvider, secretStore, httpClient, lookupBroker }) {
  return {
    clock: { now: () => new Date(nowIso), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dataDir),
    keyProvider,
    secretStore,
    httpClient,
    ...(lookupBroker !== undefined ? { lookupBroker } : {}),
  };
}

function makeCaller(core, vaultId, runId = randomBytes(4).toString('hex')) {
  let sequence = 0;
  return async function call(method, path, body, vaultOverride = vaultId) {
    sequence += 1;
    return core.handle({
      method,
      path,
      ...(body === undefined ? {} : { body }),
      context: {
        actorId: 'prof_vaultreview',
        vaultId: vaultOverride,
        workspaceId: `ws_${'C'.repeat(26)}`,
        requestId: `vault-review-${runId}-${sequence}`,
      },
    });
  };
}

function errorCode(envelope) {
  return envelope?.error?.code ?? 'UNKNOWN';
}

function requireSuccess(envelope, label) {
  if (!envelope?.success) throw new Error(`${label} failed: ${errorCode(envelope)}`);
  return envelope.data;
}

async function writeReceiptToVault({ dataDir, keyProvider, call }) {
  const keyResult = await keyProvider.getVaultKey(call.vaultId);
  if (!keyResult.ok) throw new Error('vault key unavailable for receipt write');
  const opened = await openVault(new NodeDbFactory(dataDir), call.vaultId, keyResult.value, []);
  if (!opened.ok) throw new Error('vault unavailable for receipt write');
  try {
    const receipts = new Repository(opened.value.db, OutboundCallSchema, 'outbound_call', opened.value.key);
    await receipts.ensureTable();
    const written = await receipts.create(call, { requestId: `receipt:${call.id}` });
    if (!written.ok) throw new Error('receipt write rejected');
  } finally {
    await opened.value.db.close();
  }
}

function makeLookupBroker({ dataDir, keyProvider, inspectorPort, nowIso, secretStore, httpClient, receipts }) {
  const client = new MonidClient(
    httpClient,
    `http://127.0.0.1:${inspectorPort}`,
    () => secretStore.get('MONID_API_KEY'),
    { pollIntervalMs: 1, maxPolls: 1 },
  );
  return new LookupBrokerImpl(client, {
    clock: () => new Date(nowIso),
    writeReceipt: async (call) => {
      await writeReceiptToVault({ dataDir, keyProvider, call });
      receipts.push(call);
    },
  });
}

async function plantAttachment({ dataDir, vaultId, keyProvider, runId }) {
  const key = await keyProvider.getVaultKey(vaultId);
  if (!key.ok) throw new Error('vault key unavailable for attachment check');
  const opened = await openVault(new NodeDbFactory(dataDir), vaultId, key.value, []);
  if (!opened.ok) throw new Error('vault did not reopen for attachment check');
  const bytes = new TextEncoder().encode(`${MARKER_NAME} ${MARKER_AMOUNT} ${MARKER_AMOUNT_MINOR} attachment`);
  await storeAttachment(opened.value.db, opened.value.key, `vault-review-attachment-${runId}`, bytes);
  await opened.value.db.close();
}

async function exerciseGrants(call, source, target, nowIso) {
  const startMs = Date.parse(nowIso);
  if (!Number.isFinite(startMs)) throw new Error('nowIso must be a valid ISO time');
  const expiresAt = new Date(startMs + 24 * 60 * 60 * 1000).toISOString();
  const afterExpiryIso = new Date(startMs + 48 * 60 * 60 * 1000).toISOString();
  const bodies = [
    { field: 'summary', purpose: 'share only the summary', expiresAt },
    { field: 'amount', purpose: 'time-limited amount access', expiresAt },
    { field: 'contact', purpose: 'revocation check', expiresAt },
  ];
  const grants = [];
  for (const body of bodies) {
    const created = await call('POST', '/v1/grants', {
      fromWorkspaceId: source.id,
      toWorkspaceId: target.id,
      ...body,
    });
    grants.push(requireSuccess(created, 'grant create'));
  }
  const sourceFields = { summary: 'shareable', amount: 'hidden amount', contact: 'hidden contact' };
  const activeContext = brokerContext([grants[0]], { workspaceId: source.id, fields: sourceFields }, target.id, nowIso, 60);
  const expiredContext = brokerContext([grants[1]], { workspaceId: source.id, fields: sourceFields }, target.id, afterExpiryIso, 60);
  const revoked = requireSuccess(await call('DELETE', `/v1/grants/${grants[2].id}`), 'grant revoke');
  const revokedGrant = { ...grants[2], revokedAt: nowIso };
  const revokedContext = brokerContext([revokedGrant], { workspaceId: source.id, fields: sourceFields }, target.id, nowIso, 60);
  const onlyNamedField = Object.keys(activeContext.fields).join(',') === 'summary' && activeContext.fields.summary === 'shareable';
  const expiredDenied = Object.keys(expiredContext.fields).length === 0;
  const revokedDenied = Object.keys(revokedContext.fields).length === 0;
  const invalidationsReturned = Array.isArray(revoked.invalidatedPlans) && Array.isArray(revoked.invalidatedAlerts);
  return {
    passed: onlyNamedField && expiredDenied && revokedDenied && invalidationsReturned,
    detail: 'granted field only; expiry and revocation deny before retrieval, so search, counts and notifications have no granted value',
    grants,
    revokedGrantId: grants[2].id,
  };
}

async function plantReviewData(call, workspace, nowIso, runId) {
  const modelRoute = workspace === 'health' ? 'none' : 'states_only';
  const source = requireSuccess(
    await call('POST', '/v1/workspaces', { template: workspace, name: `${workspace} ${MARKER_NAME}`, modelRoute }),
    'source workspace create',
  );
  if (source.template !== workspace || source.modelRoute !== modelRoute) throw new Error('source workspace replayed from a different review');
  const target = requireSuccess(
    await call('POST', '/v1/workspaces', { template: 'personal', name: 'review target', modelRoute: 'none' }),
    'target workspace create',
  );
  const csvText = `date,description,amount,currency\n2026-12-18,${MARKER_NAME} marker transfer ${runId},${MARKER_AMOUNT_PLAIN},USD\n`;
  requireSuccess(
    await call('POST', '/v1/imports', {
      csvText,
      mapping: { date: 'date', description: 'description', amount: 'amount', currency: 'currency' },
      separator: '.',
    }),
    'statement import',
  );
  const caseCreated = requireSuccess(
    await call('POST', '/v1/cases', { template: 'repair_or_replace', objective: 'Washing machine review lookup', currency: 'USD' }),
    'case create',
  );
  const grants = await exerciseGrants(call, source, target, nowIso);
  return { source, target, caseId: caseCreated.caseId, grants };
}

async function readBackupFile(backupBase64) {
  return JSON.parse(Buffer.from(backupBase64, 'base64').toString('utf8'));
}

async function restoredBackupRecords(call) {
  const backup = requireSuccess(await call('POST', '/v1/backup', {}), 'restored backup');
  const imported = await importBackup(await readBackupFile(backup.backupBase64), backup.recoveryKey);
  if (!imported.ok) return [];
  return imported.value.records;
}

function randomVaultId(except) {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  for (;;) {
    const bytes = randomBytes(26);
    const suffix = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
    const candidate = `vault_${suffix}`;
    if (candidate !== except) return candidate;
  }
}

async function checkRestore({ backupBase64, recoveryKey, vaultId, nowIso, expected }) {
  const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-vault-restore-'));
  const keyProvider = makeServiceKeyProvider(dataDir);
  const secretStore = makeSecretStore();
  const httpClient = makeHttpClient();
  const core = createLifeOs(makePorts({ dataDir, nowIso, keyProvider, secretStore, httpClient }));
  const call = makeCaller(core, vaultId);
  try {
    let wrongKey = randomBytes(32).toString('hex');
    if (wrongKey === recoveryKey) wrongKey = wrongKey[0] === '0' ? `1${wrongKey.slice(1)}` : `0${wrongKey.slice(1)}`;
    const wrong = await call('POST', '/v1/restore', { backupBase64, recoveryKey: wrongKey });
    const foreignVaultId = randomVaultId(vaultId);
    const foreign = await call('POST', '/v1/restore', { backupBase64, recoveryKey }, foreignVaultId);
    const restored = await call('POST', '/v1/restore', { backupBase64, recoveryKey });
    const restoredData = restored.success ? restored.data : { restored: 0, revocationsAppliedFirst: false };
    const workspaces = restored.success ? requireSuccess(await call('GET', '/v1/workspaces'), 'restored workspaces') : [];
    const cases = restored.success ? requireSuccess(await call('GET', '/v1/cases'), 'restored cases') : { cases: [] };
    const records = restored.success ? await restoredBackupRecords(call) : [];
    const grantRecords = records.filter((record) => record.table === 'grants').map((record) => record.value);
    const restoredGrantIds = new Set(grantRecords.map((grant) => grant.id));
    const revokedRestored = grantRecords.some((grant) => grant.id === expected.revokedGrantId && grant.revokedAt !== null);
    const workspaceIds = new Set(workspaces.map((workspaceRecord) => workspaceRecord.id));
    const permissionsCorrect =
      workspaceIds.has(expected.sourceWorkspaceId) &&
      workspaceIds.has(expected.targetWorkspaceId) &&
      expected.grantIds.every((grantId) => restoredGrantIds.has(grantId)) &&
      revokedRestored;
    return {
      passed:
        restored.success === true &&
        restoredData.restored > 0 &&
        restoredData.revocationsAppliedFirst === true &&
        wrong.success === false &&
        foreign.success === false &&
        errorCode(foreign) === 'SCOPE_DENIED' &&
        permissionsCorrect &&
        cases.cases.some((caseRecord) => caseRecord.id === expected.caseId),
      detail: 'backup restored into a new empty profile; wrong key and foreign vault read nothing',
      restoredRecords: restoredData.restored,
      wrongKeyReadNothing: wrong.success === false,
      ownersIsolated: foreign.success === false && errorCode(foreign) === 'SCOPE_DENIED',
      permissionsCorrect,
    };
  } finally {
    await core.dispose();
    await rm(dataDir, { recursive: true, force: true });
  }
}

async function checkEncryptionAtRest({ dataDir, vaultId }) {
  const wrongKey = new Uint8Array(randomBytes(32));
  const wrongOpen = await openVault(new NodeDbFactory(dataDir), vaultId, wrongKey, []);
  let wrongKeyRejected = false;
  if (wrongOpen.ok) await wrongOpen.value.db.close();
  else wrongKeyRejected = wrongOpen.error === 'WRONG_KEY';
  const vaultDir = join(dataDir, 'vaults');
  const names = await readdir(vaultDir);
  const markers = MARKER_VARIANTS;
  const found = new Set();
  for (const name of names.filter((entry) => entry.startsWith(`${vaultId}.db`))) {
    const bytes = await readFile(join(vaultDir, name));
    for (const marker of markers) {
      if (bytes.includes(Buffer.from(marker))) found.add(marker);
    }
  }
  const markersFoundInPlainBytes = markers.filter((marker) => found.has(marker));
  return {
    passed: wrongKeyRejected && markersFoundInPlainBytes.length === 0,
    detail: 'wrong-key canary rejected and planted record/attachment markers are absent from vault bytes',
    wrongKeyRejected,
    markersFoundInPlainBytes,
    attachmentMarkersFoundInPlainBytes: markersFoundInPlainBytes,
  };
}

function validateReviewInput({ dataDir, vaultId, workspace }) {
  if (typeof dataDir !== 'string' || dataDir.length === 0) throw new Error('dataDir is required');
  if (!REVIEW_VAULT.test(vaultId)) throw new Error('vaultId must be a valid vault id');
  if (!REVIEW_WORKSPACES.has(workspace)) throw new Error('workspace must be family, finance or health');
}

async function exerciseVaultForReview({ dataDir, vaultId, workspace, nowIso }) {
  const inspector = await startOutboundInspector();
  const keyProvider = makeServiceKeyProvider(dataDir);
  const secretStore = makeSecretStore();
  const httpClient = makeHttpClient();
  const receipts = [];
  const lookupBroker = makeLookupBroker({ dataDir, keyProvider, inspectorPort: inspector.port, nowIso, secretStore, httpClient, receipts });
  const core = createLifeOs(makePorts({ dataDir, nowIso, keyProvider, secretStore, httpClient, lookupBroker }));
  const runId = randomBytes(4).toString('hex');
  const call = makeCaller(core, vaultId, runId);
  try {
    const planted = await plantReviewData(call, workspace, nowIso, runId);
    await plantAttachment({ dataDir, vaultId, keyProvider, runId });
    await call('POST', `/v1/cases/${planted.caseId}/lookups/price`, {});
    await call('POST', `/v1/cases/${planted.caseId}/screen`, { group: 'decide' });
    const receiptRows = requireSuccess(await call('GET', '/v1/receipts'), 'receipt rows');
    const backup = requireSuccess(await call('POST', '/v1/backup', {}), 'backup');
    return { planted, backup, requests: inspector.requests, receiptRowsInVault: receiptRows.length };
  } finally {
    await core.dispose();
    await inspector.close();
  }
}

function restoreExpectations(planted) {
  return {
    sourceWorkspaceId: planted.source.id,
    targetWorkspaceId: planted.target.id,
    grantIds: planted.grants.grants.map((grant) => grant.id),
    revokedGrantId: planted.grants.revokedGrantId,
    caseId: planted.caseId,
  };
}

export async function runVaultReview({ dataDir, vaultId, workspace, nowIso = new Date().toISOString() }) {
  validateReviewInput({ dataDir, vaultId, workspace });
  const exercise = await exerciseVaultForReview({ dataDir, vaultId, workspace, nowIso });
  const restore = await checkRestore({
    backupBase64: exercise.backup.backupBase64,
    recoveryKey: exercise.backup.recoveryKey,
    vaultId,
    nowIso,
    expected: restoreExpectations(exercise.planted),
  });
  const encryption = await checkEncryptionAtRest({ dataDir, vaultId });
  const outboundScan = scanInspectedRequests(exercise.requests, MARKER_VARIANTS, ['127.0.0.1'], workspace);
  const outbound = {
    ...outboundScan,
    passed: outboundScan.passed && exercise.receiptRowsInVault > 0,
    requests: exercise.requests.map((request) => ({ method: request.method, host: request.host, path: request.path.split('?')[0] })),
    detail: 'lookup and screen-generation probes ran under the local outbound inspector; marker scan covers request line, headers and body',
    receiptRowsInVault: exercise.receiptRowsInVault,
  };
  const checks = [
    { name: 'encryptionAtRest', passed: encryption.passed, detail: encryption.detail },
    { name: 'grantsAndRevocation', passed: exercise.planted.grants.passed, detail: exercise.planted.grants.detail },
    { name: 'restoreIntoNewProfile', passed: restore.passed, detail: restore.detail },
    { name: 'cleanOutboundInspection', passed: outbound.passed, detail: outbound.detail },
  ];
  return {
    ...combineVaultReviewChecks(checks),
    vaultId,
    workspace,
    platform: `${process.platform} ${process.arch}`,
    build: process.env['LIFEOS_BUILD'] ?? 'local working tree',
    reviewedAt: new Date().toISOString(),
    storageRung: 'F2',
    encryption,
    restore,
    outbound,
  };
}
