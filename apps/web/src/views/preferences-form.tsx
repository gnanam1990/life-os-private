// Settings, Preferences: the market and currency the owner works in, and the
// Monid spend cap per lookup. Stored in the vault with PATCH /v1/settings.

import { useState, type FormEvent } from 'react';
import { apiGet, apiPatch, describeFailure } from '../api.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { Masked, PrivateInput } from '../components/ui/masked.js';

interface Preferences {
  APP_MARKET?: string;
  APP_CURRENCY?: string;
  MONID_MAX_COST?: number;
}

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Builds the PATCH body from the form; an empty field leaves that setting as it is. */
export function preferencesFrom(form: FormData): { ok: true; body: Preferences } | { ok: false; error: string } {
  const market = String(form.get('market') ?? '').trim().toUpperCase();
  const currency = String(form.get('currency') ?? '').trim().toUpperCase();
  const cap = String(form.get('maxCost') ?? '').trim();
  if (market !== '' && !/^[A-Z]{2}$/.test(market)) return { ok: false, error: 'Market is two letters, such as IN.' };
  if (currency !== '' && !/^[A-Z]{3}$/.test(currency)) return { ok: false, error: 'Currency is three letters, such as INR.' };
  const capValue = cap === '' ? null : Number(cap);
  if (capValue !== null && (!Number.isFinite(capValue) || capValue < 0)) return { ok: false, error: 'The spend cap is a number of US dollars, zero or more.' };
  return {
    ok: true,
    body: { ...(market !== '' ? { APP_MARKET: market } : {}), ...(currency !== '' ? { APP_CURRENCY: currency } : {}), ...(capValue !== null ? { MONID_MAX_COST: capValue } : {}) },
  };
}

export function PreferencesForm({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<Preferences>(transport, '/v1/settings', isObject), 'settings');
  const [message, setMessage] = useState<{ kind: 'status' | 'alert'; text: string } | null>(null);
  const current = loaded.state === 'ready' ? loaded.data : {};

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const built = preferencesFrom(new FormData(event.currentTarget));
    if (!built.ok) return setMessage({ kind: 'alert', text: built.error });
    if (Object.keys(built.body).length === 0) return setMessage({ kind: 'alert', text: 'Fill in at least one field.' });
    void apiPatch(transport, '/v1/settings', built.body).then((res) => {
      setMessage(res.ok ? { kind: 'status', text: 'Saved in this vault.' } : { kind: 'alert', text: describeFailure(res) });
      if (res.ok) loaded.reload();
    });
  };

  return (
    // Keyed on the loaded values, so the fields show what is saved and refill after a save.
    <form aria-label="Preferences" onSubmit={submit} key={JSON.stringify(current)}>
      <p>
        Market: {current.APP_MARKET ?? 'not set'} · Currency: {current.APP_CURRENCY ?? 'not set'} · Monid spend cap per lookup:{' '}
        {current.MONID_MAX_COST !== undefined ? <Masked>{`${current.MONID_MAX_COST} USD`}</Masked> : 'not set'}
      </p>
      <label htmlFor="pref-market">Market (two letters)</label>
      <input id="pref-market" name="market" maxLength={2} autoComplete="off" defaultValue={current.APP_MARKET ?? ''} />
      <label htmlFor="pref-currency">Currency (three letters)</label>
      <input id="pref-currency" name="currency" maxLength={3} autoComplete="off" defaultValue={current.APP_CURRENCY ?? ''} />
      <label htmlFor="pref-cap">Monid spend cap per lookup (USD)</label>
      {/* An amount: hidden under private display like every other figure (04-UIUX-SPEC 12). */}
      <PrivateInput id="pref-cap" name="maxCost" inputMode="decimal" autoComplete="off" defaultValue={current.MONID_MAX_COST !== undefined ? String(current.MONID_MAX_COST) : ''} />
      <button type="submit">Save preferences</button>
      {message !== null ? <p role={message.kind}>{message.text}</p> : null}
    </form>
  );
}
