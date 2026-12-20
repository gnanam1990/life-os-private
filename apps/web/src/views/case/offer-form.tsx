import { useId, useState, type FormEvent } from 'react';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked, PrivateInput } from '../../components/ui/masked.js';
import { apiPost } from '../../api.js';
import { money, toMinor, type CaseTabProps } from './case-data.js';
import { formText, useWrite } from './use-write.js';
import { PrefillNote, prefillAmount, type PrefillProps } from './case-inputs.js';

/** What an offer without a named store is stored as. */
export const STORE_NOT_GIVEN = 'Not given';

// A figure the owner found themselves: labelled owner-entered, ranked like
// any other offer, and always available whether or not a lookup key exists.
export function OfferForm({ transport, data, reload, prefill, formId }: CaseTabProps & PrefillProps & { /** The Compare tab names its form so "Enter a figure" can focus it; a chat card leaves it unnamed. */ formId?: string }) {
  const { busy, error, setError, run } = useWrite(reload);
  // The saved item and price, shown under the private display mask; ranked when it has a delivery figure.
  const [saved, setSaved] = useState<{ title: string; price: ReturnType<typeof money>; ranked: boolean } | null>(null);
  const urlHelpId = useId();
  const deliveryHelpId = useId();
  const currency = data.case.currency;
  // In a chat card the item and the price may start from the owner's message
  // ("Washing machine stopped spinning ... new one 32000").
  const offer = prefill?.offer ?? null;
  const item = prefill?.item ?? null;
  const fromMessage = offer !== null || item !== null ? { amount: offer, date: null, offer: null, item, budget: null } : null;
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    if (formText(form, 'title').length === 0) return setError('Add the item, then save.');
    const price = toMinor(formText(form, 'price'));
    if (price === null) return setError('Enter the price as a number.');
    const url = formText(form, 'url');
    if (url.length > 0 && !/^https?:\/\/.+/.test(url)) return setError('A link starts with http:// or https://. Leave it empty if there is none.');
    const optional = (name: string): { amountMinor: number; currency: string } | undefined | null => {
      const text = formText(form, name);
      if (text.length === 0) return undefined;
      const minor = toMinor(text);
      return minor === null ? null : money(minor, currency);
    };
    const extras = { delivery: optional('delivery'), installation: optional('installation'), discount: optional('discount') };
    if (Object.values(extras).some((v) => v === null)) return setError('Delivery, installation and discount must be numbers when given.');
    // The link is optional: a shop's spoken quote has none (D-offer-url-optional).
    const body = {
      title: formText(form, 'title'),
      // The store is optional: a price heard in passing has none (D-offer-store-optional).
      seller: formText(form, 'seller') || STORE_NOT_GIVEN,
      price: money(price, currency),
      condition: formText(form, 'condition'),
      ...(url.length > 0 ? { url } : {}),
      ...Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== undefined)),
    };
    setSaved(null);
    void run(() => apiPost(transport, `/v1/cases/${data.case.id}/offers`, body)).then((ok) => {
      if (!ok) return;
      formEl.reset();
      setSaved({ title: body.title, price: body.price, ranked: 'delivery' in body });
    });
  };
  return (
    // noValidate: a missing field gets this form's own message, not a browser bubble.
    <form id={formId} aria-label="Enter an offer" onSubmit={submit} noValidate>
      <h2>Enter an offer</h2>
      <PrefillNote prefill={fromMessage} currency={currency} />
      <label>
        Item <input name="title" required defaultValue={item ?? undefined} />
      </label>
      <label>
        Store (optional) <input name="seller" placeholder={STORE_NOT_GIVEN} />
      </label>
      <label>
        Price ({currency}) <PrivateInput name="price" inputMode="decimal" required defaultValue={prefillAmount(fromMessage, currency)} />
      </label>
      <label>
        Delivery ({currency}, needed to rank) <PrivateInput name="delivery" inputMode="decimal" aria-describedby={deliveryHelpId} />
      </label>
      <small id={deliveryHelpId}>Enter 0 if delivery is free. Without a delivery figure this offer stays incomplete and is not ranked.</small>
      <label>
        Installation ({currency}) <PrivateInput name="installation" inputMode="decimal" />
      </label>
      <label>
        Discount ({currency}) <PrivateInput name="discount" inputMode="decimal" />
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
        Link (optional) <input name="url" type="url" pattern="https?://.+" aria-describedby={urlHelpId} />
      </label>
      <small id={urlHelpId}>The page where you saw this price, if there is one. Leave it empty for a quote a shop gave you in person or by phone.</small>
      <button type="submit" disabled={busy}>Save offer</button>
      {saved !== null && error === null ? (
        <p role="status">
          Saved: <Masked>{saved.title}</Masked>, <Masked>{displayMoney(saved.price)}</Masked> (owner-entered)
          {saved.ranked ? '. It is in Compare.' : ', with no delivery figure. It is in Compare as incomplete and is not ranked until you add delivery (0 if free).'}
        </p>
      ) : null}
      {error !== null ? <p role="alert">{error}</p> : null}
    </form>
  );
}
