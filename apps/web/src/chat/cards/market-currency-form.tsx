import { useState, type FormEvent } from 'react';
import { apiGet, apiPatch, describeFailure } from '../../api.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import { Button } from '../../components/ui/button.js';
import { FormCard } from '../../components/ui/card-templates.js';

// Market and currency, asked before the first decision (first run on New conversation, and the
// preferences_form card in a thread). Saved with PATCH /v1/settings, the same as Settings.
// The market field starts from the device's region, which the owner checks; currency is typed.

interface Settings {
  APP_MARKET?: unknown;
  APP_CURRENCY?: unknown;
}

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The region of the device's language setting (en-IN gives IN), or empty. */
function deviceRegion(): string {
  try {
    return new Intl.Locale(navigator.language).maximize().region ?? '';
  } catch {
    return '';
  }
}

/** True once the vault has both a market and a currency. */
export function hasMarketAndCurrency(settings: unknown): boolean {
  if (!isObject(settings)) return false;
  const s = settings as Settings;
  return typeof s.APP_MARKET === 'string' && typeof s.APP_CURRENCY === 'string';
}

/** Loads the settings; `ready` is null while loading or when the read failed. */
export function useMarketAndCurrency(transport: Transport): { ready: boolean | null; reload: () => void } {
  const loaded = useLoad(() => apiGet<Settings>(transport, '/v1/settings', isObject), 'settings-first-run');
  return { ready: loaded.state === 'ready' ? hasMarketAndCurrency(loaded.data) : null, reload: loaded.reload };
}

export function MarketCurrencyForm({ transport, onSaved }: { transport: Transport; onSaved?: () => void }) {
  const [message, setMessage] = useState<{ kind: 'status' | 'alert'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const market = String(form.get('market') ?? '').trim().toUpperCase();
    const currency = String(form.get('currency') ?? '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(market)) return setMessage({ kind: 'alert', text: 'Market is two letters, such as IN or DE.' });
    if (!/^[A-Z]{3}$/.test(currency)) return setMessage({ kind: 'alert', text: 'Currency is three letters, such as INR or EUR.' });
    setBusy(true);
    void apiPatch(transport, '/v1/settings', { APP_MARKET: market, APP_CURRENCY: currency }).then((res) => {
      setBusy(false);
      setMessage(res.ok ? { kind: 'status', text: `Saved: ${market}, ${currency}.` } : { kind: 'alert', text: describeFailure(res) });
      if (res.ok) onSaved?.();
    });
  };
  return (
    <FormCard heading="Market and currency">
      <form aria-label="Market and currency" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-body text-ink-2">Prices and budgets use these. You can change them later in Settings.</p>
        <label className="flex flex-col gap-1 text-small text-ink-2">
          Market (two letters)
          <input name="market" maxLength={2} autoComplete="off" required defaultValue={deviceRegion()} className="rounded-chip border border-line bg-card px-3 py-2 text-body text-ink" />
        </label>
        <label className="flex flex-col gap-1 text-small text-ink-2">
          Currency (three letters)
          <input name="currency" maxLength={3} autoComplete="off" required className="rounded-chip border border-line bg-card px-3 py-2 text-body text-ink" />
        </label>
        <Button type="submit" variant="primary" className="self-start" disabled={busy}>
          Save
        </Button>
        {message !== null ? <p role={message.kind} className="text-small text-ink">{message.text}</p> : null}
      </form>
    </FormCard>
  );
}
