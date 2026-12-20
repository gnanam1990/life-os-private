import { useId, type FormEvent } from 'react';
import { type FormPrefill } from '@lifeos/core';
import { typedDay } from '../../chat/format.js';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked, PrivateInput } from '../../components/ui/masked.js';
import { usePrivateDisplay } from '../../private-display.js';
import { apiPatch, apiPost, apiPut, withRevision } from '../../api.js';
import { money, toMinor, type CaseTabProps } from './case-data.js';
import { formText, useWrite } from './use-write.js';

// Owner-entered figures: the budget envelope, the repair quote and the trip
// components. Each form writes one record and reloads the case. In a chat card a form may start
// from the values code read in the owner's message (prefill); nothing is saved until the owner
// checks them and presses the form's own button.

export interface PrefillProps {
  prefill?: FormPrefill | null | undefined;
}

/** The typed amount, unless the owner named a different currency from the case's. */
export function prefillAmount(prefill: FormPrefill | null | undefined, currency: string): string | undefined {
  const amount = prefill?.amount;
  if (amount === null || amount === undefined) return undefined;
  return amount.currency === null || amount.currency === currency ? amount.value : undefined;
}

export function PrefillNote({ prefill, currency }: { prefill: FormPrefill | null | undefined; currency: string }) {
  if (prefill === null || prefill === undefined || (prefill.amount === null && prefill.date === null && prefill.item === null)) return null;
  const other = prefill.amount !== null && prefill.amount.currency !== null && prefill.amount.currency !== currency;
  return (
    <p>
      Filled in from your message (owner-entered). Check it, then save.
      {other ? ` Your message names ${prefill.amount?.currency ?? ''}; this case is in ${currency}, so enter the amount in ${currency}.` : ''}
    </p>
  );
}

/** The shop and date a typed invoice or quote names: the quote has no field for them, so they are said. */
function PaperNote({ prefill }: { prefill: FormPrefill | null | undefined }) {
  const vendor = prefill?.vendor ?? null;
  const issued = prefill?.issued ?? null;
  if (vendor === null && issued === null) return null;
  return (
    <p>
      {vendor !== null ? <>From <Masked>{vendor}</Masked></> : 'Your invoice'}
      {issued !== null ? `, dated ${typedDay(issued)}` : ''}.
    </p>
  );
}

export function EnvelopeForm({ transport, data, reload, prefill }: CaseTabProps & PrefillProps) {
  const { busy, error, setError, run } = useWrite(reload);
  const currency = data.case.currency;
  // A message that names a budget ("my budget is 40,000") fills the budget with that figure, not
  // with its first amount (which may be the repair quote).
  const fromMessage = prefill !== null && prefill !== undefined ? { ...prefill, amount: prefill.budget ?? prefill.amount } : prefill;
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = toMinor(formText(form, 'amount'));
    const tight = toMinor(formText(form, 'tightMargin') || '0');
    if (amount === null || tight === null) return setError('Enter the amounts as numbers, for example 50000 or 499.50.');
    const path = `/v1/cases/${data.case.id}/envelope`;
    void run(() => apiPut(transport, data.envelope === null ? path : withRevision(path, data.envelope.revision), { amount: money(amount, currency), tightMargin: money(tight, currency) }));
  };
  return (
    <form aria-label="Budget" onSubmit={submit}>
      <h2>Budget</h2>
      {data.envelope !== null ? <p>Stored: <Masked>{displayMoney(data.envelope.amount)}</Masked>, tight below <Masked>{displayMoney(data.envelope.tightMargin)}</Masked> (owner-entered)</p> : <p>No budget entered yet.</p>}
      <PrefillNote prefill={fromMessage} currency={currency} />
      <label>
        Money available ({currency}) <PrivateInput name="amount" inputMode="decimal" required defaultValue={prefillAmount(fromMessage, currency)} />
      </label>
      <label>
        Tight below ({currency}) <PrivateInput name="tightMargin" inputMode="decimal" />
      </label>
      <button type="submit" disabled={busy}>Save budget</button>
      {error !== null ? <p role="alert">{error}</p> : null}
    </form>
  );
}

/** Days a repair quote is assumed to stay valid when the owner gave no date (D-quote-valid-default). */
export const QUOTE_VALID_DAYS = 30;

/** The local day QUOTE_VALID_DAYS after `now`, as YYYY-MM-DD for a date input. */
export function defaultQuoteValidUntil(now: Date): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + QUOTE_VALID_DAYS);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function QuoteForm({ transport, data, reload, prefill }: CaseTabProps & PrefillProps) {
  const { busy, error, setError, run } = useWrite(reload);
  const validHelpId = useId();
  const currency = data.case.currency;
  // A sentence rarely names how long a quote holds. The date starts from the message, then the
  // stored quote, then an estimate the owner can change before saving.
  const typedDate = prefill?.date ?? null;
  const storedDate = data.quote !== null && data.quote.validUntil !== null ? data.quote.validUntil.slice(0, 10) : null;
  const estimated = typedDate === null && storedDate === null;
  const startDate = typedDate ?? storedDate ?? defaultQuoteValidUntil(new Date());
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = toMinor(formText(form, 'amount'));
    const validUntil = formText(form, 'validUntil');
    if (amount === null) return setError('Enter the quote as a number, for example 6500.');
    if (validUntil.length === 0) return setError('Add the date the quote is valid until, then save.');
    const includes = formText(form, 'includes').split(',').map((s) => s.trim()).filter((s) => s.length > 0);
    const path = `/v1/cases/${data.case.id}/quote`;
    const body = { amount: money(amount, currency), includes, validUntil };
    void run(() => apiPut(transport, data.quote === null ? path : withRevision(path, data.quote.revision), body));
  };
  return (
    // noValidate: a missing field gets this form's own message, not a browser bubble that a chat
    // card can hide.
    <form aria-label="Repair quote" onSubmit={submit} noValidate>
      <h2>Repair quote</h2>
      {data.quote !== null ? <p>Stored: <Masked>{displayMoney(data.quote.amount)}</Masked>{data.quote.validUntil !== null ? `, valid until ${typedDay(data.quote.validUntil)}` : ''} (owner-entered)</p> : <p>No quote entered yet.</p>}
      <PrefillNote prefill={prefill} currency={currency} />
      <PaperNote prefill={prefill} />
      <label>
        Quote ({currency}) <PrivateInput name="amount" inputMode="decimal" required defaultValue={prefillAmount(prefill, currency)} />
      </label>
      <label>
        Includes (comma separated) <input name="includes" defaultValue={prefill?.includes ?? undefined} />
      </label>
      <label>
        Valid until <input name="validUntil" type="date" required defaultValue={startDate} aria-describedby={validHelpId} />
      </label>
      <small id={validHelpId}>
        {estimated
          ? `Estimated: ${QUOTE_VALID_DAYS} days from today. Change it to the date the shop gave, if it gave one.`
          : 'The last day the shop holds this price. After it the repair reads Stale.'}
      </small>
      <button type="submit" disabled={busy}>Save quote</button>
      {error !== null ? <p role="alert">{error}</p> : null}
    </form>
  );
}

export function TripForm({ transport, data, reload, prefill }: CaseTabProps & PrefillProps) {
  const { busy, error, setError, run } = useWrite(reload);
  const currency = data.case.currency;
  // A commitment's name is the owner's own words: masked in its buttons too (04-UIUX-SPEC 12).
  const hidden = usePrivateDisplay();
  const nameOf = (name: string): string => (hidden ? 'this commitment' : name);
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const amount = toMinor(formText(form, 'amount'));
    if (amount === null) return setError('Enter the amount as a number.');
    const refundableUntil = formText(form, 'refundableUntil');
    const body = { name: formText(form, 'name'), amount: money(amount, currency), locked: form.get('locked') === 'on', refundableUntil: refundableUntil.length > 0 ? refundableUntil : null };
    void run(() => apiPost(transport, `/v1/cases/${data.case.id}/trip-components`, body)).then((saved) => {
      if (saved) formEl.reset();
    });
  };
  const toggle = (id: string, revision: number, change: { locked?: boolean; enabled?: boolean }): void => {
    void run(() => apiPatch(transport, withRevision(`/v1/cases/${data.case.id}/trip-components/${id}`, revision), change));
  };
  return (
    <section aria-label="Other commitments">
      <h2>Other commitments</h2>
      <ul>
        {data.tripComponents.map((c) => (
          <li key={c.id}>
            <Masked>{c.name}</Masked>: <Masked>{displayMoney(c.amount)}</Masked>
            {c.refundableUntil !== null ? `, refundable until ${c.refundableUntil.slice(0, 10)}` : ', not refundable'}{' '}
            <button type="button" aria-pressed={c.locked} disabled={busy} onClick={() => toggle(c.id, c.revision, { locked: !c.locked })}>
              {c.locked ? `Unlock ${nameOf(c.name)}` : `Lock ${nameOf(c.name)}`}
            </button>{' '}
            <button type="button" aria-pressed={c.enabled} disabled={busy || c.locked} onClick={() => toggle(c.id, c.revision, { enabled: !c.enabled })}>
              {c.enabled ? `Leave out ${nameOf(c.name)}` : `Keep ${nameOf(c.name)}`}
            </button>
          </li>
        ))}
      </ul>
      <form aria-label="Add a commitment" onSubmit={submit}>
        <PrefillNote prefill={prefill} currency={currency} />
        <label>
          Name <input name="name" required />
        </label>
        <label>
          Amount ({currency}) <PrivateInput name="amount" inputMode="decimal" required defaultValue={prefillAmount(prefill, currency)} />
        </label>
        <label>
          Refundable until <input name="refundableUntil" type="date" defaultValue={prefill?.date ?? undefined} />
        </label>
        <label>
          <input name="locked" type="checkbox" /> Locked (never cut)
        </label>
        <button type="submit" disabled={busy}>Add commitment</button>
      </form>
      {error !== null ? <p role="alert">{error}</p> : null}
    </section>
  );
}
