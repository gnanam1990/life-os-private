import type { FormEvent } from 'react';
import { apiPost } from '../../api.js';
import { money, toMinor, type CaseTabProps } from './case-data.js';
import { formText, useWrite } from './use-write.js';

// A figure the owner found themselves: labelled owner-entered, ranked like
// any other offer, and always available whether or not a lookup key exists.
export function OfferForm({ transport, data, reload }: CaseTabProps) {
  const { busy, error, setError, run } = useWrite(reload);
  const currency = data.case.currency;
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const price = toMinor(formText(form, 'price'));
    if (price === null) return setError('Enter the price as a number.');
    const optional = (name: string): { amountMinor: number; currency: string } | undefined | null => {
      const text = formText(form, name);
      if (text.length === 0) return undefined;
      const minor = toMinor(text);
      return minor === null ? null : money(minor, currency);
    };
    const extras = { delivery: optional('delivery'), installation: optional('installation'), discount: optional('discount') };
    if (Object.values(extras).some((v) => v === null)) return setError('Delivery, installation and discount must be numbers when given.');
    const body = {
      title: formText(form, 'title'),
      seller: formText(form, 'seller'),
      price: money(price, currency),
      condition: formText(form, 'condition'),
      url: formText(form, 'url'),
      ...Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== undefined)),
    };
    void run(() => apiPost(transport, `/v1/cases/${data.case.id}/offers`, body)).then((saved) => {
      if (saved) formEl.reset();
    });
  };
  return (
    <form id="enter-offer" aria-label="Enter an offer" onSubmit={submit}>
      <h2>Enter an offer</h2>
      <label>
        Item <input name="title" required />
      </label>
      <label>
        Store <input name="seller" required />
      </label>
      <label>
        Price ({currency}) <input name="price" inputMode="decimal" required />
      </label>
      <label>
        Delivery ({currency}) <input name="delivery" inputMode="decimal" />
      </label>
      <label>
        Installation ({currency}) <input name="installation" inputMode="decimal" />
      </label>
      <label>
        Discount ({currency}) <input name="discount" inputMode="decimal" />
      </label>
      <label>
        Condition{' '}
        <select name="condition" defaultValue="new">
          <option value="new">New</option>
          <option value="refurbished">Refurbished</option>
          <option value="used">Used</option>
        </select>
      </label>
      <label>
        Listing link <input name="url" type="url" pattern="https?://.+" required />
      </label>
      <button type="submit" disabled={busy}>Save offer</button>
      {error !== null ? <p role="alert">{error}</p> : null}
    </form>
  );
}
