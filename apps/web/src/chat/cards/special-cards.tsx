import { useId, useState, type FormEvent } from 'react';
import type { Action, OutboundCall, Workspace } from '@lifeos/contracts';
import { Amount } from '../../components/ui/amount.js';
import { Button } from '../../components/ui/button.js';
import { Field } from '../../components/ui/field.js';
import { Input, Textarea } from '../../components/ui/input.js';
import { Masked } from '../../components/ui/masked.js';
import { ValueLabel } from '../../components/ui/value-label.js';
import { FormCard, SealedCard, StatusCard, SummaryCard } from '../../components/ui/card-templates.js';
import { apiPost, describeFailure } from '../../api.js';
import { go } from '../../router.js';
import { todayIso, type CasePayload } from '../../views/case/case-data.js';
import { decideOptions } from '../../views/case/decide-tab.js';
import { EnvelopeForm, QuoteForm, TripForm } from '../../views/case/case-inputs.js';
import { WatchForm } from '../../views/case/watch-form.js';
import { OfferForm } from '../../views/case/offer-form.js';
import { readingFrom } from '../../views/case/capture-tab.js';
import { CARD_TYPES, LINES, lookup, ROUTE_CAPTIONS } from '../copy.js';
import { exactTime, relativeTime, shortDate } from '../format.js';
import { LEGACY_BODY } from '../legacy-body.js';
import { useThreadContext } from '../thread-context.js';
import { useReplyText } from '../reply-text.js';
import type { CardPart } from '../types.js';
import { StaleCaption } from './case-cards.js';
import { formPrefill } from '@lifeos/core';

const OPTION_WORDS: Record<string, string> = { repair: 'Repair', replace: 'Replace', buy: 'Buy now', wait: 'Wait' };

// ---------- T4 sealed: only decide, approval, recovery key and lock ----------

/** The Decide confirmation. Code wrote it; only its own button saves a decision. */
export function SealedDecide({ payload }: { payload: CasePayload }) {
  const { transport, casePayload } = useThreadContext();
  const options = decideOptions(payload);
  const [choice, setChoice] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const groupId = useId();
  const decision = payload.decision;

  if (decision !== null) {
    return (
      <SealedCard sealLabel="Decision saved. Nothing was sent or bought.">
        <h3 className="text-card-title text-ink">You chose {OPTION_WORDS[decision.choice] ?? decision.choice.replace(/_/g, ' ')}</h3>
        <dl className="mt-3 flex flex-col gap-1.5 text-small">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-2">Check in</dt>
            <dd className="text-ink">{shortDate(decision.checkInDate)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-2">Reason</dt>
            <dd className="text-right text-ink">
              <Masked>{decision.reason}</Masked>
            </dd>
          </div>
        </dl>
      </SealedCard>
    );
  }

  const selected = options.find((o) => o.id === choice);
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (selected === undefined) return setError('Choose one option.');
    if (!selected.valid) return setError(`This option cannot be chosen: ${selected.invalidReason ?? 'its figures are not complete'}.`);
    if (reason.trim().length === 0) return setError('Write one line on why.');
    if (checkIn.length === 0) return setError('Pick a check-in date.');
    setBusy(true);
    setError(null);
    void apiPost(transport, `/v1/cases/${payload.case.id}/decision`, { choice: selected.id, reason: reason.trim(), checkInDate: checkIn, isException: false }).then((res) => {
      setBusy(false);
      if (!res.ok) return setError(`The decision was not saved. ${describeFailure(res)}`);
      casePayload?.reload();
    });
  };

  return (
    <SealedCard sealLabel="Sealed. Code wrote this card and only its button saves.">
      <form aria-label="Decide" onSubmit={submit} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend id={groupId} className="mb-2 text-card-title text-ink">
            Decide
          </legend>
          {options.map((o) => (
            <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-input border border-line px-3 py-2 text-body text-ink has-[:checked]:border-line-strong has-[:checked]:bg-raised">
              <input type="radio" name={`decide-${groupId}`} value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} className="size-4 accent-ink" />
              <span className="flex-1">{o.label}</span>
              {!o.valid ? <span className="text-small text-ink-2">{o.invalidReason}</span> : null}
            </label>
          ))}
        </fieldset>
        <Field label="Reason">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
        </Field>
        <Field label="Check-in date">
          <Input type="date" min={todayIso()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </Field>
        {error !== null ? (
          <p role="alert" className="text-small text-ink">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={busy}>
            Save decision
          </Button>
        </div>
      </form>
    </SealedCard>
  );
}

/**
 * An approval prepared by POST /v1/actions/prepare. The exact message and its permissions are
 * reviewed and approved in the Approvals inbox (fixed, unchanged); this card never approves on
 * its own, and typed text never approves anything.
 */
export function SealedApproval({ action }: { action: Action }) {
  const waiting = action.state === 'prepared' || action.state === 'awaiting_approval';
  return (
    <SealedCard sealLabel="Sealed. Nothing leaves this device without your approval.">
      <h3 className="text-card-title text-ink">{action.kind.replace(/_/g, ' ')}</h3>
      <dl className="mt-3 flex flex-col gap-1.5 text-small">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-2">To</dt>
          <dd className="text-right text-ink">
            <Masked>{action.target}</Masked>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-2">State</dt>
          <dd className="text-ink">{action.state.replace(/_/g, ' ')}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-2">Expires</dt>
          <dd className="text-ink">{exactTime(action.expiresAt)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant={waiting ? 'primary' : 'secondary'} onClick={() => go({ name: 'approvals' })}>
          {waiting ? 'Review and approve' : 'Open in Approvals'}
        </Button>
      </div>
    </SealedCard>
  );
}

export function SealedRecovery({ kind }: { kind: 'recovery_key' | 'lock' }) {
  return (
    <SealedCard sealLabel="Sealed. Shown only on this device.">
      <h3 className="text-card-title text-ink">{kind === 'lock' ? 'Lock' : 'Recovery key'}</h3>
      <p className="mt-2 text-body text-ink-2">
        {kind === 'lock' ? 'Lock and unlock from the top bar. A locked app keeps history readable and sends nothing.' : 'The recovery key is shown and checked on the Recovery page, never in a message.'}
      </p>
      <div className="mt-4 flex justify-end border-t border-line pt-4">
        <Button onClick={() => go({ name: 'recovery' })}>Open Recovery</Button>
      </div>
    </SealedCard>
  );
}

// ---------- T5 status ----------

/** Consent before a lookup that leaves the device and may cost money. Only this click runs it. */
export function ConsentCard({ payload }: { payload: CasePayload }) {
  const { transport, casePayload, openBoard } = useThreadContext();
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'not_set_up' | 'failed'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const run = (): void => {
    setState('running');
    void apiPost(transport, `/v1/cases/${payload.case.id}/lookups/price`, {}).then((res) => {
      if (res.ok) {
        setState('done');
        casePayload?.reload();
        return;
      }
      setState(res.code === 'NOT_SET_UP' ? 'not_set_up' : 'failed');
      setMessage(describeFailure(res));
    });
  };
  if (state === 'not_set_up') {
    return (
      <StatusCard
        kind="not_set_up"
        sentence="Price lookup is not set up. Enter a figure by hand, or open Connections."
        action={
          <>
            <Button size="sm" onClick={() => openBoard('compare')}>
              Enter a figure by hand
            </Button>
            <Button size="sm" onClick={() => go({ name: 'settings' })}>
              Open Connections
            </Button>
          </>
        }
      />
    );
  }
  if (state === 'done') {
    return <StatusCard kind="info" sentence="Prices looked up. Every call is listed in the receipt." action={<Button size="sm" onClick={() => openBoard('compare')}>Compare offers</Button>} />;
  }
  return (
    <StatusCard
      kind={state === 'failed' ? 'error' : state === 'running' ? 'preparing' : 'info'}
      sentence={state === 'failed' ? (message ?? 'The lookup did not run.') : state === 'running' ? 'Looking up prices' : lookup(LINES, 'lookup_needs_consent')}
      detail={
        <ul className="flex flex-col gap-0.5">
          <li>Sends: model number, market</li>
          <li>Does not send: names, budget, documents, messages</li>
          <li>Cap: the lookup cost cap in Settings</li>
        </ul>
      }
      action={
        <Button size="sm" variant="primary" disabled={state === 'running'} onClick={run}>
          {state === 'failed' ? 'Try again' : 'Look up prices'}
        </Button>
      }
    />
  );
}

export function NotSetUpCard() {
  const { openBoard } = useThreadContext();
  return (
    <StatusCard
      kind="not_set_up"
      sentence="This is not set up yet. Enter a figure by hand, or open Connections."
      action={
        <>
          <Button size="sm" onClick={() => openBoard('compare')}>
            Enter a figure by hand
          </Button>
          <Button size="sm" onClick={() => go({ name: 'settings' })}>
            Open Connections
          </Button>
        </>
      }
    />
  );
}

export function UnsupportedCard({ part }: { part: CardPart }) {
  const { caseId, openBoard } = useThreadContext();
  return (
    <StatusCard
      kind="info"
      sentence={`${lookup(CARD_TYPES, part.cardType)} cards are not shown in the thread yet.`}
      action={caseId !== null ? <Button size="sm" onClick={() => openBoard()}>Open board</Button> : undefined}
    />
  );
}

export function GoneCard({ reason }: { reason: string }) {
  return <StatusCard kind="info" sentence={reason} />;
}

// ---------- T6 form ----------

const FIELD_WORDS: Record<string, string> = { brand: 'Brand', model: 'Model number', purchaseDate: 'Purchase date' };

/** The fields read from an invoice, each labelled Observed; low-confidence characters are named. */
export function CaptureCard({ payload, documentId }: { payload: CasePayload; documentId: string | null }) {
  const { openBoard } = useThreadContext();
  const doc = documentId === null ? payload.documents[payload.documents.length - 1] : (payload.documents.find((d) => d.id === documentId) ?? payload.documents[payload.documents.length - 1]);
  const reading = readingFrom(doc, payload.case.currency);
  if (reading === null) return <GoneCard reason="No invoice is read for this case yet." />;
  const unsure = new Set((reading.lowConfidence ?? []).map((l) => l.field));
  const fields = Object.entries(reading.fields).filter(([k]) => k !== 'amountPaid') as [string, string][];
  return (
    <FormCard heading={lookup(CARD_TYPES, 'capture')}>
      <dl className="flex flex-col gap-3">
        {fields.map(([key, value]) => (
          <div key={key} className="flex flex-col gap-1">
            <dt className="flex flex-wrap items-center justify-between gap-2 text-small font-medium text-ink">
              {FIELD_WORDS[key] ?? key}
              <ValueLabel label="observed" />
            </dt>
            <dd className="text-body text-ink">
              <Masked>{value}</Masked>
              {unsure.has(key) ? <span className="ml-2 text-small text-ink-2">Some characters are unclear. Check them.</span> : null}
            </dd>
          </div>
        ))}
        {reading.fields.amountPaid !== undefined ? (
          <div className="flex flex-col gap-1">
            <dt className="flex flex-wrap items-center justify-between gap-2 text-small font-medium text-ink">
              Amount paid
              <ValueLabel label="observed" />
            </dt>
            <dd>
              <Amount value={reading.fields.amountPaid} />
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
        <Button variant="primary" onClick={() => openBoard('capture')}>
          Check the fields
        </Button>
      </div>
    </FormCard>
  );
}

/** Quote, budget, trip and watch entry: the existing forms, saved only by their own button. */
export function EntryForm({ part, payload, kind }: { part: CardPart; payload: CasePayload; kind: 'quote' | 'envelope' | 'trip' | 'watch' | 'offer' }) {
  const { transport, casePayload } = useThreadContext();
  const replyText = useReplyText();
  const props = { transport, data: payload, reload: () => casePayload?.reload() };
  // Values code read in the owner's message; the owner checks them before saving.
  const prefill = replyText !== null ? formPrefill(replyText, todayIso()) : null;
  return (
    <FormCard heading={lookup(CARD_TYPES, part.cardType)}>
      <div className={`${LEGACY_BODY} [&_form]:my-0 [&_form]:border-0 [&_form]:bg-transparent [&_form]:p-0 [&_form]:shadow-none md:[&_form]:p-0 [&_h2]:sr-only`}>
        {kind === 'quote' ? <QuoteForm {...props} prefill={prefill} /> : kind === 'envelope' ? <EnvelopeForm {...props} prefill={prefill} /> : kind === 'trip' ? <TripForm {...props} prefill={prefill} /> : kind === 'offer' ? <OfferForm {...props} prefill={prefill} /> : <WatchForm {...props} />}
      </div>
      <StaleCaption part={part} record={payload.case} />
    </FormCard>
  );
}

// ---------- records with their own read route ----------

export function ReceiptSummary({ part, call }: { part: CardPart; call: OutboundCall }) {
  const { openReceipt } = useThreadContext();
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, 'receipt_summary')}
      title={<span className="font-mono text-code">{call.endpoint}</span>}
      figure={
        call.billedCostUsd !== null ? (
          <>
            <Amount value={{ amountMinor: Math.round(call.billedCostUsd * 100), currency: 'USD' }} size="figure" />
            <ValueLabel label="observed" time={relativeTime(call.at)} exactTime={exactTime(call.at)} dateTime={call.at} />
          </>
        ) : undefined
      }
      meta={[
        { label: 'Sent', value: call.fieldsSent.join(', ') || 'Nothing' },
        { label: 'Not sent', value: call.notSent.join(', ') || 'Nothing listed' },
        { label: 'Result', value: call.status.replace(/_/g, ' ') },
      ]}
      caption={<StaleCaption part={part} record={call} />}
      action={
        <Button size="sm" onClick={() => openReceipt(call.id)}>
          Receipt
        </Button>
      }
    />
  );
}

export function WorkspaceSummary({ workspace }: { workspace: Workspace }) {
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, 'workspace')}
      title={workspace.name}
      meta={[
        { label: 'Model route', value: ROUTE_CAPTIONS[workspace.modelRoute] ?? workspace.modelRoute },
        { label: 'Keeps records', value: workspace.retentionDays === null ? 'Until you delete them' : `${workspace.retentionDays} days` },
      ]}
      action={
        <Button size="sm" onClick={() => go({ name: 'workspace', id: workspace.id })}>
          Open workspace
        </Button>
      }
    />
  );
}
