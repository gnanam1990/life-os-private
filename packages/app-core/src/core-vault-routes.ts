import type { ApiEnvelope, Ports } from '@lifeos/contracts';
import { CaseSchema, SettingsSchema } from '@lifeos/contracts';
import { allocationsForObligation, entriesForVault, insertAllocation, insertEntry, sha256Hex } from '@lifeos/store';
import { ulid } from '@lifeos/monid';
import { allocate } from '@lifeos/core';
import { parseStatementCsv } from '@lifeos/importers';
import { findRecurring } from './workspaces/subscriptions/service.js';
import { importFile, type DocumentDeps } from './routes/documents.js';
import { fail, ok, type CoreRequest, type VaultRepos } from './core-types.js';

// Statement and file imports, the ledger, receipts, settings and connection keys: the vault
// routes split out of core.ts. Same behaviour; createLifeOs passes what they share.

export interface VaultRouteContext {
  ports: Ports;
  reposFor: (vaultId: string) => Promise<VaultRepos | null>;
  nowIso: () => string;
  newId: (prefix: string) => string;
  documentDeps: (repos: VaultRepos) => DocumentDeps;
}

export function vaultRoutes({ ports, reposFor, nowIso, newId, documentDeps }: VaultRouteContext) {
  async function imports(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as { mime?: unknown; csvText?: unknown; mapping?: unknown; separator?: unknown } | undefined;
    if (typeof body?.csvText === 'string' && body.mapping !== undefined && (body.separator === '.' || body.separator === ',')) {
      const mapping = body.mapping as { date: string; description: string; amount: string; currency?: string };
      const result = parseStatementCsv(new TextEncoder().encode(body.csvText), mapping, body.separator);
      // Every parsed row lands in the ledger; recurring debits open renewal cases.
      // Row ids are content-derived and keyed with the vault key, so importing
      // the same statement twice replays, while a copy of the database alone
      // cannot confirm a guessed transaction. The occurrence index keeps twin
      // charges (same date, description and amount) as separate entries.
      const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
      const existingEntryIds = new Set((await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId)).map((r) => r.id));
      const contentOccurrences = new Map<string, number>();
      let entriesWritten = 0;
      for (const row of result.rows) {
        const content = `${row.date} ${row.description} ${row.amountMinor} ${row.currency ?? ''}`;
        const occurrence = contentOccurrences.get(content) ?? 0;
        contentOccurrences.set(content, occurrence + 1);
        const textBytes = new TextEncoder().encode(`${content}#${occurrence}`);
        const material = new Uint8Array(repos.vault.key.length + textBytes.length);
        material.set(repos.vault.key, 0);
        material.set(textBytes, repos.vault.key.length);
        const digest = await sha256Hex(material);
        let entryId = 'led_';
        for (let k = 0; k < 26; k += 1) entryId += CROCKFORD[Number.parseInt(digest.slice(k * 2, k * 2 + 2), 16) % 32];
        if (existingEntryIds.has(entryId)) continue;
        await insertEntry(repos.vault.db, repos.vault.key, {
          id: entryId,
          vault_id: req.context.vaultId,
          state: 'posted',
          direction: row.amountMinor < 0 ? 'debit' : 'credit',
          at: `${row.date}T00:00:00Z`,
          has_receipt: 0,
          amount_minor: Math.abs(row.amountMinor),
          currency: row.currency ?? 'USD',
          provider_reference: null,
          merchant: row.description,
          account_id: 'imported-statement',
          transfer_pair_id: null,
        });
        entriesWritten += 1;
        existingEntryIds.add(entryId);
      }
      const recurring = findRecurring(
        result.rows
          .filter((r) => r.amountMinor < 0)
          .map((r) => ({ date: r.date, description: r.description, amountMinor: Math.abs(r.amountMinor), currency: r.currency })),
      );
      const stamp = nowIso();
      const opened: string[] = [];
      for (const [i, charge] of recurring.entries()) {
        const candidate = {
          id: newId('case'),
          workspaceId: req.context.workspaceId ?? `ws_${ulid(ports.clock.now().getTime())}`,
          template: 'renew_or_cancel',
          state: 'open',
          objective: `renewal: ${charge.merchant} ${charge.amountMinor}`,
          currency: charge.currency ?? result.rows[0]?.currency ?? 'USD',
          lockedItemIds: [],
          missing: [],
          vaultId: req.context.vaultId,
          revision: 1,
          createdAt: stamp,
          updatedAt: stamp,
        };
        const parsed = CaseSchema.safeParse(candidate);
        if (!parsed.success) continue;
        // The request id carries an index, never the merchant name.
        const written = await repos.cases.create(parsed.data, { requestId: `${req.context.requestId}:renewal:${i}` });
        if (written.ok) opened.push(written.value.id);
      }
      return ok({
        rows: result.rows.length,
        ledgerEntriesWritten: entriesWritten,
        malformed: result.malformed,
        mustConfirm: result.mustConfirm,
        renewalCasesOpened: opened,
      });
    }
    if (typeof (body as { contentBase64?: unknown } | undefined)?.contentBase64 === 'string') {
      return importFile(req, documentDeps(repos));
    }
    if (!ports.ocrClient) return fail('NOT_SET_UP', 'ocr is not set up; typed entry still works');
    return fail('VALIDATION_FAILED', 'provide csvText with mapping and separator, or attach a file for OCR');
  }

  async function ledgerList(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const rows = await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId);
    return ok(rows.map((r) => ({
      id: r.id,
      amount: { amountMinor: r.amount_minor, currency: r.currency },
      state: r.state,
      direction: r.direction,
      merchant: r.merchant,
      at: r.at,
    })));
  }

  async function ledgerAllocate(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as { ledgerEntryId?: unknown; obligationId?: unknown; amount?: unknown } | undefined;
    const amount = body?.amount as { amountMinor?: unknown; currency?: unknown } | undefined;
    if (typeof body?.ledgerEntryId !== 'string' || typeof body.obligationId !== 'string'
        || typeof amount?.amountMinor !== 'number' || typeof amount.currency !== 'string') {
      return fail('VALIDATION_FAILED', 'ledgerEntryId, obligationId and amount are required');
    }
    const rows = await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId);
    const credit = rows.find((r) => r.id === body.ledgerEntryId);
    if (credit === undefined) return fail('NOT_FOUND', 'ledger entry not found');
    const prior = await allocationsForObligation(repos.vault.db, repos.vault.key, req.context.vaultId, body.obligationId);
    // Earlier allocations fixed the obligation's currency: a later call in a
    // different currency would subtract the old minor units from the new one.
    const priorCredits = prior
      .map((a) => rows.find((r) => r.id === a.credit_entry_id))
      .filter((r): r is NonNullable<typeof r> => r !== undefined);
    if (priorCredits.some((r) => r.currency !== amount.currency)) {
      return fail('VALIDATION_FAILED', 'allocation currency differs from earlier allocations');
    }
    const result = allocate(
      { id: body.obligationId, due: { amountMinor: amount.amountMinor, currency: amount.currency } },
      [{
        id: credit.id,
        amount: { amountMinor: credit.amount_minor, currency: credit.currency },
        state: credit.state,
        direction: credit.direction,
        providerReference: credit.provider_reference,
        merchant: credit.merchant,
        at: credit.at,
        accountId: credit.account_id,
        transferPairId: credit.transfer_pair_id,
        hasReceipt: credit.has_receipt === 1,
      }],
      // Prior allocations count: a second credit never overfunds the obligation.
      prior.map((a) => ({ creditEntryId: a.credit_entry_id, obligationId: a.obligation_id, amountMinor: a.amount_minor })),
    );
    if (!result.ok) return fail('VALIDATION_FAILED', result.error);
    const first = result.value.allocations[0];
    if (first === undefined) return fail('VALIDATION_FAILED', 'entry is not a posted credit');
    const inserted = await insertAllocation(repos.vault.db, repos.vault.key, {
      id: `alloc_${ulid(ports.clock.now().getTime())}`,
      vault_id: req.context.vaultId,
      credit_entry_id: first.creditEntryId,
      obligation_id: first.obligationId,
      amount_minor: first.amountMinor,
    });
    if (!inserted.ok) return fail('CONFLICT_STALE_REVISION', inserted.error);
    return ok({ allocation: first, openMinor: result.value.openMinor });
  }

  async function receipts(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const caseFilter = req.query?.['case'];
    const all = (await repos.receipts.findAll(req.context.vaultId)).filter(
      (r) => caseFilter === undefined || caseFilter === '' || (r as { caseId?: unknown }).caseId === caseFilter,
    );
    return ok(all, { total: all.length });
  }

  async function getSettings(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    await repos.vault.db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    const rows = await repos.vault.db.query<{ k: string; v: string }>('SELECT k, v FROM settings_kv');
    const merged: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        merged[row.k] = JSON.parse(row.v);
      } catch {
        // a corrupt row is skipped, never guessed
      }
    }
    return ok(merged, {});
  }

  async function patchSettings(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const parsed = SettingsSchema.partial().safeParse(req.body ?? {});
    if (!parsed.success) return fail('VALIDATION_FAILED', 'settings failed validation');
    await repos.vault.db.execute(
      'CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
    );
    for (const [k, v] of Object.entries(parsed.data)) {
      await repos.vault.db.execute('INSERT OR REPLACE INTO settings_kv (k, v) VALUES (?, ?)', [
        k,
        JSON.stringify(v),
      ]);
    }
    return ok(parsed.data);
  }

  async function listConnections(): Promise<ApiEnvelope> {
    return ok({
      MONID_API_KEY: await ports.secretStore.has('MONID_API_KEY'),
      OPENAI_API_KEY: await ports.secretStore.has('OPENAI_API_KEY'),
      LOCAL_MODEL_API_KEY: await ports.secretStore.has('LOCAL_MODEL_API_KEY'),
    });
  }

  async function putConnection(service: string, req: CoreRequest): Promise<ApiEnvelope> {
    if (service !== 'MONID_API_KEY' && service !== 'OPENAI_API_KEY' && service !== 'LOCAL_MODEL_API_KEY') {
      return fail('VALIDATION_FAILED', 'unknown service');
    }
    const key = (req.body as Record<string, unknown> | undefined)?.['key'];
    if (typeof key !== 'string' || key.length === 0) return fail('VALIDATION_FAILED', 'key is required');
    // The key goes straight to the SecretStore. It is never logged, journaled or written to the request ID table.
    await ports.secretStore.set(service, key);
    return ok({ set: true });
  }

  async function deleteConnection(service: string): Promise<ApiEnvelope> {
    if (service !== 'MONID_API_KEY' && service !== 'OPENAI_API_KEY' && service !== 'LOCAL_MODEL_API_KEY') {
      return fail('VALIDATION_FAILED', 'unknown service');
    }
    await ports.secretStore.delete(service);
    return ok({ set: false });
  }

  return { imports, ledgerList, ledgerAllocate, receipts, getSettings, patchSettings, listConnections, putConnection, deleteConnection };
}
