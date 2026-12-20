import type { Money } from '@lifeos/contracts';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked } from '../../components/ui/masked.js';

export interface WatchObservation {
  amount: Money;
  observedAt: string;
}

export interface WatchRow {
  id: string;
  subject: string;
  state: 'active' | 'paused' | 'stopped';
  target: Money;
  /** True when the owner edited the threshold: the crossing is a manual change. */
  targetEditedByOwner?: boolean;
  latestObservation: Money | null;
  trackingSince: string;
  observations: readonly WatchObservation[];
  spentTotal: Money;
}

export interface WatchlistProps {
  watches: readonly WatchRow[];
  /** Remaining envelope for the replace scenario; negative means a shortfall. */
  replaceRemaining: Money | null;
  today?: string;
}

export function Watchlist({ watches, replaceRemaining, today }: WatchlistProps) {
  if (watches.length === 0) {
    return (
      <section>
        <h1>Watchlist</h1>
        <p>No watches yet. Set one from a case.</p>
      </section>
    );
  }
  const now = today ?? new Date().toISOString().slice(0, 10);
  return (
    <section>
      <h1>Watchlist</h1>
      {watches.map((w) => {
        const met = w.latestObservation !== null && w.latestObservation.amountMinor <= w.target.amountMinor;
        return (
          <section key={w.id} aria-label={w.subject}>
            <h2>{w.subject}</h2>
            {w.trackingSince === now && <p>tracking since today</p>}
            {met && (
              <p>
                Target met — <Masked>{displayMoney(w.latestObservation!)}</Masked>
                {replaceRemaining !== null &&
                  replaceRemaining.amountMinor < 0 &&
                  <> — replacing is short by <Masked>{displayMoney({ amountMinor: -replaceRemaining.amountMinor, currency: replaceRemaining.currency })}</Masked>.</>}
              </p>
            )}
            {w.targetEditedByOwner === true && <span>Manual change</span>}
            <p>Target: <Masked>{displayMoney(w.target)}</Masked></p>
            <p>Spent on checks: <Masked>{displayMoney(w.spentTotal)}</Masked></p>
            <ul>
              {w.observations.map((o) => (
                <li key={o.observedAt}>
                  <Masked>{displayMoney(o.amount)}</Masked> at {o.observedAt}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}
