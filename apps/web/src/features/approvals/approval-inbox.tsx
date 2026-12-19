import { useCallback, useEffect, useState } from 'react';
import { ActionSchema, MoneySchema, type Action, type Money } from '@lifeos/contracts';
import { formatMoney, prepare } from '@lifeos/core';
import { Masked } from '../../private-display.js';
import type { Transport } from '../../transport.js';

export interface ExactActionDetails {
  recipient: string;
  item: string;
  quantity: number;
  amount: Money;
  exactMessage: string;
  permissions: readonly string[];
  validUntil: string;
}

export interface ApprovalPreview {
  actionId: string;
  approved: ExactActionDetails;
  current: ExactActionDetails;
}

interface DraftActionDetails {
  recipient: string;
  item: string;
  quantity: string;
  amount: string;
  currency: string;
  validUntil: string;
  permissions: string;
  exactMessage: string;
}

function draftFromDetails(details: ExactActionDetails): DraftActionDetails {
  return {
    recipient: details.recipient,
    item: details.item,
    quantity: String(details.quantity),
    amount: decimalFromMinor(details.amount.amountMinor, details.amount.currency),
    currency: details.amount.currency,
    validUntil: details.validUntil,
    permissions: details.permissions.join('\n'),
    exactMessage: details.exactMessage,
  };
}

function currencyFractionDigits(currency: string): number | null {
  try {
    const digits = new Intl.NumberFormat('en-GB', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits;
    return typeof digits === 'number' ? digits : null;
  } catch {
    return null;
  }
}

function decimalFromMinor(amountMinor: number, currency: string): string {
  const digits = currencyFractionDigits(currency);
  if (digits === null) return String(amountMinor);
  const sign = amountMinor < 0 ? '-' : '';
  const absolute = Math.abs(amountMinor);
  const divisor = 10 ** digits;
  const whole = Math.trunc(absolute / divisor);
  const fraction = String(absolute % divisor).padStart(digits, '0');
  return digits === 0 ? `${sign}${whole}` : `${sign}${whole}.${fraction}`;
}

function minorFromDecimal(text: string, currency: string): number | null {
  const digits = currencyFractionDigits(currency);
  if (digits === null) return null;
  const pattern = digits === 0 ? /^(-?)(\d+)$/ : new RegExp(`^(-?)(\\d+)(?:\\.(\\d{1,${digits}}))?$`);
  const match = pattern.exec(text.trim());
  if (match === null) return null;
  const whole = Number.parseInt(match[2] ?? '', 10);
  const fraction = Number.parseInt((match[3] ?? '').padEnd(digits, '0') || '0', 10);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fraction)) return null;
  const amount = whole * 10 ** digits + fraction;
  if (!Number.isSafeInteger(amount)) return null;
  return match[1] === '-' ? -amount : amount;
}

function parseDraft(draft: DraftActionDetails): ExactActionDetails | null {
  const quantity = /^\d+$/.test(draft.quantity.trim())
    ? Number.parseInt(draft.quantity.trim(), 10)
    : Number.NaN;
  const amountMinor = minorFromDecimal(draft.amount, draft.currency.trim().toUpperCase());
  const permissions = draft.permissions
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const details = {
    recipient: draft.recipient.trim(),
    item: draft.item.trim(),
    quantity,
    amount: { amountMinor: amountMinor ?? Number.NaN, currency: draft.currency.trim().toUpperCase() },
    exactMessage: draft.exactMessage,
    permissions,
    validUntil: draft.validUntil.trim(),
  };
  return isExactDetails(details) ? details : null;
}

type EnvelopeRead = { ok: true; data: unknown } | { ok: false; code: string; message: string };

function readEnvelope(value: unknown): EnvelopeRead {
  if (typeof value !== 'object' || value === null)
    return { ok: false, code: 'INTERNAL', message: 'bad reply' };
  const env = value as {
    success?: unknown;
    data?: unknown;
    error?: { code?: unknown; message?: unknown } | null;
  };
  if (env.success === true) return { ok: true, data: env.data };
  return {
    ok: false,
    code: typeof env.error?.code === 'string' ? env.error.code : 'INTERNAL',
    message: typeof env.error?.message === 'string' ? env.error.message : 'request failed',
  };
}

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isExactDetails(value: unknown): value is ExactActionDetails {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const amount = v['amount'] as Money | undefined;
  return (
    typeof v['recipient'] === 'string' &&
    (v['recipient'] as string).length > 0 &&
    typeof v['item'] === 'string' &&
    (v['item'] as string).length > 0 &&
    typeof v['quantity'] === 'number' &&
    Number.isInteger(v['quantity']) &&
    (v['quantity'] as number) > 0 &&
    MoneySchema.safeParse(amount).success &&
    typeof v['exactMessage'] === 'string' &&
    (v['exactMessage'] as string).length > 0 &&
    Array.isArray(v['permissions']) &&
    (v['permissions'] as unknown[]).every((p) => typeof p === 'string' && p.length > 0) &&
    isIsoDate(v['validUntil'])
  );
}

function validPreviews(previews: readonly ApprovalPreview[]): Map<string, ApprovalPreview> {
  const out = new Map<string, ApprovalPreview>();
  for (const preview of previews) {
    if (
      typeof preview.actionId === 'string' &&
      isExactDetails(preview.approved) &&
      isExactDetails(preview.current)
    ) {
      out.set(preview.actionId, preview);
    }
  }
  return out;
}

function parseActions(data: unknown): Action[] | null {
  if (typeof data !== 'object' || data === null) return null;
  const raw = (data as { actions?: unknown }).actions;
  if (!Array.isArray(raw)) return null;
  const actions: Action[] = [];
  for (const item of raw) {
    const parsed = ActionSchema.safeParse(item);
    if (!parsed.success) return null;
    actions.push(parsed.data);
  }
  return actions;
}

function ttlSecondsFor(validUntil: string, nowMs = Date.now()): number | null {
  const remainingMs = Date.parse(validUntil) - nowMs;
  if (!Number.isFinite(remainingMs) || remainingMs < 60_000) return null;
  return Math.min(86_400, Math.ceil(remainingMs / 1000));
}

const HASH_ONLY_NOW_ISO = '2026-01-01T00:00:00Z';
const USED_ACTION_STATES: readonly Action['state'][] = [
  'sending',
  'unknown',
  'verifying',
  'human_review',
  'verified',
  'outcome_due',
  'closed',
];
const INBOX_ACTION_STATES: readonly Action['state'][] = [
  'awaiting_approval',
  'authorized',
  'expired',
  ...USED_ACTION_STATES,
];

async function detailsHash(details: ExactActionDetails): Promise<string> {
  const preview = await prepare(details as unknown as Record<string, unknown>, HASH_ONLY_NOW_ISO, 60);
  return preview.hash;
}

function DetailRows({ details }: { details: ExactActionDetails }) {
  return (
    <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2">
      <dt className="font-medium text-[var(--lo-ink-2)]">Recipient</dt>
      <dd className="m-0">
        <Masked>{details.recipient}</Masked>
      </dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Item</dt>
      <dd className="m-0">
        <Masked>{details.item}</Masked>
      </dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Quantity</dt>
      <dd className="m-0">{details.quantity}</dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Amount</dt>
      <dd className="m-0">
        <Masked>{formatMoney(details.amount)}</Masked>
      </dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Exact message</dt>
      <dd className="m-0">
        <blockquote>
          <Masked>{details.exactMessage}</Masked>
        </blockquote>
      </dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Permissions</dt>
      <dd className="m-0">
        {details.permissions.map((permission) => (
          <span
            key={permission}
            className="mx-1 inline-block rounded-xl bg-black/10 px-2 py-1 text-sm dark:bg-white/10"
          >
            {permission}
          </span>
        ))}
      </dd>
      <dt className="font-medium text-[var(--lo-ink-2)]">Validity</dt>
      <dd className="m-0">{`Valid until ${details.validUntil}`}</dd>
    </dl>
  );
}

function ChangedPreview({ preview }: { preview: ApprovalPreview }) {
  return (
    <div role="alert">
      <p>This changed after you approved it. Review the new version.</p>
      <p>A new decision is needed.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <section data-testid="approval-before-preview" aria-label="Before">
          <h3>Before</h3>
          <DetailRows details={preview.approved} />
        </section>
        <section data-testid="approval-current-preview" aria-label="New version">
          <h3>New version</h3>
          <DetailRows details={preview.current} />
        </section>
      </div>
    </div>
  );
}

function ApprovalCard({
  action,
  preview,
  transport,
  approverId,
  onChanged,
}: {
  action: Action;
  preview: ApprovalPreview | undefined;
  transport: Transport;
  approverId: string;
  onChanged: () => void;
}) {
  const [changed, setChanged] = useState(false);
  const [hashChecked, setHashChecked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    if (preview === undefined) return;
    setHashChecked(false);
    void Promise.all([detailsHash(preview.current), detailsHash(preview.approved)])
      .then(([currentHash, approvedHash]) => {
        if (live) {
          setChanged(currentHash !== approvedHash || currentHash !== action.proposalHash);
          setHashChecked(true);
        }
      })
      .catch(() => {
        if (live) {
          setChanged(true);
          setHashChecked(true);
        }
      });
    return () => {
      live = false;
    };
  }, [action.proposalHash, preview]);

  if (preview === undefined) {
    return (
      <article className="my-4 rounded-2xl border border-black/10 bg-[var(--lo-card)] p-4 shadow-sm">
        <h3>{action.target}</h3>
        <p>Preview details are not available. Prepare the action again.</p>
      </article>
    );
  }

  if (!hashChecked) {
    return (
      <article className="my-4 rounded-2xl border border-black/10 bg-[var(--lo-card)] p-4 shadow-sm">
        <h3>Exact action</h3>
        <p role="status">Checking whether the action changed…</p>
      </article>
    );
  }

  async function approve() {
    setError(null);
    const res = await transport.post(`/v1/actions/${action.id}/approve`, {
      approverId,
      expectedRevision: action.revision,
    });
    if (!res.ok) {
      setError('Could not approve this action.');
      return;
    }
    const body = readEnvelope(res.value);
    if (!body.ok) {
      setError(
        body.code === 'APPROVAL_INVALID'
          ? 'This changed after you approved it. Review the new version.'
          : 'Could not approve this action.',
      );
      return;
    }
    setNotice(`Approved. This approval can be used once and expires at ${action.expiresAt}.`);
    // Reload so the card shows the new state and the used approval cannot be pressed again.
    onChanged();
  }

  async function reject(reason: string) {
    setError(null);
    const res = await transport.post(`/v1/actions/${action.id}/reject`, { reason });
    if (!res.ok || !readEnvelope(res.value).ok) {
      setError('Could not reject this action.');
      return;
    }
    setNotice('Rejected. Nothing was sent.');
    setRejecting(false);
    // Keep the card (and this notice) on screen, but nothing on it can be pressed again.
    setRejected(true);
  }

  async function prepareEdited(details: ExactActionDetails) {
    if (action.level === 'restricted') {
      setError('Restricted actions cannot be prepared.');
      return;
    }
    const ttlSeconds = ttlSecondsFor(details.validUntil);
    if (ttlSeconds === null) {
      setError('This validity has passed. Prepare a new action with a new validity.');
      return;
    }
    const res = await transport.post('/v1/actions/prepare', {
      caseId: action.caseId,
      level: action.level,
      kind: action.kind,
      target: action.target,
      details,
      ttlSeconds,
    });
    if (!res.ok || !readEnvelope(res.value).ok) {
      setError('Could not prepare the edited action.');
      return;
    }
    const rejectOld = await transport.post(`/v1/actions/${action.id}/reject`, {
      reason: 'Edited action replaced this approval.',
    });
    if (!rejectOld.ok || !readEnvelope(rejectOld.value).ok) {
      setError(
        'The edited action was prepared, but the old approval could not be invalidated. Do not use it.',
      );
      return;
    }
    setNotice('Edited action prepared. The old approval is invalid.');
    setEditing(false);
    onChanged();
  }

  const used = USED_ACTION_STATES.includes(action.state);
  const editable = action.state === 'awaiting_approval' && !rejected;

  return (
    <article
      className="my-4 rounded-2xl border border-black/10 bg-[var(--lo-card)] p-4 shadow-sm"
      data-testid={`approval-card-${action.id}`}
    >
      <h3 className="mb-3 text-xl font-semibold tracking-tight">Exact action</h3>
      <p className="text-sm text-[var(--lo-ink-2)]">Approval expires at {action.expiresAt}</p>
      {action.state === 'expired' ? <p>This approval has expired.</p> : null}
      {used ? <p>Already used.</p> : null}
      {changed ? <ChangedPreview preview={preview} /> : <DetailRows details={preview.current} />}
      {notice !== null ? <p role="status">{notice}</p> : null}
      {error !== null ? <p role="alert">{error}</p> : null}
      {!changed && editable ? (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="rounded-full bg-[var(--lo-btn-primary-bg)] px-4 py-2 text-sm font-medium text-[var(--lo-btn-primary-ink)]"
            onClick={() => void approve()}
          >
            Approve
          </button>
          <button
            type="button"
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-medium"
            onClick={() => setRejecting(true)}
          >
            Reject
          </button>
        </div>
      ) : null}
      {!changed && editable && action.level !== 'restricted' ? (
        <button
          type="button"
          className="mt-3 rounded-full border border-black/10 px-4 py-2 text-sm font-medium"
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
      ) : null}
      {editing ? (
        <EditActionForm
          actionId={action.id}
          initial={preview.current}
          onPrepare={(details) => void prepareEdited(details)}
        />
      ) : null}
      {rejecting ? <RejectForm actionId={action.id} onReject={(reason) => void reject(reason)} /> : null}
    </article>
  );
}

function EditActionForm({
  actionId,
  initial,
  onPrepare,
}: {
  actionId: string;
  initial: ExactActionDetails;
  onPrepare: (details: ExactActionDetails) => void;
}) {
  const [draft, setDraft] = useState<DraftActionDetails>(() => draftFromDetails(initial));
  const [formError, setFormError] = useState<string | null>(null);
  const id = (name: string) => `edit-${name}-${actionId}`;
  const update = (name: keyof DraftActionDetails, value: string) =>
    setDraft((current) => ({ ...current, [name]: value }));

  function submit() {
    const details = parseDraft(draft);
    if (details === null) {
      setFormError('Check the edited fields. Amounts use major and minor units; validity uses an ISO time.');
      return;
    }
    setFormError(null);
    onPrepare(details);
  }

  return (
    <section aria-label="Edit exact action">
      <p>Editing makes this approval invalid. You will be asked again.</p>
      {formError !== null ? <p role="alert">{formError}</p> : null}
      <label htmlFor={id('recipient')}>Recipient</label>
      <input
        id={id('recipient')}
        value={draft.recipient}
        onChange={(e) => update('recipient', e.target.value)}
      />
      <label htmlFor={id('item')}>Item</label>
      <input id={id('item')} value={draft.item} onChange={(e) => update('item', e.target.value)} />
      <label htmlFor={id('quantity')}>Quantity</label>
      <input
        id={id('quantity')}
        inputMode="numeric"
        value={draft.quantity}
        onChange={(e) => update('quantity', e.target.value)}
      />
      <label htmlFor={id('amount')}>Amount</label>
      <input
        id={id('amount')}
        inputMode="decimal"
        value={draft.amount}
        onChange={(e) => update('amount', e.target.value)}
      />
      <label htmlFor={id('currency')}>Currency</label>
      <input
        id={id('currency')}
        maxLength={3}
        value={draft.currency}
        onChange={(e) => update('currency', e.target.value)}
      />
      <label htmlFor={id('valid-until')}>Valid until</label>
      <input
        id={id('valid-until')}
        value={draft.validUntil}
        onChange={(e) => update('validUntil', e.target.value)}
      />
      <label htmlFor={id('permissions')}>Permissions, one per line</label>
      <textarea
        id={id('permissions')}
        value={draft.permissions}
        onChange={(e) => update('permissions', e.target.value)}
      />
      <label htmlFor={id('exact-message')}>Exact message</label>
      <textarea
        id={id('exact-message')}
        value={draft.exactMessage}
        onChange={(e) => update('exactMessage', e.target.value)}
      />
      <button type="button" onClick={submit}>
        Prepare edited action
      </button>
    </section>
  );
}

function RejectForm({ actionId, onReject }: { actionId: string; onReject: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const inputId = `reject-reason-${actionId}`;
  return (
    <section aria-label="Reject approval">
      <label htmlFor={inputId}>Reason for rejection</label>
      <input id={inputId} value={reason} onChange={(e) => setReason(e.target.value)} />
      <button type="button" disabled={reason.trim() === ''} onClick={() => onReject(reason.trim())}>
        Confirm rejection
      </button>
    </section>
  );
}

export function ApprovalInbox({
  transport,
  approverId,
  previews,
}: {
  transport: Transport;
  approverId: string;
  previews: readonly ApprovalPreview[];
}) {
  const [actions, setActions] = useState<Action[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadIndex, setReloadIndex] = useState(0);
  const previewMap = validPreviews(previews);

  const load = useCallback(async () => {
    const res = await transport.get('/v1/actions');
    if (!res.ok) {
      setFailed(true);
      return;
    }
    const body = readEnvelope(res.value);
    const parsed = body.ok ? parseActions(body.data) : null;
    if (parsed === null) setFailed(true);
    else {
      setActions(parsed.filter((a) => INBOX_ACTION_STATES.includes(a.state)));
      setFailed(false);
    }
  }, [transport]);

  useEffect(() => {
    void load();
  }, [load, reloadIndex]);

  const reload = () => setReloadIndex((i) => i + 1);

  if (failed) {
    return (
      <section aria-labelledby="approval-inbox-title" className="mx-auto max-w-4xl">
        <h2 id="approval-inbox-title" className="mb-4 text-2xl font-semibold tracking-tight">
          Approval inbox
        </h2>
        <p role="alert">Could not load approvals.</p>
        <button type="button" onClick={reload}>
          Try again
        </button>
      </section>
    );
  }
  if (actions === null) {
    return (
      <section aria-labelledby="approval-inbox-title" className="mx-auto max-w-4xl">
        <h2 id="approval-inbox-title" className="mb-4 text-2xl font-semibold tracking-tight">
          Approval inbox
        </h2>
        <p role="status">Loading approvals</p>
        <div aria-hidden="true" className="h-32 animate-pulse rounded-2xl bg-black/10 dark:bg-white/10" />
      </section>
    );
  }
  return (
    <section aria-labelledby="approval-inbox-title" className="mx-auto max-w-4xl">
      <h2 id="approval-inbox-title" className="mb-4 text-2xl font-semibold tracking-tight">
        Approval inbox
      </h2>
      <button type="button" onClick={reload}>
        Refresh approvals
      </button>
      {actions.every((action) => action.state !== 'awaiting_approval') ? (
        <p>Nothing is waiting for your approval.</p>
      ) : null}
      {actions.map((action) => (
        <ApprovalCard
          key={action.id}
          action={action}
          preview={previewMap.get(action.id)}
          transport={transport}
          approverId={approverId}
          onChanged={reload}
        />
      ))}
    </section>
  );
}
