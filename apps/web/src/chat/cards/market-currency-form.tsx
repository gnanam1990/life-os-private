import { useState, type FormEvent } from 'react';
import { CheckCircleIcon, GlobeHemisphereEastIcon } from '@phosphor-icons/react';
import { apiGet, apiPatch, describeFailure } from '../../api.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import { Button } from '../../components/ui/button.js';
import { Card } from '../../components/ui/card.js';
import { Field } from '../../components/ui/field.js';
import { Input } from '../../components/ui/input.js';
import { cn } from '../../components/ui/cn.js';

// Market and currency, asked before the first decision (first run on New conversation, and the
// preferences_form card in a thread). Saved with PATCH /v1/settings, the same as Settings.
// The market field starts from the device's region, which the owner checks; the currency starts
// from the market (acceptance 0.1.0 found it empty) until the owner types one of their own.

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

const EURO = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
const CURRENCY_BY_MARKET: Readonly<Record<string, string>> = {
  ...Object.fromEntries(EURO.map((m) => [m, 'EUR'])),
  IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', HK: 'HKD', SG: 'SGD',
  MY: 'MYR', ID: 'IDR', TH: 'THB', PH: 'PHP', VN: 'VND', KR: 'KRW', TW: 'TWD', PK: 'PKR', BD: 'BDT', LK: 'LKR',
  NP: 'NPR', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', IL: 'ILS', TR: 'TRY', EG: 'EGP',
  ZA: 'ZAR', NG: 'NGN', KE: 'KES', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF',
  RO: 'RON', BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN',
};

/** The usual currency of a two-letter market (IN gives INR), or empty when not known. */
export function currencyForMarket(market: string): string {
  return CURRENCY_BY_MARKET[market.trim().toUpperCase()] ?? '';
}

/** True once the vault has both a market and a currency. */
export function hasMarketAndCurrency(settings: unknown): boolean {
  if (!isObject(settings)) return false;
  const s = settings as Settings;
  return typeof s.APP_MARKET === 'string' && typeof s.APP_CURRENCY === 'string';
}

/**
 * Loads the settings; `ready` is null while loading or when the read failed. `settled` turns
 * true once the read has finished either way, so a first-run screen can wait for it instead
 * of moving the composer when the form appears.
 */
export function useMarketAndCurrency(transport: Transport): { ready: boolean | null; settled: boolean; reload: () => void } {
  const loaded = useLoad(() => apiGet<Settings>(transport, '/v1/settings', isObject), 'settings-first-run');
  return { ready: loaded.state === 'ready' ? hasMarketAndCurrency(loaded.data) : null, settled: loaded.state !== 'loading', reload: loaded.reload };
}

type Problem = { field: 'market' | 'currency' | 'save'; text: string };

export interface MarketCurrencyFormProps {
  transport: Transport;
  onSaved?: () => void;
  /** `first-run` spans the reading column above the composer; `card` is a standard card in a reply. */
  layout?: 'first-run' | 'card';
}

export function MarketCurrencyForm({ transport, onSaved, layout = 'card' }: MarketCurrencyFormProps) {
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [currency, setCurrency] = useState(() => currencyForMarket(deviceRegion()));
  // Once the owner types a currency it is theirs; a later market change leaves it alone.
  const [currencyTyped, setCurrencyTyped] = useState(false);
  const firstRun = layout === 'first-run';
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const market = String(form.get('market') ?? '').trim().toUpperCase();
    const currency = String(form.get('currency') ?? '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(market)) return setProblem({ field: 'market', text: 'Use two letters, such as IN or DE.' });
    if (!/^[A-Z]{3}$/.test(currency)) return setProblem({ field: 'currency', text: 'Use three letters, such as INR or EUR.' });
    setProblem(null);
    setBusy(true);
    void apiPatch(transport, '/v1/settings', { APP_MARKET: market, APP_CURRENCY: currency }).then((res) => {
      setBusy(false);
      if (!res.ok) return setProblem({ field: 'save', text: `Not saved. ${describeFailure(res)}` });
      setSaved(`Saved: ${market}, ${currency}.`);
      onSaved?.();
    });
  };
  const errorFor = (field: Problem['field']) => (problem?.field === field ? problem.text : undefined);
  return (
    <Card as="article" size={firstRun ? 'wide' : 'standard'} data-template="form" className={cn('min-w-0', firstRun && 'animate-rise-in')}>
      <div className="mb-4 flex items-start gap-3">
        {firstRun ? (
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-muted text-ink-2">
            <GlobeHemisphereEastIcon className="size-5" />
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-card-title text-ink">{firstRun ? 'Set your market and currency' : 'Market and currency'}</h3>
          <p className="text-small text-ink-2">Prices and budgets use these. You can change them later in Settings.</p>
        </div>
      </div>
      <form aria-label="Market and currency" onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Market (two letters)" help="Your country code, such as IN or DE" error={errorFor('market')}>
            <Input name="market" maxLength={2} autoComplete="off" autoCapitalize="characters" spellCheck={false} required defaultValue={deviceRegion()} className="uppercase" onChange={(e) => {
              if (!currencyTyped) setCurrency(currencyForMarket(e.target.value));
            }} />
          </Field>
          <Field label="Currency (three letters)" help="The code prices are shown in, such as INR or EUR" error={errorFor('currency')}>
            <Input name="currency" maxLength={3} autoComplete="off" autoCapitalize="characters" spellCheck={false} required className="uppercase" value={currency} onChange={(e) => {
              setCurrencyTyped(true);
              setCurrency(e.target.value);
            }} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {saved !== null ? (
            <p role="status" className="mr-auto flex items-center gap-2 text-small text-ink-2">
              <CheckCircleIcon aria-hidden="true" className="size-4 text-ink" />
              {saved}
            </p>
          ) : null}
          {errorFor('save') !== undefined ? (
            <p role="alert" className="mr-auto text-small text-ink">
              {errorFor('save')}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving' : 'Save'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
